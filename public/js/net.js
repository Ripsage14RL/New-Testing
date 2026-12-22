export class Net {
  constructor() {
    this.handlers = new Map();
    this.open = false;
    this.connect();
  }

  connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}/ws`);
    this.socket = socket;

    socket.addEventListener('open', () => {
      this.open = true;
      this.emit('open');
    });

    socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg && msg.t) this.emit(msg.t, msg);
    });

    socket.addEventListener('close', () => {
      this.open = false;
      this.emit('close');
      setTimeout(() => this.connect(), 1200);
    });

    socket.addEventListener('error', () => {});
  }

  on(type, handler) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(handler);
  }

  emit(type, msg) {
    const list = this.handlers.get(type);
    if (!list) return;
    for (const handler of list) handler(msg);
  }

  send(payload) {
    if (this.socket && this.socket.readyState === 1) {
      this.socket.send(JSON.stringify(payload));
    }
  }
}
