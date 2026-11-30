# Apex-Ultra V8 V68 — BTC scalp race bot (btc-race-4h-20261129-1500)

Bot trading CBBTC/USDC untuk make.fun BTC race 4h. Arsitektur 5 layer: L1 anti-chop (range 30m < 57 bps atau Kaufman ER(30) < 0.34 blokir entry), L2 trend + pure-LP (EMA 18 > EMA 44, ROC(35) ≥ 52 bps, pureL naik ≥ +10 bps window 24, anti-chase ROC(10) < 79 bps), L3 scale-in $400 per bar, L4 stop awal 77 bps lalu trailing 116 bps dari peak setelah profit ≥ 30 bps, staged exit 2 bar chunk $100, L5 quota engine dari scored bar 200 (micro-probe $226.50 dengan cooldown 12 bar, trim $232 lalu re-buy $229 saat gain ≥ $300, stale-exit bentuk b42: entryBar < 220 dan dipegang ≥ 60 bar).

Deterministik: tanpa clock, env, atau random. Fill di-match pakai client_id eksplisit per order, bukan decided_bar. Semua literal uang BigInt pakai suffix n. Staged exit stale-hold: 2 chunk $100 lalu jual sisa posisi.

## Cara jalan

`makefun grade-local --kit <kit> --bot . --driver process`
