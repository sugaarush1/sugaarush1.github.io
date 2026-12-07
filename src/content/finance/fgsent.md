---
title: "fgsent: a daily fear / greed reading of the US stock market"
date: 2026-12-07
description: "A Python tool that combines free options, credit, trend, futures-positioning and news data into one 0–100 score and a fear / flat / greed state for the S&P 500, backtested over 1987–2026 against simple baselines."
image: /images/fgsent/cover.svg
imageAlt: "S&P 500 on a log scale, shaded by fgsent's daily fear and greed states, 1987–2026"
category: technical
tags: [Python, pandas, Time Series, Backtesting, Market Sentiment]
links: []
draft: false
---

People talk about the market being "fearful" or "greedy", but there is no true sentiment you can observe and measure. fgsent is my attempt at an objective daily reading anyway: one 0–100 score and a **fear / flat / greed** state for the S&P 500, built only from free public data. It describes the market's mood. It does not place trades and is not a buy or sell signal.

## Four problems with a naive gauge

1. **Look-ahead bias.** Many inputs are published days after the date they describe: weekly stress indices up to 4 business days later, futures positioning 3 days after its report date. A backtest that uses each value on the date printed next to it quietly uses information that didn't exist yet.
2. **Counting price twice.** News tone mostly repeats what prices just did. Bad headlines after a selloff aren't new information.
3. **No ground truth.** There is no "true sentiment" to score accuracy against, so evaluation has to use several imperfect proxies.
4. **Flicker.** A score sitting near a threshold can flip state every day, which makes the reading useless.

## How it works

The score measures mood from several independent angles, each compared with its own history:

- **Options & volatility:** VIX level, VIX/VIX3M, VIX9D/VIX, VVIX (Cboe)
- **Credit & stress:** Baa corporate spread, St. Louis Fed Financial Stress Index (FRED)
- **Trend & breadth:** S&P 500 vs its 50/200-day averages, stocks vs bonds, sector and equal-weight ETFs
- **Positioning:** leveraged funds' and asset managers' E-mini S&P positions (CFTC)
- **Surveys:** AAII bulls minus bears
- **News & text:** SF Fed news sentiment, Economic Policy Uncertainty, GDELT tone, optional FinBERT headline scoring

1. **Store every value with the first day it was actually available**, using a publication lag coded per source.
2. **Remove the price echo** from news tone with a rolling regression on recent returns and VIX changes.
3. **Align** every series to the trading calendar by publication date, and drop values once they go stale.
4. **Normalize** 19 inputs (oriented so higher always means greed) with robust z-scores against their own history.
5. **Combine**: average within each family, then across families with equal weight, then rank against the last five years to get a 0–100 score.
6. **Classify with hysteresis**: fear starts after 2 days below 20 and ends only above 35, with a 5-day minimum hold. Greed mirrors it at 80/65.

![S&P 500 with fgsent states and score, 1987–2026](/images/fgsent/01_spx_states.png)

<p class="caption">The S&P 500 on a log scale, shaded by the daily state, with the 0–100 score underneath.</p>

## Key engineering decisions

**Never letting the model see a value early.** Each series joins the trading calendar on the date it was *published*, not the date it describes, and values past a staleness limit are dropped instead of carried forward forever:

```python
for sid, (col, max_stale) in SERIES.items():
    s = native[sid].reset_index().rename(columns={"index": "date"})
    s = s.sort_values(["available_on", "date"])
    m = pd.merge_asof(cal, s, left_on="session", right_on="available_on", direction="backward")
    stale = (m["session"] - m["date"]).dt.days
    panel[col] = m["value"].where(stale <= max_stale).to_numpy()
```

Tests pin this down: a weekly value dated Friday only appears the following Thursday, and appending future data never changes a past reading.

**Removing the price echo without leaking the future.** News tone is regressed on same-day return, prior 5-day return and VIX change, but the coefficients are only ever fit on the two years of data strictly *before* each point. A test adds +100 to every future value and checks that earlier residuals don't move.

**Re-ranking the average.** Averaging correlated z-scores shrinks their spread, so fixed thresholds on the raw average would fire too rarely. Ranking it against the trailing five years puts 20 and 80 where they mean something.

**Choosing windows without overfitting.** A two-year normalization window let long crises like 2008–09 become "the new normal". I compared 9 window combinations on pre-2023 data only, printed the full grid so the number of trials is on the record, and fixed the winner before scoring the 2023–2026 hold-out.

## Results: honest comparison with simple baselines

With no ground truth, fgsent is scored against two price-derived reference labels it never sees (a volatility label and a drawdown label) using Cohen's kappa (0 = chance, 1 = perfect), and compared with two simple rules run through the same hysteresis:

| Model | κ vs volatility | κ vs drawdown | κ vol, 2023+ hold-out |
| --- | --- | --- | --- |
| **fgsent composite** | **0.47** | **0.22** | **0.30** |
| VIX-only rule | 0.55 | 0.20 | 0.34 |
| Price-only rule | 0.62 | 0.26 | 0.61 |

**The composite does not beat the price-only rule**, and its agreement drops in the hold-out while price-only holds up. Both labels are built from price, which favors a price rule, but the result stands, and the report says so.

Where the composite does add something is in real stress episodes. Across the 14 times the S&P fell 10%+ below its one-year high, it spent 88% of the time in fear on average, versus 85% for price-only and 77% for VIX-only. It entered fear on or before the start of every episode.

![Share of each stress episode spent in fear](/images/fgsent/04_stress_episodes.png)

<p class="caption">Biggest wins: 1990–91 and the March–April 2025 selloff, where it stayed in fear the whole time. Weakest: 2011 and 2008–09.</p>

![S&P 500 drawdown with fear periods](/images/fgsent/02_drawdown_fear.png)

<p class="caption">Drawdown from the one-year high, with the composite's fear periods shaded.</p>

What came after each state is the clearest summary of what the reading means: fear was followed by about **twice the volatility** and deeper drops than greed, but by the **same average return**. It describes risk, not direction.

![What followed each state](/images/fgsent/03_outcomes_by_state.png)

<p class="caption">S&P 500 price index, no dividends. Counted in independent episodes, because daily windows overlap.</p>

## Engineering

- **Data:** 117,472 observations across 17 series, scored 1987–2026 (9,807 sessions)
- **Tests:** 24 passing, including dedicated look-ahead tests
- **Speed:** the full backtest, including the window grid, runs in about 5 seconds
- **Outputs:** a CLI daily reading, a markdown backtest report and a self-contained Plotly dashboard

## Limitations and next steps

- **The results above come from a partial model**: 5 of 6 families and 13 of 19 inputs. The survey data needs a members-only download, the ETF breadth inputs need an API key, and GDELT was rate-limited.
- **The labels are proxies** and there are only 14 independent stress episodes, so conclusions rest on few events.
- **No live track record yet.** Each daily reading is logged so live results can later be compared with the backtest.

Next: get every family running and re-run the backtest, investigate why hold-out agreement dropped, and build up a live record.
