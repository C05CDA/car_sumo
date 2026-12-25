// Browser test double for environments that disable WebRTC.
class Events {
  handlers = {};
  on(key, f) {
    (this.handlers[key] ??= []).push(f);
  }
  emit(k, v) {
    for (let f of this.handlers[k] || []) f(v);
  }
}
class Link extends Events {
  open = true;
  constructor(name, host) {
    super();
    this.ch = new BroadcastChannel(name);
    this.ch.onmessage = (e) => {
      if (e.data.ready) this.emit("open");
      else this.emit("data", e.data);
    };
    if (host)
      setTimeout(() => {
        this.emit("open");
        this.send({ ready: true });
      }, 20);
  }
  send(obj) {
    this.ch.postMessage(obj);
  }
}
export default class Peer extends Events {
  constructor(id) {
    super();
    this.channel = new BroadcastChannel(id || "guest");
    this.channel.onmessage = (e) =>
      this.emit("connection", new Link(e.data, true));
    setTimeout(() => this.emit("open"), 30);
  }
  connect(id) {
    const name = crypto.randomUUID();
    new BroadcastChannel(id).postMessage(name);
    return new Link(name, false);
  }
}
