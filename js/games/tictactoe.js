import { sound } from '../sound.js';

const WINS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export class TicTacToeGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.board = Array(9).fill(null);
    this.turn = 'X';
    this.gameOver = false;
    this.winLine = null;
    this.scores = { X: 0, O: 0 };
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    this.render();
  }

  unmount() {
    this.container = null;
  }

  mySym() {
    return this.app.net.isHost ? 'X' : 'O';
  }

  reset(broadcast = false) {
    sound.pop();
    this.board = Array(9).fill(null);
    this.turn = 'X';
    this.gameOver = false;
    this.winLine = null;
    if (broadcast) this.app.net.send('ttt_reset');
    this.render();
  }

  play(idx, remote = false) {
    if (this.gameOver || this.board[idx] !== null) return;
    if (!remote && !this.app.net.isDemo && this.turn !== this.mySym()) {
      this.app.showToast("Wait for your partner's turn.");
      return;
    }

    const sym = this.turn;
    sound.pop();
    this.board[idx] = sym;
    if (!remote) this.app.net.send('ttt_move', { idx });

    const win = WINS.find(([a, b, c]) => this.board[a] && this.board[a] === this.board[b] && this.board[a] === this.board[c]);
    if (win) {
      this.gameOver = true;
      this.winLine = win;
      this.scores[sym]++;
      this.app.recordWin(sym === 'X' ? 1 : 2);
      sound.chime();
    } else if (this.board.every(Boolean)) {
      this.gameOver = true;
      sound.softAlert();
    } else {
      this.turn = sym === 'X' ? 'O' : 'X';
    }
    this.render();
  }

  render() {
    if (!this.container) return;
    const xName = this.app.net.isHost ? this.app.state.myName : this.app.state.partnerName;
    const oName = this.app.net.isHost ? this.app.state.partnerName : this.app.state.myName;
    if (this.statEl) this.statEl.textContent = `${this.scores.X} – ${this.scores.O}`;

    let status = '';
    let bannerCls = '';
    if (this.gameOver) {
      if (this.winLine) {
        const w = this.board[this.winLine[0]];
        if (w === this.mySym()) {
          status = `${w === 'X' ? xName : oName} wins!`;
          bannerCls = 'win';
        } else {
          status = 'Losing';
          bannerCls = 'lose';
        }
      } else {
        status = 'Draw';
      }
    } else {
      const mine = this.app.net.isDemo || this.turn === this.mySym();
      status = mine ? `Your turn (${this.turn})` : `${this.app.state.partnerName}'s turn (${this.turn})`;
    }

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill ${!this.gameOver && this.turn === 'X' ? 'active' : ''}">X · ${xName}: ${this.scores.X}</div>
          <div class="mini-score-pill ${!this.gameOver && this.turn === 'O' ? 'active' : ''}">O · ${oName}: ${this.scores.O}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        <div class="ttt-board">
          ${this.board.map((cell, i) => `
            <button class="ttt-cell ${cell === 'O' ? 'p2' : ''} ${this.winLine?.includes(i) ? 'win' : ''}"
              data-i="${i}" ${this.gameOver || cell ? 'disabled' : ''}>${cell || ''}</button>
          `).join('')}
        </div>
        ${this.gameOver ? '<button class="btn btn-primary" id="ttt-reset-btn">Play Again</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-i]').forEach((b) => {
      b.addEventListener('click', () => this.play(Number(b.dataset.i), false));
    });
    const resetBtn = this.container.querySelector('#ttt-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset(true));
  }

  handleMessage(type, payload) {
    if (type === 'ttt_move') this.play(payload.idx, true);
    else if (type === 'ttt_reset') this.reset(false);
  }
}
