---
title: "Options Structuring Optimizer & Trainer: from a market view to ranked trades"
date: 2026-08-15
description: "A Python and Streamlit tool that turns a market view into ranked options structures. It builds every reasonable trade from a chain, scores each against the view and risk limits, and has a practice mode for multi-leg payoffs and Greeks."
image: /images/options-toolkit/heatmap.png
imageAlt: "P&L of a 760/770 bull call spread (x2) on SPY, 30 days out, across stock price and change in implied vol."
category: technical
tags: [Python, Options Pricing, Streamlit, NumPy, Optimization]
links:
  - label: Live demo (runs on my laptop, so it may be offline)
    url: https://sugaarush-laptop.taile4c0b3.ts.net:8443/
draft: false
---

"I think SPY is up 5% in a month" can be traded dozens of ways: a call, a call spread at several strike pairs, a butterfly, a risk reversal, in three or four expiries each. Which one is best depends on how sure you are, what implied vol does, how much you can lose and how wide the quotes are. I built a tool to do that comparison properly.

You give it a market view and an options chain. It builds every reasonable structure from that chain, scores each one against your view and risk limits, and shows the best few with their payoffs, Greeks and order lines. It never connects to a broker or places orders. It is a study and planning tool, not a signal.

## What makes this harder than it looks

- **A view is more than a direction.** It has a size, a date and a volatility opinion, and a structure that wins on one can lose on another.
- **The market already has an opinion.** A trade only has an edge if your view differs from the distribution already priced into the options.
- **Free quotes are messy.** Mid prices on wide in-the-money quotes sat up to $1 a share away from fair value on live SPY, and an optimizer working off raw mids chases that noise.
- **US equity options are American.** Deep in-the-money options carry early-exercise value that a European model doesn't see, which made some butterflies look nearly free.

## How it works

1. **Load the chain.** A live Yahoo Finance pull (about 15 minutes delayed), a saved snapshot, or a synthetic chain for offline use. The risk-free rate comes from the 13-week T-bill.
2. **Fit a vol surface.** The forward comes from put-call parity, each expiry gets an SVI smile fit to out-of-the-money quotes, and total variance is interpolated across expiries. Fit error on the live SPY chain is 0.2 to 0.35 vol points.
3. **Generate candidates** from 18 templates: verticals, butterflies and broken-wing butterflies, iron condors, straddles and strangles, calendars and diagonals, ratio spreads and backspreads, risk reversals, collars and more. The search covers the 3 expiries nearest the horizon and up to 25 strikes each, between 5 and 95 delta.
4. **Turn the view into scenarios.** The view becomes a distribution on a 401-point price grid at the evaluation date. It is blended with the market's own risk-neutral distribution, read off the fitted smile (Breeden-Litzenberger). Conviction sets the view's weight, from 0.2 at 1 to 0.9 at 10.
5. **Evaluate everything at once.** Every contract is repriced once per scenario date, so each structure's P&L is just a weighted sum of rows.
6. **Filter, size and rank.** Structures that break the risk limits or cost too much to trade are dropped. Survivors with positive expected P&L are scaled up to the risk limit and ranked by a weighted score.

![Payoff chart of the bull call spread](/images/options-toolkit/payoff.png)

<p class="caption">One of the picks: payoff at expiry (dark), 30 days out (orange) and today (dotted), drawn over the blended view distribution (shaded).</p>

## An example run

With the app's defaults (bullish, +5% in 30 days, IV flat, conviction 6, max loss $500) on a saved SPY chain with spot at $721.14, the optimizer evaluated 2,108 structures in about half a second. 455 passed the filters and 36 had positive expected P&L. For context, the options market was pricing a move of about ±4.5% over roughly the same period, so the view is only a little more aggressive than the market.

| Pick | Cost | Expected P&L | Chance of profit |
| --- | --- | --- | --- |
| #1 Long call 770, 15 Jan | $126 | $521 | 44% |
| #2 Long call 770, 8 Jan, x2 | $148 | $905 | 32% |
| #3 Bull call spread 760/770, 15 Jan, x2 | $268 | $344 | 54% |
| #4 Bull call spread 750/770, 8 Jan | $292 | $384 | 47% |
| #5 Call broken-wing butterfly 740/760/770, 8 Jan | $416 | $205 | 56% |

Every pick here is a debit trade, so its cost is also its maximum loss. The ranking is not just expected P&L: #2 has the highest, but it wins only about a third of the time. The balanced style also weighs return on risk, chance of profit, tail loss, fit to the vol view and liquidity, and caps the picks at 2 per structure type so the list isn't five versions of the same call.

The chart at the top of this page is the #3 spread's P&L across price and implied vol 30 days out. The bands are almost vertical: this trade depends on where SPY ends up, and barely on what vol does.

![Delta and vega across prices](/images/options-toolkit/greeks.png)

<p class="caption">Delta and vega of the same spread, today and 30 days out. Above the strikes vega turns negative, so a rise in vol there would cost money.</p>

![Three picks overlaid](/images/options-toolkit/compare.png)

<p class="caption">Three of the picks at expiry. The long call keeps all the upside; the spread and the butterfly give up the tail for a better chance of making money.</p>

## Key engineering decisions

**A value matrix instead of a loop over structures.** Each contract in use is priced once on all 401 grid points. A structure is a handful of rows from that matrix with quantities attached, so scoring thousands of candidates is a few NumPy operations:

```python
for slot in range(c.shape[1]):          # one leg position at a time
    w = qq[:, slot : slot + 1]          # that leg's quantity in every candidate
    pv += w * Vv[c[:, slot]]            # its value on every grid point
pv = MULT * pv - e[:, None]             # P&L: candidates x 401 price points
out["ev_view"][r] = pv @ sc.p           # expected P&L under your view
out["ev_mkt"][r] = pm @ sc.p_mkt        # ...and under the market's distribution
out["pop"][r] = (pv > 0) @ sc.p         # chance of profit
```

Max loss and max gain at expiry don't come from the grid: they are computed exactly from the piecewise-linear payoff, checking zero, every strike and the slope past the top strike.

**Conservative fills.** By default a buy fills at the higher of the mid and the fair price (the fitted-smile price, kept inside the bid-ask), and a sell at the lower. That way the optimizer doesn't chase "edge" that is really just a bad quote. Mid and fair-value fills are still available as options.

**No deep in-the-money legs.** Legs past 75 delta are left out, because their early-exercise value put live SPY quotes $0.30 to $1.30 above any European price. By put-call parity, the out-of-the-money option at the same strike builds the same payoff, so no shapes are lost.

**Measuring edge against the smile, not a flat lognormal.** "Edge" compares your view with the risk-neutral distribution implied by the fitted smile, so skew is priced in. A martingale correction makes each contract's expected value under the market distribution equal its fair price, so with no view at all a structure's expected P&L is roughly its trading cost, as it should be.

**A stale-quote guard.** A structure that can barely lose, or that shows 25%+ expected return on risk under the market's own distribution, is almost always a stale quote rather than an arbitrage. Those are flagged and dropped, and each run reports how many.

## Practice mode

A second tab turns the same engine into a trainer, with five drills at three difficulty levels:

- **Name the structure** from an unlabeled payoff chart
- **Sign the Greeks:** net delta, gamma, theta and vega
- **Price it:** estimate the fair debit or credit from the leg IVs
- **Build it:** construct a structure for a given view, scored against the optimizer's best
- **What happens if:** estimate the new P&L after a spot move, an IV change and time passing

Answers are stored in SQLite, and weak items come back more often (spaced repetition).

## Engineering

- **Search size:** 1,494 to 3,190 structures per run on the live SPY chain, depending on the view and settings
- **Speed:** 0.08 to 0.65 seconds per run to generate, evaluate and rank
- **Tests:** 74 passing, including hand-computed payoffs for every template, pricing and Greeks, scenario consistency, the filters and every drill
- **Code:** about 3,300 lines of Python, plus about 520 in tests

## Limitations

- **European pricing throughout.** Leaving out deep in-the-money legs avoids the worst gaps, but early assignment risk on short legs isn't modeled.
- **Delayed free data.** Yahoo quotes are about 15 minutes late and can be stale outside market hours. The guard catches the extreme cases, not every one.
- **Dividends are a continuous yield** implied per expiry, not discrete payments.
- **IV rank needs history:** it only shows after 20 days of saved snapshots.
