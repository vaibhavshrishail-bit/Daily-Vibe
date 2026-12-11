// The shared leaderboard: two calls to a Supabase database, no SDK and no account.
// config.js names the database. Without it (or inside a viewer that blocks outside requests) the game still plays
// and the leaderboard tab shows only this device's results.
const CFG = window.DAILY_VIBE || {};
export const SITE = CFG.site || '';
export const OFFLINE = !!CFG.sw; // the website copy installs a service worker; the copy inside Claude does not
export const boardOn = () => !!(CFG.url && CFG.key);
// the key goes in the apikey header; an older JWT-style key is also sent as a bearer token
const headers = () => ({ apikey: CFG.key, 'Content-Type': 'application/json', ...(/^eyJ/.test(CFG.key) ? { Authorization: 'Bearer ' + CFG.key } : {}) });
const timed = (url, opt) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };

// top scores for one day and one board ('daily' or 'endless'), best first; ties go to whoever posted first.
// detail is a daily run's round-by-round pattern (six digits, no answers); an older database without it still works.
export async function fetchBoard(day, mode) {
  const get = cols => timed(`${CFG.url}/rest/v1/board?select=${cols}&day=eq.${day}&mode=eq.${mode}&order=score.desc,updated_at.asc&limit=100`, { headers: headers() });
  let r = await get('name,score,detail,updated_at');
  if (r.status === 400) r = await get('name,score,updated_at');
  if (!r.ok) throw new Error('board ' + r.status);
  return r.json();
}
// a call to one of the database's functions; a refusal carries the database's own reason (err.reason), such as "name not allowed"
async function rpc(fn, body) {
  const r = await timed(`${CFG.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  if (r.ok) return r.status === 204 ? null : r.json().catch(() => null);
  let reason = ''; try { reason = (await r.json()).message || ''; } catch (e) { /* no body */ }
  const err = new Error(`${fn} ${r.status} ${reason}`); err.status = r.status; err.reason = reason; throw err;
}
// one score: { day, mode, device, name, score, detail? }. The database keeps one row per device per day per board.
export async function postScore(e) {
  const body = { p_day: e.day, p_mode: e.mode, p_device: e.device, p_name: e.name, p_score: e.score };
  try { await rpc('submit_run', { ...body, p_detail: e.detail || null }); }
  catch (x) { if (x.status !== 404) throw x; await rpc('submit_score', body); } // a database without the newer function
}
// friends boards: a group is a name and a code; whoever has the code can join and see the group's scores
export const createGroup = (name, device) => rpc('create_group', { p_name: name, p_device: device });
// registers the numbers behind a shared result and returns the short code of its link (…/c/<code>/); the card picture is drawn from them
export const newShare = body => rpc('new_share2', body).catch(x => { if (x.status !== 404) throw x; const { p_bonuses, ...old } = body; return rpc('new_share', old); }); // a database without the newer function
// how hard a daily question felt, 1 to 10; answers with what everyone has said so far
export const rateRound = body => rpc('rate_round', body);
// moving saved progress to another phone: a copy goes up and a ten-character code comes back; the code brings the copy down for 14 days
export const saveBackup = (device, payload) => rpc('save_backup', { p_device: device, p_payload: payload });
export const loadBackup = code => rpc('load_backup', { p_code: code });
// Progress kept with the leaderboard under the player's name, so that a browser with nothing saved can find the player again.
// save: rev is the revision this browser last saw; the answer is { rev } or, if another browser saved since, { rev, stale, payload }.
export const saveProgress = (device, name, payload, rev) => rpc('save_progress', { p_device: device, p_name: name, p_payload: payload, p_rev: rev || 0 });
export const findPlayer = (name, device) => rpc('find_player', { p_name: name, p_device: device || null });   // { known, runs, last }
export const takePlayer = name => rpc('take_player', { p_name: name });                                       // { device, name, rev, payload, runs }
export const pullProgress = (device, rev) => rpc('pull_progress', { p_device: device, p_rev: rev || 0 });     // { rev, payload or null, runs }
export const joinGroup = (code, device) => rpc('join_group', { p_code: code, p_device: device });
export const fetchGroup = (code, day, mode) => rpc('group_board', { p_code: code, p_day: day, p_mode: mode });
// the database's name rule, repeated here so a refusal shows before anything is sent (supabase.sql: clean_name)
export function nameOK(v) {
  const n = String(v).toLowerCase().replace(/[013457@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c]).replace(/[^a-z ]/g, '').trim();
  return !n.split(/ +/).some(t => /(fuck|cunt|nigg|faggot|rapist|whore|pussy|hitler|asshole|dickhead|cocksuck|motherf|bitch)/.test(t) || /^(shit|slut|twat|wank|retard)/.test(t) || /^(nazi|porn|kike|chink|cum|fag|spic|paki|kkk|tranny)$/.test(t));
}
export const newDevice = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
