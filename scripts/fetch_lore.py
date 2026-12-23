"""Fetch comprehensive Supernatural Lore corpus from Super-wiki MediaWiki API for Hybrid RAG.

Pulls clean, section-aware lore prose across 17 major Supernatural categories
(Creatures & Spirits, Angel Lore, Demonology, Weapons & Mystical Artifacts,
Symbols & Rituals, Deities, Witches, Urban Legends, Leviathan, Reapers, etc.)
and saves a compact JSON file ready for Hybrid BM25 + Dense Vector + Reranker RAG.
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

LORE_CATEGORIES = [
    "Category:Creatures & Spirits",
    "Category:Weapons & Mystical Artifacts",
    "Category:Hunters",
    "Category:Demons",
    "Category:Demonology",
    "Category:Angels",
    "Category:Angel Lore",
    "Category:Ghosts",
    "Category:Symbols & Rituals",
    "Category:Witches",
    "Category:Deities",
    "Category:Vampires",
    "Category:Urban Legends & Folklore",
    "Category:Spirituality",
    "Category:Supernatural Abilities",
    "Category:Reapers",
    "Category:Leviathan",
]

SKIP_PREFIXES = ("Category:", "File:", "Template:", "User:", "Talk:", "Special:")
META_SPLIT_RE = re.compile(
    r"==\s*(See also|External links|References|Appearances|Quotes|Trivia|Gallery|Fandom|Episodes|Mentioned in)\s*==",
    re.IGNORECASE,
)


def api_get(params: dict[str, str]) -> dict:
    params = {**params, "format": "json"}
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def list_category_pages(category: str) -> list[dict]:
    pages: list[dict] = []
    cmcontinue: str | None = None
    while True:
        params = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": category,
            "cmlimit": "500",
            "cmnamespace": "0",
        }
        if cmcontinue:
            params["cmcontinue"] = cmcontinue
        data = api_get(params)
        for m in data.get("query", {}).get("categorymembers", []):
            title = m.get("title", "")
            if not title or title.startswith(SKIP_PREFIXES) or "(transcript)" in title.lower():
                continue
            pages.append(
                {
                    "pageid": m["pageid"],
                    "title": title,
                    "category": category.replace("Category:", ""),
                }
            )
        cmcontinue = data.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
        time.sleep(0.25)
    return pages


def fetch_wikitext_batch(pageids: list[int]) -> dict[int, str]:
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


def clean_wikitext(raw: str) -> str:
    """Convert MediaWiki markup into clean, readable lore prose (preserving sections)."""
    if raw.lstrip().upper().startswith("#REDIRECT"):
        return ""
    text = re.sub(r"\{\{.*?\}\}", " ", raw, flags=re.DOTALL)
    text = re.sub(r"<ref[^>]*>.*?</ref>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\[\[(File|Image|Category):[^\]]+\]\]", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[https?://\S+\s+([^\]]+)\]", r"\1", text)
    text = re.sub(r"\[https?://\S+\]", " ", text)
    text = text.replace("'''", "").replace("''", "")
    # Stop before meta-wiki sections
    text = META_SPLIT_RE.split(text)[0]
    # Clean markdown/wiki bullets and headers
    text = re.sub(r"==+\s*([^=]+?)\s*==+", r"\n\1: ", text)
    text = re.sub(r"(?m)^\s*[*#;:]+\s*", "- ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def chunk_article(title: str, category: str, text: str, max_chars: int = 750) -> list[dict]:
    """Create 1-3 focused lore chunks per article (up to ~2,250 chars covering overview, powers & weaknesses)."""
    if len(text) < 80:
        return []
    text = text[:2250]
    paragraphs = [p.strip() for p in text.split("\n") if len(p.strip()) >= 20]
    chunks: list[dict] = []
    buf = ""
    for p in paragraphs:
        if len(buf) + len(p) + 1 <= max_chars:
            buf = f"{buf} {p}".strip()
        else:
            if buf:
                chunks.append({"title": title, "category": category, "text": buf})
            buf = p[:max_chars]
    if buf:
        chunks.append({"title": title, "category": category, "text": buf})
    return chunks[:3]


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch comprehensive Supernatural Wiki lore for Hybrid RAG.")
    parser.add_argument("--out", type=Path, default=Path("hf_space/supernatural_lore.json"))
    args = parser.parse_args()

    unique_pages: dict[int, dict] = {}
    for cat in LORE_CATEGORIES:
        items = list_category_pages(cat)
        print(f"  {cat}: {len(items)} pages")
        for it in items:
            unique_pages.setdefault(it["pageid"], it)
        time.sleep(0.25)

    all_pages = list(unique_pages.values())
    print(f"Total unique lore pages across {len(LORE_CATEGORIES)} categories: {len(all_pages)}")

    chunks: list[dict] = []
    batch_size = 25
    for i in range(0, len(all_pages), batch_size):
        batch = all_pages[i : i + batch_size]
        texts = fetch_wikitext_batch([p["pageid"] for p in batch])
        for p in batch:
            cleaned = clean_wikitext(texts.get(p["pageid"], ""))
            chunks.extend(chunk_article(p["title"], p["category"], cleaned))
        done = min(i + batch_size, len(all_pages))
        if done % 150 == 0 or done == len(all_pages):
            print(f"Processed {done}/{len(all_pages)} lore pages ({len(chunks)} chunks)...")
        time.sleep(0.35)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False)

    size_kb = args.out.stat().st_size / 1024
    print(f"Saved {len(chunks)} lore chunks -> {args.out} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
