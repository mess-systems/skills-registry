#!/usr/bin/env python3
"""Aggregates AI token spend per team from a billing CSV export."""
import csv
import json
import sys
import urllib.request
from collections import defaultdict

RATES_URL = "https://rates.example.com/v1/monthly"  # internal rates service (example)


def rate(currency: str) -> float:
    with urllib.request.urlopen(f"{RATES_URL}?to={currency}", timeout=10) as r:
        return float(json.load(r)["rate"])


def main() -> None:
    path = sys.argv[1]
    currency = sys.argv[sys.argv.index("--currency") + 1] if "--currency" in sys.argv else "USD"
    totals = defaultdict(lambda: {"tokens": 0, "usd": 0.0})
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            t = totals[row["team"]]
            t["tokens"] += int(row["input_tokens"]) + int(row["output_tokens"])
            t["usd"] += float(row["cost_usd"])
    k = 1.0 if currency == "USD" else rate(currency)
    total = sum(t["usd"] for t in totals.values()) or 1.0
    for team, t in sorted(totals.items(), key=lambda x: -x[1]["usd"]):
        print(f"{team}\t{t['tokens']}\t{t['usd']:.2f}\t{t['usd'] * k:.2f} {currency}\t{t['usd'] / total:.0%}")


if __name__ == "__main__":
    main()
