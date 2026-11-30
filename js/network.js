// PeerJS Zero-Backend Multiplayer Manager for 2-Player LDR Rooms
// Uses a deterministic prefix so short 6-character room codes don't collide on public PeerJS server.

const PEER_PREFIX = 'ourspace-ldr-v1-';

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class NetworkManager {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.roomCode = null;
    this.isHost = false;
    this.isDemo = false;
    this.connected = false;
    this.listeners = {};
  }

  on(event, handler) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(handler);
  }

  emit(event, payload) {
    (this.listeners[event] || []).forEach((fn) => fn(payload));
  }

  getShareUrl() {
    if (!this.roomCode) return window.location.href;
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomCode);
    return url.toString();
  }

  startDemoMode() {
    this.disconnect(true);
    this.isDemo = true;
    this.isHost = true;
    this.connected = true;
    this.roomCode = 'DEMO';
    this.emit('connected', { isHost: true, isDemo: true, roomCode: 'DEMO' });
  }

  createRoom() {
    return new Promise((resolve, reject) => {
      if (typeof window.Peer === 'undefined') {
        reject(new Error('PeerJS failed to load. Please check your internet connection.'));
        return;
      }

      this.disconnect(true);
      this.isDemo = false;
      this.isHost = true;
      this.roomCode = generateRoomCode();
      const peerId = PEER_PREFIX + this.roomCode;

      const peer = new window.Peer(peerId, { debug: 0 });
      this.peer = peer;

      peer.on('open', () => {
        resolve(this.roomCode);
      });

      peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          conn.close();
          return;
        }
        this.setupConnection(conn);
      });

      peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
          this.createRoom().then(resolve).catch(reject);
        } else {
          this.emit('error', err);
          reject(err);
        }
      });
    });
  }

  joinRoom(rawCode) {
    return new Promise((resolve, reject) => {
      if (typeof window.Peer === 'undefined') {
        reject(new Error('PeerJS failed to load. Please check your internet connection.'));
        return;
      }

      const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode.length < 4) {
        reject(new Error('Invalid room code.'));
        return;
      }

      this.disconnect(true);
      this.isDemo = false;
      this.isHost = false;
      this.roomCode = cleanCode;

      const peer = new window.Peer(undefined, { debug: 0 });
      this.peer = peer;

      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect(true);
          reject(new Error('Room not found or your partner has not opened it yet.'));
        }
      }, 10000);

      peer.on('open', () => {
        const conn = peer.connect(PEER_PREFIX + cleanCode, { reliable: true });
        this.setupConnection(conn, () => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve(cleanCode);
          }
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          reject(new Error(err.type === 'peer-unavailable'
            ? 'Room code not found. Double-check the code with your partner.'
            : 'Could not connect to the room server.'));
        }
        this.emit('error', err);
      });
    });
  }

  setupConnection(conn, onOpenCb) {
    this.conn = conn;

    conn.on('open', () => {
      this.connected = true;
      if (onOpenCb) onOpenCb();
      this.emit('connected', {
        isHost: this.isHost,
        isDemo: false,
        roomCode: this.roomCode,
      });
    });

    conn.on('data', (data) => {
      if (data && typeof data === 'object' && data.type) {
        this.emit('message', data);
      }
    });

    conn.on('close', () => {
      this.connected = false;
      this.emit('disconnected');
    });

    conn.on('error', (err) => {
      this.emit('error', err);
    });
  }

  send(type, payload = {}) {
    if (this.isDemo) return;
    if (this.conn && this.conn.open) {
      this.conn.send({ type, payload });
    }
  }

  disconnect(silent = false) {
    if (this.conn) {
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    const wasConnected = this.connected;
    this.connected = false;
    this.isDemo = false;
    this.roomCode = null;
    if (!silent && wasConnected) {
      this.emit('disconnected');
    }
  }
}
