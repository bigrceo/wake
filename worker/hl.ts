import { encode } from "@msgpack/msgpack";
import { keccak256, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

export const API = "https://api.hyperliquid.xyz";

export async function info<T = any>(body: object): Promise<T> {
  const r = await fetch(`${API}/info`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`hl info ${r.status}`);
  return r.json();
}

export type Market = { coin: string; idx: number; szDecimals: number; mid: number };

export async function markets(): Promise<Record<string, Market>> {
  const [meta, ctxs] = await info<[any, any[]]>({ type: "metaAndAssetCtxs" });
  const out: Record<string, Market> = {};
  meta.universe.forEach((u: any, i: number) => {
    if (u.isDelisted) return;
    const c = ctxs[i];
    out[u.name] = { coin: u.name, idx: i, szDecimals: u.szDecimals, mid: +(c.midPx ?? c.markPx) };
  });
  return out;
}

export type Pos = Record<string, number>; // coin -> signed size

export async function account(address: string) {
  const s = await info<any>({ type: "clearinghouseState", user: address });
  const pos: Pos = {};
  for (const p of s.assetPositions || []) pos[p.position.coin] = +p.position.szi;
  return { equity: +s.marginSummary.accountValue, pos, raw: s };
}

function wireNum(x: number, dec: number) {
  let s = x.toFixed(dec);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s === "-0" ? "0" : s;
}
const priceWire = (px: number, szd: number) => wireNum(Number(px.toPrecision(5)), Math.max(0, 6 - szd));
const sizeWire = (sz: number, szd: number) => wireNum(Math.floor(sz * 10 ** szd) / 10 ** szd, szd);

async function exchange(key: Hex, action: any) {
  const nonce = Date.now();
  const bytes = encode(action);
  const data = new Uint8Array(bytes.length + 9);
  data.set(bytes);
  new DataView(data.buffer).setBigUint64(bytes.length, BigInt(nonce));
  data[bytes.length + 8] = 0;
  const sig = await privateKeyToAccount(key).signTypedData({
    domain: { name: "Exchange", version: "1", chainId: 1337, verifyingContract: "0x0000000000000000000000000000000000000000" },
    types: { Agent: [{ name: "source", type: "string" }, { name: "connectionId", type: "bytes32" }] },
    primaryType: "Agent", message: { source: "a", connectionId: keccak256(data) },
  });
  const signature = { r: sig.slice(0, 66), s: "0x" + sig.slice(66, 130), v: parseInt(sig.slice(130, 132), 16) };
  const r = await fetch(`${API}/exchange`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, nonce, signature, vaultAddress: null }) });
  return r.json() as Promise<any>;
}

/** IOC order signed by the agent key, on behalf of the wallet that approved it. */
export async function ioc(key: Hex, m: Market, isBuy: boolean, size: number, reduceOnly: boolean) {
  const px = m.mid * (isBuy ? 1.01 : 0.99);
  const order = { a: m.idx, b: isBuy, p: priceWire(px, m.szDecimals), s: sizeWire(size, m.szDecimals), r: reduceOnly, t: { limit: { tif: "Ioc" } } };
  if (+order.s <= 0) throw new Error("size below lot");
  const res = await exchange(key, { type: "order", orders: [order], grouping: "na" });
  const st = res?.response?.data?.statuses?.[0];
  if (res?.status !== "ok" || !st?.filled) throw new Error(String(st?.error || res?.response || "rejected").slice(0, 160));
  return { px: +st.filled.avgPx, size: +st.filled.totalSz };
}

/** Forward the user's own signed approveAgent action. */
export async function relay(action: any, nonce: number, signature: any) {
  const r = await fetch(`${API}/exchange`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, nonce, signature }) });
  return r.json() as Promise<any>;
}
