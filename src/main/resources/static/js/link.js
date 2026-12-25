// One WebSocket per tab. Stale sockets cannot update a newly created room.
export class Link {
  constructor(hello, receive, disconnected) {
    this.hello = hello;
    this.receive = receive;
    this.disconnected = disconnected;
    this.heartbeat = setInterval(() => {
      if (!this.socket) return;
      if (Date.now() - this.lastSeen > 7500) {
        this.recover();
      } else this.send({type:'ping'});
    }, 1800);
  }

  connect() {
    this.suspend();
    this.lastSeen = Date.now();
    const url = new URL('/relay', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = this.socket = new WebSocket(url);
    socket.onopen = () => {
      if (socket === this.socket) this.send(this.hello());
    };
    socket.onmessage = event => {
      if (socket !== this.socket) return;
      this.lastSeen = Date.now();
      const data = JSON.parse(event.data);
      if (data.type === 'error') this.suspend();
      if (data.type !== 'pong') this.receive(data);
    };
    socket.onclose = () => { if (socket === this.socket) this.recover(); };
  }

  recover() {
    this.suspend();
    this.disconnected();
    this.retry = setTimeout(() => this.connect(), 1200);
  }

  send(message) {
    if (this.socket?.readyState !== WebSocket.OPEN || this.socket.bufferedAmount > 65536) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  suspend(leave = false) {
    clearTimeout(this.retry);
    if (leave) this.send({type:'leave'});
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }
}
