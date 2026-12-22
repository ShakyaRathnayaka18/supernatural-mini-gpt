"""Fetch Supernatural Lore articles from Super-wiki MediaWiki API for lightweight RAG.

Pulls clean plain-text extracts for Demons, Angels, Weapons & Mystical Artifacts,
Ghosts, Vampires, Hunters, and Supernatural Abilities, then chunks them into a
compact JSON file (~1-2 MB) ready to ship inside Docker / Cloud Run.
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
    "Category:Weapons & Mystical Artifacts",
    "Category:Demons",
    "Category:Angels",
    "Category:Ghosts",
    "Category:Vampires",
    "Category:Hunters",
    "Category:Supernatural Abilities",
]

SKIP_PREFIXES = ("Category:", "File:", "Template:", "User:", "Talk:", "Special:")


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
            pages.append({"pageid": m["pageid"], "title": title, "category": category.replace("Category:", "")})
        cmcontinue = data.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
        time.sleep(0.3)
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
    """Convert MediaWiki markup into clean readable lore prose."""
    if raw.lstrip().upper().startswith("#REDIRECT"):
        return ""
    # Drop templates, refs, tables, categories, files
    text = re.sub(r"\{\{.*?\}\}", " ", raw, flags=re.DOTALL)
    text = re.sub(r"<ref[^>]*>.*?</ref>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\[\[(File|Image|Category):[^\]]+\]\]", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[https?://\S+\s+([^\]]+)\]", r"\1", text)
    text = re.sub(r"\[https?://\S+\]", " ", text)
    text = text.replace("'''", "").replace("''", "")
    # Stop before See Also / External Links / References sections
    text = re.split(r"==\s*(See also|External links|References|Appearances|Quotes|Trivia|Gallery)\s*==", text, flags=re.IGNORECASE)[0]
    text = re.sub(r"==+\s*([^=]+?)\s*==+", r"\n\1: ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def chunk_article(title: str, category: str, text: str, max_chars: int = 550) -> list[dict]:
    """Create 1-3 focused lore chunks per article (keeping total index super compact)."""
    if len(text) < 80:
        return []
    # Keep first ~1,600 chars of each article (covers summary, powers, weaknesses, how to kill)
    text = text[:1650]
    paragraphs = [p.strip() for p in text.split("\n") if len(p.strip()) >= 25]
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
    parser = argparse.ArgumentParser(description="Fetch Supernatural Wiki lore for RAG.")
    parser.add_argument("--out", type=Path, default=Path("hf_space/supernatural_lore.json"))
    args = parser.parse_args()

    unique_pages: dict[int, dict] = {}
    for cat in LORE_CATEGORIES:
        items = list_category_pages(cat)
        print(f"  {cat}: {len(items)} pages")
        for it in items:
            unique_pages.setdefault(it["pageid"], it)
        time.sleep(0.3)

    all_pages = list(unique_pages.values())
    print(f"Total unique lore pages: {len(all_pages)}")

    chunks: list[dict] = []
    batch_size = 25
    for i in range(0, len(all_pages), batch_size):
        batch = all_pages[i : i + batch_size]
        texts = fetch_wikitext_batch([p["pageid"] for p in batch])
        for p in batch:
            cleaned = clean_wikitext(texts.get(p["pageid"], ""))
            chunks.extend(chunk_article(p["title"], p["category"], cleaned))
        done = min(i + batch_size, len(all_pages))
        if done % 100 == 0 or done == len(all_pages):
            print(f"Processed {done}/{len(all_pages)} lore pages ({len(chunks)} chunks)...")
        time.sleep(0.4)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False)

    size_kb = args.out.stat().st_size / 1024
    print(f"Saved {len(chunks)} lore chunks -> {args.out} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
