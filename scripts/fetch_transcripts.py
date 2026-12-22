"""Politely fetch all Supernatural episode transcripts via Super-wiki MediaWiki API.

Caches raw wikitext to data/raw/episodes.jsonl so subsequent runs are instant.
Uses only Python's standard library.
"""

from __future__ import annotations

import argparse
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

API_URL = "https://supernaturalwiki.com/w/api.php"
USER_AGENT = "SupernaturalMiniGPT-EduProject/1.0 (personal educational ML project)"
EPISODE_TITLE_RE = re.compile(r"^(\d+)\.(\d+)\s+(.+?)\s*\(transcript\)$", re.IGNORECASE)


def api_get(params: dict[str, str]) -> dict:
    params = {**params, "format": "json"}
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def list_transcript_titles(limit: int | None = None) -> list[dict]:
    """Enumerate all pages in Category:Transcripts."""
    items: list[dict] = []
    cmcontinue: str | None = None

    while True:
        params = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": "Category:Transcripts",
            "cmlimit": "500",
        }
        if cmcontinue:
            params["cmcontinue"] = cmcontinue

        data = api_get(params)
        for member in data.get("query", {}).get("categorymembers", []):
            title = member.get("title", "")
            m = EPISODE_TITLE_RE.match(title)
            if not m:
                continue
            items.append(
                {
                    "pageid": member["pageid"],
                    "title": title,
                    "season": int(m.group(1)),
                    "episode": int(m.group(2)),
                    "episode_name": m.group(3).strip(),
                }
            )
            if limit and len(items) >= limit:
                return items

        cmcontinue = data.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
        time.sleep(0.4)

    items.sort(key=lambda x: (x["season"], x["episode"]))
    return items


def fetch_wikitext_batch(pageids: list[int]) -> dict[int, str]:
    """Fetch raw wikitext for up to 25 pageids in a single API request."""
    data = api_get(
        {
            "action": "query",
            "prop": "revisions",
            "rvprop": "content",
            "rvslots": "main",
            "pageids": "|".join(str(pid) for pid in pageids),
        }
    )
    out: dict[int, str] = {}
    for pid_str, page in data.get("query", {}).get("pages", {}).items():
        revs = page.get("revisions") or []
        if not revs:
            continue
        content = revs[0].get("slots", {}).get("main", {}).get("*", "")
        if content:
            out[int(pid_str)] = content
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch Supernatural episode transcripts.")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("data/raw/episodes.jsonl"),
        help="Output JSONL path.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Optional max episodes to fetch (useful for quick tests).",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=20,
        help="Pages per MediaWiki API request (max 50).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.6,
        help="Polite delay in seconds between API requests.",
    )
    args = parser.parse_args()

    args.out.parent.mkdir(parents=True, exist_ok=True)
    print("Listing episode transcripts from Super-wiki...")
    episodes = list_transcript_titles(limit=args.limit)
    print(f"Found {len(episodes)} episode transcript pages.")

    # Load any already-cached pageids so interrupted runs resume cleanly
    cached: dict[int, dict] = {}
    if args.out.exists():
        with args.out.open("r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    rec = json.loads(line)
                    cached[int(rec["pageid"])] = rec
        print(f"Resuming with {len(cached)} already-cached episodes.")

    to_fetch = [ep for ep in episodes if ep["pageid"] not in cached]
    for i in range(0, len(to_fetch), args.batch_size):
        batch = to_fetch[i : i + args.batch_size]
        pids = [ep["pageid"] for ep in batch]
        texts = fetch_wikitext_batch(pids)
        for ep in batch:
            wikitext = texts.get(ep["pageid"], "")
            if wikitext:
                cached[ep["pageid"]] = {**ep, "wikitext": wikitext}
        done = min(i + args.batch_size, len(to_fetch))
        print(f"Fetched {done}/{len(to_fetch)} new episodes...")
        if done < len(to_fetch):
            time.sleep(args.delay)

    ordered = [cached[ep["pageid"]] for ep in episodes if ep["pageid"] in cached]
    with args.out.open("w", encoding="utf-8") as f:
        for rec in ordered:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    print(f"Saved {len(ordered)} episodes to {args.out}")


if __name__ == "__main__":
    main()
