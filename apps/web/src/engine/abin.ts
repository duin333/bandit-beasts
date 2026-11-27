// Đọc mô hình thú dạng nhị phân gọn (.abin, xem scripts/pack-animals.py). Giải lượng tử hoá về Float32 cho three.js.
export interface AbinPart { p: Float32Array; u: Float32Array; n: Float32Array; i: Uint16Array }
export function parseAbin(buf: ArrayBuffer): Record<string, AbinPart> {
  const v = new DataView(buf);
  if (String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)) !== "BBA1") throw new Error("File mô hình thú không hợp lệ");
  const hl = v.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))) as { parts: { name: string; nv: number; ni: number; min: number[]; max: number[] }[] };
  let o = 8 + hl;
  const out: Record<string, AbinPart> = {};
  const al = (n: number) => (n + 3) & ~3;
  for (const pt of head.parts) {
    const pq = new Int16Array(buf, o, pt.nv * 3); o += al(pt.nv * 3 * 2);
    const uq = new Uint16Array(buf, o, pt.nv * 2); o += al(pt.nv * 2 * 2);
    const nq = new Int8Array(buf, o, pt.nv * 3); o += al(pt.nv * 3);
    const ix = new Uint16Array(buf, o, pt.ni); o += al(pt.ni * 2);
    const p = new Float32Array(pt.nv * 3), u = new Float32Array(pt.nv * 2), n = new Float32Array(pt.nv * 3);
    for (let i = 0; i < p.length; i++) { const a = i % 3; p[i] = pt.min[a] + ((pq[i] + 32768) / 65535) * (pt.max[a] - pt.min[a]); }
    for (let i = 0; i < u.length; i++) u[i] = uq[i] / 65535;
    for (let i = 0; i < n.length; i++) n[i] = nq[i] / 127;
    out[pt.name] = { p, u, n, i: ix.slice() };
  }
  return out;
}
