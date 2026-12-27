"""Production Hybrid RAG Retriever over Supernatural Wiki Lore.

Stage 1a: Stemmed BM25 + singular/plural title-phrase matching
Stage 1b: Dense Semantic Vector Search (BAAI/bge-small-en-v1.5, cosine similarity)
Stage 2 : Reciprocal Rank Fusion (RRF) -> Cross-Encoder Reranker (ms-marco-MiniLM-L-6-v2)

Gracefully falls back to Stemmed BM25 when sentence-transformers/embeddings are not present.
"""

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
    "everything", "deal", "hunters", "hunter",
}

EMBED_MODEL_NAME = "BAAI/bge-small-en-v1.5"
RERANK_MODEL_NAME = "cross-encoder/ms-marco-MiniLM-L-6-v2"

# Hunter slang & fandom nickname expansion for higher RAG recall
SLANG_ALIASES: list[tuple[re.Pattern, str]] = [
    (re.compile(r"\byellow[\s-]*eyed\s+demon\b", re.I), "Azazel yellow-eyed demon"),
    (re.compile(r"\b(baby|metallicar|impala)\b", re.I), "1967 Chevrolet Impala"),
    (re.compile(r"\bthe\s+darkness\b", re.I), "Amara The Darkness"),
    (re.compile(r"\bchuck\b", re.I), "God Chuck Shurley"),
    (re.compile(r"\bking\s+of\s+hell\b", re.I), "Crowley King of Hell"),
    (re.compile(r"\btrickster\b", re.I), "Gabriel Trickster Archangel"),
    (re.compile(r"\bbmol\b", re.I), "British Men of Letters"),
    (re.compile(r"\bmen\s+of\s+letters\b", re.I), "Men of Letters Bunker"),
    (re.compile(r"\bmark\s+of\s+cain\b", re.I), "Mark of Cain First Blade"),
    (re.compile(r"\bfirst\s+blade\b", re.I), "The First Blade Mark of Cain"),
    (re.compile(r"\bcolt\b", re.I), "The Colt Samuel Colt"),
    (re.compile(r"\bruby'?s\s+knife\b", re.I), "Demon-Killing Knife Ruby"),
    (re.compile(r"\bdevil'?s\s+trap\b", re.I), "Devil's Trap demon"),
    (re.compile(r"\bhorsemen\b", re.I), "Four Horsemen of the Apocalypse Death"),
    (re.compile(r"\bwinchester\s+gospels?\b", re.I), "Supernatural Books Carver Edlund"),
    (re.compile(r"\bsoul[\s-]*less\s+sam\b", re.I), "Soulless Sam Winchester"),
    (re.compile(r"\bdemon\s+dean\b", re.I), "Demon Dean Mark of Cain"),
    (re.compile(r"\bluci\b", re.I), "Lucifer Archangel"),
]


def expand_query(query: str) -> str:
    """Append canonical Supernatural lore aliases when hunter slang is used."""
    additions: list[str] = []
    for pat, repl in SLANG_ALIASES:
        if pat.search(query):
            additions.append(repl)
    return f"{query} {' '.join(additions)}".strip() if additions else query


def light_stem(word: str) -> str:
    """Lightweight plural/verb normalizer so 'archangels' == 'archangel', 'dragons' == 'dragon'."""
    if len(word) <= 3:
        return word
    if word.endswith("ies") and len(word) > 4:
        return word[:-3] + "y"
    if word.endswith("es") and len(word) > 4 and word[-3] in ("s", "x", "z", "h"):
        return word[:-2]
    if word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def tokenize(text: str) -> list[str]:
    out = []
    for raw in TOKEN_RE.findall(text.lower()):
        if len(raw) <= 1 or raw in STOPWORDS:
            continue
        stemmed = light_stem(raw)
        if stemmed not in STOPWORDS:
            out.append(stemmed)
    return out


class LoreRetriever:
    def __init__(
        self,
        json_path: str | Path,
        embeddings_path: str | Path | None = None,
        enable_neural: bool = False,
        device: str = "cpu",
    ) -> None:
        path = Path(json_path)
        self.chunks: list[dict] = []
        if not path.exists():
            return

        with path.open("r", encoding="utf-8") as f:
            self.chunks = json.load(f)

        # Group full article text by title for rich grounded answers
        self.article_texts: dict[str, str] = {}
        self.article_cats: dict[str, str] = {}
        for ch in self.chunks:
            t = ch["title"]
            self.article_cats.setdefault(t, ch["category"])
            self.article_texts[t] = (
                f"{self.article_texts[t]} {ch['text']}" if t in self.article_texts else ch["text"]
            )

        # Build Stemmed BM25 index over chunks
        self.doc_tfs: list[Counter[str]] = []
        self.doc_lens: list[int] = []
        self.df: Counter[str] = Counter()
        self.title_lowers: list[str] = []
        self.title_stems: list[str] = []

        for ch in self.chunks:
            toks = tokenize(ch["title"]) * 3 + tokenize(ch["text"])
            tf = Counter(toks)
            self.doc_tfs.append(tf)
            self.doc_lens.append(len(toks))
            tl = ch["title"].lower()
            self.title_lowers.append(tl)
            self.title_stems.append(" ".join(tokenize(tl)))
            for term in tf:
                self.df[term] += 1

        self.n_docs = len(self.chunks)
        self.avgdl = (sum(self.doc_lens) / self.n_docs) if self.n_docs else 1.0

        # Optional Dense Vector + Cross-Encoder Reranker (enabled on Modal T4 GPU)
        self.embedder = None
        self.reranker = None
        self.embeddings = None

        if enable_neural:
            try:
                import numpy as np
                from sentence_transformers import CrossEncoder, SentenceTransformer

                self.embedder = SentenceTransformer(EMBED_MODEL_NAME, device=device)
                self.reranker = CrossEncoder(RERANK_MODEL_NAME, device=device)
                emb_file = Path(embeddings_path) if embeddings_path else path.with_suffix(".npy")
                if emb_file.exists():
                    loaded = np.load(emb_file)
                    if loaded.shape[0] == self.n_docs:
                        self.embeddings = loaded
                if self.embeddings is None and self.n_docs > 0:
                    passages = [f"{c['title']} ({c['category']}): {c['text']}" for c in self.chunks]
                    self.embeddings = self.embedder.encode(
                        passages,
                        normalize_embeddings=True,
                        batch_size=64,
                        show_progress_bar=False,
                    ).astype(np.float32)
                    if embeddings_path:
                        np.save(emb_file, self.embeddings)
                print(
                    f"Hybrid Neural RAG ready: {self.n_docs} chunks | "
                    f"embed={EMBED_MODEL_NAME} | rerank={RERANK_MODEL_NAME} ({device})"
                )
            except Exception as exc:
                print(f"Neural RAG unavailable ({exc}); using Stemmed BM25 fallback.")
                self.embedder = None
                self.reranker = None
                self.embeddings = None

    def _bm25_scores(self, query: str) -> list[tuple[float, int]]:
        q_lower = query.lower()
        q_toks = tokenize(query)
        q_stem_str = " ".join(q_toks)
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

            # Exact or singular/plural title match boost
            title_l = self.title_lowers[idx]
            title_s = self.title_stems[idx]
            is_first = idx == 0 or self.title_lowers[idx - 1] != title_l
            exact_hit = len(title_l) >= 4 and re.search(rf"\b{re.escape(title_l)}\b", q_lower)
            stem_hit = len(title_s) >= 4 and re.search(rf"\b{re.escape(title_s)}\b", q_stem_str)
            if exact_hit or stem_hit:
                score += 15.0 if is_first else 11.0

            if score > 0:
                scored.append((score, idx))

        scored.sort(key=lambda x: x[0], reverse=True)
        return scored

    def search(self, query: str, top_k: int = 2, min_score: float = 4.0) -> list[dict]:
        if not self.n_docs or not query.strip():
            return []

        expanded = expand_query(query)
        bm25_ranked = self._bm25_scores(expanded)

        # Hybrid path: BM25 + Dense Cosine RRF -> Cross-Encoder Reranker
        if self.embedder is not None and self.embeddings is not None and self.reranker is not None:
            import numpy as np

            q_vec = self.embedder.encode(
                [expanded], normalize_embeddings=True, show_progress_bar=False
            )[0].astype(np.float32)
            sims = self.embeddings @ q_vec
            vec_top_idx = np.argsort(-sims)[:24]

            # Reciprocal Rank Fusion over unique titles
            rrf: dict[str, float] = {}
            best_chunk_for_title: dict[str, int] = {}

            for rank, (bscore, idx) in enumerate(bm25_ranked[:24]):
                title = self.chunks[idx]["title"]
                rrf[title] = rrf.get(title, 0.0) + 1.2 / (45.0 + rank)
                if bscore >= 15.0:
                    rrf[title] += 0.08  # Strong exact/stemmed title match prior
                best_chunk_for_title.setdefault(title, idx)

            for rank, idx in enumerate(vec_top_idx):
                idx_int = int(idx)
                title = self.chunks[idx_int]["title"]
                rrf[title] = rrf.get(title, 0.0) + 1.0 / (45.0 + rank)
                best_chunk_for_title.setdefault(title, idx_int)

            candidate_titles = [
                t for t, _ in sorted(rrf.items(), key=lambda x: x[1], reverse=True)[:12]
            ]
            if not candidate_titles:
                return []

            # Stage 2: Cross-Encoder Rerank on (query, title + overview passage)
            pairs = [
                (query, f"{t} ({self.article_cats[t]}): {self.article_texts[t][:900]}")
                for t in candidate_titles
            ]
            ce_scores = self.reranker.predict(pairs)
            reranked = sorted(
                zip(ce_scores, candidate_titles), key=lambda x: float(x[0]), reverse=True
            )

            # Filter out weak/irrelevant hits on casual non-lore chat ("Hey Dean", "How are you?")
            ce_threshold = -1.5 if min_score >= 3.5 else -5.0
            results: list[dict] = []
            for ce_score, title in reranked:
                score_val = float(ce_score)
                if score_val < ce_threshold:
                    continue
                # If #1 is a very confident exact lore hit, drop weak noisy 2nd articles
                if results and results[0]["score"] >= 3.5 and score_val < results[0]["score"] - 3.0:
                    break
                results.append(
                    {
                        "title": title,
                        "category": self.article_cats[title],
                        "text": self.article_texts[title],
                        "score": round(score_val, 2),
                    }
                )
                if len(results) >= top_k:
                    break
            return results

        # Fallback path: Stemmed BM25
        results = []
        seen_titles: set[str] = set()
        for score, idx in bm25_ranked:
            if score < min_score:
                break
            title = self.chunks[idx]["title"]
            if title in seen_titles:
                continue
            if results and results[0]["score"] >= 14.0 and score < results[0]["score"] * 0.72:
                break
            seen_titles.add(title)
            results.append(
                {
                    "title": title,
                    "category": self.article_cats[title],
                    "text": self.article_texts[title],
                    "score": round(score, 2),
                }
            )
            if len(results) >= top_k:
                break
        return results
