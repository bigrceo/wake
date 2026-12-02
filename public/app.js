/* WAKE front: leaderboard, wallet profile, tail flow, agents. Real data only. */
const $ = id => document.getElementById(id);
const HL = 'https://api.hyperliquid.xyz/info';
const hl = body => fetch(HL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const api = (p, o) => fetch(p, o).then(async r => { const j = await r.json(); if (!r.ok || j?.error) throw new Error(j?.error || r.status); return j; });
const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const usd = (n, sign) => { if (n == null || isNaN(n)) return '–'; const a = Math.abs(n), s = n < 0 ? '-' : sign && n > 0 ? '+' : ''; return s + '$' + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(2)); };
const cls = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
const pct = n => n == null ? '<span class="mut">…</span>' : (n * 100).toFixed(0) + '%';
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? Math.max(1, s | 0) + 's' : s < 3600 ? (s / 60 | 0) + 'm' : s < 86400 ? (s / 3600 | 0) + 'h' : (s / 86400 | 0) + 'd'; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const hue = a => parseInt(a.slice(2, 8), 16) % 360;
const av = a => `<i style="background:conic-gradient(from ${hue(a)}deg,hsl(${hue(a)} 80% 60%),hsl(${(hue(a) + 90) % 360} 70% 45%),hsl(${hue(a)} 80% 60%))"></i>`;
function feedHTML(evs, emptyText) {
  if (!evs.length) return `<li class="empty">${emptyText}</li>`;
  return evs.slice(0, 80).map(e => {
    const sd = e.side ? `<span class="${e.side === 'BUY' ? 'up' : 'down'}">${e.side === 'BUY' ? 'Buy' : 'Sell'}</span>` : '';
    const what = e.k === 'tail' ? `<a href="/w?a=${e.who}">${short(e.who)}</a> started tailing <a href="/w?a=${e.leader}">${short(e.leader)}</a> at ${esc(e.note)}`
      : e.k === 'lead' ? `<a href="/w?a=${e.who}">${short(e.who)}</a> ${sd} ${e.coin}`
      : `<a href="/w?a=${e.who}">${short(e.who)}</a> ${sd} ${e.coin}`;
    const label = { tail: 'New agent', lead: 'Leader', copy: 'Copy', fail: 'Failed', skip: 'Skipped' }[e.k];
    const sub = e.k === 'copy' || e.k === 'fail' || e.k === 'skip' ? `copying ${short(e.leader)}${e.note ? ' · ' + esc(e.note) : ''}` : e.px ? `@ ${(+e.px).toPrecision(5)}` : '';
    return `<li><span class="k ${e.k}">${label}</span><time>${ago(e.t)} ago</time><span>${what}</span><span>${e.usd ? usd(e.usd) : ''}</span>${sub ? `<small style="grid-column:1/-1">${sub}</small>` : ''}</li>`;
  }).join('');
}
function reveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  const c = $('cells'); if (c) for (let i = 0; i < 26; i++) { const b = document.createElement('b'); b.style.left = (Math.floor(Math.random() * 26) * 56 + 1) + 'px'; b.style.top = (Math.floor(Math.random() * 14) * 56 + 1) + 'px'; b.style.animationDelay = (Math.random() * 6).toFixed(2) + 's'; c.appendChild(b); }
}

/* -------- home -------- */
async function home() {
  reveal();
  let rows = [], sort = 'month';
  const draw = () => {
    const r = [...rows].sort((a, b) => b[sort] - a[sort]).slice(0, 60);
    $('pnlH').textContent = 'PnL ' + { month: '30D', week: '7D', day: '24H', all: 'All' }[sort];
    $('rows').innerHTML = r.length ? r.map((w, i) => `<tr><td class="rank">${i + 1}</td><td><a class="who" href="/w?a=${w.a}">${av(w.a)}<span><b>${w.name ? esc(w.name) : short(w.a)}</b><small>${w.name ? short(w.a) : 'ROI ' + (w.roi * 100).toFixed(0) + '% · 30D'}</small></span></a></td><td class="hide-m">${usd(w.eq)}</td><td class="${cls(w[sort])}">${usd(w[sort], 1)}</td><td class="hide-m">${pct(w.win)}</td><td><a class="tailb" href="/w?a=${w.a}#tail">Tail</a></td></tr>`).join('')
      : `<tr><td colspan="6" class="mut">Ranking the leaderboard… the first scan takes about a minute.</td></tr>`;
    const top = [...rows].sort((a, b) => b.month - a.month).slice(0, 14);
    if (top.length && !$('mq').childElementCount) { const h = top.map(w => `<a href="/w?a=${w.a}">${av(w.a)}${w.name ? esc(w.name) : short(w.a)} <span class="up">${usd(w.month, 1)}</span></a>`).join(''); $('mq').innerHTML = h + h; }
  };
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sort = b.dataset.s; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  const loadBoard = async () => { try { const d = await api('/api/board'); rows = d.rows; $('sRanked').textContent = rows.length || '…'; if (d.at) $('boardAt').textContent = `Live · ranked ${ago(d.at)} ago`; draw(); if (!rows.length) setTimeout(loadBoard, 8000); } catch { setTimeout(loadBoard, 5000); } };
  const loadFeed = async () => { try { const f = await api('/api/feed'); $('feed').innerHTML = feedHTML(f, 'Watching the top wallets. Moves over $1K show here as they land.'); } catch {} };
  const loadStats = async () => { try { const s = await api('/api/stats'); $('sAgents').textContent = s.agents; $('sCopies').textContent = s.copies; $('sLeaders').textContent = s.leaders; } catch {} };
  loadBoard(); loadFeed(); loadStats();
  setInterval(loadFeed, 5000); setInterval(loadStats, 15000); setInterval(loadBoard, 120000);
}

/* -------- wallet profile -------- */
async function wallet() {
  const a = (new URLSearchParams(location.search).get('a') || '').toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(a)) { $('wAddr').textContent = 'Not a wallet address.'; return; }
  $('wAddr').textContent = short(a); $('wAddr').title = a; document.title = document.title.replace('Wallet', short(a));
  api('/api/wallet?a=' + a).then(r => {
    if (!r) { $('wRank').textContent = 'WALLET · NOT IN THE TOP 150'; $('kM').textContent = $('kW').textContent = '–'; }
    else { if (r.name) $('wName').textContent = r.name; $('kM').innerHTML = `<span class="${cls(r.month)}">${usd(r.month, 1)}</span>`; $('kW').innerHTML = `<span class="${cls(r.week)}">${usd(r.week, 1)}</span>`; $('wRank').textContent = 'WALLET · TOP HYPERLIQUID TRADER'; }
    if (r?.win != null) $('kWin').textContent = pct(r.win) + ` of ${r.trades}`;
  }).catch(() => { $('kM').textContent = $('kW').textContent = '–'; });
  const pos = async () => {
    try {
      const s = await hl({ type: 'clearinghouseState', user: a });
      $('kEq').textContent = usd(+s.marginSummary.accountValue);
      const p = s.assetPositions.map(x => x.position);
      $('pos').innerHTML = p.length ? p.map(x => { const q = +x.szi; return `<tr><td><b>${x.coin}</b></td><td class="${q > 0 ? 'up' : 'down'}" style="text-align:left">${q > 0 ? 'LONG' : 'SHORT'}</td><td>${Math.abs(q)}</td><td>${usd(+x.positionValue)}</td><td class="hide-m">${(+x.entryPx).toPrecision(5)}</td><td class="hide-m">${x.leverage?.value}×</td><td class="${cls(+x.unrealizedPnl)}">${usd(+x.unrealizedPnl, 1)}</td></tr>`; }).join('') : '<tr><td colspan="7" class="mut">Flat right now. Your agent waits for the next open.</td></tr>';
    } catch { }
  };
  const fills = async () => {
    try {
      const f = await hl({ type: 'userFills', user: a });
      if ($('kWin').querySelector('.skel')) { let w = 0, n = 0; for (const x of f) { const c = +x.closedPnl; if (c) { n++; if (c > 0) w++; } } $('kWin').textContent = n ? pct(w / n) + ` of ${n}` : '–'; }
      $('fills').innerHTML = f.slice(0, 25).map(x => `<tr><td class="mut">${ago(x.time)}</td><td><b>${x.coin}</b></td><td class="${x.side === 'B' ? 'up' : 'down'}">${esc(x.dir)}</td><td>${x.sz}</td><td>${x.px}</td><td class="${cls(+x.closedPnl)}">${+x.closedPnl ? usd(+x.closedPnl, 1) : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No fills.</td></tr>';
    } catch { }
  };
  pos(); fills(); setInterval(pos, 5000); setInterval(fills, 30000);

  let mult = 0.5;
  document.querySelectorAll('.scale button').forEach(b => b.onclick = () => { mult = +b.dataset.m; document.querySelectorAll('.scale button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('tailBtn').onclick = () => tail(a, mult);
}

/* -------- wallet connection + agent approval -------- */
async function connect() {
  if (!window.ethereum) throw new Error('No browser wallet found. Open this page in a wallet browser (Rabby, MetaMask…).');
  const [u] = await ethereum.request({ method: 'eth_requestAccounts' });
  return u.toLowerCase();
}
async function arbitrum() {
  try { await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0xa4b1' }] }); }
  catch (e) { if (e.code === 4902) await ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0xa4b1', chainName: 'Arbitrum One', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://arb1.arbitrum.io/rpc'], blockExplorerUrls: ['https://arbiscan.io'] }] }); else throw e; }
}
async function tail(leader, mult) {
  const msg = $('tailMsg'), btn = $('tailBtn');
  const say = (t, c = '') => { msg.className = 'msg ' + c; msg.textContent = t; };
  btn.disabled = true;
  try {
    const user = await connect();
    if (user === leader) throw new Error('That is your own wallet.');
    const s = await hl({ type: 'clearinghouseState', user });
    const eq = +s.marginSummary.accountValue;
    if (!(eq > 0)) throw new Error('Your Hyperliquid perps account is empty. Deposit USDC on Hyperliquid first, then come back.');
    say(`Account ${usd(eq)}. Creating your agent…`);
    const { id, agent } = await api('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, leader, mult }) });
    await arbitrum();
    const nonce = Date.now();
    const agentName = 'wake ' + id;
    const typed = {
      domain: { name: 'HyperliquidSignTransaction', version: '1', chainId: 42161, verifyingContract: '0x0000000000000000000000000000000000000000' },
      types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], 'HyperliquidTransaction:ApproveAgent': [{ name: 'hyperliquidChain', type: 'string' }, { name: 'agentAddress', type: 'address' }, { name: 'agentName', type: 'string' }, { name: 'nonce', type: 'uint64' }] },
      primaryType: 'HyperliquidTransaction:ApproveAgent',
      message: { hyperliquidChain: 'Mainnet', agentAddress: agent, agentName, nonce },
    };
    say('Sign the agent approval in your wallet. It can trade, never withdraw.');
    const sig = await ethereum.request({ method: 'eth_signTypedData_v4', params: [user, JSON.stringify(typed)] });
    const signature = { r: sig.slice(0, 66), s: '0x' + sig.slice(66, 130), v: parseInt(sig.slice(130, 132), 16) };
    const action = { type: 'approveAgent', signatureChainId: '0xa4b1', hyperliquidChain: 'Mainnet', agentAddress: agent, agentName, nonce };
    await api('/api/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, action, nonce, signature }) });
    say(`Agent ${short(agent)} is live. It copies this wallet's next trade at ${mult}×.`, 'ok');
    btn.textContent = 'SEE MY AGENTS ↗'; btn.onclick = () => location.href = '/agents'; btn.disabled = false;
  } catch (e) { say(e.message || String(e), 'err'); btn.disabled = false; }
}

/* -------- my agents -------- */
async function agents() {
  let user = null;
  const load = async () => {
    if (!user) return;
    const [mine, feed] = await Promise.all([api('/api/mine?a=' + user), api('/api/feed')]);
    $('mine').innerHTML = mine.length ? mine.map(t => `<tr><td>${short(t.agent)}</td><td><a href="/w?a=${t.leader}">${short(t.leader)}</a></td><td>${t.mult}×</td><td class="${t.active ? 'up' : 'mut'}">${t.active ? 'TAILING' : t.approved ? 'STOPPED' : 'NOT APPROVED'}</td><td>${t.copies}</td><td class="hide-m mut">${esc(t.err || '')}</td><td>${t.active ? `<button class="stop" data-id="${t.id}">STOP</button>` : ''}</td></tr>`).join('')
      : '<tr><td colspan="7" class="mut">No agent yet. Pick a wallet on the leaderboard.</td></tr>';
    document.querySelectorAll('.stop').forEach(b => b.onclick = async () => {
      try { const signature = await ethereum.request({ method: 'personal_sign', params: ['Stop WAKE agent ' + b.dataset.id, user] }); await api('/api/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: b.dataset.id, user, signature }) }); load(); } catch (e) { alert(e.message); }
    });
    $('feed').innerHTML = feedHTML(feed.filter(e => e.who === user && e.k !== 'lead'), 'No copies yet. Your agent fires on the next move of the wallet you tail.');
  };
  const go = async () => { try { user = await connect(); $('me').textContent = short(user); $('conn').hidden = true; const s = await hl({ type: 'clearinghouseState', user }); $('acct').textContent = 'HYPERLIQUID ACCOUNT ' + usd(+s.marginSummary.accountValue); load(); setInterval(load, 8000); } catch (e) { $('me').textContent = e.message; } };
  $('conn').onclick = go;
  if (window.ethereum) ethereum.request({ method: 'eth_accounts' }).then(a => a[0] && go()).catch(() => { });
}
