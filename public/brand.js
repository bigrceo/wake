/* Single brand config. Change name, ticker, colour, links and CA here only. */
window.BRAND={
  name:'WAKE',
  ticker:'WAKE',
  tagline:'Your agent tails the top Hyperliquid wallets. Non-custodial, on Elysium.',
  accent:'#4FA3FF',
  x:'https://x.com/wake_hl',
  github:'https://github.com/bigrceo/wake',
  ca:'', /* set by scripts/set-ca.sh */
  chain:'elysium'
};
window.BRAND.logo='<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><g fill="currentColor"><path d="M32 4 44 22H20z"/><path d="M32 26 58 60H48L32 39 16 60H6z" opacity=".85"/><path d="M32 44 40 56H24z" opacity=".55"/></g></svg>';
(()=>{const b=window.BRAND,d=document;
const XI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9zm-1.3 19.5h2L6.5 3.2H4.3z"/></svg>';
const GI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/></svg>';
const social=()=>(b.x?`<a href="${b.x}" target="_blank" rel="noopener" aria-label="On X">${XI}</a>`:'')+(b.github?`<a href="${b.github}" target="_blank" rel="noopener" aria-label="On GitHub">${GI}</a>`:'');
d.documentElement.style.setProperty('--signal',b.accent);
const apply=()=>{d.title=d.title.replace(/BRAND/g,b.name);
for(const el of d.querySelectorAll('[data-brand-href]')){const v=b[el.dataset.brandHref];if(v)el.href=v}
for(const el of d.querySelectorAll('[data-gh]')){el.href=b.github;el.target='_blank';el.rel='noopener'}
for(const el of d.querySelectorAll('[data-ca-inline]'))if(b.ca){el.textContent=b.ca;el.className='sf-ca'}
for(const el of d.querySelectorAll('[data-brand]'))el.textContent=b[el.dataset.brand]||el.textContent;
for(const el of d.querySelectorAll('.brand'))if(!el.querySelector('.logo'))el.insertAdjacentHTML('afterbegin',b.logo);
for(const el of d.querySelectorAll('[data-social]'))el.innerHTML=social();
for(const el of d.querySelectorAll('footer[data-site]'))el.innerHTML=`<div class="sf-brand"><a href="/" class="brand sf-name">${b.logo}<b>$${b.ticker}</b></a><p>${b.tagline}</p></div><nav class="sf-links" aria-label="Footer"><a href="/#board">Leaderboard</a><a href="/#live">Live copies</a><a href="/agents">My agents</a><a href="/#how">How it works</a></nav><div class="sf-social">${social()}</div><p class="sf-small">Data: Hyperliquid public API (info + leaderboard). Agents trade on Hyperliquid mainnet with keys approved by each wallet. Nothing simulated. Not financial advice. · CA: ${b.ca?`<span class="sf-ca">${b.ca}</span>`:'coming soon'}</p>`;
};
d.readyState==='loading'?d.addEventListener('DOMContentLoaded',apply):apply();})();
