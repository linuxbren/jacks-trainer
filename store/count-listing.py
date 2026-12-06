#!/usr/bin/env python3
"""Count App Store field lengths in store/app-store.md.

Looks for fenced ```text blocks immediately after a markdown heading
whose last '#' line contains a known field name. Prints a table and
exits 1 if any counted field is over its limit.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

FIELDS = [
    ("proposed name", 30),
    ("subtitle", 30),
    ("promotional text", 170),
    ("description", 4000),
    ("keywords", 100),
    ("support URL", None),
    ("privacy URL", None),
]

# Headings we record but do not treat as the official Name field.
EXTRA = [
    ("requested name", 30),
]


def extract(md: str) -> dict[str, str]:
    found: dict[str, str] = {}
    for m in re.finditer(r"^(#{2,3})[ \t]+(.+)$", md, re.MULTILINE):
        title = re.sub(r"\s*\(.*\)$", "", m.group(2)).strip().lower()
        rest = md[m.end() :]
        nxt = re.search(r"^#{2,3}[ \t]+", rest, re.MULTILINE)
        section = rest[: nxt.start() if nxt else None]
        fence = re.search(r"```text\n(.*?)\n```", section, re.DOTALL)
        if fence:
            found[title] = fence.group(1)
    return found


def main() -> int:
    args = [a for a in sys.argv[1:] if a != "--markdown"]
    markdown = "--markdown" in sys.argv
    path = Path(__file__).with_name("app-store.md")
    if args:
        path = Path(args[0])
    md = path.read_text()
    found = extract(md)
    rows = []
    over = False
    for name, limit in FIELDS + EXTRA:
        if name.lower() not in found:
            print(f"missing field: {name}", file=sys.stderr)
            return 2
        text = found[name.lower()]
        n = len(text)
        # keywords: no spaces
        if name == "keywords" and " " in text:
            print("keywords contain spaces", file=sys.stderr)
            over = True
        status = "ok"
        if limit is not None:
            if n > limit:
                status = "OVER"
                # requested name is expected to be over; official name is proposed name
                if name != "requested name":
                    over = True
            else:
                status = f"{limit - n} left"
        rows.append((name, n, limit if limit is not None else "—", status))

    print(f"{'Field':<22} {'Count':>6} {'Limit':>6}  Status")
    print("-" * 50)
    for name, n, limit, status in rows:
        print(f"{name:<22} {n:>6} {str(limit):>6}  {status}")

    # markdown table for pasting
    if markdown:
        print()
        print("| Field | Count | Limit | Status |")
        print("| --- | ---: | ---: | --- |")
        for name, n, limit, status in rows:
            print(f"| {name} | {n} | {limit} | {status} |")
    return 1 if over else 0


if __name__ == "__main__":
    raise SystemExit(main())
