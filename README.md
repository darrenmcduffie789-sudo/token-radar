# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/darrenmcduffie789-sudo/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/darrenmcduffie789-sudo/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar ranks 198 pre-token DeFi protocols by implied launch value, computed from a sealed DefiLlama snapshot (as of 2026-11-14): every protocol on the 40-row watchlist plus 158 early finds the watchlist misses. Each row carries a seven-step farm plan with costs and times, and the offline dashboard recomputes every number in the browser from the snapshot figures, so the page's arithmetic and the board's data are visibly the same. Live-token protocols are listed apart, at their market values, never mixed into the pre-token ranking.

## Run it

```sh
node main.ts
```

Reads `/input/snapshot.json` and writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to `/output`. Locally, point it at a snapshot and an output directory instead:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json
```

Requires Node 22 or newer, standard library only. The run is deterministic: the same snapshot always writes the same bytes.

## How the model works

`implied = TVL × category multiple × growth multiplier × maturity multiplier`

- **Category multiple** — the median market-cap / TVL of the token-bearing protocols in the same category (overall median where a category has fewer than 3 comparables), clamped to [0.05, 1.5]. A lending token does not trade like a DEX token, and the snapshot itself says what each category is worth.
- **Growth multiplier** — `1 + clamp(7d change, -50%, 200%) / 100 × 0.4`.
- **Maturity multiplier** — `0.7 + min(age in days, 730) / 730 × 0.3`; age unknown means 365 days.

No protocol name is ever special-cased. Excluded from the board: anything that records a token, wrapped / staked / bridged derivatives, versioned names, and centralised-exchange products.

---

<sub>Entered on [make.fun](https://make.fun/?ref=REFERRAL_CODE&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
