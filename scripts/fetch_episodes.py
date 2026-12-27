"""Fetch all 327 Supernatural episode summaries from Super-wiki and merge into supernatural_lore.json.

Appends clean episode plot synopses under category "Episodes" (deduplicated by title)
so Hybrid RAG and John Winchester's Journal can answer episode-level questions
like "What happened in Swan Song?" or "Remember Mystery Spot?".
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

API_URL = "https://supernaturalwiki.com/w/api.php"
USER_AGENT = "SupernaturalMiniGPT-EduProject/1.0 (personal educational ML project)"

EPISODE_CATEGORIES = [f"Category:Season {i}" for i in range(1, 16)] + ["Category:Episodes"]
SKIP_PREFIXES = ("Category:", "File:", "Template:", "User:", "Talk:", "Special:")
EP_NUM_RE = re.compile(r"^\d+\.\d+\s+")
META_SPLIT_RE = re.compile(
    r"==\s*(See also|External links|References|Cast|Trivia|Gallery|Fandom|Transcript|Music|Quotes|Continuity|Production|Reception)\s*==",
    re.IGNORECASE,
)


def api_get(params: dict[str, str]) -> dict:
    params = {**params, "format": "json"}
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def list_episode_pages() -> dict[int, str]:
    pages: dict[int, str] = {}
    for cat in EPISODE_CATEGORIES:
        cmcontinue: str | None = None
        while True:
            params = {
                "action": "query",
                "list": "categorymembers",
                "cmtitle": cat,
                "cmlimit": "500",
                "cmnamespace": "0",
            }
            if cmcontinue:
                params["cmcontinue"] = cmcontinue
            data = api_get(params)
            for m in data.get("query", {}).get("categorymembers", []):
                title = m.get("title", "")
                low = title.lower()
                if (
                    not title
                    or title.startswith(SKIP_PREFIXES)
                    or "(transcript)" in low
                    or not EP_NUM_RE.match(title)
                ):
                    continue
                pages[int(m["pageid"])] = title
            cmcontinue = data.get("continue", {}).get("cmcontinue")
            if not cmcontinue:
                break
            time.sleep(0.15)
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


def _strip_markup(s: str) -> str:
    s = re.sub(r"<ref[^>]*>.*?</ref>", " ", s, flags=re.DOTALL | re.IGNORECASE)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\[\[(File|Image|Category):[^\]]+\]\]", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\[https?://\S+\s+([^\]]+)\]", r"\1", s)
    s = re.sub(r"\[https?://\S+\]", " ", s)
    s = s.replace("'''", "").replace("''", "")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def clean_episode_wikitext(raw: str) -> str:
    if raw.lstrip().upper().startswith("#REDIRECT"):
        return ""

    parts: list[str] = []
    # Extract structured fields from {{InfoboxEpisode}} / {{Episode}}
    for label, key in [("Premise", "outline"), ("Monster/Threat", "motw"), ("Location", "location")]:
        m = re.search(rf"\|\s*{key}\s*=\s*([^\n|}}]+)", raw, re.IGNORECASE)
        if m:
            val = _strip_markup(m.group(1))
            if val and len(val) > 2:
                parts.append(f"{label}: {val}")

    # Extract |Synopsis= or ==Synopsis== / ==Plot== body
    syn = ""
    m_param = re.search(
        r"\|\s*(?:Synopsis|Plot|Summary)\s*=\s*(.*?)(?=\n\|\s*[A-Za-z]+\s*=|\n\}\}|\Z)",
        raw,
        re.DOTALL | re.IGNORECASE,
    )
    if m_param:
        syn = m_param.group(1)
    else:
        m_sec = re.search(
            r"==+\s*(?:Synopsis|Plot|Summary)\s*==+\s*(.*?)(?=\n==+|\Z)",
            raw,
            re.DOTALL | re.IGNORECASE,
        )
        if m_sec:
            syn = m_sec.group(1)

    if syn:
        for _ in range(2):
            syn = re.sub(r"\{\{[^{}]*\}\}", " ", syn)
        syn_clean = _strip_markup(syn)
        if syn_clean:
            parts.append(syn_clean)

    # Fallback for non-template pages
    if not parts:
        text = raw
        for _ in range(3):
            text = re.sub(r"\{\{[^{}]*\}\}", " ", text)
        m = META_SPLIT_RE.search(text)
        if m:
            text = text[: m.start()]
        fallback = _strip_markup(re.sub(r"={2,}[^=]+={2,}", " ", text))
        if fallback:
            parts.append(fallback)

    return " ".join(parts).strip()


def main() -> None:
    lore_path = Path(r"C:\Users\Setha\Documents\My Projects\supernatural-mini-gpt\hf_space\supernatural_lore.json")
    with lore_path.open("r", encoding="utf-8") as f:
        existing: list[dict] = json.load(f)

    # Remove any prior Episodes entries so re-runs stay idempotent
    base_chunks = [c for c in existing if c.get("category") != "Episodes"]
    existing_titles = {c["title"].lower() for c in base_chunks}

    ep_pages = list_episode_pages()
    print(f"Discovered {len(ep_pages)} episode pages on Super-wiki.")

    ep_chunks: list[dict] = []
    pids = sorted(ep_pages.keys())
    for i in range(0, len(pids), 25):
        batch = pids[i : i + 25]
        texts = fetch_wikitext_batch(batch)
        for pid in batch:
            raw_title = ep_pages[pid]
            clean_title = EP_NUM_RE.sub("", raw_title).strip()
            ep_code = raw_title[: len(raw_title) - len(clean_title)].strip()
            cleaned = clean_episode_wikitext(texts.get(pid, ""))
            if len(cleaned) < 120:
                continue
            # Keep crisp summary chunk (~900 chars) prefixed with episode code
            snippet = f"Episode {ep_code} ({clean_title}): {cleaned[:950].strip()}"
            display_title = f"{clean_title} ({ep_code})" if clean_title.lower() in existing_titles else clean_title
            ep_chunks.append(
                {
                    "title": display_title,
                    "category": "Episodes",
                    "text": snippet,
                }
            )
        time.sleep(0.2)

    merged = base_chunks + ep_chunks
    with lore_path.open("w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)

    unique_titles = len({c["title"] for c in merged})
    print(
        f"Merged {len(ep_chunks)} episodes -> total {len(merged)} chunks "
        f"({unique_titles} unique entries) saved to {lore_path}"
    )


if __name__ == "__main__":
    main()
