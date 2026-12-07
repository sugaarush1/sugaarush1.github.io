---
title: "An automated DCF model builder in Python"
date: 2026-11-18
draft: true
description: "Pulls filings, projects free cash flow from editable assumptions, and outputs a valuation range with sensitivity tables. Placeholder post."
image: /images/placeholders/dcf-model-builder.svg
imageAlt: "Placeholder cover image"
category: technical
tags: [Python, Valuation, pandas]
links:
  - label: Source code
    url: https://github.com/
---

*Placeholder text — replace with your project write-up.*

## What it does

Give a one-paragraph summary of the tool and who it's for.

## How it works

1. Load historical financials.
2. Project revenue, margins, capex and working capital from assumptions.
3. Discount free cash flow at WACC and add a terminal value.
4. Output a sensitivity grid on WACC × terminal growth.

## Example output

| WACC | 2.0% g | 2.5% g | 3.0% g |
| --- | --- | --- | --- |
| 8.0% | $142 | $151 | $162 |
| 9.0% | $121 | $127 | $134 |
| 10.0% | $105 | $109 | $114 |

## Limitations

Be honest about what the model doesn't capture.
