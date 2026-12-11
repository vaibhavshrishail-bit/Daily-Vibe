// Draws a shared result card (1200 × 630) with no libraries: a pre-drawn base picture and glyph masks come from cardkit.bin
// (built by build/cardkit.js), the numbers and squares are painted on top here, and the result is encoded as a PNG.
// The same file runs in the Supabase function and in the local test.
const GOLD = [230, 195, 106], IVORY = [232, 240, 234], DIM = [157, 180, 173], MAG = [255, 79, 163], SOFT = [201, 180, 122];
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function loadKit(gz) {
  const raw = await pipe(gz, new DecompressionStream('gzip')), n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)));
  return { ...head, data: raw.subarray(4 + n) };
}
export function render(kit, row) {
  const { W, H } = kit, px = kit.data.slice(kit.base, kit.base + W * H * 3);
  const rect = (x, y, w, h, c) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) { const o = (j * W + i) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } };
  const frame = (x, y, s, t, c) => { rect(x, y, s, t, c); rect(x, y + s - t, s, t, c); rect(x, y, t, s, c); rect(x + s - t, y, t, s, c); };
  const blend = (i, j, a, c) => { if (i < 0 || j < 0 || i >= W || j >= H || a <= 0) return; const o = (j * W + i) * 3; px[o] += (c[0] - px[o]) * a; px[o + 1] += (c[1] - px[o + 1]) * a; px[o + 2] += (c[2] - px[o + 2]) * a; };
  // a diamond with smooth edges: outline of thickness t, or filled
  const diamond = (cx, cy, r, t, c, fill) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { let a = 0; for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) { const d = Math.abs(i + (sx - 1) / 3) + Math.abs(j + (sy - 1) / 3); if (d <= r && (fill || d >= r - t * 1.414)) a++; } blend(cx + i, cy + j, a / 9, c); } };
  const width = (f, s) => [...s].reduce((w, ch) => w + ((kit.fonts[f].glyphs[ch] || kit.fonts[f].glyphs['?'] || { adv: 0 }).adv), 0);
  const text = (f, s, x, y, c, align = 'left') => { const F = kit.fonts[f]; let pen = align === 'right' ? x - width(f, s) : align === 'center' ? x - width(f, s) / 2 : x;
    for (const ch of [...s]) { const g = F.glyphs[ch] || F.glyphs['?']; if (!g) continue; const x0 = Math.round(pen) - F.pad; for (let j = 0; j < F.h; j++) for (let i = 0; i < g.w; i++) { const a = kit.data[g.off + j * g.w + i]; if (a) blend(x0 + i, y + j, a / 255, c); } pen += g.adv; } };
  const fmt = n => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','), ord = n => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };
  const L = kit.layout, rounds = Array.isArray(row.rounds) ? row.rounds.slice(0, 5) : [], bands = String(row.detail || '');
  const bonuses = Array.isArray(row.bonuses) && kit.fonts.ITAL ? row.bonuses.slice(0, 5) : []; // each round's speed bonus, in small italics under its score
  text('MID', `Daily № ${row.n}`, L.tagX, L.tagY, DIM, 'right');
  // a score of 1,000 or more is too wide for the big type beside the squares: it is set a size smaller, on the same baseline
  const total = fmt(row.total), small = !!(kit.fonts.BIG4 && L.bigMax && width('BIG', total) > L.bigMax);
  text(small ? 'BIG4' : 'BIG', total, L.bigX, small ? L.big4Y : L.bigY, GOLD);
  for (let k = 0; k < 5; k++) { const x = L.sqX + k * (L.sq + L.gap), b = bands[k];
    if (b === '2') rect(x, L.sqY, L.sq, L.sq, GOLD); else { frame(x, L.sqY, L.sq, 5, GOLD); if (b === '1') rect(x, L.sqY, L.sq / 2, L.sq, GOLD); }
    if (rounds[k] != null) text('SMALL', fmt(rounds[k]), x + L.sq / 2, L.sqY + L.sq + 10, IVORY, 'center');
    if (bonuses[k] > 0) text('ITAL', '+' + fmt(bonuses[k]), x + L.sq / 2, L.sqY + L.sq + 43, SOFT, 'center'); }
  const dx = L.sqX + 5 * (L.sq + L.gap) + L.sq / 2, dy = L.sqY + L.sq / 2, won = bands[5] === '1'; diamond(Math.round(dx), Math.round(dy), Math.round(L.sq * 0.56), 5, MAG, won);
  if (row.fin != null) text('SMALL', (row.fin < 0 ? '−' : '+') + fmt(row.fin), dx, L.sqY + L.sq + 10, MAG, 'center');
  const of = row.of ?? row.outof, lines = [], extra = row.bonus > 0 ? `speed bonus +${fmt(row.bonus)}` : '';
  if (row.late) lines.push('Played late, for practice'); else { if (row.rank > 0 && of > 0) lines.push(`${ord(row.rank)} of ${fmt(of)} on the day’s board`); if (row.streak >= 2) lines.push(`${row.streak}-day streak${extra ? ', ' + extra : ''}`); else if (extra) lines.push(extra.charAt(0).toUpperCase() + extra.slice(1)); }
  lines.slice(0, 2).forEach((t, k) => text('MID', t, L.lineX, L.lineY + k * L.lineGap, k ? DIM : IVORY));
  return px;
}
// PNG: 8-bit RGB, no filtering, one zlib stream
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer); v.setUint32(0, data.length); out.set([...type].map(ch => ch.charCodeAt(0)), 4); out.set(data, 8); v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length))); return out; };
export async function png(rgb, W, H) {
  const raw = new Uint8Array(H * (W * 3 + 1)); for (let y = 0; y < H; y++) raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
  const z = await pipe(raw, new CompressionStream('deflate')), ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, W); v.setUint32(4, H); ihdr.set([8, 2, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))], out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
