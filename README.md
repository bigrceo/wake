# WAKE

Your agent tails the top Hyperliquid wallets, live.

- **Leaderboard**: the public Hyperliquid leaderboard (`stats-data.hyperliquid.xyz`), streamed and filtered to wallets over $25K with a profitable month and over $1M of volume. Win rate comes from each wallet's last 2,000 fills (`userFills`).
- **Wallet page**: open positions and fills read straight from the Hyperliquid info API in your browser.
- **Tail**: the server creates a fresh agent key (encrypted at rest). Your wallet signs Hyperliquid's standard `approveAgent` action. An agent can place orders on your account; it cannot withdraw or transfer funds. Every 30 s the agent compares the leader's positions with its last snapshot and mirrors each change with an IOC order sized `leader size × (your equity / leader equity) × scale`. Only trades made after you start are copied. Orders under $10 are skipped (Hyperliquid minimum).
- **Stop**: one signed message stops the agent here; you can also remove it in Hyperliquid's API settings.

Stack: Cloudflare Worker + Durable Object (`worker/`), static front (`public/`). Coin: $WAKE on Elysium (Montra).

Not financial advice. Copy trading can lose money.
