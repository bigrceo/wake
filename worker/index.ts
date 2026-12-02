import { DurableObject } from "cloudflare:workers";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { verifyMessage, type Hex } from "viem";
import { account, info, ioc, markets, relay, type Pos } from "./hl";

type Env = { WAKE: DurableObjectNamespace<Wake>; ASSETS: Fetcher; KEY_SECRET: string };

export type Row = { a: string; name: string | null; eq: number; day: number; week: number; month: number; all: number; roi: number; vlm: number; win?: number; trades?: number };
type Tail = { id: string; user: string; leader: string; mult: number; agent: string; enc: string; created: number; active: boolean; approved: boolean; seen?: Pos; copies: number; err?: string };
type Ev = { t: number; k: "lead" | "copy" | "skip" | "fail" | "tail"; who: string; leader?: string; coin?: string; side?: "BUY" | "SELL"; sz?: number; px?: number; usd?: number; note?: string };

const TICK = 30_000;
const LB = "https://stats-data.hyperliquid.xyz/Mainnet/leaderboard";
const lc = (s: string) => String(s || "").toLowerCase();
const isAddr = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s);

async function aes(secret: string) {
  const raw = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** Stream the 40 MB leaderboard row by row and keep the wallets worth tailing. */
async function scanLeaderboard(): Promise<Row[]> {
  const r = await fetch(LB);
  if (!r.ok || !r.body) throw new Error("leaderboard " + r.status);
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  const keep: Row[] = [];
  let buf = "";
  const MARK = '"ethAddress"';
  const take = (chunk: string) => {
    const av = chunk.match(/"accountValue":\s*"([\d.\-e]+)"/);
    if (!av || +av[1] < 25_000) return;
    try {
      const o = JSON.parse(chunk.trim());
      const w: Record<string, any> = Object.fromEntries(o.windowPerformances);
      const row: Row = { a: lc(o.ethAddress), name: o.displayName, eq: +o.accountValue, day: +w.day.pnl, week: +w.week.pnl, month: +w.month.pnl, all: +w.allTime.pnl, roi: +w.month.roi, vlm: +w.month.vlm };
      if (row.month > 0 && row.vlm > 1e6) keep.push(row);
    } catch { /* partial row */ }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += value;
    let pos = 0, sc = 0, i: number;
    while ((i = buf.indexOf(MARK, sc)) >= 0) {
      sc = i + MARK.length;
      const start = buf.lastIndexOf("{", i);
      if (start <= pos) continue;
      take(buf.slice(pos, start).replace(/^[^{]*/, "").replace(/,\s*$/, ""));
      pos = start;
    }
    buf = buf.slice(pos);
    if (done) break;
  }
  take(buf.trim().replace(/\]\s*}$/, ""));
  keep.sort((x, y) => y.month - x.month);
  return keep.slice(0, 150);
}

async function winRate(a: string) {
  const fills = await info<any[]>({ type: "userFills", user: a });
  let w = 0, n = 0;
  for (const f of fills) { const p = +f.closedPnl; if (p !== 0) { n++; if (p > 0) w++; } }
  return { win: n ? w / n : 0, trades: n };
}

export class Wake extends DurableObject<Env> {
  private async get<T>(k: string, d: T): Promise<T> { return ((await this.ctx.storage.get<T>(k)) ?? d); }
  private async kick() { if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 2_000); }

  async push(evs: Ev[]) {
    if (!evs.length) return;
    const feed = await this.get<Ev[]>("feed", []);
    feed.unshift(...evs.reverse());
    await this.ctx.storage.put("feed", feed.slice(0, 300));
  }

  async board() { await this.kick(); return { rows: await this.get<Row[]>("board", []), at: await this.get<number>("boardAt", 0) }; }
  async feed() { await this.kick(); return this.get<Ev[]>("feed", []); }
  async stats() {
    const tails = await this.get<Record<string, Tail>>("tails", {});
    const live = Object.values(tails).filter(t => t.active && t.approved);
    return { agents: live.length, copies: Object.values(tails).reduce((s, t) => s + t.copies, 0), leaders: new Set(live.map(t => t.leader)).size };
  }
  async tailsOf(user: string) {
    const tails = await this.get<Record<string, Tail>>("tails", {});
    return Object.values(tails).filter(t => t.user === lc(user)).map(({ enc, seen, ...t }) => t);
  }
  async row(a: string) {
    const rows = await this.get<Row[]>("board", []);
    let r = rows.find(x => x.a === lc(a));
    if (r && r.win === undefined) { Object.assign(r, await winRate(r.a)); await this.ctx.storage.put("board", rows); }
    return r || null;
  }

  /** Step 1: a fresh agent key for this wallet. The user approves it on Hyperliquid in step 2. */
  async newAgent(user: string, leader: string, mult: number) {
    const key = generatePrivateKey();
    const agent = privateKeyToAccount(key).address;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(this.env.KEY_SECRET), new TextEncoder().encode(key)));
    const id = crypto.randomUUID().slice(0, 8);
    const tails = await this.get<Record<string, Tail>>("tails", {});
    tails[id] = { id, user: lc(user), leader: lc(leader), mult, agent, enc: b64(iv) + "." + b64(ct), created: Date.now(), active: false, approved: false, copies: 0 };
    await this.ctx.storage.put("tails", tails);
    return { id, agent };
  }

  /** Step 2: relay the user's own approveAgent signature to Hyperliquid, then start tailing. */
  async approve(id: string, action: any, nonce: number, signature: any) {
    const tails = await this.get<Record<string, Tail>>("tails", {});
    const t = tails[id];
    if (!t) throw new Error("unknown agent");
    if (lc(action?.agentAddress) !== lc(t.agent) || action?.type !== "approveAgent") throw new Error("action does not match this agent");
    const res = await relay(action, nonce, signature);
    if (res?.status !== "ok") throw new Error(typeof res?.response === "string" ? res.response : JSON.stringify(res).slice(0, 160));
    t.approved = true; t.active = true; t.seen = undefined;
    await this.ctx.storage.put("tails", tails);
    await this.push([{ t: Date.now(), k: "tail", who: t.user, leader: t.leader, note: `${t.mult}x` }]);
    await this.kick();
    return { ok: true };
  }

  async stop(id: string, user: string, signature: Hex) {
    const tails = await this.get<Record<string, Tail>>("tails", {});
    const t = tails[id];
    if (!t || t.user !== lc(user)) throw new Error("unknown agent");
    const ok = await verifyMessage({ address: user as Hex, message: `Stop WAKE agent ${id}`, signature });
    if (!ok) throw new Error("bad signature");
    t.active = false;
    await this.ctx.storage.put("tails", tails);
    return { ok: true };
  }

  async alarm() {
    await this.ctx.storage.setAlarm(Date.now() + TICK);
    try { await this.tick(); } catch (e) { console.error("tick", e); }
  }

  async tick() {
    const now = Date.now();
    let rows = await this.get<Row[]>("board", []);
    if (now - (await this.get<number>("boardAt", 0)) > 60 * 60_000 || !rows.length) {
      try { rows = await scanLeaderboard(); await this.ctx.storage.put("board", rows); await this.ctx.storage.put("boardAt", now); }
      catch (e) { console.error("board", e); }
      return; // leave the rest of the budget for the next tick
    }
    // fill in win rates a few wallets at a time
    const missing = rows.slice(0, 60).filter(r => r.win === undefined).slice(0, 4);
    for (const r of missing) { try { Object.assign(r, await winRate(r.a)); } catch {} }
    if (missing.length) await this.ctx.storage.put("board", rows);

    const tails = await this.get<Record<string, Tail>>("tails", {});
    const live = Object.values(tails).filter(t => t.active && t.approved);
    const watch = [...new Set([...live.map(t => t.leader), ...rows.slice(0, 10).map(r => r.a)])].slice(0, 30);
    const mk = await markets();
    const prev = await this.get<Record<string, Pos>>("lead", {});
    const evs: Ev[] = [];
    const leaders: Record<string, { equity: number; pos: Pos }> = {};
    await Promise.all(watch.map(async a => { try { leaders[a] = await account(a); } catch {} }));

    for (const [a, acc] of Object.entries(leaders)) {
      const p = prev[a];
      if (p) for (const coin of new Set([...Object.keys(p), ...Object.keys(acc.pos)])) {
        const d = (acc.pos[coin] || 0) - (p[coin] || 0);
        if (Math.abs(d) < 1e-12 || !mk[coin]) continue;
        const usd = Math.abs(d) * mk[coin].mid;
        if (usd < 1000) continue;
        evs.push({ t: now, k: "lead", who: a, coin, side: d > 0 ? "BUY" : "SELL", sz: Math.abs(d), px: mk[coin].mid, usd });
      }
      prev[a] = acc.pos;
    }
    await this.ctx.storage.put("lead", prev);

    const keyCache = await aes(this.env.KEY_SECRET);
    for (const t of live) {
      const L = leaders[t.leader];
      if (!L) continue;
      if (!t.seen) { t.seen = { ...L.pos }; continue; } // only trades made after the tail started
      const changed = [...new Set([...Object.keys(t.seen), ...Object.keys(L.pos)])].filter(c => Math.abs((L.pos[c] || 0) - (t.seen![c] || 0)) > 1e-12 && mk[c]);
      if (!changed.length) continue;
      let me;
      try { me = await account(t.user); } catch { continue; }
      const [iv, ct] = t.enc.split(".");
      const key = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, keyCache, unb64(ct))) as Hex;
      const ratio = L.equity > 0 ? (me.equity / L.equity) * t.mult : 0;
      for (const coin of changed) {
        const m = mk[coin];
        const lead = L.pos[coin] || 0;
        const target = lead * ratio;
        const mine = me.pos[coin] || 0;
        const delta = lead === 0 ? -mine : target - mine;
        t.seen[coin] = lead;
        if (Math.abs(delta) < 1e-12) continue;
        const reduce = lead === 0 || Math.abs(target) < Math.abs(mine) && Math.sign(target) === Math.sign(mine);
        const usd = Math.abs(delta) * m.mid;
        const side = delta > 0 ? "BUY" : "SELL";
        if (usd < 10.5) { evs.push({ t: now, k: "skip", who: t.user, leader: t.leader, coin, side, sz: Math.abs(delta), usd, note: "under $10 minimum at this scale" }); continue; }
        try {
          const f = await ioc(key, m, delta > 0, Math.abs(delta), reduce);
          t.copies++; t.err = undefined;
          evs.push({ t: now, k: "copy", who: t.user, leader: t.leader, coin, side, sz: f.size, px: f.px, usd: f.size * f.px });
        } catch (e: any) {
          t.err = String(e.message || e);
          evs.push({ t: now, k: "fail", who: t.user, leader: t.leader, coin, side, sz: Math.abs(delta), usd, note: t.err });
        }
      }
    }
    if (live.length) await this.ctx.storage.put("tails", tails);
    await this.push(evs);
  }
}

const stub = (env: Env) => env.WAKE.get(env.WAKE.idFromName("main"));
const json = (d: any, max = 5) => Response.json(d, { headers: { "cache-control": `public, max-age=${max}`, "access-control-allow-origin": "*" } });
const bad = (e: any) => Response.json({ error: String(e?.message || e) }, { status: 400 });

export default {
  async fetch(req: Request, env: Env) {
    const u = new URL(req.url);
    const s = stub(env);
    try {
      switch (u.pathname) {
        case "/api/board": return json(await s.board(), 30);
        case "/api/feed": return json(await s.feed(), 3);
        case "/api/stats": return json(await s.stats(), 10);
        case "/api/wallet": { const a = u.searchParams.get("a") || ""; if (!isAddr(a)) return bad("address"); return json(await s.row(a), 30); }
        case "/api/mine": { const a = u.searchParams.get("a") || ""; if (!isAddr(a)) return bad("address"); return json(await s.tailsOf(a), 0); }
      }
      if (req.method === "POST") {
        const b: any = await req.json();
        if (u.pathname === "/api/agent") {
          if (!isAddr(b.user) || !isAddr(b.leader)) return bad("address");
          const mult = Math.min(5, Math.max(0.05, +b.mult || 1));
          return Response.json(await s.newAgent(b.user, b.leader, mult));
        }
        if (u.pathname === "/api/approve") return Response.json(await s.approve(String(b.id), b.action, +b.nonce, b.signature));
        if (u.pathname === "/api/stop") return Response.json(await s.stop(String(b.id), String(b.user), b.signature));
      }
    } catch (e) { return bad(e); }
    if (u.pathname.startsWith("/api/")) return new Response("not found", { status: 404 });
    return env.ASSETS.fetch(req);
  },
};
