---
title: "Dealer Positioning Map: gamma, vanna and charm from free options data"
date: 2026-06-15
description: "A Python and Streamlit tool that turns free Yahoo Finance option chains into maps of where options dealers' hedging pressure sits, by strike and expiry, using its own pricing engine."
image: /images/dealer-positioning-map/03_spx_gamma_profile.png
imageAlt: "Total dealer gamma if SPX moved, from each day's positions. Spot sat below the gamma flip on 25 Nov (dealers short gamma) and above it on 30 Nov (long gamma)."
category: technical
tags: [Python, Options Pricing, Quant, Streamlit, NumPy]
links:
  - label: Live demo (runs on my laptop, so it may be offline)
    url: https://sugaarush-laptop.taile4c0b3.ts.net/
draft: false
---

Options dealers usually hedge the options they hold by trading the underlying. How much they have to buy or sell when the price moves depends on the **gamma** of their book. Sum gamma times open interest across strikes and you get a map of the price levels where hedging flows concentrate:

- Where dealers are **long gamma**, their hedging leans against moves: they sell rallies and buy dips.
- Where they are **short gamma**, their hedging adds to moves.

I built a personal tool that draws this map for weekly swing horizons. It is a positioning map, not a trading signal.

## The hard part: free data is poor

- Yahoo Finance has **no open interest for cash-index options** (SPX, NDX, RUT).
- Its implied vols are noisy, sometimes 100%+ on liquid near-dated strikes.
- There is no per-strike history.
- CBOE's free delayed-quote endpoint blocks scripts.

So instead of trusting the vendor's numbers, the tool does its own pricing.

## How it works

1. **Fetch** the chains for up to three tickers, only for expiries inside the chosen horizon. SPX is built from SPY, with strikes rescaled to index points.
2. **Price** every contract: expiries are timed to the minute with the NYSE calendar, the forward and cost of carry come from put-call parity, and implied vols are solved from mid prices.
3. **Compute exposures** per contract with vectorised Black-Scholes greeks: gamma (GEX), vanna (VEX), charm (CEX) and dealer delta (DEX), in dollars.
4. **Find levels**: the strike profile, the strike × expiry grid, the largest node near spot, call and put walls, and the **gamma flip**, the price where total dealer gamma changes sign.
5. **Project** the same positions forward to each upcoming session open to see which levels disappear as weekly options expire.

The result is a Streamlit dashboard (ladder, heatmap, projection and gamma-profile tabs) plus a command-line text ladder.

![SPX dealer gamma by strike](/images/dealer-positioning-map/01_spx_gex_by_strike.png)

<p class="caption">SPX net dealer gamma by strike for the next two weeks of expiries, with the largest node, call and put walls, spot and gamma flip (30 Nov 2026 snapshot).</p>

Splitting the same exposure by expiry shows how short-lived most of it is: 47% of the gross gamma shown sits in the same-day column and 60% in the first two.

![SPX gamma by strike and expiry](/images/dealer-positioning-map/02_spx_strike_expiry_heatmap.png)

<p class="caption">The same exposure split by expiry. Each column drops out when it expires.</p>

## Key engineering decisions

**Building SPX from SPY.** With no index open interest available, SPX levels come from the SPY chain, rescaled by the index-to-ETF ratio (about 10.02) and snapped to a 10-point grid. The dollar amounts stay SPY's; only the strikes move.

**Solving my own implied vols.** Vols come only from out-of-the-money quotes with a real bid (puts below the forward, calls above), which avoids the early-exercise premium in American-style ETF and stock options. The forward is taken from put-call parity, which also absorbs dividends without a dividend feed. On the saved data, 91–100% of open interest is priced from the tool's own mid-quote vols.

**Getting time to expiry right.** Short-dated options are extremely sensitive to the clock. Expiries use the NYSE calendar (half days, AM-settled index options), and time is measured from the last trade, not the fetch time. On one Thanksgiving-week chain, measuring from the fetch time would have put near-the-money vol at **44.6%** instead of the correct **24.2%**.

**Finding the gamma flip.** The whole book is repriced at 121 spot levels in a single broadcast NumPy call, with no Python loop over contracts:

```python
S = np.asarray(spots, float)[:, None]
g = bsm_greeks(S, df["strike"].to_numpy()[None, :], df["T"].to_numpy()[None, :], rate,
               df["carry"].to_numpy()[None, :], df["iv"].to_numpy()[None, :],
               (df["type"] == "C").to_numpy()[None, :])["gamma"]
units = (df["sign"] * df["open_interest"] * 100.0).to_numpy()[None, :]
return np.nansum(g * units, axis=1) * S[:, 0] ** 2 * 0.01
```

The chart at the top of this page is that curve for two days of positions: where it crosses zero is the gamma flip.

**Building history.** On the first dashboard load of each trading day, a background thread saves a compressed parquet snapshot of every watchlist ticker, which powers day-over-day changes on the ladder.

![Projection of total gamma by session](/images/dealer-positioning-map/04_spx_projection.png)

<p class="caption">Holding positions fixed, total gamma drains as weekly options expire and turns negative by the 8 Dec open.</p>

## Verification

| Check | Result |
| --- | --- |
| Test suite | 84 tests passing |
| IV solver round trip (500 random options) | max error 5.9e-14 vol |
| Smile recovery on quoted strikes | max error 4.0e-15 vol |
| Full SPX pricing (~5,000 contracts) | 0.44 s |
| Full SPX view incl. projection | about 1 s |

Greeks are also checked against finite differences and a textbook example.

## Limitations and next steps

- **Not validated as a signal**: there is no backtest; the levels are model output.
- **Dealer side is assumed** (long calls, short puts), which often fails for single stocks, so there is an unsigned mode for those.
- **Open interest updates once a day**, so intraday and same-day positioning is invisible.
- **Projections hold spot, vol and open interest fixed.**

Next: scheduled daily snapshots for an unbroken history, an earnings flag for single stocks, and a broker data source for true SPX open interest.
