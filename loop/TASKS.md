# Golden Compass loop queue (reconciled with docs/PRODUCTION_READINESS.md and roadmap.md, 2026-11-26)
# Format: - [ ] ID | title | acceptance criteria | risk:low|high [max-files:N]
# The LOOP SCRIPT ticks [x] done / [!] blocked. risk:high stops the loop for a human.
# Humans: tick a risk:high task yourself ([x]) after doing it, or move it down the list.

- [x] T01 | Fix the 5 existing eslint errors (Sparkline conditional useId hook; explicit any in kyc.tsx, money-client.ts, useNotifications.tsx, Sparkline.tsx) | eslint errors 5 -> 0; typecheck, tests, build pass; no behaviour change | risk:low max-files:6
- [x] T02 | Unit tests for fee and limit math (fees.server.ts, limits.server.ts) without editing them | new *.test.ts files only; cover boundaries, zero, rounding of Math.floor payout | risk:low max-files:6
- [x] T03 | Unit tests for money-client and phone helpers edge cases | new tests only; no source change | risk:low max-files:6
- [x] T04 | Roadmap 3: shared accessible UI primitives audit: focus rings, aria labels, contrast tokens on buttons, inputs, dialogs | no new dependency; tests or a11y assertions added where practical | risk:low max-files:30
- [x] T05 | Roadmap 5: tested chart indicators (SMA, EMA, RSI, MACD, Bollinger, VWAP, ATR, stochastic) as pure functions | src/lib/indicators.ts plus tests; no UI wiring | risk:low max-files:8
- [x] T06 | Roadmap 4: market data provider interface + mock provider + watchlist types | interfaces and mock only, no network calls | risk:low max-files:10
- [x] T10 | P1: durable rate limiter for money endpoints (replace in-memory Map) | needs DB design + human review | risk:high
- [x] T11 | P1: server-side audit log writes (remove browser audit insert in admin.kyc.tsx) | touches RLS and KYC flow | risk:high
- [x] T12 | Deposit race: store mpesa_checkout_id before STK push; reconciliation job for stuck processing/pending rows | money flow | risk:high
- [x] T13 | Decide net payout rounding (Math.floor leaves up to KES 0.99 unpaid) | product decision | risk:high
- [x] T14 | P2: untrack .env, add .env.example; delete stray npm-publish workflow | protected paths | risk:high
- [x] T20 | Roadmap 5: indicator panel on the stock chart: toggle SMA/EMA/Bollinger overlays and RSI/MACD sub-panels using src/lib/indicators.ts | pure data-prep helper with unit tests; controls have aria labels; no new dependency; no change to quote or order code | risk:low max-files:6
- [x] T21 | Roadmap 5: chart accessibility: visually hidden data table + aria summary for CandlestickChart | table lists date/open/high/low/close, summary sentence tested | risk:low max-files:4
- [x] T22 | Roadmap 5: chart type switch candlestick / line / area on the stock page | helper that maps candles to each type, tested; choice kept in component state | risk:low max-files:6
- [ ] T23 | Roadmap 4: instrument search ranking helper (exact symbol > symbol prefix > name word prefix > substring) wired into SearchDialog | pure function + tests; SearchDialog uses it; no network change | risk:low max-files:5
- [ ] T24 | Roadmap 6: demo order engine as pure functions: market and limit fills against a price, average cost, derived P&L, whole-share quantities | src/lib/demo-orders.ts + tests; no DB, no network; every output labelled demo/simulated | risk:low max-files:4
- [ ] T25 | Roadmap 7: wallet receipt and statement formatter (KES, Africa/Nairobi dates, receipt number) | pure functions + tests; not wired to M-Pesa data yet | risk:low max-files:4
- [ ] T26 | Roadmap 9: Swahili scaffold: typed en/sw dictionary and t() helper for common UI strings | tests assert both languages have identical keys; not yet applied across screens | risk:low max-files:5
- [ ] T27 | Roadmap 3: design token contrast test: compute WCAG contrast for light/dark tokens in the CSS and fail below AA for text pairs | test only, reports offending pairs | risk:low max-files:4
- [ ] T30 | Roadmap 4: multiple watchlists persisted per user | needs a migration and RLS | risk:high
- [ ] T31 | Roadmap 6: demo order and portfolio persistence | needs a migration and RLS | risk:high
- [ ] T32 | Roadmap 7: savings goals and delayed unlocking | money logic and migration | risk:high
- [ ] T33 | Roadmap 9: resumable KYC, export and delete account | privacy, legal review and KYC data | risk:high
- [ ] T15 | M-Pesa go-live: set MPESA_CALLBACK_SECRET, Mike's compliance sign-off, broker credentials | owner actions | risk:high
