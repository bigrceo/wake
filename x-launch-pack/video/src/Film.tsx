import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Easing } from "remotion";
import { loadFont as gF } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as sF } from "@remotion/google-fonts/Inter";
const { fontFamily: G } = gF("normal", { weights: ["500", "700"] });
const { fontFamily: S } = sF("normal", { weights: ["500", "600"] });

// WAKE palette (site)
const BLUE = "#4FA3FF", BG = "#05080C", BONE = "#E8EFF5", DEEP = "#0A1A2C", DARK = "#04070B", MUTE = "#7D8FA0", UP = "#50D68B";
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const I = (f: number, a: number[], b: number[], e = ease) => interpolate(f, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const Seq = ({ from, d, children }: any) => <Sequence from={from} durationInFrames={d}>{children}</Sequence>;
const F = (C: (f: number) => any) => { const X = () => C(useCurrentFrame()); return <X />; };
const GL = "▓▒░#$%&@*+=/<>[]{}0123456789";
const rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;

const Scr = ({ f, t, at = 0, size = 150, color = BONE, hi = "", hiColor = BLUE, style = {} }: any) => {
  const full = t + hi, done = Math.floor((f - at) / 1.4);
  const ch = full.split("").map((c, k) => c === " " || k < done ? c : (f - at) < 0 ? "" : GL[Math.floor(rnd(k * 7 + Math.floor(f / 2)) * GL.length)]);
  return <div style={{ fontFamily: G, fontWeight: 700, fontSize: size, lineHeight: 1, letterSpacing: -size * 0.045, color, ...style }}>
    {ch.slice(0, t.length).join("")}<span style={{ color: hiColor }}>{ch.slice(t.length).join("")}</span></div>;
};
const TL = ({ children }: any) => <div style={{ position: "absolute", left: 110, top: 120, maxWidth: 1600 }}>{children}</div>;
// the mark: a bow and its wake
const Mark = ({ c = BLUE, s = 1, x = 960, y = 540, r = 0, o = 1 }: any) =>
  <svg viewBox="0 0 64 64" width={420 * s} height={420 * s} style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${r}deg)`, opacity: o }}>
    <g fill={c}><path d="M32 4 44 22H20z" /><path d="M32 26 58 60H48L32 39 16 60H6z" opacity=".85" /><path d="M32 44 40 56H24z" opacity=".55" /></g></svg>;
// wake lines spreading behind a point
const Wake = ({ f, x, y, c = BLUE, n = 7 }: any) => <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
  {[...Array(n)].map((_, i) => { const p = ((f / 50) + i / n) % 1; return <g key={i} opacity={1 - p}>
    <line x1={x} y1={y} x2={x - 700 * p} y2={y + 520 * p} stroke={c} strokeWidth={6} />
    <line x1={x} y1={y} x2={x + 700 * p} y2={y + 520 * p} stroke={c} strokeWidth={6} /></g>; })}</svg>;
const Bands = ({ k, color }: any) => <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
  {[...Array(12)].map((_, i) => <rect key={i} x={0} y={i * 90} height={91} width={1920 * I(k, [i * 0.04, 0.5 + i * 0.04], [0, 1], Easing.linear)} fill={color} />)}</svg>;
const Dots = ({ c }: any) => <AbsoluteFill style={{ backgroundImage: `radial-gradient(${c} 2px, transparent 2.4px)`, backgroundSize: "22px 22px" }} />;
const Row = ({ f, at, k, txt, usd, kc }: any) => <div style={{ display: "flex", gap: 40, alignItems: "baseline", fontFamily: G, fontWeight: 700, fontSize: 64, color: BONE, opacity: I(f, [at, at + 10], [0, 1]), transform: `translateX(${I(f, [at, at + 16], [-40, 0])}px)`, borderBottom: "2px solid #172532", padding: "22px 0" }}>
  <span style={{ width: 300, fontSize: 40, letterSpacing: 3, color: kc }}>{k}</span><span style={{ flex: 1 }}>{txt}</span><span style={{ color: kc }}>{usd}</span></div>;

const STEP = ["Pick a wallet.", "Approve an agent.", "It trades on its own."];
export const Post = () => (
  <AbsoluteFill style={{ background: BG }}>
    {/* 1 the money is already made */}
    <Seq from={0} d={150}>{F(f => <AbsoluteFill style={{ background: BG, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 20 }}><Dots c="#0E1C2B" />
      <Scr f={f} t="The top Hyperliquid wallet made" size={64} style={{ fontFamily: S, fontWeight: 600, letterSpacing: -1.5 }} />
      <div style={{ fontFamily: G, fontWeight: 700, fontSize: 280, letterSpacing: -12, color: UP, fontVariantNumeric: "tabular-nums" }}>+${I(f, [20, 100], [0, 36.4]).toFixed(1)}M</div>
      <Scr f={f} at={100} t="this month." size={64} color={MUTE} style={{ fontFamily: S, fontWeight: 600, letterSpacing: -1.5 }} />
    </AbsoluteFill>)}</Seq>
    {/* 2 you watched */}
    <Seq from={150} d={80}>{F(f => <AbsoluteFill style={{ background: BONE }}>
      <TL><Scr f={f} t="You " hi="watched." size={240} color={DARK} hiColor="#8A9AAA" /></TL>
    </AbsoluteFill>)}</Seq>
    {/* 3 your agent tails them */}
    <Seq from={230} d={170}>{F(f => <AbsoluteFill style={{ background: BLUE }}>
      <Bands k={I(f, [0, 20], [1, 0], Easing.linear)} color={BONE} />
      <Wake f={f} x={1300} y={330} c={DARK} />
      <Mark c={DARK} s={0.55} x={1300} y={300} />
      <Mark c={BG} s={0.3} x={I(f, [20, 120], [1700, 1300])} y={I(f, [20, 120], [1000, 690])} />
      <div style={{ position: "absolute", left: 110, bottom: 120 }}><Scr f={f} at={8} t="Your agent" size={150} color={DARK} /><Scr f={f} at={40} t="tails them." size={150} color={BONE} /></div>
    </AbsoluteFill>)}</Seq>
    {/* 4 same trade, your size: real move from the live tape */}
    <Seq from={400} d={220}>{F(f => <AbsoluteFill style={{ background: BG }}><Dots c="#0E1C2B" />
      <div style={{ position: "absolute", left: 110, right: 110, top: 150 }}>
        <Scr f={f} t="Live tape" size={46} color={BLUE} style={{ fontFamily: S, letterSpacing: 4 }} />
        <div style={{ height: 30 }} />
        <Row f={f} at={20} k="LEADER" txt="0xecb6…2b00  BUY SOL" usd="$8,466" kc={MUTE} />
        <Row f={f} at={70} k="COPY" txt="your agent  BUY SOL" usd="× your scale" kc={BLUE} />
        <div style={{ height: 60 }} />
        <Scr f={f} at={120} t="Same trade. " hi="Your size." size={110} />
      </div>
    </AbsoluteFill>)}</Seq>
    {/* 5 three steps */}
    <Seq from={620} d={240}>{F(f => { const k = Math.min(2, Math.floor(f / 80)); return <AbsoluteFill style={{ background: DEEP }}>
      <Wake f={f} x={1450} y={260} n={5} />
      <Mark s={0.5} x={1450} y={240} />
      <div style={{ position: "absolute", right: 110, bottom: 110, fontFamily: G, fontWeight: 700, fontSize: 54, color: BLUE }}>0{k + 1} / 03</div>
      <div style={{ position: "absolute", left: 110, bottom: 110 }}><Scr key={k} f={f - k * 80} t={STEP[k]} size={140} /></div>
    </AbsoluteFill>; })}</Seq>
    {/* 6 trust */}
    <Seq from={860} d={160}>{F(f => <AbsoluteFill style={{ background: BONE }}>
      <TL><Scr f={f} t="It can trade." size={190} color={DARK} /><div style={{ height: 30 }} /><Scr f={f} at={45} t="It can " hi="never withdraw." size={190} color={DARK} hiColor="#1F6FD1" /></TL>
    </AbsoluteFill>)}</Seq>
    {/* 7 end */}
    <Seq from={1020} d={240}>{F(f => <AbsoluteFill style={{ background: BLUE, alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <Bands k={I(f, [0, 20], [1, 0], Easing.linear)} color={BG} />
      <svg viewBox="0 0 64 64" width={300} height={300} style={{ transform: `scale(${I(f, [10, 40], [0.4, 1])}) translateY(${I(f, [10, 50], [60, 0])}px)` }}><g fill={DARK}><path d="M32 4 44 22H20z" /><path d="M32 26 58 60H48L32 39 16 60H6z" opacity=".85" /><path d="M32 44 40 56H24z" opacity=".55" /></g></svg>
      <div style={{ marginTop: 40 }}><Scr f={f} at={30} t="WAKE" size={150} color={DARK} /></div>
      <div style={{ marginTop: 18 }}><Scr f={f} at={60} t="Your agent tails the top Hyperliquid wallets, live." size={46} color={DARK} style={{ fontFamily: S, fontWeight: 600, letterSpacing: -1 }} /></div>
      <div style={{ marginTop: 14 }}><Scr f={f} at={110} t="On Elysium." size={46} color={BG} style={{ fontFamily: S, fontWeight: 600, letterSpacing: -1 }} /></div>
    </AbsoluteFill>)}</Seq>
  </AbsoluteFill>
);
