import { sound } from '../sound.js';

export class DrawGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.canvas = null;
    this.ctx = null;

    this.drawerIsHost = true;
    this.isDrawer = true;
    this.phase = 'play'; // play | end
    this.timeLeft = 60;
    this.timerId = null;
    this.lastResult = null; // { correct: boolean }
    this.guesses = [];

    // Double verification state: null | 'true' | 'false'
    this.pendingVerdict = null;

    this.drawing = false;
    this.lastPos = null;
    this.brushColor = 'ink';
    this.brushSize = 4;
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    this.startPhase(true);
  }

  unmount() {
    this.stopTimer();
    this.container = null;
  }

  resolveColor(token) {
    const styles = getComputedStyle(document.documentElement);
    if (token === 'ink') return styles.getPropertyValue('--canvas-ink').trim() || '#14161f';
    if (token === 'erase') return styles.getPropertyValue('--canvas-bg').trim() || '#ffffff';
    return token;
  }

  startPhase(drawerIsHost) {
    this.stopTimer();
    this.drawerIsHost = drawerIsHost;
    this.isDrawer = this.app.net.isDemo ? true : (this.app.net.isHost === drawerIsHost);
    this.guesses = [];
    this.lastResult = null;
    this.pendingVerdict = null;
    this.timeLeft = 60;
    this.phase = 'play';
    this.render();
    this.startTimer();
  }

  startTimer() {
    this.stopTimer();
    this.timeLeft = 60;
    this.updateStat();
    this.timerId = setInterval(() => {
      this.timeLeft--;
      this.updateStat();
      if (this.timeLeft <= 0) {
        this.stopTimer();
        // Time reached 0 — drawer can still decide True or False
        this.updateStat();
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  updateStat() {
    if (!this.statEl) return;
    if (this.phase !== 'play') {
      this.statEl.textContent = '';
    } else {
      this.statEl.textContent = this.timeLeft > 0 ? `${this.timeLeft}s` : 'Time up';
    }
  }

  requestVerdict(verdict) {
    sound.pop();
    this.pendingVerdict = verdict; // 'true' or 'false'
    this.renderVerdictPanel();
  }

  cancelVerdict() {
    sound.pop();
    this.pendingVerdict = null;
    this.renderVerdictPanel();
  }

  confirmVerdict() {
    if (!this.pendingVerdict) return;
    const isCorrect = this.pendingVerdict === 'true';
    this.pendingVerdict = null;
    this.finishRound(isCorrect);
    this.app.net.send('draw_round_end', { correct: isCorrect });
  }

  finishRound(correct) {
    this.stopTimer();
    this.phase = 'end';
    this.lastResult = { correct };
    const guesserPlayer = this.drawerIsHost ? 2 : 1;
    const drawerPlayer = this.drawerIsHost ? 1 : 2;

    if (correct) {
      sound.chime();
      this.app.recordWin(guesserPlayer);
    } else {
      sound.softAlert();
      this.app.recordWin(drawerPlayer);
    }
    this.render();
  }

  drawSegment(from, to, colorToken, size) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.strokeStyle = this.resolveColor(colorToken);
    this.ctx.lineWidth = size;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(from.x * w, from.y * h);
    this.ctx.lineTo(to.x * w, to.y * h);
    this.ctx.stroke();
  }

  clearCanvas() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.fillStyle = this.resolveColor('erase');
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  renderVerdictPanel() {
    const box = this.container?.querySelector('#draw-verdict-box');
    if (!box) return;

    if (!this.pendingVerdict) {
      box.innerHTML = `
        <div class="verdict-row">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-judge-true" style="flex:1;border-color:var(--success);color:var(--success)">
            True (Correct)
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-judge-false" style="flex:1;border-color:var(--danger);color:var(--danger)">
            False (Wrong)
          </button>
        </div>
      `;
      box.querySelector('#btn-judge-true').addEventListener('click', () => this.requestVerdict('true'));
      box.querySelector('#btn-judge-false').addEventListener('click', () => this.requestVerdict('false'));
    } else {
      const isTrue = this.pendingVerdict === 'true';
      box.innerHTML = `
        <div class="verdict-confirm ${isTrue ? 'win' : 'lose'}">
          <span>Are you sure it's <strong>${isTrue ? 'TRUE (Correct)' : 'FALSE (Wrong)'}</strong>?</span>
          <div class="verdict-confirm-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btn-verdict-confirm">Yes, Confirm</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-verdict-cancel">Cancel</button>
          </div>
        </div>
      `;
      box.querySelector('#btn-verdict-confirm').addEventListener('click', () => this.confirmVerdict());
      box.querySelector('#btn-verdict-cancel').addEventListener('click', () => this.cancelVerdict());
    }
  }

  render() {
    if (!this.container) return;
    this.updateStat();

    if (this.phase === 'end') {
      const correct = this.lastResult.correct;
      const iAmGuesser = !this.isDrawer;
      let bannerText = '';
      let bannerCls = '';

      if (correct) {
        bannerText = iAmGuesser ? 'You guessed it right!' : 'Marked as True (Correct)';
        bannerCls = 'win';
      } else {
        bannerText = iAmGuesser ? 'Losing' : 'Marked as False (Wrong)';
        bannerCls = iAmGuesser ? 'lose' : 'win';
      }

      this.container.innerHTML = `
        <div class="stage-center">
          <div class="status-banner ${bannerCls}" style="width:100%">${bannerText}</div>
          <p class="muted">${correct ? 'Point awarded to the guesser.' : 'Point awarded to the drawer.'}</p>
          <button class="btn btn-primary" id="draw-swap-btn">Swap Turns</button>
        </div>
      `;
      this.container.querySelector('#draw-swap-btn').addEventListener('click', () => {
        const nextHost = !this.drawerIsHost;
        this.app.net.send('draw_start_phase', { drawerIsHost: nextHost });
        this.startPhase(nextHost);
      });
      return;
    }

    const headerText = this.isDrawer
      ? 'Role: Drawer — Draw anything you want, then decide True or False.'
      : `Role: Guesser — ${this.app.state.partnerName} is drawing. Type your guess below!`;

    const canGuess = !this.isDrawer;

    this.container.innerHTML = `
      <div class="status-banner">${headerText}</div>

      <div class="guess-panel">
        ${canGuess ? `
          <form id="draw-guess-form" class="guess-form-row" novalidate>
            <input id="draw-guess-input" type="text" maxlength="60" placeholder="Type your guess here..." autocomplete="off" />
            <button id="btn-draw-guess" type="button" class="btn btn-primary btn-sm">Guess</button>
          </form>
        ` : `
          <div class="guess-panel-label">Partner's Guesses</div>
        `}
        <div id="draw-chips" class="guess-chips"></div>
      </div>

      <div class="canvas-frame">
        <canvas id="draw-canvas-el" width="800" height="500" style="${this.isDrawer ? '' : 'cursor:default;pointer-events:none;'}"></canvas>
      </div>

      ${this.isDrawer ? `
        <div class="draw-toolbar">
          <div class="swatch-row">
            <button class="swatch ${this.brushColor === 'ink' ? 'active' : ''}" data-c="ink" style="background:var(--canvas-ink)" title="Ink"></button>
            <button class="swatch ${this.brushColor === '#dc2626' ? 'active' : ''}" data-c="#dc2626" style="background:#dc2626" title="Red"></button>
            <button class="swatch ${this.brushColor === '#2563eb' ? 'active' : ''}" data-c="#2563eb" style="background:#2563eb" title="Blue"></button>
            <button class="swatch ${this.brushColor === '#16a34a' ? 'active' : ''}" data-c="#16a34a" style="background:#16a34a" title="Green"></button>
            <button class="swatch ${this.brushColor === 'erase' ? 'active' : ''}" data-c="erase" style="background:var(--canvas-bg)" title="Eraser"></button>
          </div>
          <div class="swatch-row">
            <input type="range" id="draw-size-el" min="2" max="16" value="${this.brushSize}" />
            <button class="btn btn-ghost btn-sm" id="draw-clear-btn">Clear</button>
          </div>
        </div>
        <div id="draw-verdict-box"></div>
      ` : ''}
    `;

    this.canvas = this.container.querySelector('#draw-canvas-el');
    this.ctx = this.canvas.getContext('2d');
    this.clearCanvas();
    this.renderGuesses();

    if (canGuess) {
      const form = this.container.querySelector('#draw-guess-form');
      const input = this.container.querySelector('#draw-guess-input');
      const submitBtn = this.container.querySelector('#btn-draw-guess');

      const sendGuess = () => {
        if (this.isDrawer) return;
        const text = input.value.trim();
        if (!text) {
          this.app.showToast('Type your guess first.');
          input.focus();
          return;
        }
        input.value = '';
        sound.pop();
        this.guesses.push({ who: this.app.state.myName, text });
        this.renderGuesses();
        this.app.net.send('draw_guess', { text });
        input.focus();
      };

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        sendGuess();
      });
      submitBtn.addEventListener('click', () => {
        sendGuess();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendGuess();
        }
      });
    }

    if (this.isDrawer) {
      this.renderVerdictPanel();

      this.container.querySelectorAll('[data-c]').forEach((b) => {
        b.addEventListener('click', () => {
          this.brushColor = b.dataset.c;
          this.container.querySelectorAll('[data-c]').forEach((s) => s.classList.toggle('active', s === b));
        });
      });
      this.container.querySelector('#draw-size-el').addEventListener('input', (e) => {
        this.brushSize = Number(e.target.value);
      });
      this.container.querySelector('#draw-clear-btn').addEventListener('click', () => {
        if (!this.isDrawer) return;
        this.clearCanvas();
        this.app.net.send('draw_clear');
      });

      const normPos = (e) => {
        const r = this.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      };
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.isDrawer) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.drawing = true;
        this.lastPos = normPos(e);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.drawing || !this.isDrawer) return;
        const pos = normPos(e);
        this.drawSegment(this.lastPos, pos, this.brushColor, this.brushSize);
        this.app.net.send('draw_seg', { from: this.lastPos, to: pos, color: this.brushColor, size: this.brushSize });
        this.lastPos = pos;
      });
      const stop = () => { this.drawing = false; this.lastPos = null; };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }
  }

  renderGuesses() {
    const el = this.container?.querySelector('#draw-chips');
    if (!el) return;
    if (this.guesses.length === 0) {
      el.innerHTML = `<span class="muted" style="font-size:0.82rem">${this.isDrawer ? 'Waiting for partner’s guess...' : 'No guesses yet.'}</span>`;
      return;
    }
    el.innerHTML = this.guesses.slice(-6).map((g) => (
      `<span class="chip">${g.who}: ${g.text}</span>`
    )).join('');
  }

  handleMessage(type, payload) {
    if (type === 'draw_start_phase') {
      this.startPhase(payload.drawerIsHost);
    } else if (type === 'draw_seg') {
      this.drawSegment(payload.from, payload.to, payload.color, payload.size);
    } else if (type === 'draw_clear') {
      this.clearCanvas();
    } else if (type === 'draw_guess' && this.isDrawer && this.phase === 'play') {
      sound.pop();
      this.guesses.push({ who: this.app.state.partnerName, text: payload.text });
      this.renderGuesses();
    } else if (type === 'draw_round_end') {
      this.finishRound(payload.correct);
    }
  }
}
