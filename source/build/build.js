// Builds dist/bank-geo.js (+ image crops) and, with --preview, PNG contact sheets of every plate.
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const { ROOT } = require('./lib');
const buildGeo = require('./geo');
const PREVIEW_CSS = `.pl-sea{fill:#cfe6ea}.pl-paper{fill:#fbfdfc}.pl-land{fill:#f3e7bf;stroke:#14243a;stroke-width:.7}.pl-land-ns{stroke:#f3e7bf;stroke-width:.3}.pl-land2{fill:#e9d089;stroke:#14243a;stroke-width:.8}.pl-lake{fill:#cfe6ea;stroke:#14243a;stroke-width:.9}
.pl-river{fill:none;stroke:#1e6e8c;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.pl-river2{stroke-width:1;opacity:.6}.pl-border{fill:none;stroke:#51607a;stroke-width:.7;stroke-dasharray:3 2}.pl-border-lt{opacity:.55}.pl-border-img{fill:none;stroke:#fff;stroke-width:1;stroke-dasharray:4 3;opacity:.9}
.pl-dash{fill:none;stroke:#14243a;stroke-width:1.3;stroke-dasharray:5 4}.pl-eq{fill:none;stroke:#51607a;stroke-width:1;stroke-dasharray:2 3}.pl-ans{fill:none;stroke:#b8237e;stroke-width:2}.pl-hl{fill:none;stroke:#b8237e;stroke-width:2.4;stroke-linejoin:round}.pl-hlfill{fill:#b8237e;fill-opacity:.28;stroke:#b8237e;stroke-width:1.2}
.pl-pt{fill:#14243a}.pl-stn{fill:#fbfdfc;stroke:#14243a;stroke-width:1.4}.pl-transit{fill:none;stroke:#14243a;stroke-width:3;stroke-linejoin:round;stroke-linecap:round}.pl-t{font:600 10px sans-serif;fill:#14243a}.pl-halo{paint-order:stroke;stroke:#fbfdfc;stroke-width:3px;stroke-linejoin:round}
.pl-x{fill:none;stroke:#b8237e;stroke-width:3;stroke-linecap:round}.pl-letter-bg{fill:#14243a}.pl-letter{font:700 12px sans-serif;fill:#fff}.pl-letter2{font:700 14px sans-serif;fill:#14243a}.pl-q{fill:#b8237e}
.pl-ring-h{fill:none;stroke:#fff;stroke-width:4.5;opacity:.85}.pl-ring{fill:none;stroke:#b8237e;stroke-width:2;stroke-dasharray:5 3}.pl-badge{fill:#b8237e;stroke:#fff;stroke-width:1.5}.pl-badge-t{font:700 10.5px sans-serif;fill:#fff}
.pl-scale{fill:none;stroke:#14243a;stroke-width:1.2}.pl-box{fill:none;stroke:#b8237e;stroke-width:1.6}.pl-clock{fill:#fbfdfc;stroke:#14243a;stroke-width:1.6}.pl-hand{fill:none;stroke:#14243a;stroke-width:2;stroke-linecap:round}.pl-globe{fill:#cfe6ea;stroke:#14243a;stroke-width:1.4}`;
async function png(svgStr, out) {
  let s = svgStr.replace('<svg class="plate-svg"', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"').replace(/(<svg[^>]*>)/, `$1<style>${PREVIEW_CSS}</style>`);
  s = s.replace(/<image href="(img\/[^"]+)"/g, (m, p) => `<image xlink:href="data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, 'dist', p)).toString('base64')}"`);
  await sharp(Buffer.from(s), { density: 144 }).resize({ width: 380 }).flatten({ background: '#fff' }).jpeg({ quality: 82 }).toFile(out);
}
(async () => {
  const SHELF = require('../src/shelf.json'), geo = (await buildGeo()).filter(r => !SHELF.includes(r.id)); // shelved rounds are not shipped
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
  // Views that only add marks to an earlier view are stored as {ext, add} so shared coastlines ship once.
  const split = s => { const m = s.match(/^<svg[^>]*viewBox="0 0 (\d+) (\d+)"[^>]*>([\s\S]*)<\/svg>$/); return { w: +m[1], h: +m[2], inner: m[3] }; };
  const clean = geo.map(r => {
    const o = Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith('_')));
    const inners = [];
    const pack = (v) => { const { w, h, inner } = split(v.svg); let best = -1; inners.forEach((x, k) => { if (x.w === w && x.h === h && inner.startsWith(x.inner) && (best < 0 || x.inner.length > inners[best].inner.length)) best = k; });
      const out = { w, h }; if (v.geo) out.geo = v.geo; if (best >= 0) { out.ext = best; out.add = inner.slice(inners[best].inner.length); } else out.svg = inner; return { out, rec: { w, h, inner } }; };
    o.views = r.views.map(v => { const { out, rec } = pack(v); inners.push(rec); return out; });
    o.reveal = { ...r.reveal, ...pack(r.reveal).out }; if (o.reveal.ext !== undefined) delete o.reveal.svg;
    return o;
  });
  fs.writeFileSync(path.join(ROOT, 'dist/bank-geo.js'), 'window.OXBOW_GEO=' + JSON.stringify(clean) + ';\n');
  console.log('geo rounds', geo.length, 'bytes', fs.statSync(path.join(ROOT, 'dist/bank-geo.js')).size); require('./lib').splitGeo();
  console.log('split into rounds', fs.statSync(path.join(ROOT, 'dist/bank-geo.js')).size, 'and plates', fs.statSync(path.join(ROOT, 'dist/plates.js')).size);
  for (const r of geo) console.log(r.id.padEnd(16), r.kind.padEnd(9), 'views', r.views.length, 'bytes', JSON.stringify(r).length, r._cross ? 'cross=' + r._cross : '', r._stations ? r._stations.join('|') : '', r._gc ? JSON.stringify(r._gc) : '', r.answer.lat !== undefined ? `ans ${r.answer.lat},${r.answer.lon ?? ''}` : '');
  if (process.argv.includes('--preview')) {
    const dir = path.join(ROOT, 'test/plates'); fs.mkdirSync(dir, { recursive: true });
    for (const r of geo) { let i = 0; for (const v of r.views) await png(v.svg, path.join(dir, `${r.id}-v${i++}.jpg`)); await png(r.reveal.svg, path.join(dir, `${r.id}-rv.jpg`)); }
  }
})().catch(e => { console.error(e); process.exit(1); });
