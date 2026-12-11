// Geography Detective bank: each round is a small fact-checked puzzle with its plates built from data.
const { d3, D, W, L, svg, mercFrame, linFrame, azFrame, pt, river, lake, country, place, km, slim, ROOT } = require('./lib');
const geocrop = require('./geocrop');
const fs = require('fs');
const path = require('path');
const BM = path.join(ROOT, 'data/bm/mpl_toolkits/basemap_data');
const WP = 'https://en.wikipedia.org/wiki/';
const S = {
  nasa: { t: 'Image: NASA Blue Marble (Visible Earth), public domain', u: 'https://visibleearth.nasa.gov/' },
  etopo: { t: 'Image: NOAA ETOPO1 global relief, public domain', u: 'http://www.ngdc.noaa.gov/mgg/global/global.html' },
  ne: { t: 'Map data: Natural Earth, public domain', u: 'https://www.naturalearthdata.com/' },
  nyc: { t: 'Borough outlines: NYC open data via Code for Germany click_that_hood', u: 'https://github.com/codeforgermany/click_that_hood' },
};
const wp = (title, slug) => ({ t: 'Wikipedia: ' + title, u: WP + slug });

async function sat(id, bbox, src = 'bmng.jpg') {
  const [lw, ls, le, ln] = bbox;
  await geocrop(path.join(BM, src), lw, ln, le, ls, path.join(ROOT, 'dist/img', id + '.jpg'), 720, 82);
  return linFrame(bbox);
}
const imgView = (fr, id, extra = []) => ({ svg: svg(fr, [L.img('img/' + id + '.jpg'), ...extra]), geo: fr.geo });

// thin a lake polygon in degrees before drawing it small
const slimPoly = g => ({ type: g.type, coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(poly => poly.map(ring => ring.filter((p, i) => i % 3 === 0 || i === ring.length - 1))).flat(g.type === 'Polygon' ? 1 : 0) });
module.exports = async function buildGeo() {
  fs.mkdirSync(path.join(ROOT, 'dist/img'), { recursive: true });
  const R = [];
  const NYC = place('New York'), DEL = place('New Delhi');

  // ---------------------------------------------------------------- satellite rounds
  { // Nile
    const fr = await sat('nile', [22, 18, 40, 34]);
    const cairo = [31.236, 30.044];
    R.push({ id: 'nile-fan', kind: 'imgpin', region: 'World', opener: true, title: 'The green fan',
      prompt: 'A capital city sits somewhere in this satellite view. Tap where you think it is.',
      hints: ['It stands on the river.', 'It sits immediately south of the point where the river fans out.'],
      views: [imgView(fr, 'nile')],
      answer: { lon: cairo[0], lat: cairo[1], full: 35, scale: 260, name: 'Cairo' },
      reveal: { svg: svg(fr, [L.img('img/nile.jpg'), L.ring(cairo, 1, 13, { bx: -12, by: 12 }), L.ring([32.6, 29.7], 2, 10)]),
        notes: ['The green fan is the Nile Delta. Cairo sits at its point, immediately south of where the river leaves its desert-bound valley and branches out.',
          'A scale check for next time: Cairo is 165 km from the Mediterranean and 120 km west of the Gulf of Suez, the narrow arm of sea marked here.'] },
      explain: 'Follow the green ribbon north until it starts to spread. The hinge of the fan is the spot.',
      sources: [wp('Cairo', 'Cairo'), S.nasa] });
  }
  { // Indus
    const fr = await sat('indus', [60, 22, 80, 38]);
    const mouth = [67.435, 23.995];
    R.push({ id: 'indus-ribbon', kind: 'imgpin', region: 'India', opener: true, title: 'One river, one ribbon',
      prompt: 'A single river paints this green ribbon across dry country. Tap the place where that river reaches the sea.',
      hints: ['The river runs from the snowy ranges at upper right toward the coast at lower left.', 'Follow the ribbon until it thins out against the coast.'],
      views: [imgView(fr, 'indus')],
      answer: { lon: mouth[0], lat: mouth[1], full: 70, scale: 300, name: 'the Indus Delta' },
      reveal: { svg: svg(fr, [L.img('img/indus.jpg'), L.ring(mouth, 1, 16), L.ring([69.9, 28.4], 2, 18)]),
        notes: ['The Indus reaches the Arabian Sea through its delta south of Thatta, near Karachi.',
          'Upstream the green follows the river through otherwise tan country. The Indus starts in Tibet near Mount Kailash and runs about 3,180 km.'] },
      explain: 'The name traveled as far as the water: Sanskrit sindhu, "river", became Old Persian Hindu, Greek Indos, and finally India.',
      sources: [wp('Indus River', 'Indus_River'), S.nasa] });
  }
  { // Everest
    const fr = await sat('himalaya', [72, 22, 98, 38]);
    const ev = [86.925, 27.988];
    R.push({ id: 'everest', kind: 'imgpin', region: 'India', opener: true, title: 'Roof of the world',
      prompt: 'The white arc is the Himalaya. Tap the summit of Mount Everest.',
      hints: ['It stands on the main snow line, on the border between Nepal and China.', 'In this view it is a little east of the arc’s midpoint.'],
      views: [imgView(fr, 'himalaya')],
      answer: { lon: ev[0], lat: ev[1], full: 60, scale: 350, name: 'Mount Everest' },
      reveal: { svg: svg(fr, [L.img('img/himalaya.jpg'), L.ring(ev, 1, 14), L.ring([86.5, 32.3], 2, 20)]),
        notes: ['Everest, 8,848.86 m, on the China–Nepal border at about 28.0°N, 86.9°E.',
          'Green south of the snow, tan north of it. The Himalaya and the ranges joined to it help keep Central Asia arid.'] },
      explain: 'Everest is not at the center of the arc. It sits east of the midpoint, on the stretch of border between Nepal and China.',
      sources: [wp('Mount Everest', 'Mount_Everest'), wp('Rain shadow', 'Rain_shadow'), S.nasa] });
  }
  { // Andes
    const fr = await sat('andes', [-84, -30, -56, -12]);
    const fr2 = await sat('patagonia', [-84, -51, -58, -38]);
    R.push({ id: 'andes-flip', kind: 'choice', region: 'World', opener: true, title: 'Which side stays dry',
      prompt: 'In this stretch of the Andes the desert lies on the Pacific side, at left. Far to the south, in Patagonia, which side of the same range is the dry one?',
      hints: ['Here moist air arrives from the east, and the mountains block it.', 'In Patagonia the prevailing winds are westerlies.'],
      views: [{ svg: svg(fr, [L.img('img/andes.jpg')]) }],
      answer: { choices: ['The Pacific side again', 'The Atlantic side', 'Neither: both sides are wet'], correct: 1 },
      reveal: { svg: svg(fr2, [L.img('img/patagonia.jpg'), L.ring([-73.4, -44.6], 1, 15), L.ring([-68.6, -44.8], 2, 18)]),
        notes: ['Patagonia, from the same satellite mosaic: forest green on the Pacific side of the snow line.',
          'Dry steppe to the east. Eastern Patagonia is rain-shadowed from the prevailing westerlies by the Andes.'] },
      explain: 'Same mountains, opposite winds. The Atacama is blocked from moisture by the Andes to its east, with the Humboldt Current keeping the air stable; in the far south the wet air comes off the Pacific instead.',
      sources: [wp('Rain shadow', 'Rain_shadow'), S.nasa] });
  }
  { // Africa / Equator
    const fr = await sat('africa', [-20, -36, 53, 38]);
    R.push({ id: 'africa-equator', kind: 'parallel', region: 'World', opener: true, title: 'Find zero',
      prompt: 'Drag the line to the Equator.',
      hints: ['The darkest rainforest green straddles it.', 'It crosses the big round lake, close to that lake’s northern shore.'],
      views: [imgView(fr, 'africa')],
      answer: { lat: 0, full: 0.8, zero: 11, name: 'the Equator' },
      reveal: { svg: svg(fr, [L.img('img/africa.jpg'), L.parallel(0, 'pl-ans'), L.ring([33, -1], 1, 14), L.ring([9.4, 0], 2, 12)]),
        notes: ['Lake Victoria is the checkpoint. The Equator crosses its northern waters, about 32 km south of Kampala.',
          'On the Atlantic side it comes ashore in Gabon. West to east: São Tomé and Príncipe, Gabon, Republic of the Congo, DR Congo, Uganda, Kenya, Somalia.'] },
      explain: 'The whole bulge of West Africa and all of the Sahara lie north of the line, which puts it lower on the continent than it first feels.',
      sources: [wp('Equator', 'Equator'), S.nasa] });
  }
  { // Mid-Atlantic Ridge
    const fr = await sat('atlantic', [-75, 15, 15, 72], 'etopo1.jpg');
    const ice = [-18.6, 64.9];
    R.push({ id: 'atlantic-ridge', kind: 'imgpin', region: 'World', opener: true, title: 'The seam',
      prompt: 'A seam runs down the middle of this ocean floor, where two plates pull apart. In one place it rises above the waves. Tap that island.',
      hints: ['Follow the ridge north.', 'It is the large island between Greenland and the British Isles.'],
      views: [imgView(fr, 'atlantic')],
      answer: { lon: ice[0], lat: ice[1], full: 260, scale: 520, name: 'Iceland' },
      reveal: { svg: svg(fr, [L.img('img/atlantic.jpg'), L.ring(ice, 1, 15), L.ring([-29.5, 45], 2, 16)]),
        notes: ['Iceland. The Mid-Atlantic Ridge runs through the island and across Þingvellir National Park.',
          'The seam itself: a divergent plate boundary. On average the two sides separate about 2.5 cm a year.'] },
      explain: 'North of the Azores the ridge separates the North American plate from the Eurasian plate, so Iceland stands on both.',
      sources: [wp('Mid-Atlantic Ridge', 'Mid-Atlantic_Ridge'), S.etopo] });
  }
  { // Bengaluru
    const fr = await sat('sindia', [70, 6, 86, 22]);
    const blr = [77.592, 12.979];
    R.push({ id: 'bengaluru', kind: 'imgpin', region: 'India', opener: true, title: 'Plateau city',
      prompt: 'Southern India from orbit. Tap Bengaluru.',
      hints: ['It is inland, on a plateau about 900 m above the sea.', 'It sits almost midway between the two coasts, about 300 km from each.'],
      views: [imgView(fr, 'sindia')],
      answer: { lon: blr[0], lat: blr[1], full: 50, scale: 260, name: 'Bengaluru' },
      reveal: { svg: svg(fr, [L.img('img/sindia.jpg'), L.ring(blr, 1, 13), L.ring([74.9, 14.2], 2, 16)]),
        notes: ['Bengaluru, on the Mysore Plateau of the Deccan, about 920 m up.',
          'The dark green strip along the west coast is the wet, seaward face of the Western Ghats. The plateau east of the range lies in its rain shadow.'] },
      explain: 'Mangaluru on the west coast and the coast at Chennai to the east are each about 300 km away, so the city sits near the middle of the peninsula at its latitude.',
      sources: [wp('Bangalore', 'Bangalore'), wp('Rain shadow', 'Rain_shadow'), S.nasa, S.ne] });
  }
  { // Lake Michigan
    const fr = await sat('greatlakes', [-95, 40, -74, 50]);
    const mich = lake('Lake Michigan');
    const poly = slim(mich, 0.06).coordinates[0];
    R.push({ id: 'michigan', kind: 'imgpin', region: 'World', opener: true, title: 'Five lakes, two countries',
      prompt: 'Five Great Lakes, two countries. Only one of the lakes lies entirely inside a single country. Tap it.',
      hints: ['An international border runs through the other four.', 'It is the one that hangs straight down toward the south.'],
      views: [imgView(fr, 'greatlakes')],
      answer: { region: poly, lon: -87.0, lat: 44.0, name: 'Lake Michigan' },
      reveal: { svg: svg(fr, [L.img('img/greatlakes.jpg'), L.intl('pl-border-img'), L.ring([-87.0, 43.6], 1, 20), L.ring([-82.4, 45.0], 2, 14)]),
        notes: ['Lake Michigan is the only Great Lake located fully in the United States.',
          'The dashed line is the U.S.–Canada border, which threads through Superior, Huron, Erie and Ontario.'] },
      explain: 'Michigan is second among the five by volume and third by surface area.',
      sources: [wp('Lake Michigan', 'Lake_Michigan'), S.nasa, S.ne] });
  }
  { // Aral
    const fr = await sat('aral', [44, 34, 72, 50]);
    const aral = [59.9, 45.0];
    R.push({ id: 'aral', kind: 'imgpin', region: 'World', opener: true, title: 'The lake that left',
      prompt: 'In 1960 one of the lakes in this view was the fourth-largest on Earth. Tap what is left of it.',
      hints: ['It is not the largest body of water here.', 'Look east of the big sea for water ringed by pale, dried-out lakebed.'],
      views: [imgView(fr, 'aral')],
      answer: { lon: aral[0], lat: aral[1], full: 170, scale: 450, name: 'the Aral Sea' },
      reveal: { svg: svg(fr, [L.img('img/aral.jpg'), L.ring(aral, 1, 22), L.ring([51, 42], 2, 16)]),
        notes: ['The Aral Sea, between Kazakhstan and Uzbekistan. It once covered 68,000 km².',
          'The larger water to the west is the Caspian Sea.'] },
      explain: 'From the 1960s Soviet irrigation projects diverted its two feeder rivers, the Amu Darya and Syr Darya. By 2007 the lake was down to a tenth of its original size.',
      sources: [wp('Aral Sea', 'Aral_Sea'), S.nasa] });
  }

  // ---------------------------------------------------------------- river traces
  const trace = (fr, names, extra = []) => svg(fr, [L.paper(), L.river(names), L.scale(), ...extra]);
  const mapped = (fr, names, extra = [], res = 50) => svg(fr, [L.sea(), L.land(res), L.river(names), L.scale(), ...extra]);
  { // Niger
    const fr = mercFrame([-19, 2, 12, 20]);
    const src = [-10.683, 9.097], bend = [-2.6, 16.9], mouth = [6.47, 5.32], tim = place('Timbuktu');
    R.push({ id: 'niger', kind: 'globe', region: 'World', title: 'The river that runs away',
      prompt: 'This river rises just 240 km from the ocean, then runs the other way for most of its 4,180 km. Pin the place where it finally reaches the sea.',
      hints: ['Coastline added to the plate.', 'The top of its arc is at Timbuktu, on the edge of the Sahara.'],
      views: [{ svg: trace(fr, 'Niger') }, { svg: mapped(fr, 'Niger') }, { svg: mapped(fr, 'Niger', [L.dot(tim, 'Timbuktu', { dy: -6, dx: -4, anchor: 'end' })]) }],
      answer: { lon: mouth[0], lat: mouth[1], full: 170, scale: 900, kmax: 9, name: 'the Niger Delta', along: { km: 75, pct: 0.6, what: 'the river' } },
      overlay: slim(river('Niger')),
      reveal: { svg: mapped(fr, 'Niger', [L.ring(src, 1, 13), L.ring(bend, 2, 16), L.dot(mouth, 'mouth', { dy: 12, dx: -4, anchor: 'end' })]),
        notes: ['The source, in the Guinea Highlands, is 240 km from the Atlantic. The river heads directly away from the sea, into the Sahara.',
          'Near Timbuktu it takes a sharp right turn and runs southeast to the Gulf of Guinea, ending in the Niger Delta.'] },
      explain: 'The boomerang shape confused European geographers for two thousand years. Read the bend as a hinge and the mouth has to be far to the southeast.',
      sources: [wp('Niger River', 'Niger_River'), S.ne] });
  }
  { // Yarlung Tsangpo
    const fr = mercFrame([84, 21, 98.5, 31.5]);
    const names = ['Yarlung', 'Dihang', 'Brahmaputra'];
    const dih = river('Dihang').coordinates.flat();
    const apex = dih.reduce((a, p) => p[1] > a[1] ? p : a, [0, -90]);
    R.push({ id: 'tsangpo', kind: 'globe', region: 'India', title: 'The hairpin',
      prompt: 'A river runs east across a high plateau, hooks through the deepest canyon on Earth, then doubles back west. Find the river on the globe and pin the ringed hairpin, the bend where it turns.',
      hints: ['Coastline added to the plate.', 'The hairpin wraps around a 7,782 m peak at the eastern end of the Himalaya.'],
      views: [{ svg: trace(fr, names, [L.spot(apex, 15)]) }, { svg: mapped(fr, names, [L.spot(apex, 15)]) }],
      answer: { lon: +apex[0].toFixed(2), lat: +apex[1].toFixed(2), full: 130, scale: 700, kmax: 12, name: 'the Great Bend of the Yarlung Tsangpo', along: { km: 75, pct: 0.6, what: 'the river' } },
      overlay: slim(river(...names)),
      reveal: { svg: mapped(fr, names, [L.ring(apex, 1, 15), L.ring([91.7, 26.2], 2, 15)]),
        notes: ['The Yarlung Tsangpo makes a horseshoe bend around Namcha Barwa (7,782 m) where it leaves the Tibetan Plateau, cutting the Yarlung Tsangpo Grand Canyon.',
          'Below the bend it enters Arunachal Pradesh and becomes the Brahmaputra, here flowing west through Assam.'] },
      explain: 'One river, two directions: east along the north side of the Himalaya, then west along the south side, with the range’s last great peak as the pivot.',
      sources: [wp('Yarlung Tsangpo Grand Canyon', 'Yarlung_Tsangpo_Grand_Canyon'), S.ne] });
  }
  { // Godavari
    const fr = mercFrame([71.5, 13.5, 84.5, 23]);
    const src = [73.5275, 19.93], G = 'Godävari';
    const srcMark = [L.dot(src, 'source', { dy: -7, dx: -2 })];
    R.push({ id: 'godavari', kind: 'choice', region: 'India', title: 'Eighty kilometers from the wrong sea',
      prompt: 'This river starts 80 km from the sea, on India’s west coast. Where does its water end up?',
      hints: ['The nearest coast is now on the plate.', 'The river is 1,465 km long, and the plateau it crosses tilts east.'],
      views: [{ svg: trace(fr, G, srcMark) }, { svg: svg(fr, [L.paper(), L.clipTo([71.5, 13.5, 74.6, 23], [L.sea(), L.land(50)]), L.river(G), L.scale(), ...srcMark]) }],
      answer: { choices: ['The Arabian Sea', 'The Bay of Bengal', 'Neither: it drains inland'], correct: 1 },
      reveal: { svg: svg(fr, [L.sea(), L.land(50), L.river(['Krishna', 'Narmada', 'Tapi'], 'pl-river pl-river2'), L.river(G), L.scale(), L.ring(src, 1, 12), L.ring([82.1, 16.75], 2, 14)]),
        notes: ['The Godavari rises in the Western Ghats near Nashik, 80 km from the Arabian Sea.',
          'It flows 1,465 km, east across the Deccan Plateau and then southeast, to a delta on the Bay of Bengal. The thin lines are its neighbors: the Krishna, to the south, also runs east, while the Narmada and Tapi, to the north, reach the Arabian Sea.'] },
      explain: 'The Western Ghats sit hard against the west coast, so the divide between the two seas is almost at the beach.',
      sources: [wp('Godavari River', 'Godavari_River'), S.ne] });
  }
  { // Congo
    const fr = mercFrame([10, -14, 33, 6.5]);
    const names = ['Lualaba', 'Congo'];
    const pts = river(...names).coordinates;
    const cross = [];
    for (const line of pts) for (let i = 1; i < line.length; i++) if ((line[i - 1][1] < 0) !== (line[i][1] < 0)) cross.push(line[i]);
    cross.sort((a, b) => b[0] - a[0]);
    const eq = [L.parallel(0, 'pl-eq', 'Equator')];
    R.push({ id: 'congo', kind: 'choice', region: 'World', title: 'Twice across the line',
      prompt: 'The dashed line is the Equator. Only one major river crosses it twice. Which river is this?',
      hints: ['Coastline added: the river reaches an ocean to the west.', 'It is the second-longest river in Africa.'],
      views: [{ svg: trace(fr, names, eq) }, { svg: mapped(fr, names, eq) }],
      answer: { choices: ['The Nile', 'The Congo', 'The Zambezi', 'The Amazon'], correct: 1 },
      reveal: { svg: mapped(fr, names, [...eq, L.ring(cross[0], 1, 12), L.ring(cross[cross.length - 1], 2, 12)]),
        notes: ['First crossing, heading north. This upper course is called the Lualaba.',
          'Second crossing, arcing back southwest toward the Atlantic. The Congo is the only major river to cross the Equator twice.'] },
      explain: 'Because its basin straddles the Equator, some part of the Congo is always in a rainy season.',
      sources: [wp('Congo River', 'Congo_River'), S.ne], _cross: cross.length });
  }
  { // Okavango
    const fr = mercFrame([9, -27, 37, -9]);
    const names = ['Cubango', 'Okavango'];
    const all = river(...names).coordinates.flat();
    const end = all.reduce((a, p) => p[0] > a[0] ? p : a, [-999, 0]);
    const start = all.reduce((a, p) => p[1] > a[1] ? p : a, [0, -90]);
    R.push({ id: 'okavango', kind: 'choice', region: 'World', title: 'A river with no sea',
      prompt: 'Which ocean does this river reach?',
      hints: ['Both coasts are now on the plate.', 'Its last stretch spreads into a fan about 250 km long.'],
      views: [{ svg: trace(fr, names) }, { svg: mapped(fr, names) }],
      answer: { choices: ['The Atlantic Ocean', 'The Indian Ocean', 'Neither'], correct: 2 },
      reveal: { svg: mapped(fr, names, [L.ring(end, 1, 15), L.ring(start, 2, 13)]),
        notes: ['The Okavango ends here, spreading into its delta in the Kalahari. It has no outlet to the sea: the water is evaporated or transpired.',
          'It rises in the highlands of Angola. Summer rain there sends a flood about 1,200 km downstream.'] },
      explain: 'A river only has to run downhill, and here downhill ends in a basin with no exit.',
      sources: [wp('Okavango River', 'Okavango_River'), wp('Okavango Delta', 'Okavango_Delta'), S.ne] });
  }
  { // Thames
    const fr = mercFrame([-3.7, 50.45, 2.0, 52.55]);
    const src = [-2.030, 51.694], mouth = [0.61, 51.5];
    R.push({ id: 'thames', kind: 'globe', region: 'World', title: 'No mountains required',
      prompt: 'No mountains feed this river. It begins at springs just 110 m above sea level. Pin its source.',
      hints: ['Coastline added to the plate.', 'It flows east through a capital city and out to the North Sea.'],
      views: [{ svg: trace(fr, 'Thames') }, { svg: mapped(fr, 'Thames', [], 10) }],
      answer: { lon: src[0], lat: src[1], full: 40, scale: 230, kmax: 36, name: 'Thames Head' },
      overlay: slim(river('Thames'), 0.01),
      reveal: { svg: mapped(fr, 'Thames', [L.ring(src, 1, 12), L.ring(mouth, 2, 14)], 10),
        notes: ['Thames Head, in the Cotswolds near Cirencester: a group of seasonal springs 110 m above sea level. When groundwater falls in dry spells, the river starts further downstream.',
          'From there it is 346 km (215 mi) to the North Sea. Some hold that the true source is Seven Springs, 18 km to the north on the River Churn; this round uses the traditional one.'] },
      explain: 'A river needs rain and a slope, not peaks. Here the rain sinks into low hills and comes back out as springs.',
      sources: [wp('Thames Head', 'Thames_Head'), wp('River Thames', 'River_Thames'), S.ne] });
  }
  { // Bosporus
    const fr = mercFrame([25.8, 39.75, 30.5, 41.85]);
    const fr2 = mercFrame([19, 34, 37, 46]);
    const ist = [28.98, 41.01];
    R.push({ id: 'bosporus', kind: 'globe', region: 'World', title: 'Two straits',
      prompt: 'Two narrow straits with a small sea between them. One very large city straddles the northern strait. Pin the city.',
      hints: ['Zoomed out: the fragment sits inside the box.', 'The northern strait links this small sea to the Black Sea.'],
      views: [{ svg: svg(fr, [L.sea(), L.land(10), L.scale()]) }, { svg: svg(fr2, [L.sea(), L.land(50), L.box([25.8, 39.75, 30.5, 41.85]), L.scale()]) }],
      answer: { lon: ist[0], lat: ist[1], full: 60, scale: 500, kmax: 30, name: 'Istanbul' },
      reveal: { svg: svg(fr, [L.sea(), L.land(10), L.scale(), L.ring([29.07, 41.12], 1, 13), L.dot(ist, 'Istanbul', { dy: 14, dx: -4, anchor: 'end' })]),
        notes: ['The Bosporus connects the Black Sea to the Sea of Marmara. At its narrowest it is about 700 m wide, the narrowest strait used for international navigation.',
          'It is also one of the boundaries between Europe and Asia, and Istanbul extends inland from both banks.'] },
      explain: 'A fragment with two pinch points and an enclosed sea is rare. Once you see it, the city has only one place to be.',
      sources: [wp('Bosporus', 'Bosporus'), S.ne] });
  }
  { // Three lakes at one scale
    const lakesL = [['Lake Superior', 'A'], ['Lake Michigan', 'B'], ['Lake Baikal', 'C']];
    const w = W, h = 240, kmpx = 5.6, k = 6371 / kmpx;
    const areas = {};
    const draw = (labels) => {
      let s = `<rect class="pl-paper" width="${w}" height="${h}"/>`;
      lakesL.forEach(([name, ch], i) => {
        const g = lake(name), c = d3.geoCentroid(g);
        areas[name] = d3.geoArea(g) * 6371 * 6371;
        const p = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(k).translate([60 + i * 120, 112]);
        s += `<path class="pl-lake" d="${d3.geoPath(p).digits(1)(slimPoly(g))}"/>`;
        s += `<text class="pl-letter2" x="${60 + i * 120}" y="${h - 34}" text-anchor="middle">${labels ? name.replace('Lake ', '') : ch}</text>`;
      });
      const len = 200 / kmpx;
      s += `<path class="pl-scale" d="M12,${h - 16}V${h - 12}H${(12 + len).toFixed(1)}V${h - 16}"/><text class="pl-t" x="${(12 + len + 5).toFixed(1)}" y="${h - 11}">200 km, same for all three</text>`;
      return `<svg class="plate-svg" viewBox="0 0 ${w} ${h}" role="img">${s}</svg>`;
    };
    const v0 = draw(false), rv = draw(true);
    const ratio = n => (areas[n] / areas['Lake Baikal']).toFixed(1);
    R.push({ id: 'lakes3', kind: 'choice', region: 'World', title: 'Area is not volume',
      prompt: 'Three lakes, drawn at the same scale. Which one holds the most water?',
      hints: ['One of these fills a rift valley.', 'The rift lake is 1,642 m deep at its deepest point.'],
      views: [{ svg: v0 }],
      answer: { choices: ['A', 'B', 'C', 'Too close to call'], correct: 2 },
      reveal: { svg: rv,
        notes: ['Lake Baikal is a rift lake, up to 1,642 m deep. It holds about 23,600 km³, some 22–23% of the world’s fresh surface water.',
          `That is more than all five North American Great Lakes combined, even though Superior covers ${ratio('Lake Superior')} times Baikal’s area and Michigan ${ratio('Lake Michigan')} times (measured from these outlines).`] },
      explain: 'The long, narrow outline is the giveaway. Baikal lies in a rift valley, and what it lacks in width it makes up in depth.',
      sources: [wp('Lake Baikal', 'Lake_Baikal'), S.ne] });
  }

  // ---------------------------------------------------------------- New York
  const boro = n => D.boroughs.features.find(f => f.properties.name === n).geometry;
  const allBoro = { type: 'GeometryCollection', geometries: D.boroughs.features.map(f => f.geometry) };
  { // Marble Hill
    const fr = mercFrame([-73.947, 40.845, -73.872, 40.893]);
    const x = [-73.9105, 40.8765];
    const base = [L.sea(), L.geom(allBoro, 'pl-land pl-land-ns'), L.cross(x), L.scale()];
    R.push({ id: 'marble-hill', kind: 'choice', region: 'NYC', title: 'The neighborhood that moved',
      prompt: 'The northern tip of Manhattan and the Bronx, unlabeled. Which borough is the ✕ in?',
      hints: ['The waterway just south of the ✕ was cut by engineers in 1895.', 'The borough boundary is now drawn on the plate.'],
      views: [{ svg: svg(fr, base) }, { svg: svg(fr, base) }, { svg: svg(fr, [L.sea(), L.geom(allBoro, 'pl-land pl-land-ns'), L.geom(boro('Manhattan'), 'pl-hl'), L.cross(x), L.scale()]) }],
      answer: { choices: ['The Bronx', 'Manhattan', 'Queens', 'None: it is north of the city line'], correct: 1 },
      reveal: { svg: svg(fr, [L.sea(), L.geom(allBoro, 'pl-land pl-land-ns'), L.geom(boro('Manhattan'), 'pl-hlfill'), L.cross(x), L.scale(), L.ring([-73.9125, 40.8733], 1, 10, { bx: -16, by: -10 }), L.ring([-73.909, 40.8795], 2, 10, { bx: 14, by: 12 })]),
        notes: ['The Harlem River Ship Canal, cut in 1895, sliced Marble Hill off the tip of Manhattan Island.',
          'The old creek around its north side was filled in 1914, joining it to the mainland. Marble Hill is still part of the borough of Manhattan, though it has a Bronx ZIP code.'] },
      explain: 'The shaded area is Manhattan. The boundary still follows a creek that no longer exists.',
      sources: [wp('Marble Hill, Manhattan', 'Marble_Hill,_Manhattan'), S.nyc] });
  }
  { // East River
    const fr = mercFrame([-74.06, 40.655, -73.78, 40.875]);
    const fr2 = mercFrame([-74.45, 40.38, -72.75, 41.32]);
    const A = [-73.995, 40.775], B = [-73.9655, 40.7435];
    R.push({ id: 'east-river', kind: 'choice', region: 'NYC', title: 'A river in name only',
      prompt: 'Two waterways flank Manhattan. One of them is not a river at all. Which?',
      hints: ['Zoomed out: follow each waterway to both of its ends.', 'Its current reverses direction with the tide.'],
      views: [{ svg: svg(fr, [L.sea(), L.land(10, 'pl-land pl-land-ns'), L.geom(allBoro, 'pl-land pl-land-ns'), L.letter(A, 'A'), L.letter(B, 'B'), L.scale()]) },
        { svg: svg(fr2, [L.sea(), L.land(10, 'pl-land pl-land-ns'), L.geom(allBoro, 'pl-land pl-land-ns'), L.letter([-73.975, 40.905], 'A'), L.letter([-73.865, 40.795], 'B'), L.scale()]) }],
      answer: { choices: ['A, on the west side', 'B, on the east side', 'Both are true rivers', 'Neither is a river'], correct: 1 },
      reveal: { svg: svg(fr2, [L.sea(), L.land(10, 'pl-land pl-land-ns'), L.geom(allBoro, 'pl-land pl-land-ns'), L.scale(), L.ring([-74.03, 40.67], 1, 11, { bx: -12, by: 12 }), L.ring([-73.72, 40.88], 2, 14)]),
        notes: ['South end: Upper New York Bay.', 'North end: Long Island Sound. The East River is a 16-mile saltwater tidal strait connecting the two, which is why its flow changes direction regularly.'] },
      explain: 'A is the Hudson. B joins two arms of the sea, so it is a strait, whatever the maps call it.',
      sources: [wp('East River', 'East_River'), S.nyc, S.ne] });
  }
  { // G train
    const csv = fs.readFileSync(path.join(ROOT, 'data/mta_stations.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
    const ids = ['G22', 'G24', 'G26', 'G28', 'G29', 'G30', 'G31', 'G32', 'G33', 'G34', 'G35', 'G36', 'A42', 'F20', 'F21', 'F22', 'F23', 'F24', 'F25', 'F26', 'F27'];
    const st = ids.map(id => { const r = csv.find(r => r[0] === id); if (!r) throw new Error('station ' + id); return { name: r[1], ll: [+r[3], +r[2]] }; });
    const fr = mercFrame([-74.075, 40.634, -73.865, 40.762]);
    const line = L.line(st.map(s => s.ll), 'pl-transit');
    const dots = fr2 => st.map(s => L.dot(s.ll, null, { cls: 'pl-stn', r: 2.4 })(fr2)).join('');
    const base = [L.sea(), L.land(10, 'pl-land pl-land-ns'), L.geom(allBoro, 'pl-land pl-land-ns'), line, L.raw(dots), L.scale()];
    R.push({ id: 'g-train', kind: 'choice', region: 'NYC', title: 'The crosstown',
      prompt: 'Station dots for one New York City subway line, on an unlabeled map. Which line is it?',
      hints: ['Count the boroughs it touches.', 'It has 21 stations and never crosses into Manhattan.'],
      views: [{ svg: svg(fr, base) }],
      answer: { choices: ['The L', 'The G', 'The 7', 'The J'], correct: 1 },
      reveal: { svg: svg(fr, [...base, L.text(st[0].ll, 'Court Sq', 'pl-t pl-halo', { dx: 6, dy: -4 }), L.text(st[20].ll, 'Church Av', 'pl-t pl-halo', { dx: 6, dy: 10 }), L.ring(st[0].ll, 1, 10, { bx: -12, by: 10 }), L.ring([-73.99, 40.735], 2, 16)]),
        notes: ['The G runs between Court Square in Long Island City, Queens, and Church Avenue in Kensington, Brooklyn: 21 stations.',
          'Manhattan, untouched. The G is the only non-shuttle service in the system that does not serve it.'] },
      explain: 'Every other full-length line bends toward Manhattan at some point. A line that stays parallel to the East River can only be the Brooklyn–Queens Crosstown.',
      sources: [wp('G (New York City Subway service)', 'G_(New_York_City_Subway_service)'), { t: 'Station coordinates: MTA data via the MTAPI project', u: 'https://github.com/jonthornton/MTAPI' }, S.nyc],
      _stations: st.map(s => s.name) });
  }

  // ---------------------------------------------------------------- deductions
  { // Wakhan: largest time jump
    const afg = country('Afghanistan'), chn = country('China');
    const key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3);
    const ring = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat(1).flat(1);
    const cs = new Set(ring(chn).map(key));
    const shared = ring(afg).filter(p => cs.has(key(p)));
    if (shared.length < 2) throw new Error('no shared border');
    const mid = [shared.reduce((a, p) => a + p[0], 0) / shared.length, shared.reduce((a, p) => a + p[1], 0) / shared.length];
    const fr = mercFrame([64, 32.5, 82, 41.5]);
    const fr2 = mercFrame([42, 15, 114, 53]);
    const clock = (cx, cy, hh, mm) => { const a = (hh % 12 + mm / 60) * 30 * Math.PI / 180, b = mm * 6 * Math.PI / 180; return `<circle class="pl-clock" cx="${cx}" cy="${cy}" r="17"/><path class="pl-hand" d="M${cx},${cy}L${(cx + 9 * Math.sin(a)).toFixed(1)},${(cy - 9 * Math.cos(a)).toFixed(1)}M${cx},${cy}L${(cx + 13 * Math.sin(b)).toFixed(1)},${(cy - 13 * Math.cos(b)).toFixed(1)}"/>`; };
    const clocks = f => { const p = pt(f, mid); return clock(p[0] - 46, p[1] + 34, 12, 0) + `<text class="pl-t pl-halo" x="${p[0] - 46}" y="${p[1] + 64}" text-anchor="middle">12:00</text>` + clock(p[0] + 50, p[1] - 30, 3, 30) + `<text class="pl-t pl-halo" x="${p[0] + 50}" y="${p[1]}" text-anchor="middle">3:30</text>`; };
    const hl = L.line(shared, 'pl-hl');
    R.push({ id: 'wakhan', kind: 'globe', region: 'World', title: 'Three and a half hours in one step',
      prompt: 'The shaded country\u2019s panhandle ends at a short border, drawn in red. Step across it and your watch jumps three and a half hours, the biggest clock change at any land border. Pin that border.',
      hints: ['Zoomed out: the same country, with more of the continent around it.', 'The country across the red border keeps its whole width on one clock.'],
      views: [{ svg: svg(fr, [L.sea(), L.land(50), L.geom(afg, 'pl-land2'), hl, L.scale(), L.raw(clocks)]) }, { svg: svg(fr2, [L.sea(), L.land(50), L.geom(afg, 'pl-land2'), hl, L.box([64, 32.5, 82, 41.5]), L.scale()]) }],
      answer: { lon: +mid[0].toFixed(2), lat: +mid[1].toFixed(2), full: 170, scale: 900, kmax: 10, name: 'the Afghanistan–China border' },
      overlay: slim(afg, 0.08),
      reveal: { svg: svg(fr, [L.sea(), L.land(50), L.geom(afg, 'pl-land2'), hl, L.scale(), L.ring(mid, 1, 12), L.ring([72.6, 36.95], 2, 15, { bx: -14, by: -14 })]),
        notes: ['The Afghanistan–China border: 92 km long, crossed at the Wakhjir Pass. Afghanistan keeps UTC+4:30 and China UTC+8, a 3.5-hour step.',
          'The panhandle that reaches out to it is the Wakhan Corridor.'] },
      explain: 'China spans five geographical time zones but runs on a single official time, so the mismatch piles up at its western edge.',
      sources: [wp('Afghanistan–China border', 'Afghanistan%E2%80%93China_border'), wp('Time in China', 'Time_in_China'), S.ne] });
  }
  { // Antipode of New York
    const anti = [NYC[0] + 180, -NYC[1]];
    const perth = place('Perth', 'Australia');
    const dPerth = Math.round(km(anti, perth) / 50) * 50;
    const dia = `<svg class="plate-svg" viewBox="0 0 360 230" role="img"><rect class="pl-paper" width="360" height="230"/><circle class="pl-globe" cx="180" cy="115" r="88"/><ellipse class="pl-eq" cx="180" cy="115" rx="88" ry="22" fill="none"/><path class="pl-dash" d="M129,46L231,184"/><circle class="pl-pt" cx="180" cy="115" r="2.5"/><circle class="pl-pt" cx="129" cy="46" r="4"/><text class="pl-t" x="121" y="38" text-anchor="end">New York</text><text class="pl-t" x="121" y="51" text-anchor="end">${NYC[1].toFixed(2)}°N, ${Math.abs(NYC[0]).toFixed(2)}°W</text><circle class="pl-q" cx="231" cy="184" r="9"/><text class="pl-letter" x="231" y="188.5" text-anchor="middle">?</text><text class="pl-t" x="188" y="111">center</text></svg>`;
    R.push({ id: 'antipode', kind: 'globe', region: 'NYC', title: 'Straight down from City Hall',
      prompt: 'Dig straight down from New York City, through the center of the Earth. Pin the place where you come out.',
      hints: ['Flip the latitude from north to south, and shift the longitude by 180°.', `New York is at ${NYC[1].toFixed(2)}°N, ${Math.abs(NYC[0]).toFixed(2)}°W, so the exit is at ${NYC[1].toFixed(2)}°S, ${anti[0].toFixed(2)}°E.`],
      views: [{ svg: dia }],
      answer: { lon: +anti[0].toFixed(2), lat: +anti[1].toFixed(2), full: 260, scale: 1500, kmax: 4.5, name: 'New York’s antipode' },
      reveal: { svg: dia, notes: [`Open water: the southern Indian Ocean, about ${dPerth.toLocaleString('en-US')} km southwest of Perth.`,
        'The rule works anywhere. Keep the latitude number and change hemisphere; move the longitude halfway around.'] },
      explain: 'Not China: China is in the northern hemisphere too, and an antipode always swaps hemispheres.',
      assumptions: 'A straight line through the center of a spherical Earth, from Natural Earth’s point for New York.',
      sources: [S.ne] });
  }
  { // New York to Delhi great circle
    const fr = mercFrame([-100, -4, 100, 76]);
    const it = d3.geoInterpolate(NYC, DEL);
    const gc = Array.from({ length: 121 }, (_, i) => it(i / 120));
    const peak = gc.reduce((a, p) => p[1] > a[1] ? p : a, [0, -90]);
    const gcKm = km(NYC, DEL);
    // rhumb-line length on a sphere
    const rad = Math.PI / 180, f1 = NYC[1] * rad, f2 = DEL[1] * rad, dl = (DEL[0] - NYC[0]) * rad;
    const dpsi = Math.log(Math.tan(Math.PI / 4 + f2 / 2) / Math.tan(Math.PI / 4 + f1 / 2)), q = (f2 - f1) / dpsi;
    const rhKm = Math.sqrt((f2 - f1) ** 2 + (q * dl) ** 2) * 6371;
    const base = [L.sea(), L.land(50), L.seg(NYC, DEL), L.dot(NYC, 'New York', { dy: 14, dx: -8 }), L.dot(DEL, 'Delhi', { dy: 14, dx: -6 })];
    R.push({ id: 'nyc-delhi', kind: 'choice', region: 'NYC', title: 'The long way is the short way',
      prompt: 'The dashed line is straight on this flat map. The shortest route from New York to Delhi actually passes over…',
      hints: ['On a map like this one, the shortest path between two points bows toward the pole.', 'The route peaks north of the Arctic Circle.'],
      views: [{ svg: svg(fr, base) }],
      answer: { choices: ['Morocco and the Mediterranean', 'Britain and Germany', 'Greenland and northern Norway', 'Alaska and Siberia'], correct: 2 },
      reveal: { svg: svg(fr, [...base, L.line(gc, 'pl-hl'), L.ring(peak, 1, 12), L.ring([2, 36.5], 2, 12)]),
        notes: [`The great-circle route, about ${(Math.round(gcKm / 50) * 50).toLocaleString('en-US')} km. It crosses Greenland, peaks at ${peak[1].toFixed(1)}°N over the Norwegian Sea, and comes down across Norway, Finland, Russia and Central Asia.`,
          `The straight-looking line keeps one compass bearing the whole way. It runs about ${(Math.round(rhKm / 50) * 50).toLocaleString('en-US')} km, roughly ${Math.round((rhKm / gcKm - 1) * 100)}% longer.`] },
      explain: 'This map stretches the far north, so a path that looks like a detour over the Arctic is really the tight line on the globe.',
      assumptions: 'Shortest path over a spherical Earth between Natural Earth’s points for New York and New Delhi. Real flights bend with winds and airspace.',
      sources: [S.ne], _gc: { gcKm, rhKm, peak } });
  }
  { // New York's latitude across Europe
    const fr = mercFrame([-12, 29, 52, 62]);
    const cities = [['Madrid', 'Spain'], ['Naples', 'Italy'], ['Thessaloniki', 'Greece'], ['Istanbul', 'Turkey'], ['Baku', 'Azerbaijan']].map(([n, c]) => [n, place(n, c)]);
    const rome = place('Rome', 'Italy');
    const base = [L.sea(), L.land(50), L.borders('pl-border pl-border-lt')];
    R.push({ id: 'nyc-parallel', kind: 'parallel', region: 'NYC', title: 'Due east of Manhattan',
      prompt: 'Drag the line to New York City’s latitude.',
      hints: [`New York is at ${NYC[1].toFixed(2)}°N. The top edge of this map is 62°N and the bottom edge is 29°N.`, `Rome is now marked. It is at ${rome[1].toFixed(1)}°N.`],
      views: [{ svg: svg(fr, base), geo: fr.geo }, { svg: svg(fr, base), geo: fr.geo }, { svg: svg(fr, [...base, L.dot(rome, 'Rome', { dy: -6 })]), geo: fr.geo }],
      answer: { lat: +NYC[1].toFixed(2), full: 0.6, zero: 9, name: 'New York’s latitude' },
      reveal: { svg: svg(fr, [...base, L.parallel(NYC[1], 'pl-ans'), ...cities.map(([n, ll], i) => L.dot(ll, n, { dy: i % 2 ? 13 : -7, dx: i === 4 ? -4 : 5, anchor: i === 4 ? 'end' : undefined })), L.dot(rome, 'Rome', { dy: -6 }), L.ring(cities[0][1], 1, 11, { bx: -12, by: 12 }), L.ring(rome, 2, 10)]),
        notes: ['Start at Madrid and read east: Naples, Thessaloniki, Istanbul and Baku all sit within half a degree of New York’s latitude.',
          `Rome, at ${rome[1].toFixed(1)}°N, is further north than New York.`] },
      explain: 'New York shares its latitude with the Mediterranean. Most of Europe lies north of it.',
      sources: [S.ne], _cities: cities });
  }
  { // Tropic of Cancer across India
    const fr = mercFrame([66, 5, 99, 38]);
    const cities = [['Ahmedabad', 'India'], ['Bhopal', 'India'], ['Ranchi', 'India'], ['Kolkata', 'India']].map(([n, c]) => [n, place(n, c)]);
    const base = [L.sea(), L.land(50)];
    R.push({ id: 'tropic-india', kind: 'parallel', region: 'India', title: 'Where the sun turns back',
      prompt: 'The Tropic of Cancer cuts across India. Drag the line to it.',
      hints: ['The Tropic of Cancer is at about 23.4°N.', `Kolkata is now marked. It is at ${cities[3][1][1].toFixed(1)}°N.`],
      views: [{ svg: svg(fr, base), geo: fr.geo }, { svg: svg(fr, base), geo: fr.geo }, { svg: svg(fr, [...base, L.dot(cities[3][1], 'Kolkata', { dy: 12 })]), geo: fr.geo }],
      answer: { lat: 23.44, full: 0.5, zero: 8, name: 'the Tropic of Cancer' },
      reveal: { svg: svg(fr, [...base, L.parallel(23.436, 'pl-ans'), ...cities.map(([n, ll], i) => L.dot(ll, n, { dy: i === 0 ? 13 : i === 3 ? 14 : -6, dx: i === 3 ? 12 : 5 })), L.ring([69.6, 23.44], 1, 10, { bx: -10, by: 12 }), L.ring(cities[3][1], 2, 10, { bx: 12, by: 12 })]),
        notes: ['The line (23.44°N) comes ashore in Gujarat and crosses eight Indian states: Gujarat, Rajasthan, Madhya Pradesh, Chhattisgarh, Jharkhand, West Bengal, Tripura and Mizoram.',
          'Kolkata is just south of it. Ahmedabad, Bhopal and Ranchi all lie within half a degree.'] },
      explain: 'It splits the country nearly in half by latitude: Delhi and the north sit outside the tropics, the whole peninsula inside.',
      sources: [wp('Tropic of Cancer', 'Tropic_of_Cancer'), S.ne], _cities: cities });
  }

  // ================================================================ second batch
  const clockFace = (cx, cy, hh, mm) => { const a = (hh % 12 + mm / 60) * 30 * Math.PI / 180, b = mm * 6 * Math.PI / 180; return `<circle class="pl-clock" cx="${cx}" cy="${cy}" r="15"/><path class="pl-hand" d="M${cx},${cy}L${(cx + 8 * Math.sin(a)).toFixed(1)},${(cy - 8 * Math.cos(a)).toFixed(1)}M${cx},${cy}L${(cx + 11.5 * Math.sin(b)).toFixed(1)},${(cy - 11.5 * Math.cos(b)).toFixed(1)}"/>`; };
  { // Strait of Gibraltar
    const fr = await sat('gibraltar', [-18, 26, 14, 46]);
    const gap = [-5.6, 35.95];
    R.push({ id: 'gibraltar', kind: 'imgpin', region: 'World', opener: true, title: 'Two continents, one gap',
      prompt: 'Two continents almost touch in this view. Tap the gap between them.',
      hints: ['An ocean lies to the west and an enclosed sea to the east.', 'The gap is at the southern tip of the square peninsula.'],
      views: [imgView(fr, 'gibraltar')],
      answer: { lon: gap[0], lat: gap[1], full: 60, scale: 300, name: 'the Strait of Gibraltar' },
      reveal: { svg: svg(fr, [L.img('img/gibraltar.jpg'), L.ring(gap, 1, 13), L.ring([-2.2, 36.1], 2, 13, { bx: 12, by: -12 })]),
        notes: ['The Strait of Gibraltar: 14.2 km wide at its narrowest, between Spain and Gibraltar on one side and Morocco on the other.',
          'Water runs both ways at once. Lighter Atlantic water pours east at the surface, while a smaller flow of saltier, denser Mediterranean water heads west underneath.'] },
      explain: 'It is the only natural opening between the Mediterranean and the open ocean, and it is 300 to 900 m deep.',
      sources: [wp('Strait of Gibraltar', 'Strait_of_Gibraltar'), S.nasa] });
  }
  { // Strait of Hormuz
    const fr = await sat('hormuz', [42, 12, 68, 34]);
    const gap = [56.3, 26.55];
    R.push({ id: 'hormuz', kind: 'imgpin', region: 'World', opener: true, title: 'The narrow door',
      prompt: 'A quarter of the world’s seaborne oil trade squeezes through one gap in this view. Tap it.',
      hints: ['The oil comes out of the long, shallow gulf at the center of the image.', 'Find the point where that gulf opens toward the ocean, past a horn of land.'],
      views: [imgView(fr, 'hormuz')],
      answer: { lon: gap[0], lat: gap[1], full: 80, scale: 320, name: 'the Strait of Hormuz' },
      reveal: { svg: svg(fr, [L.img('img/hormuz.jpg'), L.ring(gap, 1, 13), L.ring([51.5, 27.2], 2, 16)]),
        notes: ['The Strait of Hormuz, 39 km wide at its narrowest. Iran is on the north shore; the horn on the south side is Oman’s Musandam Peninsula.',
          'It is the only sea exit from the Persian Gulf. Over 2023–2025, a quarter of seaborne oil trade and a fifth of the world’s liquefied natural gas passed through.'] },
      explain: 'A gulf with one mouth makes the mouth matter. Follow the water out and there is only one way to go.',
      sources: [wp('Strait of Hormuz', 'Strait_of_Hormuz'), S.nasa] });
  }
  { // Ganges Delta
    const fr = await sat('gangesdelta', [76, 12, 100, 30]);
    const mouth = [89.6, 21.9];
    R.push({ id: 'ganges-delta', kind: 'imgpin', region: 'India', opener: true, title: 'The largest delta',
      prompt: 'Two great rivers meet in this view and build the largest river delta in the world. Tap the delta’s seaward edge, where it meets the bay.',
      hints: ['One river arrives from the west along the foot of the mountains; the other swings in from the north-east.', 'The delta fills the head of the bay.'],
      views: [imgView(fr, 'gangesdelta')],
      answer: { lon: mouth[0], lat: mouth[1], full: 180, scale: 350, name: 'the Ganges Delta' },
      reveal: { svg: svg(fr, [L.img('img/gangesdelta.jpg'), L.ring(mouth, 1, 20), L.ring([89.7, 25.6], 2, 14)]),
        notes: ['The Ganges Delta: more than 105,000 km², about two-thirds of it in Bangladesh and a third in West Bengal. Its seaward fringe is the Sundarbans, the world’s largest mangrove region.',
          'The Brahmaputra comes down from the north-east here to join the Ganges. Their combined water builds the delta, from the Hooghly in the west to the Meghna in the east.'] },
      explain: 'Read the bay as a funnel: everything draining the south side of the Himalaya ends up at its head.',
      sources: [wp('Ganges Delta', 'Ganges_Delta'), S.nasa] });
  }
  { // Singapore
    const fr = await sat('malaya', [94, -6, 112, 10]);
    const sg = [103.833, 1.283];
    R.push({ id: 'singapore', kind: 'imgpin', region: 'World', opener: true, title: 'End of the peninsula',
      prompt: 'A city-state sits just off the very tip of the long peninsula in this view. Tap it.',
      hints: ['The peninsula runs down from the top of the image, alongside a long island.', 'The city is about one degree north of the Equator.'],
      views: [imgView(fr, 'malaya')],
      answer: { lon: sg[0], lat: sg[1], full: 50, scale: 260, name: 'Singapore' },
      reveal: { svg: svg(fr, [L.img('img/malaya.jpg'), L.ring(sg, 1, 13), L.ring([100.3, 3.6], 2, 15)]),
        notes: ['Singapore, off the southern tip of the Malay Peninsula, about one degree of latitude (137 km) north of the Equator.',
          'The channel between the peninsula and the long island of Sumatra is the Strait of Malacca. Singapore sits where it opens out.'] },
      explain: 'A port at the end of a peninsula sees every ship that rounds it. The tip is the place to look.',
      sources: [wp('Singapore', 'Singapore'), S.nasa] });
  }
  { // Panama Canal
    const fr = await sat('panama', [-96, 0, -68, 22]);
    const canal = [-79.75, 9.12];
    R.push({ id: 'panama', kind: 'imgpin', region: 'World', opener: true, title: 'The shortcut',
      prompt: 'Somewhere in this view a canal joins two oceans. Tap the place where it cuts through.',
      hints: ['It crosses the land bridge at its narrowest point.', 'The land bridge bends into an S. The canal is on the bend, where the land runs east–west.'],
      views: [imgView(fr, 'panama')],
      answer: { lon: canal[0], lat: canal[1], full: 60, scale: 300, name: 'the Panama Canal' },
      reveal: { svg: svg(fr, [L.img('img/panama.jpg'), L.ring(canal, 1, 10, { bx: 10, by: 10 }), L.ring([-81.7, 8.35], 2, 10, { bx: -10, by: -10 })]),
        notes: ['The Panama Canal: 82 km across the narrowest point of the Isthmus of Panama, opened in 1914. Locks lift ships to Gatun Lake, about 26 m above the sea.',
          'Here the isthmus runs east–west, with the Atlantic side to the north. So a ship crossing from the Atlantic to the Pacific travels from north-west to south-east, and the canal’s Atlantic entrance is west of its Pacific one.'] },
      explain: 'Find the thinnest strip between the two oceans. The canal’s builders did the same.',
      sources: [wp('Panama Canal', 'Panama_Canal'), S.nasa] });
  }
  { // Lake Tanganyika
    const fr = await sat('riftlakes', [22, -16, 46, 5]);
    const poly = slim(lake('Lake Tanganyika'), 0.06).coordinates[0];
    R.push({ id: 'tanganyika', kind: 'imgpin', region: 'World', opener: true, title: 'Long, thin and deep',
      prompt: 'Three great lakes sit in this view. Tap the one that is the longest freshwater lake in the world.',
      hints: ['It is not the big round one.', 'Two of the lakes are long and thin. The longer of the two is the answer.'],
      views: [imgView(fr, 'riftlakes')],
      answer: { region: poly, lon: 29.6, lat: -6.3, name: 'Lake Tanganyika', miss: 'a different lake' },
      reveal: { svg: svg(fr, [L.img('img/riftlakes.jpg'), L.ring([29.6, -6.3], 1, 22), L.ring([29.3, -3.6], 2, 10, { bx: -12, by: -10 })]),
        notes: ['Lake Tanganyika: 673 km long and up to 1,470 m deep. It is the world’s longest freshwater lake, and second only to Baikal in both depth and volume.',
          'Four countries share its shores: Burundi, here at the northern tip, with DR Congo, Tanzania and Zambia.'] },
      explain: 'It lies in the Albertine Rift, the western branch of the East African Rift. A long, narrow, straight-sided lake is the signature of a rift.',
      sources: [wp('Lake Tanganyika', 'Lake_Tanganyika'), S.nasa, S.ne] });
  }
  { // New York from orbit
    const fr = await sat('northeast', [-84, 34, -64, 48]);
    const nyc = [-74.0, 40.71];
    R.push({ id: 'nyc-space', kind: 'imgpin', region: 'NYC', opener: true, title: 'Home, from orbit',
      prompt: 'The Atlantic coast of North America. Tap New York City.',
      hints: ['It sits where a long island meets the mainland.', 'The island is 190 km long and points straight at the city from the east.'],
      views: [imgView(fr, 'northeast')],
      answer: { lon: nyc[0], lat: nyc[1], full: 40, scale: 220, name: 'New York City' },
      reveal: { svg: svg(fr, [L.img('img/northeast.jpg'), L.ring(nyc, 1, 12, { bx: -12, by: 12 }), L.ring([-72.7, 40.9], 2, 13)]),
        notes: ['New York City, at the western end of Long Island, where the island all but touches the mainland.',
          'Long Island: about 190 km long and 37 km at its widest, with Brooklyn and Queens on its western end and Long Island Sound to its north.'] },
      explain: 'From orbit the city is hard to see. Its harbor is easy: find the one long island on this coast and follow it west.',
      sources: [wp('Long Island', 'Long_Island'), S.nasa, S.ne] });
  }
  { // Indira Point
    const fr = mercFrame([88.3, 5.5, 99.0, 14.2]);
    const fr2 = mercFrame([70, 1, 104, 27]);
    const ip = [93.83, 6.78];
    let tip = 90; D.land10.features.forEach(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(p => p[0].forEach(c => { if (c[0] > 76.5 && c[0] < 78.5 && c[1] > 7.5 && c[1] < 9 && c[1] < tip) tip = c[1]; })));
    R.push({ id: 'indira-point', kind: 'globe', region: 'India', title: 'Further south than the cape',
      prompt: 'India’s southernmost point is not on the mainland. It is at the end of this chain of islands. Pin it.',
      hints: ['Zoomed out: the fragment sits inside the box.', 'It is on the last island of the chain, 145 km from the nearest Indonesian island.'],
      views: [{ svg: svg(fr, [L.sea(), L.land(10), L.scale()]) }, { svg: svg(fr2, [L.sea(), L.land(50), L.box([88.3, 5.5, 99.0, 14.2]), L.scale()]) }],
      answer: { lon: ip[0], lat: ip[1], full: 80, scale: 500, kmax: 12, name: 'Indira Point' },
      reveal: { svg: svg(fr2, [L.sea(), L.land(50), L.scale(), L.ring(ip, 1, 11), L.ring([77.55, tip], 2, 11, { bx: -12, by: -10 })]),
        notes: ['Indira Point, on Great Nicobar Island at 6.78°N: the southernmost point of India’s territory. It sank about 4.25 m in the 2004 earthquake.',
          `The mainland ends here, at ${tip.toFixed(2)}°N, more than a degree of latitude further north.`] },
      explain: 'The Andaman and Nicobar chain reaches almost to Sumatra. Indonesia’s Rondo Island is only 145 km from Indira Point.',
      sources: [wp('Indira Point', 'Indira_Point'), S.ne] });
  }
  { // Siliguri Corridor
    const fr = mercFrame([84.5, 20.8, 97.8, 29.6]);
    const neck = [88.35, 26.6];
    const base = [L.sea(), L.land(50), L.geom(country('India'), 'pl-land2')];
    R.push({ id: 'siliguri', kind: 'globe', region: 'India', title: 'The neck',
      prompt: 'The shaded country’s eight north-eastern states hang on by one strip of land about 20 km wide. Pin the strip.',
      hints: ['Look for the pinch point, where two neighbors squeeze the shaded country from north-west and south-east.', 'It lies between Nepal and Bangladesh, in West Bengal.'],
      views: [{ svg: svg(fr, [...base, L.scale()]) }],
      answer: { lon: neck[0], lat: neck[1], full: 60, scale: 400, kmax: 12, name: 'the Siliguri Corridor' },
      reveal: { svg: svg(fr, [...base, L.scale(), L.ring(neck, 1, 11, { bx: -12, by: -10 }), L.ring([93, 26.3], 2, 22)]),
        notes: ['The Siliguri Corridor, the “Chicken’s Neck”: 20–22 km wide at its narrowest, with Nepal to the north-west, Bangladesh to the south-east and Bhutan to the north.',
          'Everything beyond it, eight states in all, has no other land connection to the rest of India.'] },
      explain: 'On a map of India the north-east looks attached. At this scale you can see how nearly it is not.',
      sources: [wp('Siliguri Corridor', 'Siliguri_Corridor'), S.ne] });
  }
  { // Which borough is on the mainland
    const fr = mercFrame([-74.32, 40.47, -73.62, 40.95]);
    const pos = { A: [-74.15, 40.58], B: [-73.972, 40.775], C: [-73.95, 40.645], D: [-73.81, 40.715], E: [-73.865, 40.85] };
    const base = [L.sea(), L.land(10, 'pl-land pl-land-ns'), L.geom(allBoro, 'pl-land2'), L.scale()];
    const letters = Object.entries(pos).map(([ch, ll]) => L.letter(ll, ch));
    R.push({ id: 'bronx-mainland', kind: 'choice', region: 'NYC', title: 'City of islands',
      prompt: 'New York’s five boroughs, shaded and lettered. Only one of them lies mostly on the North American mainland. Which?',
      hints: ['Two boroughs are islands, and two more share the end of a much longer island.', 'Look for the shaded borough with dry land, and no water, along its northern edge.'],
      views: [{ svg: svg(fr, [...base, ...letters]) }],
      answer: { choices: ['A', 'B', 'C', 'D', 'E'], correct: 4 },
      reveal: { svg: svg(fr, [...base, ...letters, L.ring([-73.86, 40.905], 1, 12, { bx: 14, by: 8 }), L.ring([-73.93, 40.83], 2, 9, { bx: -11, by: 11 })]),
        notes: ['E is the Bronx, the only part of the city that is almost entirely on the mainland. Its northern edge is a land border.',
          'The Harlem River separates it from Manhattan (B). Staten Island (A) is an island too, and Brooklyn (C) and Queens (D) sit on the western end of Long Island.'] },
      explain: 'Four of the five boroughs need a bridge or a tunnel to reach the continent. Manhattan’s one mainland scrap, Marble Hill, has a round of its own.',
      sources: [wp('The Bronx', 'The_Bronx'), wp('Long Island', 'Long_Island'), S.nyc, S.ne] });
  }
  { // Diomede Islands
    const fr = mercFrame([-172.5, 64.3, -164.5, 67.0]);
    const fr2 = azFrame([-170, 60], 34);
    const mid = [-169.0, 65.77];
    const clocks = f => { const p = pt(f, mid); return clockFace(p[0] - 62, p[1] + 6, 9, 0) + `<text class="pl-t pl-halo" x="${p[0] - 62}" y="${p[1] + 34}" text-anchor="middle">Tue 9:00</text>` + clockFace(p[0] + 62, p[1] + 6, 12, 0) + `<text class="pl-t pl-halo" x="${p[0] + 62}" y="${p[1] + 34}" text-anchor="middle">Mon 12:00</text>`; };
    const dots = [L.dot([-169.06, 65.78], null, { cls: 'pl-q', r: 3 }), L.dot([-168.93, 65.755], null, { cls: 'pl-q', r: 3 })];
    R.push({ id: 'diomede', kind: 'globe', region: 'World', title: 'Tomorrow, 3.8 km away',
      prompt: 'Two islands, 3.8 km apart. The clocks on the western one run 21 hours ahead of the eastern one. Pin the islands.',
      hints: ['Zoomed out: the fragment sits inside the box.', 'One island is Russian and the other American.'],
      views: [{ svg: svg(fr, [L.sea(), L.land(10), ...dots, L.scale(), L.raw(clocks)]) }, { svg: svg(fr2, [L.sea(), L.land(50), L.circle(mid, 330, 'pl-box')]) }],
      answer: { lon: mid[0], lat: mid[1], full: 120, scale: 800, kmax: 70, name: 'the Diomede Islands' },
      reveal: { svg: svg(fr, [L.sea(), L.land(10), ...dots, L.scale(), L.ring(mid, 1, 13)]),
        notes: ['The Diomede Islands, in the middle of the Bering Strait. Big Diomede belongs to Russia and Little Diomede to the United States.',
          'The border between them is also the International Date Line here, which is why they are nicknamed Tomorrow Island and Yesterday Island. The gap is 21 hours, or 20 in summer.'] },
      explain: 'Two continents nearly touching, and a day’s difference across the gap: only one place fits.',
      sources: [wp('Diomede Islands', 'Diomede_Islands'), S.ne] });
  }
  { // Point Nemo
    const nemo = [-123.393, -48.877];
    const fr = azFrame([-125, -42], 58);
    const base = [L.sea(), L.land(50)];
    R.push({ id: 'point-nemo', kind: 'globe', region: 'World', title: 'The loneliest point',
      prompt: 'Somewhere in this ocean is the point farthest from any land on Earth. Pin it.',
      hints: ['It is in the southern half of this ocean, far from every coast in the picture.', 'It lies at about 49°S, some 2,700 km from land in every direction.'],
      views: [{ svg: svg(fr, base) }],
      answer: { lon: nemo[0], lat: nemo[1], full: 400, scale: 1500, kmax: 1.2, name: 'Point Nemo' },
      reveal: { svg: svg(fr, [...base, L.circle(nemo, 2688), L.ring(nemo, 1, 9)]),
        notes: ['Point Nemo, the oceanic pole of inaccessibility. The circle is 2,688 km in radius and touches land in only three places: an islet of Ducie Island to the north, Motu Nui off Easter Island to the north-east and Maher Island off Antarctica to the south.',
          'No regular ship or air route passes within 400 km. When the International Space Station flies overhead, its crew are sometimes the nearest people.'] },
      explain: 'Space agencies use the emptiness. Hundreds of retired spacecraft have been steered down into this patch of the South Pacific.',
      sources: [wp('Pole of inaccessibility (Point Nemo)', 'Point_Nemo'), S.ne] });
  }
  { // Danube
    const fr = mercFrame([6.5, 41.5, 31.5, 50.8]);
    const names = ['Danube', 'Donau'], mouth = [29.65, 45.2];
    R.push({ id: 'danube', kind: 'globe', region: 'World', title: 'Four capitals downstream',
      prompt: 'This river passes four capital cities on its way across a continent. Pin the place where it reaches the sea.',
      hints: ['Coastline added to the plate.', 'It rises in Germany’s Black Forest and flows east.'],
      views: [{ svg: trace(fr, names) }, { svg: mapped(fr, names) }],
      answer: { lon: mouth[0], lat: mouth[1], full: 110, scale: 600, kmax: 12, name: 'the Danube Delta', along: { km: 75, pct: 0.6, what: 'the river' } },
      overlay: slim(river(...names)),
      reveal: { svg: mapped(fr, names, [L.ring(mouth, 1, 13), L.ring([8.2, 48.1], 2, 11, { bx: 12, by: -12 })]),
        notes: ['The Danube reaches the Black Sea through the Danube Delta, in Romania and Ukraine.',
          'It starts in the Black Forest and runs about 2,850 km, passing through or along ten countries. The four capitals are Vienna, Bratislava, Budapest and Belgrade.'] },
      explain: 'Most of Europe’s big rivers drain north or west to the Atlantic side. This is the one that goes the other way.',
      sources: [wp('Danube', 'Danube'), S.ne] });
    R[R.length - 1].explain = 'Four capitals in a row along one river narrows it to a single candidate, and that river runs east.';
  }
  { // Hudson: where the tide stops
    const fr = mercFrame([-77.2, 40.25, -70.8, 43.75]);
    const troy = [-73.69, 42.75];
    const base = [L.sea(), L.land(10), L.river('Hudson'), L.scale()];
    R.push({ id: 'hudson-tide', kind: 'imgpin', region: 'NYC', title: 'The river that flows two ways',
      prompt: 'The ocean’s tide pushes far up this river from New York Harbor. Tap the point on the river where the tide finally stops.',
      hints: ['The tide reaches more than 200 km inland.', 'It is stopped by a dam.'],
      views: [{ svg: svg(fr, base), geo: fr.geo }],
      answer: { lon: troy[0], lat: troy[1], full: 22, scale: 70, name: 'the Federal Dam at Troy' },
      reveal: { svg: svg(fr, [...base, L.ring(troy, 1, 11), L.ring([-74.02, 40.7], 2, 11, { bx: -12, by: 12 })]),
        notes: ['The Federal Dam at Troy, about 220 km upriver. Below it the Hudson rises and falls with the tide.',
          'The harbor end. The Mohican name for the river, Muh-he-kun-ne-tuk, means “river that flows two ways”.'] },
      explain: 'The Hudson is 507 km long, from the Adirondacks to the sea. Almost half of that length is tidal.',
      sources: [wp('Hudson River', 'Hudson_River'), S.ne] });
  }

  // ================================================================ third batch: the rest of the world
  { // Lake Baikal
    const fr = await sat('baikal', [96, 46, 116, 60]);
    const poly = slim(lake('Lake Baikal'), 0.06).coordinates[0];
    R.push({ id: 'baikal', kind: 'imgpin', region: 'World', opener: true, title: 'A fifth of the fresh water',
      prompt: 'One lake in this view holds more than a fifth of all the fresh water on the Earth’s surface. Tap it.',
      hints: ['It is long, narrow and curved, like a crescent.', 'It fills a rift, a crack where the crust is pulling apart.'],
      views: [imgView(fr, 'baikal')],
      answer: { region: poly, lon: 108.0, lat: 53.5, name: 'Lake Baikal' },
      reveal: { svg: svg(fr, [L.img('img/baikal.jpg'), L.ring([108.0, 53.5], 1, 24), L.ring([104.2, 51.75], 2, 9, { bx: -11, by: -9 })]),
        notes: ['Lake Baikal, in Siberia: 636 km long and 1,642 m deep, the deepest lake in the world. It holds 22–23% of the world’s fresh surface water.',
          'The south-western tip. The lake lies in the Baikal Rift, which is why it is so narrow and so deep.'] },
      explain: 'Area is a poor guide to volume. Baikal is the largest freshwater lake by volume because of its depth.',
      sources: [wp('Lake Baikal', 'Lake_Baikal'), S.nasa, S.ne] });
  }
  { // Cook Strait
    const fr = await sat('newzealand', [164, -48.5, 180, -33.5]);
    const gap = [174.5, -41.25];
    R.push({ id: 'cook-strait', kind: 'imgpin', region: 'World', opener: true, title: 'Between two islands',
      prompt: 'A country made of two main islands. Tap the strait that separates them.',
      hints: ['The two islands lie end to end.', 'The gap is only 22 km wide at its narrowest.'],
      views: [imgView(fr, 'newzealand')],
      answer: { lon: gap[0], lat: gap[1], full: 50, scale: 250, name: 'Cook Strait' },
      reveal: { svg: svg(fr, [L.img('img/newzealand.jpg'), L.ring(gap, 1, 12), L.ring([171.5, -39.6], 2, 16)]),
        notes: ['Cook Strait, between New Zealand’s North and South Islands. It is 22 km wide at its narrowest.',
          'The Tasman Sea is on this side and the open South Pacific on the other. The strait is named after James Cook, who sailed through it in 1770.'] },
      explain: 'Two long islands end to end leave one obvious place for a strait.',
      sources: [wp('Cook Strait', 'Cook_Strait'), S.nasa] });
  }
  { // Mouth of the Amazon
    const fr = await sat('amazon', [-64, -9, -42, 7]);
    const mouth = [-50.2, 0.3];
    R.push({ id: 'amazon-mouth', kind: 'imgpin', region: 'World', opener: true, title: 'A fifth of the world’s river water',
      prompt: 'One river carries about a fifth of all the river water that reaches the oceans. It ends in this view. Tap its mouth.',
      hints: ['It flows from west to east, close to the Equator.', 'Its mouth is wide enough to hold a very large island.'],
      views: [imgView(fr, 'amazon')],
      answer: { lon: mouth[0], lat: mouth[1], full: 170, scale: 400, name: 'the mouth of the Amazon' },
      reveal: { svg: svg(fr, [L.img('img/amazon.jpg'), L.ring([-50.3, 0.6], 1, 11, { bx: 11, by: 11 }), L.ring([-49.6, -1.05], 2, 10, { bx: 12, by: -11 })]),
        notes: ['The mouth of the Amazon, on the Atlantic coast of Brazil. The river’s average flow is 215,000 to 230,000 cubic meters a second, the largest of any river.',
          'Marajó, the island in the mouth. It is described as the world’s largest island formed by a river and the sea together.'] },
      explain: 'A rainforest this size has to drain somewhere. Follow the green to the coast.',
      sources: [wp('Amazon River', 'Amazon_River'), S.nasa] });
  }
  { // Mississippi River Delta
    const fr = await sat('gulf', [-100, 22, -80, 36]);
    const tip = [-89.3, 29.2];
    R.push({ id: 'mississippi-delta', kind: 'imgpin', region: 'World', opener: true, title: 'The bird’s foot',
      prompt: 'A river that drains two-fifths of the contiguous United States reaches the sea in this view. Tap the delta it has built.',
      hints: ['The sea is the gulf on the south coast.', 'Look for a finger of land poking out into the gulf.'],
      views: [imgView(fr, 'gulf')],
      answer: { lon: tip[0], lat: tip[1], full: 70, scale: 300, name: 'the Mississippi River Delta' },
      reveal: { svg: svg(fr, [L.img('img/gulf.jpg'), L.ring(tip, 1, 12), L.ring([-91.0, 33.2], 2, 15)]),
        notes: ['The Bird’s Foot Delta of the Mississippi, in Louisiana, pushing out into the Gulf of Mexico. The river built it from sand, silt and clay over roughly the last 4,500 years.',
          'Upstream. The river drains about 41% of the contiguous United States, and its sediment ends up at the delta.'] },
      explain: 'Most coasts are worn back by the sea. A delta is a place where a river is winning.',
      sources: [wp('Mississippi River Delta', 'Mississippi_River_Delta'), S.nasa] });
  }
  { // Madagascar: windward and leeward
    const fr = await sat('madagascar', [38, -27, 56, -11]);
    R.push({ id: 'madagascar-rain', kind: 'choice', region: 'World', opener: true, title: 'Which side gets the rain?',
      prompt: 'Steady winds reach this island from one side and drop their rain there. Read the colors: which coast is the wet one?',
      hints: ['Green means forest and rain. Brown means dry country.', 'Air pushed up over high ground cools and drops its rain on the side it arrives from. The far side stays dry.'],
      views: [imgView(fr, 'madagascar')],
      answer: { choices: ['The east coast', 'The west coast', 'Neither: it is even'], correct: 0 },
      reveal: { svg: svg(fr, [L.img('img/madagascar.jpg'), L.ring([49.0, -18.2], 1, 14), L.ring([44.3, -23.2], 2, 14, { bx: -13, by: -11 })]),
        notes: ['The east coast of Madagascar faces the south-eastern trade winds and gets the most rain, up to about 4,000 mm a year in places. Its natural cover is rainforest.',
          'By the time the air reaches the south-west it has lost its moisture. This corner is semi-desert, with as little as 330 mm a year at Toliara.'] },
      explain: 'The windward side of an island catches the rain. The lee side gets what is left.',
      sources: [wp('Geography of Madagascar', 'Geography_of_Madagascar'), S.nasa] });
  }
  { // Strait of Dover
    const fr = await sat('channel', [-9, 46.5, 9, 56.5]);
    const gap = [1.45, 51.0];
    R.push({ id: 'dover', kind: 'imgpin', region: 'World', opener: true, title: 'The short crossing',
      prompt: 'Tap the narrowest stretch of sea between the island of Great Britain and mainland Europe.',
      hints: ['It is at the island’s south-east corner.', 'The gap is only 33 km wide.'],
      views: [imgView(fr, 'channel')],
      answer: { lon: gap[0], lat: gap[1], full: 45, scale: 250, name: 'the Strait of Dover' },
      reveal: { svg: svg(fr, [L.img('img/channel.jpg'), L.ring(gap, 1, 11), L.ring([-2.0, 49.9], 2, 15)]),
        notes: ['The Strait of Dover: 33.2 km from South Foreland, near Dover in England, to Cap Gris-Nez, near Calais in France.',
          'The English Channel. The strait joins it to the North Sea beyond.'] },
      explain: 'The coastlines funnel toward each other from the west. The narrowest point is where the funnel ends.',
      sources: [wp('Strait of Dover', 'Strait_of_Dover'), S.nasa] });
  }
  { // Hawaiian chain
    const fr = await sat('hawaii', [-162, 17.5, -153, 23.5]);
    const big = [-155.5, 19.6];
    R.push({ id: 'hawaii-hotspot', kind: 'imgpin', region: 'World', opener: true, title: 'The youngest island',
      prompt: 'These islands formed one after another as the ocean floor slid north-west over a fixed plume of hot rock. Tap the youngest island.',
      hints: ['The older an island is, the farther it has been carried from the plume.', 'The youngest is the biggest, and it is still erupting.'],
      views: [imgView(fr, 'hawaii')],
      answer: { lon: big[0], lat: big[1], full: 75, scale: 180, name: 'Hawaiʻi, the Big Island' },
      reveal: { svg: svg(fr, [L.img('img/hawaii.jpg'), L.ring(big, 1, 30), L.ring([-159.5, 22.05], 2, 14)]),
        notes: ['Hawaiʻi Island, at the south-eastern end of the chain. Its rock is 0.7 million years old or less, and the volcano Kīlauea is where the hotspot is active today.',
          'The islands get older toward the north-west. Carried away from the plume, their volcanoes went quiet and began to wear down.'] },
      explain: 'The plume stays put and the Pacific Plate moves, so the islands line up in order of age. The trail of old seamounts runs on to one about 85 million years old.',
      sources: [wp('Hawaii hotspot', 'Hawaii_hotspot'), S.nasa] });
  }
  { // Wallace Line at the Lombok Strait
    const fr = await sat('wallace', [106, -12, 124, 0]);
    const gap = [115.75, -8.75];
    R.push({ id: 'wallace-line', kind: 'imgpin', region: 'World', opener: true, title: 'An invisible border',
      prompt: 'An invisible line crosses this view, with Asian animals on one side and Australian ones on the other. At its southern end it squeezes between two small islands. Tap that gap.',
      hints: ['The two islands are just east of the long island along the bottom of the view.', 'Going east from the long island: one small island, then the gap.'],
      views: [imgView(fr, 'wallace')],
      answer: { lon: gap[0], lat: gap[1], full: 50, scale: 260, name: 'the Lombok Strait' },
      reveal: { svg: svg(fr, [L.img('img/wallace.jpg'), L.ring(gap, 1, 10, { bx: 11, by: -11 }), L.ring([118.4, -3.2], 2, 18)]),
        notes: ['The Lombok Strait, between Bali and Lombok. Alfred Russel Wallace drew his line through it in 1859.',
          'Further north the line runs up the Makassar Strait, between Borneo and Sulawesi.'] },
      explain: 'The water along the line is deep. Even when the sea stood 120 m lower it stayed a barrier, so Asia and Australia were never joined by dry land.',
      sources: [wp('Wallace Line', 'Wallace_Line'), S.nasa] });
  }
  { // Lake Balkhash
    const fr = await sat('balkhash', [70, 42.5, 82, 49.5]);
    R.push({ id: 'balkhash', kind: 'choice', region: 'World', opener: true, title: 'Half fresh, half salt',
      prompt: 'The long lake in this view is fresh at one end and salty at the other. One river supplies most of its water. Which half is the fresh one?',
      hints: ['Compare the color of the two halves. One is paler and cloudier.', 'The main river flows into the wider half.'],
      views: [imgView(fr, 'balkhash')],
      answer: { choices: ['The western half', 'The eastern half'], correct: 0 },
      reveal: { svg: svg(fr, [L.img('img/balkhash.jpg'), L.ring([74.4, 45.6], 1, 22), L.ring([77.2, 46.45], 2, 9, { bx: 11, by: -11 })]),
        notes: ['The western half of Lake Balkhash, in Kazakhstan, is fresh. The Ili River, which supplies most of the lake’s inflow, enters here through its delta.',
          'The Saryesik peninsula nearly cuts the lake in two. The halves meet only through a narrow strait, and the eastern half is saline.'] },
      explain: 'Evaporation takes the water and leaves the salt. The end that a river keeps topping up stays fresh.',
      sources: [wp('Lake Balkhash', 'Lake_Balkhash'), S.nasa] });
  }
  // What exactly the pin is scored against, said in plain words and shown beside the map while the player is pinning.
  // It names the kind of spot (a mouth, a summit, a gap) without naming the place. The build stops if a dealt pin round has none.
  const TARGET = {
    'nile-fan': 'the center of the capital city',
    'indus-ribbon': 'the point where the river meets the sea',
    everest: 'the summit itself',
    'atlantic-ridge': 'anywhere on that island',
    michigan: 'anywhere on that lake',
    aral: 'what is left of that lake',
    niger: 'the river’s mouth on the coast, not its source or its bend',
    tsangpo: 'the ringed hairpin bend, not the river’s source or its mouth',
    thames: 'the river’s source, the inland end where it begins',
    bosporus: 'the city on the northern strait',
    wakhan: 'the short red border at the tip of the panhandle',
    antipode: 'the exit point on the far side of the Earth',
    gibraltar: 'the narrowest point of the gap',
    hormuz: 'the narrowest point of the gap',
    'ganges-delta': 'anywhere along the delta’s seaward edge',
    singapore: 'the city-state itself',
    panama: 'anywhere along the canal',
    tanganyika: 'anywhere on that lake',
    diomede: 'the pair of islands',
    'point-nemo': 'that single point in the ocean',
    danube: 'the river’s mouth on the coast, not its source',
    'hudson-tide': 'the point on the river where the tide stops',
    baikal: 'anywhere on that lake',
    'cook-strait': 'the narrowest part of the strait',
    'amazon-mouth': 'anywhere in the river’s mouth',
    'mississippi-delta': 'the delta’s seaward tip',
    dover: 'the narrowest stretch of sea',
    'hawaii-hotspot': 'anywhere on the youngest island',
    'wallace-line': 'the gap between the two small islands',
  };
  const SHELVED = require('../src/shelf.json');
  // ---------------------------------------------------------------- from orbit: name the place (December 11, 2026)
  // A satellite view and one question: which sea, peninsula or island is this? The views are cut from NASA's Blue Marble by
  // longitude and latitude, so each shows the place it claims to. Every figure in the notes was read on the page the round cites.
  { const orbit = async (id, bbox, o) => { const fr = await sat(id, bbox);
      R.push({ id, kind: 'choice', region: 'World', title: o.title, prompt: o.prompt, hints: o.hints, views: [imgView(fr, id)], answer: { choices: o.choices, correct: o.correct },
        reveal: { svg: svg(fr, [L.img('img/' + id + '.jpg'), L.ring(o.rings[0], 1, 14, o.at && o.at[0]), L.ring(o.rings[1], 2, 12, o.at && o.at[1])]), notes: o.notes }, explain: o.explain, sources: [wp(o.page[0], o.page[1]), S.nasa] }); };
    await orbit('orbit-black-sea', [25, 39, 45, 49], { title: 'A sea with a peninsula on its north shore', prompt: 'Which sea is this?',
      hints: ['A large peninsula hangs from its northern shore, and a much smaller sea opens off its north-east corner.', 'Six countries share its coast, among them Turkey to the south and Ukraine to the north.'],
      choices: ['The Caspian Sea', 'The Black Sea', 'The Baltic Sea', 'The Red Sea'], correct: 1, rings: [[34.3, 45.2], [29.1, 41.15]], at: [{ bx: 13, by: -12 }, { bx: -12, by: 12 }],
      notes: ['The Crimean Peninsula, on the northern coast. Just east of it the Kerch Strait leads to the Sea of Azov.', 'The Bosporus, the strait that connects the Black Sea to the Sea of Marmara.'],
      explain: 'The Black Sea covers 436,400 km², not counting the Sea of Azov, and is 2,212 m deep at its deepest. More than 90% of its deeper water holds no oxygen.', page: ['Black Sea', 'Black_Sea'] });
    await orbit('orbit-sinai', [27, 21, 42, 33], { title: 'A triangle between two gulfs', prompt: 'A long sea forks into two narrow gulfs near the top of this view. Which peninsula is the triangle between them?',
      hints: ['The Mediterranean is at the top of the view.', 'It belongs to Egypt, whose river delta is the green fan to the west.'],
      choices: ['The Sinai Peninsula', 'The Crimean Peninsula', 'The Arabian Peninsula', 'The Horn of Africa'], correct: 0, rings: [[33.8, 29.3], [32.45, 30.7]], at: [{ bx: 14, by: 10 }, { bx: -12, by: -10 }],
      notes: ['The Sinai Peninsula, about 60,000 km². The Gulf of Suez lies on its south-west shore and the Gulf of Aqaba on its south-east: both are arms of the Red Sea.', 'The Suez Canal marks the boundary between the Sinai and the part of Egypt that lies in Africa.'],
      explain: 'Sinai is the only part of Egypt that lies in Asia, and a land bridge between Africa and Asia.', page: ['Sinai Peninsula', 'Sinai_Peninsula'] });
    await orbit('orbit-korea', [117, 31, 135, 44], { title: 'A peninsula between two seas', prompt: 'Which peninsula fills the middle of this view?',
      hints: ['It reaches south from the mainland of Asia, with a sea on either side.', 'The large islands at the right edge of the view belong to Japan.'],
      choices: ['The Kamchatka Peninsula', 'The Malay Peninsula', 'The Korean Peninsula', 'The Indochina Peninsula'], correct: 2, rings: [[127.6, 37.6], [129.6, 34.4]], at: [{ bx: -13, by: -10 }, { bx: 12, by: 12 }],
      notes: ['The Korean Peninsula runs about 1,100 km from north to south, with the Yellow Sea to its west and the Sea of Japan to its east.', 'The Korea Strait separates the peninsula from Japan, to the south-east.'],
      explain: 'Two rivers mark its northern edge: the Amnok, or Yalu, to the north-west, and the Duman, or Tumen, to the north-east.', page: ['Korean Peninsula', 'Korean_Peninsula'] });
    await orbit('orbit-kamchatka', [142, 49.5, 174, 62], { title: 'A peninsula of volcanoes', prompt: 'Which peninsula is this?',
      hints: ['It hangs south from the far north-east of Asia.', 'It belongs to Russia, and has around 160 volcanoes.'],
      choices: ['The Alaska Peninsula', 'The Kamchatka Peninsula', 'The Scandinavian Peninsula', 'The Korean Peninsula'], correct: 1, rings: [[159, 55.5], [151.5, 56]], at: [{ bx: 14, by: -10 }, { bx: -12, by: 10 }],
      notes: ['The Kamchatka Peninsula, in the Russian Far East: 1,250 km long, with around 160 volcanoes, 29 of them still active. The highest, Klyuchevskaya Sopka, reaches 4,750 m.', 'The Sea of Okhotsk bounds the western coast. The eastern coast faces the Bering Sea and the Pacific.'],
      explain: 'Offshore lies the Kuril–Kamchatka Trench, 9,600 m deep.', page: ['Kamchatka Peninsula', 'Kamchatka_Peninsula'] });
    await orbit('orbit-baja', [-121, 20, -103, 34], { title: 'A long, thin peninsula', prompt: 'Which peninsula is this?',
      hints: ['An ocean lies to its west and a long, narrow gulf to its east.', 'It belongs to Mexico.'],
      choices: ['Florida', 'The Yucatán Peninsula', 'Baja California', 'The Malay Peninsula'], correct: 2, rings: [[-113.6, 28.2], [-109.9, 22.9]], at: [{ bx: -14, by: 10 }, { bx: 12, by: 10 }],
      notes: ['The Baja California peninsula, in Mexico: 1,247 km long and between 40 and 320 km wide, with the Pacific on its west side and the Gulf of California on its east.', 'Cabo San Lucas, at the southern end.'],
      explain: 'The peninsula was once part of the North American Plate. About 12 to 15 million years ago the East Pacific Rise began cutting into the edge of that plate, and the peninsula now rides on the Pacific Plate.', page: ['Baja California peninsula', 'Baja_California_peninsula'] });
    await orbit('orbit-sulawesi', [112, -9, 130, 5], { title: 'An island with four arms', prompt: 'The island in the middle of this view has four long arms. Which island is it?',
      hints: ['The much larger island at the left edge is Borneo.', 'It was long known in English as Celebes.'],
      choices: ['Borneo', 'Java', 'Luzon', 'Sulawesi'], correct: 3, rings: [[121, -2], [118, -1.5]], at: [{ bx: 14, by: -10 }, { bx: -12, by: 10 }],
      notes: ['Sulawesi, in Indonesia: the world’s 11th-largest island, made up of four peninsulas with three gulfs between them.', 'The Makassar Strait separates Sulawesi from Borneo, to the west.'],
      explain: 'Portuguese explorers called the island Celebes. The name Sulawesi came into common use in English after Indonesian independence.', page: ['Sulawesi', 'Sulawesi'] });
    await orbit('orbit-sri-lanka', [71, 3, 89, 17], { title: 'An island off the tip of a subcontinent', prompt: 'Which island lies off the southern tip of this mainland?',
      hints: ['The mainland is India.', 'It was formerly called Ceylon.'],
      choices: ['Taiwan', 'Sri Lanka', 'Hainan', 'Tasmania'], correct: 1, rings: [[80.7, 7.7], [79.6, 9.7]], at: [{ bx: 14, by: 8 }, { bx: -13, by: -9 }],
      notes: ['Sri Lanka: 67,240 km², in the Indian Ocean, south-west of the Bay of Bengal. Its highest point is Pidurutalagala, 2,524 m.', 'The Palk Strait and the Gulf of Mannar separate the island from India. Between them runs Adam’s Bridge, a chain of limestone shoals, in places only 1 m under water.'],
      explain: 'The island was formerly called Ceylon. It became a republic named Sri Lanka in 1972.', page: ['Sri Lanka', 'Sri_Lanka'] });
    await orbit('orbit-iceland', [-31, 60, -7, 70], { title: 'An island on a mid-ocean ridge', prompt: 'Which island is this?',
      hints: ['It lies in the North Atlantic, just south of the Arctic Circle.', 'It sits on a mid-ocean ridge, where two plates meet.'],
      choices: ['Ireland', 'Newfoundland', 'Iceland', 'Tasmania'], correct: 2, rings: [[-18.5, 64.9], [-21.9, 64.15]], at: [{ bx: 14, by: -10 }, { bx: -13, by: 10 }],
      notes: ['Iceland. The main island covers 101,826 km², and lakes and glaciers cover 14.3% of the country.', 'Reykjavík, the capital.'],
      explain: 'Iceland sits on the Mid-Atlantic Ridge, the boundary between the Eurasian Plate and the North American Plate. The main island lies entirely south of the Arctic Circle, which passes through Grímsey, a small island off the north coast.', page: ['Iceland', 'Iceland'] });
    await orbit('orbit-yucatan', [-97, 13, -79, 26], { title: 'A limestone peninsula', prompt: 'Which peninsula juts north in the middle of this view?',
      hints: ['A gulf lies to its north and a sea to its east.', 'Three countries share it: Mexico, Belize and Guatemala.'],
      choices: ['The Yucatán Peninsula', 'Florida', 'Baja California', 'The Iberian Peninsula'], correct: 0, rings: [[-89, 19.3], [-89.5, 21.4]], at: [{ bx: 14, by: 10 }, { bx: -12, by: -11 }],
      notes: ['The Yucatán Peninsula, about 181,000 km², shared by Mexico, Belize and Guatemala. The Gulf of Mexico lies to its north and the Caribbean Sea to its east.', 'The Chicxulub crater lies buried here, centered just off the north coast. An asteroid 10 to 15 km across made it about 66 million years ago.'],
      explain: 'The peninsula is almost entirely porous limestone. Its northern half has no rivers above ground: the groundwater is reached through sinkholes called cenotes.', page: ['Yucatán Peninsula', 'Yucat%C3%A1n_Peninsula'] });
    await orbit('orbit-new-guinea', [128, -13, 154, 3], { title: 'An island shaped like a bird', prompt: 'Which island fills this view?',
      hints: ['The land at the bottom edge is the northern tip of Australia.', 'Its outline is often compared to a bird.'],
      choices: ['Borneo', 'Madagascar', 'Sumatra', 'New Guinea'], correct: 3, rings: [[132.6, -1.4], [142.3, -10]], at: [{ bx: 13, by: -11 }, { bx: -13, by: 10 }],
      notes: ['The Bird’s Head Peninsula. The outline of New Guinea is often compared to a bird-of-paradise, with this head in the north-west and the Bird’s Tail Peninsula in the south-east.', 'The Torres Strait, about 150 km wide, separates New Guinea from Australia. When sea level was lower, the two were one landmass.'],
      explain: 'New Guinea is the world’s second-largest island, 785,753 km². Indonesia holds the western half and Papua New Guinea the eastern.', page: ['New Guinea', 'New_Guinea'] });
  }
  R.forEach(r => {
    r.mode = 'geo';
    if (r.kind === 'imgpin' || r.kind === 'globe') { if (TARGET[r.id]) r.target = TARGET[r.id]; else if (!SHELVED.includes(r.id)) throw new Error('pin round without a stated target: ' + r.id); }
    if (r.answer.along && !r.overlay) throw new Error('credit along a feature needs the feature drawn: ' + r.id);
    // A tap is only as exact as a fingertip. On the narrowest common phone a plate is 343 px wide, and the full-marks zone
    // must be at least 18 px in radius there. A smaller zone is widened to fit, and its fall-off kept at least twice as wide.
    if (r.kind === 'imgpin' && !r.answer.region) {
      const g = r.views[0].geo, x = lon => (lon - g.lw) / (g.le - g.lw) * g.w, kmPerPx = d3.geoDistance([g.lw, r.answer.lat], [g.le, r.answer.lat]) * 6371 / 343, need = Math.ceil(18 * kmPerPx / 5) * 5;
      if (!(kmPerPx > 0)) throw new Error('cannot size the target of ' + r.id);
      if (r.answer.full < need) { console.log(`  target widened: ${r.id} ${r.answer.full} -> ${need} km`); r.answer.full = need; r.answer.scale = Math.max(r.answer.scale, need * 2); }
    }
  });
  return R;
};
