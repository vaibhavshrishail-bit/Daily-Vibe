const fs=require('fs');
const R=JSON.parse(fs.readFileSync('data/ne/ne_10m_rivers_lake_centerlines.geojson'));
const want=['Niger','Brahmaputra','Yarlung','Dihang','Godavari','Krishna','Kaveri','Cauvery','Narmada','Tapti','Tapi','Indus','Sutlej','Ghaghara','Karnali','Congo','Lualaba','Okavango','Cubango','Thames','Huang','Yellow','Ganges','Nile','Hudson','Danube','Kosi','Yamuna','Mahanadi'];
const by={};
for(const f of R.features){const n=f.properties.name||'';for(const w of want){if(n.toLowerCase().includes(w.toLowerCase())){(by[n]=by[n]||[]).push(f)}}}
for(const n in by){let pts=0,minx=999,maxx=-999,miny=999,maxy=-999;for(const f of by[n]){const cs=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.coordinates;for(const c of cs)for(const p of c){pts++;minx=Math.min(minx,p[0]);maxx=Math.max(maxx,p[0]);miny=Math.min(miny,p[1]);maxy=Math.max(maxy,p[1])}}console.log(n.padEnd(22),by[n].length,'feat',pts,'pts','bbox',[minx,miny,maxx,maxy].map(v=>v.toFixed(1)).join(','),'feature:',[...new Set(by[n].map(f=>f.properties.featurecla))].join('/'))}
const L=JSON.parse(fs.readFileSync('data/ne/ne_10m_lakes.geojson'));
console.log('LAKES',L.features.filter(f=>/Baikal|Superior|Victoria|Michigan|Aral|Tanganyika|Huron|Erie|Ontario|Titicaca/i.test(f.properties.name||'')).map(f=>f.properties.name).join(' | '));
const B=JSON.parse(fs.readFileSync('data/nyc_boroughs.geojson'));
console.log('BORO',B.features.map(f=>JSON.stringify(f.properties)+' '+f.geometry.type+' '+(f.geometry.type==='MultiPolygon'?f.geometry.coordinates.length:1)).join('\n'));
// Marble Hill test point 40.876,-73.910: which borough polygon contains it
const d3=require('d3-geo');
for(const f of B.features){console.log(f.properties.name, d3.geoContains(f,[-73.9105,40.8765]))}
