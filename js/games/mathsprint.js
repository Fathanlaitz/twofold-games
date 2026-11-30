import { sound } from '../sound.js';

const TARGET_SCORE = 5;

function generateQuestion() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b, ans;
  if (op === '+') {
    a = 6 + Math.floor(Math.random() * 25);
    b = 5 + Math.floor(Math.random() * 25);
    ans = a + b;
  } else if (op === '-') {
    a = 15 + Math.floor(Math.random() * 30);
    b = 4 + Math.floor(Math.random() * (a - 2));
    ans = a - b;
  } else {
    a = 2 + Math.floor(Math.random() * 10);
    b = 2 + Math.floor(Math.random() * 9);
    ans = a * b;
  }

  const opts = new Set([ans]);
  while (opts.size < 4) {
    const offset = (Math.floor(Math.random() * 9) - 4) || 3;
    const candidate = Math.max(0, ans + offset);
    opts.add(candidate);
  }
  const shuffled = [...opts].sort(() => Math.random() - 0.5);
  return { text: `${a} ${op} ${b} = ?`, ans, options: shuffled };
}

export class MathSprintGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.scores = { 1: 0, 2: 0 };
    this.q = null;
    this.round = 1;
    this.locked = false;
    this.winner = 0;
    this.demoTimer = null;
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    if (this.app.net.isHost || this.app.net.isDemo) {
      this.nextQuestion(true);
    } else {
      this.render();
    }
  }

  unmount() {
    clearTimeout(this.demoTimer);
    this.container = null;
  }

  myPlayer() {
    return this.app.net.isHost ? 1 : 2;
  }

  nextQuestion(broadcast = false, qOverride = null) {
    clearTimeout(this.demoTimer);
    this.q = qOverride || generateQuestion();
    this.locked = false;
    if (broadcast) {
      this.app.net.send('ms_q', { q: this.q, round: this.round });
    }
    this.render();

    if (this.app.net.isDemo && !this.winner) {
      this.demoTimer = setTimeout(() => {
        if (this.container && !this.locked && !this.winner) {
          this.awardPoint(2, false);
        }
      }, 3600 + Math.random() * 2200);
    }
  }

  answer(val) {
    if (this.locked || this.winner || !this.q) return;
    if (val === this.q.ans) {
      const me = this.myPlayer();
      this.awardPoint(me, true);
    } else {
      sound.softAlert();
      this.app.showToast('Wrong answer — try again!');
    }
  }

  awardPoint(playerNum, broadcast = false) {
    if (this.locked || this.winner) return;
    clearTimeout(this.demoTimer);
    this.locked = true;
    this.scores[playerNum]++;

    if (broadcast) {
      this.app.net.send('ms_point', { playerNum, round: this.round });
    }

    if (this.scores[playerNum] >= TARGET_SCORE) {
      this.winner = playerNum;
      this.app.recordWin(playerNum);
      if (playerNum === this.myPlayer()) sound.chime();
      else sound.softAlert();
      this.render();
      return;
    }

    sound.pop();
    this.render();

    if (this.app.net.isHost || this.app.net.isDemo) {
      setTimeout(() => {
        if (this.container && !this.winner) {
          this.round++;
          this.nextQuestion(true);
        }
      }, 650);
    }
  }

  reset(broadcast = false) {
    sound.pop();
    this.scores = { 1: 0, 2: 0 };
    this.round = 1;
    this.winner = 0;
    this.locked = false;
    if (broadcast) this.app.net.send('ms_reset');
    if (this.app.net.isHost || this.app.net.isDemo) {
      this.nextQuestion(true);
    } else {
      this.render();
    }
  }

  render() {
    if (!this.container) return;
    const p1Name = this.app.net.isHost ? this.app.state.myName : this.app.state.partnerName;
    const p2Name = this.app.net.isHost ? this.app.state.partnerName : this.app.state.myName;
    if (this.statEl) this.statEl.textContent = `First to ${TARGET_SCORE}`;

    let status = 'First to answer wins the point!';
    let bannerCls = '';
    if (this.winner) {
      if (this.winner === this.myPlayer()) {
        status = `${this.winner === 1 ? p1Name : p2Name} wins!`;
        bannerCls = 'win';
      } else {
        status = 'Losing';
        bannerCls = 'lose';
      }
    }

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill">${p1Name}: ${this.scores[1]}/${TARGET_SCORE}</div>
          <div class="mini-score-pill">${p2Name}: ${this.scores[2]}/${TARGET_SCORE}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        ${!this.winner && this.q ? `
          <h3 style="font-size:1.8rem;font-weight:700;letter-spacing:-0.02em;margin:4px 0">${this.q.text}</h3>
          <div class="choice-grid">
            ${this.q.options.map((opt) => `
              <button type="button" class="choice-btn" data-ans="${opt}" ${this.locked ? 'disabled' : ''}>${opt}</button>
            `).join('')}
          </div>
        ` : (!this.winner ? '<p class="muted">Syncing question...</p>' : '')}
        ${this.winner ? '<button type="button" class="btn btn-primary" id="ms-reset-btn">Play Again</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-ans]').forEach((b) => {
      b.addEventListener('click', () => this.answer(Number(b.dataset.ans)));
    });
    const resetBtn = this.container.querySelector('#ms-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset(true));
  }

  handleMessage(type, payload) {
    if (type === 'ms_q') {
      this.round = payload.round;
      this.nextQuestion(false, payload.q);
    } else if (type === 'ms_point' && payload.round === this.round) {
      this.awardPoint(payload.playerNum, false);
    } else if (type === 'ms_reset') {
      this.reset(false);
    }
  }
}
