// Typed answers: a different real name is not a typo.
// Node only. Runs the audit in build/decoys.js again over every typed question (the written Final Clues and the computed capital-city
// clues), checks that src/decoys.json is what that audit produces, and puts each refused answer, each accepted answer and each word
// ruled "only a slip" through the checker the game ships.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const D = require('../build/decoys.js'), C = D.C; // decoys.js loads the bank and bundles src/core.js, the checker the game ships
const REVIEW = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/decoys-review.json'), 'utf8')), SHIPPED = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/decoys.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const B = window.OXBOW_BANK || Object.values(window).find(v => v && v.finals), final = id => B.finals.find(f => f.id === id);
const judge = (F, g) => C.matches(g, F.accept, C.decoysOf(F));

// ---- the audit: every near word has a ruling, and the shipped list is the audit's own
{ const t = Date.now(), { out, unruled, problems, qs, say } = D.build();
  ok(qs.length === B.finals.length + window.OXBOW_CAPS.length && qs.length > 200, `every typed question is audited: ${B.finals.length} written Final Clues and ${window.OXBOW_CAPS.length} capital clues`);
  ok(Object.keys(unruled).length === 0, 'no real word sits inside a typo allowance without a ruling: ' + JSON.stringify(unruled).slice(0, 300));
  ok(problems.length === 0, 'the rulings do not contradict the accept lists or each other: ' + problems.join('; '));
  ok(JSON.stringify(SHIPPED.not) === JSON.stringify(out) && JSON.stringify(SHIPPED.say) === JSON.stringify(say), 'src/decoys.json is exactly what build/decoys.js produces from the rulings');
  ok(Object.keys(say).every(id => out[id] && out[id].length && final(id) && final(id).sources.length >= 1), 'every explanation belongs to a written question that refuses something');
  // each question, through the shipped checker
  let refused = 0, kept = 0;
  for (const q of qs) { const F = q.id.startsWith('cap:') ? { id: 'fillfinal:1', fill: true, answer: q.answer, accept: q.accept } : final(q.id), rej = C.decoysOf(F);
    ok(JSON.stringify(rej) === JSON.stringify(out[q.id] || []), q.id + ': the game finds the same refuse list the audit made');
    for (const a of q.accept) ok(judge(F, a), `${q.id}: the accepted answer "${a}" is still accepted`);
    for (const r of rej) { refused++; ok(!judge(F, r) && C.decoyIn(r, rej) !== null, `${q.id}: "${r}" is refused`);
      ok(!judge(F, 'it was ' + r) && !judge(F, r + ' i think'), `${q.id}: "${r}" is refused inside a longer answer too`); }
    for (const w of REVIEW.ok[q.id] || []) { kept++; ok(judge(F, w), `${q.id}: "${w}", ruled only a slip, is still accepted`); } }
  console.log(`audit: ${qs.length} typed questions, ${refused} refused near misses, ${kept} words ruled slips, in ${((Date.now() - t) / 1000).toFixed(1)} s`); }

// ---- the case that started it: December 15, 2026
{ const F = final('f-ever-given');
  ok(['Ever Given', 'ever given', 'evergiven', 'The Ever Given', 'MV Ever Given', 'the ship Ever Given', 'Ever Givn', 'ever givin', 'Evergiven ship'].every(g => judge(F, g)), 'Ever Given, its accepted forms, a longer answer holding it and one-letter slips all count');
  ok(['Evergreen', 'evergreen', 'EVERGREEN', 'Ever green', 'ever-green', 'The Evergreen', 'Evergreen Marine', 'Evergreen ship', 'the Evergreen container ship'].every(g => !judge(F, g)), 'Evergreen, the company, does not count, however it is written or dressed');
  ok(!judge(F, 'evergreeen') && !judge(F, 'evergren') && !judge(F, 'evergeen'), 'a slip of Evergreen (the two answers typed that day were "Evergreen" and "evergreeen") is refused as well: it is nearer the wrong name than the right one');
  ok(C.matches('Evergreen', F.accept) === true, 'for the record: without the refuse list the bare checker accepts Evergreen as a two-letter typo, which is what happened');
  ok(/company that operates the ship/.test(C.decoySay(F, 'Evergreen')) && /named Ever Given/.test(C.decoySay(F, 'the evergreen ship')) && C.decoySay(F, 'evergreeen') === '' && C.decoySay(F, 'Ever Given') === '', 'a player who wrote Evergreen is told why; a slip and a right answer get no such note');
  ok(F.sources.some(s => /Ever_Given$/.test(s.u)) && F.sources.some(s => /Suez_Canal$/.test(s.u)), 'the question cites the Ever Given article, where the operator and the lettering on the hull were checked'); }

// ---- other wrong answers the word list could not have found, and the names the game knows
{ const no = (id, g) => ok(!judge(final(id), g), `${id}: "${g}" is refused`), yes = (id, g) => ok(judge(final(id), g), `${id}: "${g}" is accepted`);
  no('f-eastern', 'Great Western'); no('f-eastern', 'SS Great Western'); yes('f-eastern', 'Great Eastern'); yes('f-eastern', 'great eastrn');
  no('f-amundsen', 'Northeast Passage'); no('f-amundsen', 'the north-east passage'); yes('f-amundsen', 'Northwest Passage'); yes('f-amundsen', 'north west pasage');
  no('f-curie', 'Pierre Curie'); no('f-curie', 'Marie and Pierre Curie'); yes('f-curie', 'Marie Curie'); yes('f-curie', 'Curie'); yes('f-curie', 'Madame Curie');
  no('f-hagia', 'Justinian II'); yes('f-hagia', 'Justinian'); yes('f-hagia', 'Justinian I'); yes('f-hagia', 'Emperor Justinian');
  no('f-vivaldi', 'New Amsterdam'); yes('f-vivaldi', 'Amsterdam'); yes('f-amsterdam', 'New Amsterdam');
  no('f-meander', 'wandering'); yes('f-meander', 'meandering'); yes('f-meander', 'meander');
  const cap = (name, alt) => ({ id: 'fillfinal:7', fill: true, answer: name, accept: [name, ...(alt ? [alt] : [])] });
  ok(!judge(cap('Kingston'), 'Kingstown') && !judge(cap('Kingstown'), 'Kingston') && judge(cap('Kingston'), 'Kingston') && judge(cap('Kingstown'), 'Kingstown') && judge(cap('Kingston'), 'Kingstn'), 'Kingston and Kingstown, two capitals one letter apart, are not each other');
  ok(!judge(cap('Bissau'), 'Guinea-Bissau') && judge(cap('Bissau'), 'Bissau') && !judge(cap('Manama'), 'Panama') && judge(cap('Manama'), 'Manamah'), 'a country is not its capital (Guinea-Bissau for Bissau), and Panama is not Manama');
  ok(judge(cap('Seoul'), 'Soul') && judge(cap('Prague'), 'Plague') && judge(cap('Paris'), 'Pariss'), 'words ruled slips still count: Soul for Seoul, Plague for Prague');
  ok(C.decoysOf(cap('Paris')).length === 0 && C.decoysOf(null).length === 0 && C.decoysOf({ id: 'no-such', answer: 'Kingston' }).length === 0, 'a question with no refuse list has none, and the capital lists apply only to the computed capital clues'); }

// ---- the checker itself is otherwise as it was
{ const acc = ['Marseille', 'the Indus'];
  ok(C.matches('marseilles', acc) && C.matches('Marseile', acc) && C.matches('What is the Indus?', acc) && !C.matches('Nile', acc) && !C.matches('', acc), 'with no refuse list: case, articles, question framing and small typos are forgiven as before');
  ok(C.matches('2061', ['2061']) && C.matches('in 2061', ['2061']) && !C.matches('2062', ['2061']), 'numbers are still never matched loosely');
  ok(C.matches('colour', ['color']) && C.matches('haemoglobin', ['hemoglobin']), 'British and American spellings are still one answer');
  ok(C.decoyIn('evergreen', []) === null && C.decoyIn('', ['evergreen']) === null && C.decoyIn('oman', ['oman']) === 'oman' && C.decoyIn('in oman somewhere', ['oman']) === null, 'a short wrong name (under five letters) is refused only when it is the whole answer'); }

console.log(fails ? `${fails} FAILED` : 'TYPED ANSWERS: EVERY NEAR MISS RULED ON, ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
