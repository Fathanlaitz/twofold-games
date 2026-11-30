import { sound } from '../sound.js';

const ROWS = 6;
const COLS = 7;

export class Connect4Game {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.grid = this.emptyGrid();
    this.turn = 1; // 1 = Host, 2 = Guest
    this.winner = 0;
    this.winCells = [];
    this.scores = { 1: 0, 2: 0 };
  }

  emptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    this.render();
  }

  unmount() {
    this.container = null;
  }

  myPlayer() {
    return this.app.net.isHost ? 1 : 2;
  }

  reset(broadcast = false) {
    sound.pop();
    this.grid = this.emptyGrid();
    this.turn = 1;
    this.winner = 0;
    this.winCells = [];
    if (broadcast) this.app.net.send('c4_reset');
    this.render();
  }

  drop(col, remote = false) {
    if (this.winner) return;
    if (!remote && !this.app.net.isDemo && this.turn !== this.myPlayer()) {
      this.app.showToast("Wait for your partner's turn.");
      return;
    }

    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (this.grid[r][col] === 0) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return;

    sound.pop();
    this.grid[targetRow][col] = this.turn;
    if (!remote) this.app.net.send('c4_move', { col });

    const line = this.findWin(targetRow, col, this.turn);
    if (line) {
      this.winner = this.turn;
      this.winCells = line;
      this.scores[this.turn]++;
      this.app.recordWin(this.turn);
      sound.chime();
    } else if (this.grid[0].every((v) => v !== 0)) {
      this.winner = -1;
      sound.softAlert();
    } else {
      this.turn = this.turn === 1 ? 2 : 1;
    }
    this.render();
  }

  findWin(r, c, p) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (const [dr, dc] of dirs) {
      const cells = [[r, c]];
      for (const s of [1, -1]) {
        let nr = r + dr * s;
        let nc = c + dc * s;
        while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && this.grid[nr][nc] === p) {
          cells.push([nr, nc]);
          nr += dr * s;
          nc += dc * s;
        }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }

  render() {
    if (!this.container) return;
    const p1Name = this.app.net.isHost ? this.app.state.myName : this.app.state.partnerName;
    const p2Name = this.app.net.isHost ? this.app.state.partnerName : this.app.state.myName;
    if (this.statEl) this.statEl.textContent = `${this.scores[1]} – ${this.scores[2]}`;

    let status = '';
    let bannerCls = '';
    if (this.winner === -1) status = 'Board full — Draw';
    else if (this.winner) {
      if (this.winner === this.myPlayer()) {
        status = `${this.winner === 1 ? p1Name : p2Name} wins!`;
        bannerCls = 'win';
      } else {
        status = 'Losing';
        bannerCls = 'lose';
      }
    } else {
      const mine = this.app.net.isDemo || this.turn === this.myPlayer();
      status = mine ? 'Your turn — tap a column' : `${this.app.state.partnerName}'s turn`;
    }

    const isWin = (r, c) => this.winCells.some(([wr, wc]) => wr === r && wc === c);
    let cellsHtml = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = this.grid[r][c];
        cellsHtml += `<button class="c4-cell ${v === 1 ? 'p1' : v === 2 ? 'p2' : ''} ${isWin(r, c) ? 'win' : ''}" data-col="${c}" ${this.winner ? 'disabled' : ''}></button>`;
      }
    }

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill ${!this.winner && this.turn === 1 ? 'active' : ''}">● ${p1Name}: ${this.scores[1]}</div>
          <div class="mini-score-pill ${!this.winner && this.turn === 2 ? 'active' : ''}" style="color:var(--p2-color)">● ${p2Name}: ${this.scores[2]}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        <div class="c4-board">${cellsHtml}</div>
        ${this.winner ? '<button class="btn btn-primary" id="c4-reset-btn">Play Again</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-col]').forEach((b) => {
      b.addEventListener('click', () => this.drop(Number(b.dataset.col), false));
    });
    const resetBtn = this.container.querySelector('#c4-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset(true));
  }

  handleMessage(type, payload) {
    if (type === 'c4_move') this.drop(payload.col, true);
    else if (type === 'c4_reset') this.reset(false);
  }
}
