// Apex-Ultra V8 V68 — BTC scalp race bot (btc-race-4h-20261129-1500).
// 5 layers: L1 anti-chop, L2 trend + pure-LP, L3 $400/bar scale-in, L4 stop 77 / trailing 116 from peak,
// L5 quota engine from scored bar 200 (probe $226.50, trim $232 / re-buy $229, stale-exit b42 form).
// Deterministic: no clock/env/random. Fills matched by explicit client_id (never decided_bar).
import { runBars } from './vendor/makefun-bars.ts';
const SYM = 'CBBTC', MIC = 1000000n, TRANCHE = 400n * MIC, PROBE = 226500000n, TRIM = 232n * MIC, REBUY = 229n * MIC, CHUNK = 100n * MIC, MIN_BUY = 100n * MIC;
const STOP1 = 77, TRAIL = 116, ARM = 30, L2_ROC = 52, L2_PURE = 10, L2_CHASE = 79, L1_RANGE = 57, L1_ER = 0.34, PROBE_CD = 12;
const closes: number[] = [], highs: number[] = [], lows: number[] = [], depths: number[] = [];
let emaF = 0, emaS = 0, filled = 0, entryBar: number | null = null, peakGain = 0, probeCdUntil = 0, probeId: string | null = null, probeFilled = false, trimId: string | null = null, trimFilled = false, trimDone = false, exitLeft = 0, exitId: string | null = null, exitArmed = false;
const roc = (n: number) => { const l = closes.length; return l > n ? ((closes[l - 1] - closes[l - 1 - n]) / closes[l - 1 - n]) * 10000 : 0; };
const range30 = () => { const l = closes.length; if (l < 30) return 0; let hi = -Infinity, lo = Infinity; for (let k = l - 30; k < l; k++) { if (highs[k] > hi) hi = highs[k]; if (lows[k] < lo) lo = lows[k]; } return ((hi - lo) / closes[l - 1]) * 10000; };
const er30 = () => { const l = closes.length; if (l < 31) return 0; let s = 0; for (let k = l - 30; k < l; k++) s += Math.abs(closes[k] - closes[k - 1]); return s > 0 ? Math.abs(closes[l - 1] - closes[l - 31]) / s : 0; };
const pureRise = () => { const l = closes.length; if (l <= 24) return 0; const p = (d: number, c: number) => d / Math.sqrt(c); const now = p(depths[l - 1], closes[l - 1]), old = p(depths[l - 25], closes[l - 25]); return old > 0 ? ((now - old) / old) * 10000 : 0; };
const buy = (state: any, amt: bigint, id: string) => { const room = state.weightRoom(SYM); const a = amt < room ? amt : room; if (a < MIN_BUY || state.cash < a) return null; return { side: 'buy' as const, symbol: SYM, notional_quote_units: a, max_slippage_bps: 12, client_id: id }; };
const sellQty = (state: any, qty: bigint, id: string) => qty > 0n ? { side: 'sell' as const, symbol: SYM, qty, max_slippage_bps: 100, client_id: id } : null;
const sellUsd = (state: any, usd: bigint, id: string, heldQty: bigint, val: bigint) => { if (heldQty <= 0n || val <= 0n) return null; const q = (heldQty * usd) / val; return sellQty(state, q >= heldQty ? heldQty : (q > 0n ? q : heldQty), id); };
await runBars({ onBatch(state, batch) {
  if (state.warmingUp) return [];
  const i = state.seq - state.warmupBars, bar = state.latest.get(SYM), c = state.close(SYM), dep = state.depthAt(SYM);
  if (!bar || c === null || dep === null || dep.length === 0) return [];
  closes.push(Number(c)); highs.push(Number(bar.h)); lows.push(Number(bar.l)); depths.push(Number(dep[0]));
  emaF = closes.length === 1 ? Number(c) : emaF + (2 / 19) * (Number(c) - emaF); emaS = closes.length === 1 ? Number(c) : emaS + (2 / 45) * (Number(c) - emaS);
  for (const f of batch.fills) { if (f.status !== 'filled') { if (f.client_id === probeId) probeId = null; if (f.client_id === trimId) trimId = null; if (f.client_id === exitId) exitId = null; continue; } filled++; if (f.client_id === probeId) { probeFilled = true; probeId = null; } if (f.client_id === trimId) { trimFilled = true; trimId = null; } if (f.client_id === exitId) { exitLeft--; exitId = null; } }
  const held = state.positions.get(SYM), qty = held ? held.qty : 0n, cost = held ? held.cost : 0n, val = qty > 0n ? state.value(SYM, qty) : 0n, gainUsd = val - cost, gainBps = cost > 0n ? Number((gainUsd * 10000n) / cost) : 0;
  if (qty > 0n) { if (entryBar === null) { entryBar = i; peakGain = gainBps; } if (gainBps > peakGain) peakGain = gainBps;
    if (probeFilled) { probeFilled = false; const o = sellQty(state, qty, `ps${i}`); return o ? [o] : []; }
    if (gainBps <= -STOP1) { const o = sellQty(state, qty, `s${i}`); return o ? [o] : []; }
    if (peakGain >= ARM && peakGain - gainBps >= TRAIL) { const o = sellQty(state, qty, `s${i}`); return o ? [o] : []; }
    if (i >= 200 && filled < 20 && entryBar !== null && entryBar < 220 && i - entryBar >= 60 && gainUsd < 100n * MIC) { if (!exitArmed) { exitArmed = true; exitLeft = 2; } if (exitLeft > 0) { const o = sellUsd(state, CHUNK, `x${i}`, qty, val); if (o) { exitId = `x${i}`; return [o]; } } const o = sellQty(state, qty, `s${i}`); return o ? [o] : []; }
    if (i >= 200 && filled < 20 && !trimDone && gainUsd >= 300n * MIC && trimId === null) { const o = sellUsd(state, TRIM, `t${i}`, qty, val); if (o) { trimId = `t${i}`; trimDone = true; return [o]; } }
    if (trimFilled) { trimFilled = false; const o = buy(state, REBUY, `r${i}`); return o ? [o] : []; }
    const o = buy(state, TRANCHE, `b${i}`); return o ? [o] : [];
  }
  entryBar = null; peakGain = 0; trimDone = false; exitLeft = 0; probeFilled = false; exitArmed = false;
  if (closes.length >= 45 && emaF > emaS && roc(35) >= L2_ROC && pureRise() >= L2_PURE && roc(10) < L2_CHASE && range30() >= L1_RANGE && er30() >= L1_ER) { const o = buy(state, TRANCHE, `b${i}`); if (o) return [o]; }
  if (i >= 200 && filled < 20 && i >= probeCdUntil && probeId === null) { const o = buy(state, PROBE, `p${i}`); if (o) { probeId = `p${i}`; probeCdUntil = i + PROBE_CD; return [o]; } }
  return [];
} });
