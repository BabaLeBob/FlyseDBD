// Réseau pair-à-pair (WebRTC via PeerJS). L'hôte joue le rôle de serveur.
// Aucun serveur à payer : PeerJS fournit gratuitement le courtier de connexion.
const PREFIX = 'dbdlite-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 5 }, () => ALPHABET[Math.random() * ALPHABET.length | 0]).join('');

export class Net {
  constructor() {
    this.peer = null; this.conns = new Map(); this.hostConn = null;
    this.isHost = false; this.myId = null; this.h = {};
  }
  on(ev, fn) { this.h[ev] = fn; return this; }
  emit(ev, ...a) { if (this.h[ev]) this.h[ev](...a); }

  host(tries = 0) {
    this.isHost = true;
    const code = randomCode();
    const peer = new Peer(PREFIX + code);
    this.peer = peer;
    peer.on('open', () => this.emit('ready', code));
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && tries < 5) { peer.destroy(); this.host(tries + 1); }
      else this.emit('error', e);
    });
    peer.on('connection', (conn) => {
      conn.on('open', () => { this.conns.set(conn.peer, conn); this.emit('join', conn.peer); });
      conn.on('data', (d) => this.emit('msg', conn.peer, d));
      conn.on('close', () => { this.conns.delete(conn.peer); this.emit('leave', conn.peer); });
      conn.on('error', () => {});
    });
  }

  join(code) {
    this.isHost = false;
    const peer = new Peer();
    this.peer = peer;
    peer.on('open', (id) => {
      this.myId = id;
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      this.hostConn = conn;
      conn.on('open', () => this.emit('ready', id));
      conn.on('data', (d) => this.emit('msg', 'host', d));
      conn.on('close', () => this.emit('closed'));
      conn.on('error', (e) => this.emit('error', e));
      setTimeout(() => { if (!conn.open) this.emit('error', { type: 'timeout' }); }, 10000);
    });
    peer.on('error', (e) => this.emit('error', e));
  }

  toHost(m) { if (this.hostConn && this.hostConn.open) this.hostConn.send(m); }
  toOne(id, m) { const c = this.conns.get(id); if (c && c.open) c.send(m); }
  toAll(m) { for (const c of this.conns.values()) if (c.open) c.send(m); }
  close() { if (this.peer) this.peer.destroy(); }
}
