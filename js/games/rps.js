import { sound } from '../sound.js';

const MOVES = [
  { id: 'rock', label: 'Rock' },
  { id: 'paper', label: 'Paper' },
  { id: 'scissors', label: 'Scissors' },
];

function beats(a, b) {
  if (a === 'none' && b === 'none') return false;
  if (a !== 'none' && b === 'none') return true;
  if (a === 'none' && b !== 'none') return false;
  return (a === 'rock' && b === 'scissors')
    || (a === 'paper' && b === 'rock')
    || (a === 'scissors' && b === 'paper');
}

export class RPSGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.round = 1;
    this.myMove = null;
    this.partnerMove = null;
    this.myScore = 0;
    this.partnerScore = 0;
    this.timeLeft = 5;
    this.timerId = null;
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    this.startRoundTimer();
    this.render();
  }

  unmount() {
    this.stopTimer();
    this.container = null;
  }

  startRoundTimer() {
    this.stopTimer();
    this.timeLeft = 5;
    this.updateStat();
    this.timerId = setInterval(() => {
      this.timeLeft--;
      this.updateStat();
      if (this.timeLeft <= 0) {
        this.stopTimer();
        if (!this.myMove) {
          this.pick('none');
        }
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
    const revealed = Boolean(this.myMove && this.partnerMove);
    this.statEl.textContent = revealed ? `Round ${this.round}` : `${this.timeLeft}s`;
  }

  pick(move) {
    if (this.myMove) return;
    if (move !== 'none') sound.pop();
    this.myMove = move;
    this.app.net.send('rps_move', { round: this.round, move });

    if (this.app.net.isDemo) {
      this.render();
      setTimeout(() => {
        if (this.container && this.myMove && !this.partnerMove) {
          this.partnerMove = MOVES[Math.floor(Math.random() * 3)].id;
          this.resolve();
        }
      }, 350);
      return;
    }
    this.resolve();
  }

  resolve() {
    if (this.myMove && this.partnerMove) {
      this.stopTimer();
      const myPlayer = this.app.net.isHost ? 1 : 2;
      const otherPlayer = myPlayer === 1 ? 2 : 1;
      if (beats(this.myMove, this.partnerMove)) {
        this.myScore++;
        this.app.recordWin(myPlayer);
        sound.chime();
      } else if (beats(this.partnerMove, this.myMove)) {
        this.partnerScore++;
        this.app.recordWin(otherPlayer);
        sound.softAlert();
      } else {
        sound.pop();
      }
    }
    this.render();
  }

  nextRound(broadcast = false) {
    sound.pop();
    this.round++;
    this.myMove = null;
    this.partnerMove = null;
    if (broadcast) this.app.net.send('rps_next', { round: this.round });
    this.startRoundTimer();
    this.render();
  }

  render() {
    if (!this.container) return;
    this.updateStat();

    const myName = this.app.state.myName;
    const partnerName = this.app.state.partnerName;
    const revealed = Boolean(this.myMove && this.partnerMove);

    let outcome = `Pick before time runs out (${this.timeLeft}s)`;
    let winClass = '';
    if (this.myMove && !this.partnerMove) outcome = `Locked in. Waiting for ${partnerName}...`;
    if (!this.myMove && this.partnerMove) outcome = `${partnerName} is ready! Pick fast (${this.timeLeft}s)`;
    if (revealed) {
      if (this.myMove === this.partnerMove) outcome = 'Draw!';
      else if (beats(this.myMove, this.partnerMove)) { outcome = `${myName} wins the round!`; winClass = 'win'; }
      else { outcome = this.myMove === 'none' ? 'Losing — Time is up!' : 'Losing'; winClass = 'lose'; }
    }

    const label = (id) => (id === 'none' ? 'No pick' : (MOVES.find((m) => m.id === id)?.label || '-'));

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill">${myName}: ${this.myScore}</div>
          <div class="mini-score-pill">${partnerName}: ${this.partnerScore}</div>
        </div>
        <div class="status-banner ${winClass}" style="width:100%">${outcome}</div>
        <div class="choice-grid cols-3">
          ${MOVES.map((m) => `
            <button class="choice-btn ${this.myMove === m.id ? 'selected' : ''}" data-m="${m.id}" ${this.myMove ? 'disabled' : ''}>
              ${m.label}
            </button>
          `).join('')}
        </div>
        ${revealed ? `
          <div class="reveal-grid">
            <div class="reveal-box"><span>${myName}</span><strong>${label(this.myMove)}</strong></div>
            <div class="reveal-box"><span>${partnerName}</span><strong>${label(this.partnerMove)}</strong></div>
          </div>
          <button class="btn btn-primary" id="rps-next-btn">Next Round</button>
        ` : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-m]').forEach((b) => {
      b.addEventListener('click', () => this.pick(b.dataset.m));
    });
    const nextBtn = this.container.querySelector('#rps-next-btn');
    if (nextBtn) nextBtn.addEventListener('click', () => this.nextRound(true));
  }

  handleMessage(type, payload) {
    if (type === 'rps_move' && payload.round === this.round) {
      this.partnerMove = payload.move;
      this.resolve();
    } else if (type === 'rps_next') {
      this.round = payload.round;
      this.myMove = null;
      this.partnerMove = null;
      this.startRoundTimer();
      this.render();
    }
  }
}
