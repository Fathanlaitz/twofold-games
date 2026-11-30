import { sound } from '../sound.js';

// 4x4 dots = 3x3 boxes
const N = 4;

export class DotsGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.resetState();
  }

  resetState() {
    this.hEdges = Array.from({ length: N }, () => Array(N - 1).fill(0));
    this.vEdges = Array.from({ length: N - 1 }, () => Array(N).fill(0));
    this.boxes = Array.from({ length: N - 1 }, () => Array(N - 1).fill(0));
    this.turn = 1; // 1 = Host, 2 = Guest
    this.scores = { 1: 0, 2: 0 };
    this.done = false;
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

  claimEdge(dir, r, c, remote = false) {
    if (this.done) return;
    if (!remote && !this.app.net.isDemo && this.turn !== this.myPlayer()) {
      this.app.showToast("Wait for your partner's turn.");
      return;
    }

    const grid = dir === 'h' ? this.hEdges : this.vEdges;
    if (grid[r][c] !== 0) return;

    grid[r][c] = this.turn;
    if (!remote) this.app.net.send('dots_edge', { dir, r, c });

    let scored = 0;
    for (let br = 0; br < N - 1; br++) {
      for (let bc = 0; bc < N - 1; bc++) {
        if (this.boxes[br][bc] === 0
          && this.hEdges[br][bc]
          && this.hEdges[br + 1][bc]
          && this.vEdges[br][bc]
          && this.vEdges[br][bc + 1]) {
          this.boxes[br][bc] = this.turn;
          this.scores[this.turn]++;
          scored++;
        }
      }
    }

    if (scored > 0) {
      sound.chime();
      this.app.addScore(scored);
    } else {
      sound.pop();
      this.turn = this.turn === 1 ? 2 : 1;
    }

    if (this.scores[1] + this.scores[2] === (N - 1) * (N - 1)) {
      this.done = true;
      if (this.scores[1] !== this.scores[2]) {
        this.app.recordWin(this.scores[1] > this.scores[2] ? 1 : 2);
      }
    }
    this.render();
  }

  reset(broadcast = false) {
    sound.pop();
    this.resetState();
    if (broadcast) this.app.net.send('dots_reset');
    this.render();
  }

  render() {
    if (!this.container) return;
    const p1Name = this.app.net.isHost ? this.app.state.myName : this.app.state.partnerName;
    const p2Name = this.app.net.isHost ? this.app.state.partnerName : this.app.state.myName;
    if (this.statEl) this.statEl.textContent = `${this.scores[1]} – ${this.scores[2]}`;

    let status = '';
    let bannerCls = '';
    if (this.done) {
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
      status = mine ? 'Your turn — connect two dots' : `${this.app.state.partnerName}'s turn`;
    }

    const step = 76;
    const pad = 26;
    const size = pad * 2 + step * (N - 1);

    let svg = `<svg class="dots-svg" viewBox="0 0 ${size} ${size}">`;

    // Boxes
    for (let r = 0; r < N - 1; r++) {
      for (let c = 0; c < N - 1; c++) {
        const owner = this.boxes[r][c];
        if (owner) {
          const x = pad + c * step + 10;
          const y = pad + r * step + 10;
          const fill = owner === 1 ? 'var(--p1-color)' : 'var(--p2-color)';
          svg += `<rect x="${x}" y="${y}" width="${step - 20}" height="${step - 20}" rx="6" fill="${fill}" opacity="0.16" />`;
          svg += `<text x="${pad + c * step + step / 2}" y="${pad + r * step + step / 2 + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${fill}">${owner === 1 ? p1Name[0] : p2Name[0]}</text>`;
        }
      }
    }

    // Horizontal edges
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N - 1; c++) {
        const v = this.hEdges[r][c];
        const cls = v === 1 ? 'p1' : v === 2 ? 'p2' : '';
        svg += `<line class="dots-edge ${cls}" data-dir="h" data-r="${r}" data-c="${c}" x1="${pad + c * step + 8}" y1="${pad + r * step}" x2="${pad + (c + 1) * step - 8}" y2="${pad + r * step}" />`;
      }
    }

    // Vertical edges
    for (let r = 0; r < N - 1; r++) {
      for (let c = 0; c < N; c++) {
        const v = this.vEdges[r][c];
        const cls = v === 1 ? 'p1' : v === 2 ? 'p2' : '';
        svg += `<line class="dots-edge ${cls}" data-dir="v" data-r="${r}" data-c="${c}" x1="${pad + c * step}" y1="${pad + r * step + 8}" x2="${pad + c * step}" y2="${pad + (r + 1) * step - 8}" />`;
      }
    }

    // Dots
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        svg += `<circle cx="${pad + c * step}" cy="${pad + r * step}" r="5" fill="var(--text)" />`;
      }
    }
    svg += '</svg>';

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill ${!this.done && this.turn === 1 ? 'active' : ''}">${p1Name}: ${this.scores[1]}</div>
          <div class="mini-score-pill ${!this.done && this.turn === 2 ? 'active' : ''}" style="color:var(--p2-color)">${p2Name}: ${this.scores[2]}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        ${svg}
        ${this.done ? '<button class="btn btn-primary" id="dots-reset-btn">Play Again</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('.dots-edge').forEach((line) => {
      line.addEventListener('click', () => {
        this.claimEdge(line.dataset.dir, Number(line.dataset.r), Number(line.dataset.c), false);
      });
    });
    const resetBtn = this.container.querySelector('#dots-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset(true));
  }

  handleMessage(type, payload) {
    if (type === 'dots_edge') this.claimEdge(payload.dir, payload.r, payload.c, true);
    else if (type === 'dots_reset') this.reset(false);
  }
}
