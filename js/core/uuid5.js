// Name-based UUIDs (version 5, RFC 9562): the same namespace and name always give the same id.
const rotl = (v, n) => (v << n) | (v >>> (32 - n));
export function sha1(bytes) {
  const len = bytes.length, total = ((len + 8) >> 6) * 64 + 64, m = new Uint8Array(total), view = new DataView(m.buffer);
  m.set(bytes);
  m[len] = 0x80;
  view.setUint32(total - 8, Math.floor(len / 0x20000000));
  view.setUint32(total - 4, (len << 3) >>> 0);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Int32Array(80);
  for (let at = 0; at < total; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(at + 4 * i);
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      const t = (rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = t;
    }
    h = [a, b, c, d, e].map((v, i) => (v + h[i]) | 0);
  }
  const out = new Uint8Array(20);
  h.forEach((v, i) => new DataView(out.buffer).setInt32(4 * i, v));
  return out;
}
const isUuid = (s) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
/** namespace: a UUID; any other string is first turned into one under the nil namespace. */
export function uuid5(namespace, name) {
  const ns = isUuid(namespace) ? namespace : uuid5('00000000-0000-0000-0000-000000000000', namespace), text = new TextEncoder().encode(name);
  const bytes = new Uint8Array(16 + text.length);
  ns.replace(/-/g, '').match(/../g).forEach((x, i) => { bytes[i] = parseInt(x, 16); });
  bytes.set(text, 16);
  const d = sha1(bytes);
  d[6] = (d[6] & 0x0f) | 0x50;
  d[8] = (d[8] & 0x3f) | 0x80;
  const x = [...d.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
