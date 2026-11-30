import { sound } from '../sound.js';

const SYMBOLS = ['▲', '●', '■', '◆', '✦', '✚', '◐', '⬟'];

function createDeck() {
  const arr = [...SYMBOLS, ...SYMBOLS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class MemoryGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.deck = [];
    this.matched = new Set();
    this.flipped = [];
    this.turn = 1; // 1 = Host, 2 = Guest
    this.scores = { 1: 0, 2: 0 };
    this.locked = false;
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    if (this.deck.length === 0) {
      if (this.app.net.isHost || this.app.net.isDemo) {
        this.newGame(true);
      } else {
        this.render();
      }
    } else {
      this.render();
    }
  }

  unmount() {
    this.container = null;
  }

  myPlayer() {
    return this.app.net.isHost ? 1 : 2;
  }

  newGame(broadcast = false, deckOverride = null) {
    this.deck = deckOverride || createDeck();
    this.matched = new Set();
    this.flipped = [];
    this.turn = 1;
    this.scores = { 1: 0, 2: 0 };
    this.locked = false;
    if (broadcast) this.app.net.send('mem_init', { deck: this.deck });
    this.render();
  }

  flip(idx, remote = false) {
    if (this.locked || this.matched.has(idx) || this.flipped.includes(idx)) return;
    if (!remote && !this.app.net.isDemo && this.turn !== this.myPlayer()) {
      this.app.showToast("Wait for your partner's turn.");
      return;
    }

    sound.pop();
    this.flipped.push(idx);
    if (!remote) this.app.net.send('mem_flip', { idx });
    this.render();

    if (this.flipped.length === 2) {
      this.locked = true;
      const [a, b] = this.flipped;
      if (this.deck[a] === this.deck[b]) {
        setTimeout(() => {
          this.matched.add(a);
          this.matched.add(b);
          this.scores[this.turn]++;
          sound.chime();
          this.flipped = [];
          this.locked = false;
          if (this.matched.size === this.deck.length && this.scores[1] !== this.scores[2]) {
            this.app.recordWin(this.scores[1] > this.scores[2] ? 1 : 2);
          }
          this.render();
        }, 380);
      } else {
        setTimeout(() => {
          this.flipped = [];
          this.turn = this.turn === 1 ? 2 : 1;
          this.locked = false;
          this.render();
        }, 720);
      }
    }
  }

  render() {
    if (!this.container) return;
    if (this.deck.length === 0) {
      this.container.innerHTML = `<div class="stage-center"><p class="muted">Syncing deck...</p></div>`;
      return;
    }

    const p1Name = this.app.net.isHost ? this.app.state.myName : this.app.state.partnerName;
    const p2Name = this.app.net.isHost ? this.app.state.partnerName : this.app.state.myName;
    if (this.statEl) this.statEl.textContent = `${this.matched.size / 2}/8 pairs`;

    const done = this.matched.size === this.deck.length;
    let status = '';
    let bannerCls = '';
    if (done) {
      if (this.scores[1] === this.scores[2]) {
        status = 'Tie game!';
      } else {
        const winnerNum = this.scores[1] > this.scores[2] ? 1 : 2;
        if (winnerNum === this.myPlayer()) {
          status = `${winnerNum === 1 ? p1Name : p2Name} wins!`;
          bannerCls = 'win';
        } else {
          status = 'Losing';
          bannerCls = 'lose';
        }
      }
    } else {
      const mine = this.app.net.isDemo || this.turn === this.myPlayer();
      status = mine ? 'Your turn — flip two cards' : `${this.app.state.partnerName}'s turn`;
    }

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill ${!done && this.turn === 1 ? 'active' : ''}">${p1Name}: ${this.scores[1]}</div>
          <div class="mini-score-pill ${!done && this.turn === 2 ? 'active' : ''}">${p2Name}: ${this.scores[2]}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        <div class="mem-grid">
          ${this.deck.map((sym, i) => {
            const isMatched = this.matched.has(i);
            const isOpen = isMatched || this.flipped.includes(i);
            return `<button class="mem-card ${isOpen ? 'open' : ''} ${isMatched ? 'matched' : ''}" data-i="${i}" ${isOpen ? 'disabled' : ''}>${isOpen ? sym : ''}</button>`;
          }).join('')}
        </div>
        ${done ? '<button class="btn btn-primary" id="mem-reset-btn">New Board</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-i]').forEach((b) => {
      b.addEventListener('click', () => this.flip(Number(b.dataset.i), false));
    });
    const resetBtn = this.container.querySelector('#mem-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.newGame(true));
  }

  handleMessage(type, payload) {
    if (type === 'mem_init') this.newGame(false, payload.deck);
    else if (type === 'mem_flip') this.flip(payload.idx, true);
  }
}
