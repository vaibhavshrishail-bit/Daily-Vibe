// The picture for a shared Daily Vibe result. A shared link (…/c/<code>/) names this function as its preview image; the function
// looks the code up, paints the card (score, round-by-round squares, scores and speed bonuses, rank, streak) and returns a PNG.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { loadKit, render, png } from "./card.mjs";

const KIT_URL = "https://vaibhavshrishail-bit.github.io/Daily-Vibe/cardkit.bin";
const DB = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
let kit: Promise<unknown> | null = null;
const getKit = () => (kit ??= fetch(KIT_URL).then((r) => { if (!r.ok) throw new Error("card kit " + r.status); return r.arrayBuffer(); }).then((b) => loadKit(new Uint8Array(b))).catch((e) => { kit = null; throw e; }));

Deno.serve(async (req: Request) => {
  const u = new URL(req.url), c = u.searchParams.get("c") ?? "";
  try {
    if (!/^\d{1,4}$/.test(c)) return new Response("unknown card", { status: 404 });
    const r = await fetch(`${DB}/rest/v1/shares?code=eq.${c}&select=n,total,rounds,bonus,bonuses,fin,detail,rank,outof,streak,late`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    const rows = r.ok ? await r.json() : [];
    if (!rows.length) return new Response("unknown card", { status: 404 });
    const k = await getKit() as { W: number; H: number }, out = await png(render(k, rows[0]), k.W, k.H);
    if (u.searchParams.get("debug")) return new Response(JSON.stringify({ ok: true, bytes: out.length, row: rows[0] }), { headers: { "Content-Type": "application/json" } });
    return new Response(out, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600" } });
  } catch (e) {
    return new Response("card error: " + (e instanceof Error ? e.message : String(e)), { status: 500 });
  }
});
