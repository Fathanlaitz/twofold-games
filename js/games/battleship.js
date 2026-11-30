import { sound } from '../sound.js';

// Mini Battleship: 5x5 grid, place 4 ships first, then battle
const SIZE = 5;
const SHIPS = 4;

function randomShips() {
  const set = new Set();
  while (set.size < SHIPS) {
    set.add(Math.floor(Math.random() * SIZE * SIZE));
  }
  return [...set];
}

export class BattleshipGame {
  constructor(app) {
    this.app = app;
    this.container = null;
    this.statEl = null;
    this.resetState();
  }

  resetState() {
    this.phase = 'place'; // place | wait | play
    this.myShips = [];
    this.myReady = false;
    this.partnerReady = false;
    this.enemyShips = randomShips(); // used in Demo Mode
    this.myShots = Array(SIZE * SIZE).fill(0); // 0 = unknown, 1 = miss, 2 = hit
    this.enemyShots = Array(SIZE * SIZE).fill(0);
    this.turn = 1; // 1 = Host, 2 = Guest
    this.winner = 0;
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

  toggleShip(idx) {
    if (this.phase !== 'place' || this.myReady) return;
    const pos = this.myShips.indexOf(idx);
    if (pos >= 0) {
      this.myShips.splice(pos, 1);
      sound.pop();
    } else if (this.myShips.length < SHIPS) {
      this.myShips.push(idx);
      sound.pop();
    } else {
      this.app.showToast(`You can only place ${SHIPS} ships.`);
      return;
    }
    this.render();
  }

  randomizeShips() {
    if (this.phase !== 'place' || this.myReady) return;
    sound.pop();
    this.myShips = randomShips();
    this.render();
  }

  lockShips() {
    if (this.myShips.length !== SHIPS || this.myReady) return;
    sound.chime();
    this.myReady = true;
    this.app.net.send('bs_ready');

    if (this.app.net.isDemo) {
      this.partnerReady = true;
      this.phase = 'play';
    } else if (this.partnerReady) {
      this.phase = 'play';
    } else {
      this.phase = 'wait';
    }
    this.render();
  }

  fire(idx) {
    if (this.phase !== 'play' || this.winner || this.myShots[idx] !== 0) return;
    if (!this.app.net.isDemo && this.turn !== this.myPlayer()) {
      this.app.showToast("Wait for your partner's turn.");
      return;
    }

    sound.pop();
    if (this.app.net.isDemo) {
      const hit = this.enemyShips.includes(idx);
      this.myShots[idx] = hit ? 2 : 1;
      if (hit) sound.chime();
      const hits = this.myShots.filter((v) => v === 2).length;
      if (hits >= SHIPS) {
        this.winner = 1;
        this.app.recordWin(1);
        this.render();
        return;
      }
      this.turn = 2;
      this.render();
      setTimeout(() => this.demoFireBack(), 550);
    } else {
      this.app.net.send('bs_fire', { idx });
    }
  }

  demoFireBack() {
    if (!this.container || this.winner || this.phase !== 'play') return;
    const open = this.enemyShots.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
    if (open.length === 0) return;
    const pick = open[Math.floor(Math.random() * open.length)];
    const hit = this.myShips.includes(pick);
    this.enemyShots[pick] = hit ? 2 : 1;
    const enemyHits = this.enemyShots.filter((v) => v === 2).length;
    if (enemyHits >= SHIPS) {
      this.winner = 2;
      this.app.recordWin(2);
      sound.softAlert();
    } else {
      this.turn = 1;
    }
    this.render();
  }

  reset(broadcast = false) {
    sound.pop();
    this.resetState();
    if (broadcast) this.app.net.send('bs_reset');
    this.render();
  }

  render() {
    if (!this.container) return;

    // PHASE 1 & 2: PLACE SHIPS / WAITING FOR PARTNER
    if (this.phase === 'place' || this.phase === 'wait') {
      if (this.statEl) this.statEl.textContent = `${this.myShips.length}/${SHIPS} ships`;
      const banner = this.phase === 'wait'
        ? `Fleet ready! Waiting for ${this.app.state.partnerName} to place ships...`
        : `Place ${SHIPS} ships on your 5×5 grid (${this.myShips.length}/${SHIPS})`;

      this.container.innerHTML = `
        <div class="stage-center">
          <div class="status-banner" style="width:100%">${banner}</div>
          <div class="bs-grid">
            ${Array.from({ length: SIZE * SIZE }, (_, i) => {
              const hasShip = this.myShips.includes(i);
              return `
                <button type="button" class="bs-cell ${hasShip ? 'ship' : ''}" data-place="${i}" ${this.myReady ? 'disabled' : ''}>
                  ${hasShip ? '■' : ''}
                </button>
              `;
            }).join('')}
          </div>
          ${!this.myReady ? `
            <div class="waiting-actions">
              <button type="button" class="btn btn-secondary btn-sm" id="bs-rand-btn">Random</button>
              <button type="button" class="btn btn-primary btn-sm" id="bs-ready-btn" ${this.myShips.length < SHIPS ? 'disabled' : ''}>Ready</button>
            </div>
          ` : ''}
        </div>
      `;

      this.container.querySelectorAll('[data-place]').forEach((b) => {
        b.addEventListener('click', () => this.toggleShip(Number(b.dataset.place)));
      });
      const randBtn = this.container.querySelector('#bs-rand-btn');
      if (randBtn) randBtn.addEventListener('click', () => this.randomizeShips());
      const readyBtn = this.container.querySelector('#bs-ready-btn');
      if (readyBtn) readyBtn.addEventListener('click', () => this.lockShips());
      return;
    }

    // PHASE 3: BATTLE
    const myHits = this.myShots.filter((v) => v === 2).length;
    const enemyHits = this.enemyShots.filter((v) => v === 2).length;
    if (this.statEl) this.statEl.textContent = `${myHits}/${SHIPS} sunk`;

    let status = '';
    let bannerCls = '';
    if (this.winner) {
      if (this.winner === this.myPlayer()) {
        status = `${this.app.state.myName} wins! All ships sunk.`;
        bannerCls = 'win';
      } else {
        status = 'Losing';
        bannerCls = 'lose';
      }
    } else {
      const mine = this.app.net.isDemo ? this.turn === 1 : this.turn === this.myPlayer();
      status = mine ? "Your turn — fire at partner's grid" : `${this.app.state.partnerName} is firing...`;
    }

    const canFire = !this.winner && (this.app.net.isDemo ? this.turn === 1 : this.turn === this.myPlayer());

    this.container.innerHTML = `
      <div class="stage-center">
        <div class="mini-scores">
          <div class="mini-score-pill">Your hits: ${myHits}/${SHIPS}</div>
          <div class="mini-score-pill">Partner hits: ${enemyHits}/${SHIPS}</div>
        </div>
        <div class="status-banner ${bannerCls}" style="width:100%">${status}</div>
        <div class="bs-grid">
          ${this.myShots.map((state, i) => `
            <button type="button" class="bs-cell ${state === 2 ? 'hit' : state === 1 ? 'miss' : ''}" data-i="${i}" ${!canFire || state !== 0 ? 'disabled' : ''}>
              ${state === 2 ? '✕' : state === 1 ? '·' : ''}
            </button>
          `).join('')}
        </div>
        ${this.winner ? '<button type="button" class="btn btn-primary" id="bs-reset-btn">Play Again</button>' : ''}
      </div>
    `;

    this.container.querySelectorAll('[data-i]').forEach((b) => {
      b.addEventListener('click', () => this.fire(Number(b.dataset.i)));
    });
    const resetBtn = this.container.querySelector('#bs-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset(true));
  }

  handleMessage(type, payload) {
    if (type === 'bs_ready') {
      this.partnerReady = true;
      if (this.myReady) {
        this.phase = 'play';
        sound.chime();
      }
      this.render();
    } else if (type === 'bs_fire') {
      const idx = payload.idx;
      const hit = this.myShips.includes(idx);
      this.enemyShots[idx] = hit ? 2 : 1;
      const enemyHits = this.enemyShots.filter((v) => v === 2).length;
      const partnerWon = enemyHits >= SHIPS;
      const otherPlayer = this.myPlayer() === 1 ? 2 : 1;
      if (partnerWon) {
        this.winner = otherPlayer;
        this.app.recordWin(otherPlayer);
        sound.softAlert();
      } else {
        this.turn = this.myPlayer();
        sound.pop();
      }
      this.app.net.send('bs_result', { idx, hit, won: partnerWon });
      this.render();
    } else if (type === 'bs_result') {
      this.myShots[payload.idx] = payload.hit ? 2 : 1;
      if (payload.won) {
        this.winner = this.myPlayer();
        this.app.recordWin(this.myPlayer());
        sound.chime();
      } else {
        if (payload.hit) sound.chime();
        this.turn = this.myPlayer() === 1 ? 2 : 1;
      }
      this.render();
    } else if (type === 'bs_reset') {
      this.reset(false);
    }
  }
}
