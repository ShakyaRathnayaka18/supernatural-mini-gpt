"""Lightweight (<5 ms) BM25 + Title-Boosted RAG retriever over Supernatural Wiki lore."""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path

TOKEN_RE = re.compile(r"[a-z0-9]+")
STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "do", "does",
    "for", "from", "get", "got", "has", "have", "he", "her", "here", "hey", "him",
    "his", "how", "i", "if", "in", "into", "is", "it", "its", "just", "know", "like",
    "me", "my", "no", "not", "of", "on", "or", "our", "out", "really", "say", "she",
    "so", "some", "tell", "that", "the", "their", "them", "then", "there", "these",
    "they", "think", "this", "to", "us", "was", "we", "were", "what", "when", "where",
    "who", "why", "will", "with", "you", "your", "dean", "sam", "sammy", "cas",
    "castiel", "crowley", "bobby", "hello", "hi", "dude", "man", "please", "about",
}


def tokenize(text: str) -> list[str]:
    return [t for t in TOKEN_RE.findall(text.lower()) if len(t) > 1 and t not in STOPWORDS]


class LoreRetriever:
    def __init__(self, json_path: str | Path) -> None:
        path = Path(json_path)
        self.chunks: list[dict] = []
        if not path.exists():
            return

        with path.open("r", encoding="utf-8") as f:
            self.chunks = json.load(f)

        self.doc_tfs: list[Counter[str]] = []
        self.doc_lens: list[int] = []
        self.df: Counter[str] = Counter()
        self.title_lowers: list[str] = []

        for ch in self.chunks:
            # Give title tokens extra weight in BM25
            toks = tokenize(ch["title"]) * 3 + tokenize(ch["text"])
            tf = Counter(toks)
            self.doc_tfs.append(tf)
            self.doc_lens.append(len(toks))
            self.title_lowers.append(ch["title"].lower())
            for term in tf:
                self.df[term] += 1

        self.n_docs = len(self.chunks)
        self.avgdl = (sum(self.doc_lens) / self.n_docs) if self.n_docs else 1.0

    def search(self, query: str, top_k: int = 2, min_score: float = 4.5) -> list[dict]:
        if not self.n_docs:
            return []

        q_lower = query.lower()
        q_toks = tokenize(query)
        if not q_toks:
            return []

        k1 = 1.5
        b = 0.75
        scored: list[tuple[float, int]] = []

        for idx, tf in enumerate(self.doc_tfs):
            score = 0.0
            dl = self.doc_lens[idx]
            for term in q_toks:
                freq = tf.get(term, 0)
                if freq == 0:
                    continue
                df = self.df[term]
                idf = math.log(1.0 + (self.n_docs - df + 0.5) / (df + 0.5))
                denom = freq + k1 * (1.0 - b + b * dl / self.avgdl)
                score += idf * (freq * (k1 + 1.0)) / denom

            # Exact multi-character title phrase match boost (e.g. "the colt", "first blade", "azazel")
            title_l = self.title_lowers[idx]
            is_first_chunk = idx == 0 or self.title_lowers[idx - 1] != title_l
            if len(title_l) >= 4 and re.search(rf"\b{re.escape(title_l)}\b", q_lower):
                score += 14.0 if is_first_chunk else 10.0

            if score >= min_score:
                scored.append((score, idx))

        scored.sort(key=lambda x: x[0], reverse=True)

        results: list[dict] = []
        seen_titles: set[str] = set()
        for score, idx in scored:
            ch = self.chunks[idx]
            title = ch["title"]
            if title in seen_titles:
                continue
            # If #1 is a strong exact title match, drop noisy secondary articles
            if results and results[0]["score"] >= 14.0 and score < results[0]["score"] * 0.75:
                break
            seen_titles.add(title)
            # Combine all chunks for this matched article so the character gets complete lore
            full_text = " ".join(c["text"] for c in self.chunks if c["title"] == title)
            results.append({**ch, "text": full_text, "score": round(score, 2)})
            if len(results) >= top_k:
                break
        return results
