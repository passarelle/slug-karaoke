// Live link between phones. Every message is encrypted with a key made from the
// game code, then sent through three public relays, so any can drop without harm.
const RELAYS = [
  ['wss://broker.hivemq.com:8884/mqtt'], ['wss://broker.emqx.io:8084/mqtt'],
  // Standard web port, for networks that block the other two. Its public login is meant to be shared.
  ['wss://public.cloud.shiftr.io:443/', {username: 'public', password: 'public'}]
];

async function openLink(code, getMine, onChange, onPic = () => {}) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    {name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('roast-dinner-1'), iterations: 200000}, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'roast-dinner/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('');

  const me = Math.random().toString(36).slice(2, 12), seen = new Map();
  let q = 0, last = 0, closed = false;
  const live = () => clients.some(c => c.connected);

  // pic: a one-off photo message. It never replaces anyone's live state.
  async function send(state = getMine(), pic) {
    if (closed) return;
    if (!pic) last = Date.now();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, enc.encode(JSON.stringify(pic ? {p: me, pic} : {p: me, q: ++q, s: state}))));
    const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
    for (const c of clients) if (c.connected) c.publish(topic, out);
  }
  async function hear(raw) {
    let m;
    try {
      const b = new Uint8Array(raw);
      m = JSON.parse(dec.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: b.slice(0, 12)}, key, b.slice(12))));
    } catch { return; }
    if (closed || !m || m.p === me || typeof m.p !== 'string') return;
    if (m.pic) return onPic(m.pic);
    if (typeof m.q !== 'number') return;
    const old = seen.get(m.p);
    if (old && m.q <= old.q) return;
    const s = m.s && typeof m.s === 'object' ? m.s : null;
    // A refreshed phone replaces its own old connection straight away.
    if (s) for (const [k, v] of seen) if (k !== m.p && v.s && v.s.pid === s.pid) v.s = null;
    seen.set(m.p, {q: m.q, s, at: Date.now()});
    if (s && (!old || !old.s || Date.now() - last > 2500)) send();
    onChange();
  }
  const clients = RELAYS.map(([url, login]) => mqtt.connect(url, {...login, clientId: 'rd-' + me, keepalive: 20, reconnectPeriod: 700, connectTimeout: 8000}));
  for (const c of clients) {
    // The library wants its own byte type, so wrap publish once here.
    const pub = c.publish.bind(c);
    c.publish = (t, bytes) => pub(t, btoa(String.fromCharCode(...bytes)));
    c.on('connect', () => c.subscribe(topic, () => { send(); onChange(); }));
    c.on('close', () => onChange());
    c.on('error', () => {});
    c.on('message', (t, raw) => { try { hear(Uint8Array.from(atob(raw.toString()), x => x.charCodeAt(0))); } catch {} });
  }
  let beatAt = Date.now();
  const beat = setInterval(() => {
    // After this phone slept or lost signal, give everyone time to be heard again.
    if (Date.now() - beatAt > 4000 || !live()) for (const v of seen.values()) v.at = Date.now();
    beatAt = Date.now();
    for (const v of seen.values()) if (v.s && Date.now() - v.at > 9000) v.s = null;
    if (Date.now() - last > 2500) send();
    onChange();
  }, 1000);
  // A phone that has been in another app often comes back with a dead connection
  // that still looks alive, so drop it and connect afresh.
  let hidAt = 0;
  const wake = () => {
    if (document.visibilityState === 'hidden') { hidAt = Date.now(); return; }
    if (hidAt && Date.now() - hidAt > 4000) for (const c of clients) { if (c.connected) c.stream?.destroy(); else c.reconnect(); }
    hidAt = 0;
  };
  document.addEventListener('visibilitychange', wake);
  const bye = () => send(null);
  const back = () => { if (document.visibilityState === 'visible') send(); };
  addEventListener('pagehide', bye);
  addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', back);
  return {
    send: () => send(), sendPic: pic => send(null, pic), live,
    others: () => [...seen.values()].filter(v => v.s).map(v => v.s),
    close: async () => {
      await send(null); closed = true; clearInterval(beat);
      document.removeEventListener('visibilitychange', wake);
      removeEventListener('pagehide', bye); removeEventListener('pageshow', back);
      document.removeEventListener('visibilitychange', back);
      for (const c of clients) c.end();
    }
  };
}
