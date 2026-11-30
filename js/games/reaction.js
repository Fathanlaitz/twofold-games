import { sound } from '../sound.js';

export class ReactionGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.phase = 'idle'; // idle | wait | go | result
    this.goAt = 0;
    this.myTime = null; // ms or -1 for false start
    this.partnerTime = null;
    this.waitTimer = null;
    this.round = 1;
    this.scores = { me: 0, partner: 0 };
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    if (this.app.net.isHost || this.app.net.isDemo) {
      this.startRound(true);
    } else {
      this.phase = 'idle';
      this.render();
    }
  }

  unmount() {
    clearTimeout(this.waitTimer);
    this.container = null;
  }

  startRound(broadcast = false, delayMs = null) {
    clearTimeout(this.waitTimer);
    this.myTime = null;
    this.partnerTime = null;
    this.phase = 'wait';
    const delay = delayMs ?? (1800 + Math.floor(Math.random() * 2400));

    if (broadcast) {
      this.app.net.send('rx_start', { round: this.round, delay });
    }
    this.render();

    this.waitTimer = setTimeout(() => {
      if (!this.container || this.phase !== 'wait') return;
      this.phase = 'go';
      this.goAt = performance.now();
      sound.pop();
      this.render();
    }, delay);
  }

  tapPad() {
    if (this.phase === 'wait' && this.myTime === null) {
      // False start!
      clearTimeout(this.waitTimer);
      this.myTime = -1;
      sound.softAlert();
      this.app.net.send('rx_tap', { round: this.round, time: -1 });
      if (this.app.net.isDemo) {
        this.partnerTime = 260;
        this.finish();
      } else {
        this.finish();
      }
      return;
    }

    if (this.phase === 'go' && this.myTime === null) {
      this.myTime = Math.round(performance.now() - this.goAt);
      sound.pop();
      this.app.net.send('rx_tap', { round: this.round, time: this.myTime });
      if (this.app.net.isDemo) {
        this.partnerTime = 220 + Math.floor(Math.random() * 190);
        this.finish();
      } else {
        this.checkBoth();
      }
    }
  }

  checkBoth() {
    if (this.myTime !== null && this.partnerTime !== null) {
      this.finish();
    } else {
      this.render();
    }
  }

  finish() {
    clearTimeout(this.waitTimer);
    this.phase = 'result';
    const myPlayer = this.app.net.isHost ? 1 : 2;
    const otherPlayer = myPlayer === 1 ? 2 : 1;

    const myValid = this.myTime !== null && this.myTime >= 0;
    const partnerValid = this.partnerTime !== null && this.partnerTime >= 0;

    if (myValid && (!partnerValid || this.myTime < this.partnerTime)) {
      this.scores.me++;
      this.app.recordWin(myPlayer);
      sound.chime();
    } else if (partnerValid && (!myValid || this.partnerTime < this.myTime)) {
      this.scores.partner++;
      this.app.recordWin(otherPlayer);
      sound.softAlert();
    }
    this.render();
  }

  render() {
    if (!this.container) return;
    if (this.statEl) this.statEl.textContent = `Round ${this.round}`;

    const myName = this.app.state.myName;
    const partnerName = this.app.state.partnerName;
    const fmt = (t) => (t === null ? '...' : (t < 0 ? 'Too early!' : `${t} ms`));

    let bannerText = 'Wait for the pad to turn GREEN...';
    let bannerCls = '';
    if (this.phase === 'idle') bannerText = 'Waiting for host to start round...';
    if (this.phase === 'go') bannerText = this.myTime !== null ? `You tapped in ${this.myTime} ms — waiting for partner...` : 'TAP NOW!';
    if (this.phase === 'result') {
      const myValid = this.myTime !== null && this.myTime >= 0;
      const partnerValid = this.partnerTime !== null && this.partnerTime >= 0;
      if (myValid && (!partnerValid || this.myTime < this.partnerTime)) {
        bannerText = `${myName} wins! (${this.myTime} ms)`;
        bannerCls = 'win';
      } else if (partnerValid && (!myValid || this.partnerTime < this.myTime)) {
        bannerText = this.myTime === -1 ? 'Losing — False start!' : 'Losing';
        bannerCls = 'lose';
      } else {
        bannerText = 'Tie!';
      }
    }

    const padLabel = this.phase === 'go'
      ? (this.myTime !== null ? `${this.myTime} ms` : 'TAP!')
      : (this.phase === 'wait' ? 'WAIT...' : (this.phase === 'result' ? 'Done' : 'Ready'));

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill">${myName}: ${this.scores.me}</div>
          <div class="mini-score-pill">${partnerName}: ${this.scores.partner}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${bannerText}</div>
        <button type="button" id="rx-pad" class="reaction-pad ${this.phase === 'go' ? 'go' : ''} ${this.phase === 'wait' ? 'wait' : ''}" ${this.phase === 'result' || this.phase === 'idle' || this.myTime !== null ? 'disabled' : ''}>
          ${padLabel}
        </button>
        ${this.phase === 'result' ? `
          <div class="reveal-grid">
            <div class="reveal-box"><span>${myName}</span><strong>${fmt(this.myTime)}</strong></div>
            <div class="reveal-box"><span>${partnerName}</span><strong>${fmt(this.partnerTime)}</strong></div>
          </div>
          <button type="button" class="btn btn-primary" id="rx-next-btn">Next Round</button>
        ` : ''}
      </div>
    `;

    const pad = this.container.querySelector('#rx-pad');
    if (pad) pad.addEventListener('pointerdown', () => this.tapPad());

    const nextBtn = this.container.querySelector('#rx-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.round++;
        this.startRound(true);
      });
    }
  }

  handleMessage(type, payload) {
    if (type === 'rx_start') {
      this.round = payload.round;
      this.startRound(false, payload.delay);
    } else if (type === 'rx_tap' && payload.round === this.round) {
      this.partnerTime = payload.time;
      if (payload.time === -1 && this.myTime === null) {
        this.myTime = 0; // Partner false-started, you win!
        this.finish();
      } else {
        this.checkBoth();
      }
    }
  }
}
