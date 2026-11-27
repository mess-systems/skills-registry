---
name: token-spend-report
description: Builds a monthly AI token spend report per team from the billing CSV export and converts it to the reporting currency. Use when finance asks for AI spend, token costs or chargeback by team.
license: Proprietary
compatibility: Requires Python 3.12+ and network access to the internal rates service
allowed-tools: Bash(python3:*) Read
metadata:
  version: "1.0.0"
  author: team-finance
---

# Token spend report

1. Ask for the billing CSV export (columns: date, team, model, input_tokens, output_tokens, cost_usd).
2. Run `scripts/report.py <file.csv> --currency EUR`. The script fetches the month's rate from the internal rates service.
3. Present a table per team: tokens, cost in USD, cost in the reporting currency, share of total.
4. Flag teams whose spend grew more than 30% against the previous month.

The data is internal: do not paste it into external tools.
