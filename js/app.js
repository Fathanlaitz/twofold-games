import { NetworkManager } from './network.js';
import { sound } from './sound.js';
import { lofi } from './lofi.js';
import { GAMES_CATALOG } from './catalog.js';
import { QuizGame } from './games/quiz.js';
import { DrawGame } from './games/draw.js?v=15';
import { TicTacToeGame } from './games/tictactoe.js';
import { Connect4Game } from './games/connect4.js';
import { MemoryGame } from './games/memory.js';
import { RPSGame } from './games/rps.js';
import { ReactionGame } from './games/reaction.js';
import { BattleshipGame } from './games/battleship.js';
import { DotsGame } from './games/dots.js';
import { MathSprintGame } from './games/mathsprint.js';

const MSG_PREFIX_TO_GAME = {
  quiz_: 'quiz',
  draw_: 'draw',
  ttt_: 'tictactoe',
  c4_: 'connect4',
  mem_: 'memory',
  rps_: 'rps',
  rx_: 'reaction',
  bs_: 'battleship',
  dots_: 'dots',
  ms_: 'mathsprint',
};

const TILE_COLORS = [
  { ink: '#4f46e5', bg: 'rgba(79, 70, 229, 0.11)', border: 'rgba(79, 70, 229, 0.22)' },
  { ink: '#d97706', bg: 'rgba(217, 119, 6, 0.11)', border: 'rgba(217, 119, 6, 0.22)' },
  { ink: '#e11d48', bg: 'rgba(225, 29, 72, 0.10)', border: 'rgba(225, 29, 72, 0.22)' },
  { ink: '#0284c7', bg: 'rgba(2, 132, 199, 0.11)', border: 'rgba(2, 132, 199, 0.22)' },
  { ink: '#059669', bg: 'rgba(5, 150, 105, 0.11)', border: 'rgba(5, 150, 105, 0.22)' },
  { ink: '#7c3aed', bg: 'rgba(124, 58, 237, 0.11)', border: 'rgba(124, 58, 237, 0.22)' },
  { ink: '#0d9488', bg: 'rgba(13, 148, 136, 0.11)', border: 'rgba(13, 148, 136, 0.22)' },
  { ink: '#db2777', bg: 'rgba(219, 39, 119, 0.10)', border: 'rgba(219, 39, 119, 0.22)' },
  { ink: '#2563eb', bg: 'rgba(37, 99, 235, 0.11)', border: 'rgba(37, 99, 235, 0.22)' },
  { ink: '#ea580c', bg: 'rgba(234, 88, 12, 0.11)', border: 'rgba(234, 88, 12, 0.22)' },
];

class TwofoldApp {
  constructor() {
    this.net = new NetworkManager();
    this.state = {
      myName: localStorage.getItem('tf_name') || 'Player 1',
      partnerName: 'Partner',
      wins: { 1: 0, 2: 0 },
      selectedGameId: null,
      activeGameId: null,
      pendingInviteOut: null,
      pendingInviteIn: null,
      chatOpen: false,
      unreadCount: 0,
      messages: [],
    };
    this.typingTimeout = null;
    this.lastTypingSent = 0;
    this.viewTransitionTimer = null;
    this.countdownTimer = null;

    this.games = {
      quiz: new QuizGame(this),
      draw: new DrawGame(this),
      tictactoe: new TicTacToeGame(this),
      connect4: new Connect4Game(this),
      memory: new MemoryGame(this),
      rps: new RPSGame(this),
      reaction: new ReactionGame(this),
      battleship: new BattleshipGame(this),
      dots: new DotsGame(this),
      mathsprint: new MathSprintGame(this),
    };

    this.initTheme();
    this.renderGamesList();
    this.bindUI();
    this.bindNetwork();
    this.checkUrlRoomParam();
  }

  initTheme() {
    const saved = localStorage.getItem('tf_theme') || 'light';
    this.applyTheme(saved);
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tf_theme', theme);
    const isDark = theme === 'dark';
    document.getElementById('icon-sun').classList.toggle('hidden', !isDark);
    document.getElementById('icon-moon').classList.toggle('hidden', isDark);
  }

  renderGamesList() {
    const grid = document.getElementById('games-grid');
    grid.innerHTML = GAMES_CATALOG.map((g, idx) => {
      const c = TILE_COLORS[idx % TILE_COLORS.length];
      return `
        <button class="game-tile" type="button" data-game="${g.id}" style="--i:${idx};--tile-ink:${c.ink};--tile-bg:${c.bg};--tile-border:${c.border}">
          <span class="game-thumb" aria-hidden="true">${g.svg}</span>
          <span class="game-tile-title">${g.title}</span>
          <span class="game-tile-arrow" aria-hidden="true">→</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.game-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.pop();
        this.openGameDetail(btn.dataset.game);
      });
    });
  }

  bindUI() {
    // Subtle fade-in/fade-out pulse on every interactive click
    document.addEventListener('click', (e) => {
      const target = e.target.closest('button, .game-tile, .choice-btn, .tab-btn');
      if (!target || target.disabled) return;
      target.classList.remove('click-fade');
      void target.offsetWidth;
      target.classList.add('click-fade');
    });

    const inputName = document.getElementById('input-name');
    inputName.value = this.state.myName;
    inputName.addEventListener('input', () => {
      const val = inputName.value.trim() || 'Player 1';
      this.state.myName = val;
      localStorage.setItem('tf_name', val);
    });

    // Theme toggle
    document.getElementById('btn-theme').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      this.applyTheme(current === 'light' ? 'dark' : 'light');
    });

    // Auto-start Lo-Fi softly on first user interaction (browser autoplay policy)
    const autoStartLofi = async (e) => {
      if (e.target.closest('#btn-music')) return;
      if (!lofi.playing && !lofi.userMuted) {
        await lofi.start();
        this.syncMusicButton();
      }
      document.removeEventListener('pointerdown', autoStartLofi);
    };
    document.addEventListener('pointerdown', autoStartLofi);

    // Music toggle
    document.getElementById('btn-music').addEventListener('click', async () => {
      const playing = await lofi.toggle();
      this.syncMusicButton();
      this.showToast(playing ? 'Music on' : 'Music off');
    });

    // SFX toggle
    document.getElementById('btn-sound').addEventListener('click', () => {
      const active = sound.toggle();
      document.getElementById('btn-sound').classList.toggle('playing', active);
      document.getElementById('icon-sound-on').classList.toggle('hidden', !active);
      document.getElementById('icon-sound-off').classList.toggle('hidden', active);
      this.showToast(active ? 'SFX on' : 'SFX off');
    });

    // Create Room
    document.getElementById('btn-create-room').addEventListener('click', async () => {
      sound.pop();
      this.saveNameFromInput();
      const btn = document.getElementById('btn-create-room');
      btn.disabled = true;
      btn.textContent = 'Creating...';
      try {
        const code = await this.net.createRoom();
        document.getElementById('waiting-code').textContent = code;
        document.getElementById('waiting-panel').classList.remove('hidden');
        document.getElementById('connection-status-text').textContent = `Room ${code}`;
        this.showToast(`Room ${code} ready. Share the link or code.`);
      } catch (err) {
        this.showToast(err.message || 'Could not create room.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create Room';
      }
    });

    document.getElementById('btn-cancel-wait').addEventListener('click', () => {
      this.net.disconnect(true);
      document.getElementById('waiting-panel').classList.add('hidden');
      document.getElementById('connection-status-text').textContent = 'Offline';
    });

    // Copy Link & Code
    document.getElementById('btn-copy-link').addEventListener('click', () => {
      this.copyText(this.net.getShareUrl(), 'Invite link copied.');
    });
    document.getElementById('btn-copy-code').addEventListener('click', () => {
      this.copyText(this.net.roomCode || '', 'Room code copied.');
    });
    document.getElementById('room-pill').addEventListener('click', () => {
      if (this.net.isDemo) return;
      this.copyText(this.net.getShareUrl(), 'Invite link copied.');
    });

    // Paste Room Code (supports both raw code and full invite URL)
    document.getElementById('btn-paste-code').addEventListener('click', async () => {
      sound.pop();
      try {
        const raw = (await navigator.clipboard.readText()).trim();
        if (!raw) {
          this.showToast('Clipboard is empty.');
          return;
        }
        let code = raw;
        try {
          const parsed = new URL(raw);
          const param = parsed.searchParams.get('room');
          if (param) code = param;
        } catch (_) {}
        code = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        if (!code) {
          this.showToast('No valid room code found in clipboard.');
          return;
        }
        const input = document.getElementById('input-room-code');
        input.value = code;
        input.focus();
        this.showToast(`Code ${code} pasted!`);
      } catch (_) {
        this.showToast('Allow clipboard access or paste with Ctrl+V.');
      }
    });

    // Join Room
    const joinAction = async () => {
      sound.pop();
      this.saveNameFromInput();
      const code = document.getElementById('input-room-code').value.trim();
      if (!code) {
        this.showToast('Enter a room code first.');
        return;
      }
      const btn = document.getElementById('btn-join-room');
      btn.disabled = true;
      btn.textContent = '...';
      try {
        await this.net.joinRoom(code);
      } catch (err) {
        this.showToast(err.message || 'Could not join room.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Join';
      }
    };

    document.getElementById('btn-join-room').addEventListener('click', joinAction);
    document.getElementById('input-room-code').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') joinAction();
    });

    // Demo Mode
    document.getElementById('btn-demo-mode').addEventListener('click', () => {
      sound.pop();
      this.saveNameFromInput();
      this.state.partnerName = 'Demo Partner';
      this.net.startDemoMode();
    });

    // Leave Room
    document.getElementById('btn-leave').addEventListener('click', () => {
      this.net.disconnect(false);
      this.resetToLobby();
    });

    // Navigation
    document.getElementById('brand-home').addEventListener('click', () => {
      if (this.net.connected) this.goToHub(true);
    });
    document.getElementById('btn-detail-back').addEventListener('click', () => {
      sound.pop();
      this.cancelOutgoingInvite(true);
      this.showView('hub');
    });
    document.getElementById('btn-detail-play').addEventListener('click', () => {
      if (!this.state.selectedGameId) return;
      sound.pop();
      if (this.net.isDemo) {
        this.launchGame(this.state.selectedGameId, false);
        return;
      }
      if (this.state.pendingInviteOut === this.state.selectedGameId) {
        this.cancelOutgoingInvite(true);
        return;
      }
      this.sendGameInvite(this.state.selectedGameId);
    });
    document.getElementById('btn-game-back').addEventListener('click', () => {
      sound.pop();
      this.goToHub(true);
    });

    // Incoming Invite Accept (✓) & Decline (✕)
    document.getElementById('btn-invite-accept').addEventListener('click', () => {
      const gameId = this.state.pendingInviteIn;
      if (!gameId) return;
      sound.chime();
      this.hideIncomingInvite();
      this.net.send('game_invite_accept', { gameId });
      this.launchGame(gameId, false);
    });
    document.getElementById('btn-invite-decline').addEventListener('click', () => {
      const gameId = this.state.pendingInviteIn;
      if (!gameId) return;
      sound.pop();
      this.hideIncomingInvite();
      this.net.send('game_invite_decline', { gameId });
    });

    // Floating DM Chat Widget
    document.getElementById('chat-fab').addEventListener('click', () => {
      sound.pop();
      this.toggleChat(!this.state.chatOpen);
    });
    document.getElementById('btn-chat-close').addEventListener('click', () => {
      sound.pop();
      this.toggleChat(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state.chatOpen) this.toggleChat(false);
    });

    const chatInput = document.getElementById('chat-input');
    chatInput.addEventListener('input', () => {
      const now = Date.now();
      if (!this.net.isDemo && now - this.lastTypingSent > 1200) {
        this.lastTypingSent = now;
        this.net.send('chat_typing');
      }
    });

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = '';
      sound.pop();
      this.appendChatMessage('me', text);
      this.net.send('chat_msg', { text });

      if (this.net.isDemo) {
        this.showPartnerTyping();
        const replies = ['Got it!', 'Haha nice one.', 'Ready for the next round?', 'You are doing great!'];
        setTimeout(() => {
          this.hidePartnerTyping();
          this.appendChatMessage('them', replies[Math.floor(Math.random() * replies.length)]);
        }, 900);
      }
    });
  }

  toggleChat(open) {
    this.state.chatOpen = open;
    const panel = document.getElementById('chat-panel');
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', String(!open));
    document.querySelector('.fab-icon-chat').classList.toggle('hidden', open);
    document.querySelector('.fab-icon-close').classList.toggle('hidden', !open);

    if (open) {
      this.state.unreadCount = 0;
      this.updateChatBadge();
      const input = document.getElementById('chat-input');
      setTimeout(() => input.focus(), 180);
      this.scrollChatToBottom();
    }
  }

  appendChatMessage(sender, text) {
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.state.messages.push({ sender, text, time });

    const container = document.getElementById('chat-messages');
    const empty = container.querySelector('.chat-empty');
    if (empty) empty.remove();

    const row = document.createElement('div');
    row.className = `chat-msg ${sender}`;

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = text;

    const stamp = document.createElement('span');
    stamp.className = 'chat-time';
    stamp.textContent = time;

    row.appendChild(bubble);
    row.appendChild(stamp);
    container.appendChild(row);
    this.scrollChatToBottom();

    if (sender === 'them' && !this.state.chatOpen) {
      this.state.unreadCount++;
      this.updateChatBadge();
      sound.pop();
    }
  }

  updateChatBadge() {
    const badge = document.getElementById('chat-badge');
    if (this.state.unreadCount > 0) {
      badge.textContent = this.state.unreadCount > 9 ? '9+' : String(this.state.unreadCount);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  showPartnerTyping() {
    const el = document.getElementById('chat-typing');
    document.getElementById('chat-typing-text').textContent = `${this.state.partnerName} is typing...`;
    el.classList.remove('hidden');
    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => this.hidePartnerTyping(), 2500);
  }

  hidePartnerTyping() {
    clearTimeout(this.typingTimeout);
    document.getElementById('chat-typing').classList.add('hidden');
  }

  scrollChatToBottom() {
    const container = document.getElementById('chat-messages');
    container.scrollTop = container.scrollHeight;
  }

  bindNetwork() {
    this.net.on('connected', ({ isDemo, roomCode }) => {
      document.getElementById('waiting-panel').classList.add('hidden');
      document.getElementById('room-pill').classList.remove('hidden');
      document.getElementById('btn-leave').classList.remove('hidden');
      document.getElementById('chat-widget').classList.remove('hidden');
      document.getElementById('room-code-display').textContent = isDemo ? 'DEMO' : roomCode;
      document.getElementById('connection-status-text').textContent = isDemo ? 'Demo Mode' : 'Connected';

      if (!isDemo) {
        sound.chime();
        this.net.send('hello', { name: this.state.myName });
        this.showToast('Connected.');
      }
      this.updateProfileUI();
      this.showView('hub');
    });

    this.net.on('disconnected', () => {
      this.showToast('Disconnected from partner.');
      this.resetToLobby();
    });

    this.net.on('message', ({ type, payload }) => {
      if (type === 'hello') {
        this.state.partnerName = payload.name || 'Partner';
        this.updateProfileUI();
        this.showToast(`${this.state.partnerName} joined.`);
      } else if (type === 'game_invite') {
        this.showIncomingInvite(payload.gameId);
      } else if (type === 'game_invite_accept') {
        this.state.pendingInviteOut = null;
        this.updateDetailPlayButton();
        this.launchGame(payload.gameId, false);
      } else if (type === 'game_invite_decline') {
        this.state.pendingInviteOut = null;
        this.updateDetailPlayButton();
        sound.softAlert();
        this.showToast(`${this.state.partnerName} declined the game invite.`);
      } else if (type === 'game_invite_cancel') {
        this.hideIncomingInvite();
      } else if (type === 'launch_game') {
        this.launchGame(payload.gameId, false);
      } else if (type === 'go_hub') {
        this.goToHub(false);
      } else if (type === 'chat_msg') {
        this.hidePartnerTyping();
        this.appendChatMessage('them', payload.text);
      } else if (type === 'chat_typing') {
        this.showPartnerTyping();
      } else {
        for (const [prefix, gameId] of Object.entries(MSG_PREFIX_TO_GAME)) {
          if (type.startsWith(prefix)) {
            this.games[gameId].handleMessage(type, payload);
            break;
          }
        }
      }
    });
  }

  checkUrlRoomParam() {
    const room = new URLSearchParams(window.location.search).get('room');
    if (room) {
      document.getElementById('input-room-code').value = room.toUpperCase();
      this.showToast(`Room ${room.toUpperCase()} detected. Click Join.`);
    }
  }

  saveNameFromInput() {
    const val = document.getElementById('input-name').value.trim() || 'Player 1';
    this.state.myName = val;
    localStorage.setItem('tf_name', val);
  }

  updateProfileUI() {
    const p1Name = this.net.isHost ? this.state.myName : this.state.partnerName;
    let p2Name = this.net.isHost ? this.state.partnerName : this.state.myName;
    if (p2Name === p1Name && p1Name === 'Player 1') {
      p2Name = 'Player 2';
    }
    document.getElementById('hub-p1-name').textContent = p1Name;
    document.getElementById('hub-p2-name').textContent = p2Name;
    document.getElementById('hub-p1-wins').textContent = String(this.state.wins[1]);
    document.getElementById('hub-p2-wins').textContent = String(this.state.wins[2]);

    const myPlayer = this.net.isHost ? 1 : 2;
    const otherPlayer = myPlayer === 1 ? 2 : 1;
    const myWins = this.state.wins[myPlayer];
    const otherWins = this.state.wins[otherPlayer];
    const statusEl = document.getElementById('hub-win-status');
    if (statusEl) {
      statusEl.classList.remove('win', 'lose', 'tied');
      if (myWins > otherWins) {
        statusEl.textContent = 'Winning';
        statusEl.classList.add('win');
      } else if (myWins < otherWins) {
        statusEl.textContent = 'Losing';
        statusEl.classList.add('lose');
      } else {
        statusEl.textContent = 'Tied';
        statusEl.classList.add('tied');
      }
    }

    document.getElementById('chat-peer-name').textContent = this.state.partnerName;
    document.getElementById('chat-avatar').textContent = (this.state.partnerName || 'P')[0];
    document.getElementById('chat-peer-status').textContent = this.net.isDemo ? 'Demo chat' : 'Active now';
  }

  recordWin(playerNum) {
    if (playerNum !== 1 && playerNum !== 2) return;
    this.state.wins[playerNum]++;
    this.updateProfileUI();

    const myPlayer = this.net.isHost ? 1 : 2;
    if (playerNum === myPlayer) {
      this.triggerWinFX();
    } else {
      this.triggerLoseFX();
    }
  }

  triggerWinFX() {
    sound.winFanfare();
    const layer = document.getElementById('fx-layer');
    layer.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = 'fx-banner win';
    banner.textContent = 'YOU WIN!';
    layer.appendChild(banner);

    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#e11d48', '#0ea5e9', '#8b5cf6'];
    for (let i = 0; i < 48; i++) {
      const p = document.createElement('div');
      p.className = `fx-confetti ${i % 3 === 0 ? 'circle' : ''}`;
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = `${Math.random() * 0.35}s`;
      p.style.setProperty('--dur', `${1.4 + Math.random() * 1.1}s`);
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
      p.style.setProperty('--rot', `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 420)}deg`);
      layer.appendChild(p);
    }

    setTimeout(() => { layer.innerHTML = ''; }, 2600);
  }

  triggerLoseFX() {
    sound.loseFanfare();
    const layer = document.getElementById('fx-layer');
    layer.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = 'fx-banner lose';
    banner.textContent = 'LOSING';
    layer.appendChild(banner);

    for (let i = 0; i < 28; i++) {
      const d = document.createElement('div');
      d.className = 'fx-drop';
      d.style.left = `${Math.random() * 100}%`;
      d.style.animationDelay = `${Math.random() * 0.45}s`;
      d.style.setProperty('--dur', `${0.9 + Math.random() * 0.7}s`);
      layer.appendChild(d);
    }

    const mount = document.getElementById('game-mount');
    if (mount) {
      mount.classList.remove('stage-shake');
      void mount.offsetWidth;
      mount.classList.add('stage-shake');
    }

    setTimeout(() => { layer.innerHTML = ''; }, 2100);
  }

  addScore() {
    // Cooperative games call this; competitive wins use recordWin(1 | 2).
  }

  syncMusicButton() {
    const btn = document.getElementById('btn-music');
    const txt = document.getElementById('music-pill-text');
    btn.classList.toggle('playing', lofi.playing);
    btn.title = lofi.playing ? 'Mute Music' : 'Play Music';
    txt.textContent = 'Music';
  }

  showView(name) {
    const target = document.getElementById(`view-${name}`);
    if (!target) return;

    clearTimeout(this.viewTransitionTimer);
    const current = document.querySelector('.view.active');

    if (current && current !== target) {
      current.classList.remove('active');
      current.classList.add('leaving');
      this.viewTransitionTimer = setTimeout(() => {
        current.classList.remove('leaving');
        document.querySelectorAll('.view').forEach((v) => v.classList.remove('active', 'leaving'));
        target.classList.add('active');
      }, 300);
    } else {
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active', 'leaving'));
      target.classList.add('active');
    }
  }

  openGameDetail(gameId) {
    const idx = GAMES_CATALOG.findIndex((g) => g.id === gameId);
    const meta = GAMES_CATALOG[idx];
    if (!meta) return;
    const c = TILE_COLORS[idx % TILE_COLORS.length];
    this.state.selectedGameId = gameId;
    const art = document.getElementById('detail-art');
    art.innerHTML = meta.svg;
    art.style.color = c.ink;
    art.style.background = c.bg;
    art.style.borderColor = c.border;
    document.getElementById('detail-title').textContent = meta.title;
    document.getElementById('detail-meta').textContent = meta.meta;
    document.getElementById('detail-desc').textContent = meta.description;
    document.getElementById('detail-howto').textContent = meta.howto;
    this.updateDetailPlayButton();
    this.showView('detail');
  }

  sendGameInvite(gameId) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    this.state.pendingInviteOut = gameId;
    this.updateDetailPlayButton();
    this.net.send('game_invite', { gameId });
    this.showToast(`Waiting for ${this.state.partnerName} to accept ${meta.title}...`);
  }

  cancelOutgoingInvite(broadcast = false) {
    if (!this.state.pendingInviteOut) return;
    this.state.pendingInviteOut = null;
    this.updateDetailPlayButton();
    if (broadcast) this.net.send('game_invite_cancel');
  }

  updateDetailPlayButton() {
    const btn = document.getElementById('btn-detail-play');
    if (!btn) return;
    const waiting = Boolean(this.state.pendingInviteOut && this.state.pendingInviteOut === this.state.selectedGameId);
    if (waiting) {
      btn.textContent = `Waiting for ${this.state.partnerName}... (Cancel)`;
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    } else {
      btn.textContent = 'Start Game';
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn-primary');
    }
  }

  showIncomingInvite(gameId) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    this.state.pendingInviteIn = gameId;
    sound.heart();
    document.getElementById('invite-art').innerHTML = meta.svg;
    document.getElementById('invite-title').textContent = `${this.state.partnerName} wants to play`;
    document.getElementById('invite-sub').textContent = meta.title;
    document.getElementById('invite-notif').classList.remove('hidden');
  }

  hideIncomingInvite() {
    this.state.pendingInviteIn = null;
    document.getElementById('invite-notif').classList.add('hidden');
  }

  runCountdown(gameTitle, onComplete) {
    const overlay = document.getElementById('countdown-overlay');
    const numEl = document.getElementById('countdown-number');
    const labelEl = document.getElementById('countdown-label');
    clearInterval(this.countdownTimer);

    const steps = ['3', '2', '1', 'GO!'];
    let i = 0;

    labelEl.textContent = gameTitle;
    overlay.classList.remove('hidden');

    const showStep = () => {
      numEl.textContent = steps[i];
      numEl.style.animation = 'none';
      void numEl.offsetWidth;
      numEl.style.animation = '';

      if (steps[i] === 'GO!') {
        sound.chime();
      } else {
        sound.pop();
      }

      i++;
      if (i >= steps.length) {
        clearInterval(this.countdownTimer);
        this.countdownTimer = setTimeout(() => {
          overlay.classList.add('hidden');
          onComplete();
        }, 520);
      }
    };

    showStep();
    this.countdownTimer = setInterval(showStep, 720);
  }

  launchGame(gameId, broadcast = false) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    const game = this.games[gameId];
    if (!meta || !game) return;

    this.unmountActiveGame();
    if (broadcast) this.net.send('launch_game', { gameId });

    this.runCountdown(meta.title, () => {
      this.state.activeGameId = gameId;
      document.getElementById('active-game-icon').innerHTML = meta.svg;
      document.getElementById('active-game-title').textContent = meta.title;
      const statEl = document.getElementById('active-game-stat');
      statEl.textContent = '';

      const mountEl = document.getElementById('game-mount');
      mountEl.innerHTML = '';

      this.showView('game');
      game.mount(mountEl, statEl);
    });
  }

  unmountActiveGame() {
    if (this.state.activeGameId && this.games[this.state.activeGameId]) {
      this.games[this.state.activeGameId].unmount();
    }
    this.state.activeGameId = null;
  }

  goToHub(broadcast = false) {
    this.unmountActiveGame();
    this.updateProfileUI();
    this.showView('hub');
    if (broadcast) this.net.send('go_hub');
  }

  resetToLobby() {
    this.unmountActiveGame();
    this.toggleChat(false);
    this.cancelOutgoingInvite(false);
    this.hideIncomingInvite();
    this.state.wins = { 1: 0, 2: 0 };
    this.state.unreadCount = 0;
    this.state.messages = [];
    this.updateChatBadge();
    document.getElementById('chat-messages').innerHTML = '<div class="chat-empty">No messages yet. Say hi.</div>';
    document.getElementById('room-pill').classList.add('hidden');
    document.getElementById('btn-leave').classList.add('hidden');
    document.getElementById('chat-widget').classList.add('hidden');
    document.getElementById('waiting-panel').classList.add('hidden');
    document.getElementById('connection-status-text').textContent = 'Offline';
    this.showView('lobby');
  }

  showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      toast.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
      setTimeout(() => toast.remove(), 230);
    }, 2600);
  }

  copyText(text, successMsg) {
    if (!text) return;
    navigator.clipboard.writeText(text)
      .then(() => this.showToast(successMsg))
      .catch(() => this.showToast(`Copy: ${text}`));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.twofold = new TwofoldApp();
});
