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
// one score: { day, mode, device, name, score, detail? }. The database keeps one row per device per day per board.
export async function postScore(e) {
  const body = { p_day: e.day, p_mode: e.mode, p_device: e.device, p_name: e.name, p_score: e.score };
  const call = (fn, b) => timed(`${CFG.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: headers(), body: JSON.stringify(b) });
  let r = await call('submit_run', { ...body, p_detail: e.detail || null });
  if (r.status === 404) r = await call('submit_score', body);
  if (!r.ok) throw new Error('post ' + r.status);
}
export const newDevice = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
