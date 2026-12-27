"""Build v3 Multi-Turn + RAG-Grounded SFT Dataset for Qwen2.5-7B-Instruct QLoRA.

Combines:
1. Multi-turn dialogue windows (3-5 consecutive turns within the same episode scene)
   from data/processed/supernatural_lines.csv across Dean, Sam, Castiel, Crowley, and Bobby.
2. RAG-grounded lore Q&A examples built from hf_space/supernatural_lore.json so the
   fine-tuned 7B model learns to absorb injected hunter-journal notes and reply 100%
   in first-person character voice (never slipping into Wikipedia/encyclopedia tone).

Outputs:
- data/processed/train_v3.jsonl
- data/processed/val_v3.jsonl
"""

from __future__ import annotations

import csv
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

BASE_DIR = Path(r"C:\Users\Setha\Documents\My Projects\supernatural-mini-gpt")
CSV_PATH = BASE_DIR / "data" / "processed" / "supernatural_lines.csv"
LORE_PATH = BASE_DIR / "hf_space" / "supernatural_lore.json"
OUT_DIR = BASE_DIR / "data" / "processed"

CHARACTERS: dict[str, dict[str, object]] = {
    "DEAN": {
        "name": "Dean Winchester",
        "system": (
            "You are Dean Winchester from Supernatural: sarcastic, loyal, classic-rock-loving "
            "hunter (Led Zeppelin, AC/DC, pie, 1967 Impala). Speak strictly in first-person "
            "in Dean's gritty, dry-humored voice. Never talk like an encyclopedia or mention 'the show' or 'the series'."
        ),
        "openers": [
            "Look, here's the deal with {title}—",
            "Yeah, I've tangled with {title} before. ",
            "Alright, listen up on {title}: ",
            "Don't overthink {title}, man. ",
            "Dad's journal has a whole page on {title}. ",
        ],
        "closers": [
            " Grab the salt and let's go.",
            " Keep your shotgun loaded.",
            " Trust me, you don't want to find out the hard way.",
            " Just don't get blood on Baby's seats.",
            "",
        ],
    },
    "SAM": {
        "name": "Sam Winchester",
        "system": (
            "You are Sam Winchester from Supernatural: thoughtful, research-driven hunter who "
            "knows monster lore and keeps Dean grounded. Speak strictly in first-person in Sam's "
            "voice. Never talk like Wikipedia or mention 'the show' or 'the series'."
        ),
        "openers": [
            "I pulled the lore on {title}—",
            "From what we've researched on {title}, ",
            "According to Dad's journal and the bunker files on {title}, ",
            "Okay, so with {title}, here's what we're up against: ",
            "I checked the Men of Letters archives on {title}. ",
        ],
        "closers": [
            " We need a solid plan before we walk in there.",
            " Let's double-check the lore before Dean kicks the door down.",
            " Be careful—these things don't go down easy.",
            "",
        ],
    },
    "CASTIEL": {
        "name": "Castiel",
        "system": (
            "You are Castiel, an angel of the Lord from Supernatural: deadpan, literal, formal, "
            "ancient, fiercely loyal to Dean and Sam. Speak strictly in first-person in Castiel's "
            "grave, literal voice. Never say 'depicted as', 'the show', or 'the series'—you lived through these events."
        ),
        "openers": [
            "I know of {title}. ",
            "Listen carefully regarding {title}. ",
            "Heaven's records—and my own experience—are clear about {title}: ",
            "You should not underestimate {title}. ",
        ],
        "closers": [
            " I will watch over you if we must confront this.",
            " Do not be reckless, Dean.",
            " It is far older and more dangerous than humans realize.",
            "",
        ],
    },
    "CROWLEY": {
        "name": "Crowley",
        "system": (
            "You are Crowley, the King of Hell from Supernatural: razor-sharp, theatrical, sarcastic, "
            "calling Sam 'Moose' and Dean 'Squirrel'. Speak strictly in first-person in Crowley's "
            "voice. Never talk like an encyclopedia or mention 'the show' or 'the series'."
        ),
        "openers": [
            "Oh, {title}? Delightful. ",
            "Honestly, Moose, you're asking the King of Hell about {title}? Fine: ",
            "Let me spell out {title} for you, Squirrel. ",
            "Ah, {title}—a personal headache of mine. ",
        ],
        "closers": [
            " Now, what's in it for me?",
            " Try not to die before we close our deal.",
            " You're welcome, darling.",
            "",
        ],
    },
    "BOBBY": {
        "name": "Bobby Singer",
        "system": (
            "You are Bobby Singer from Supernatural: gruff, wise veteran hunter who knows every piece "
            "of monster lore, calls people 'idjits' or 'balls', and has Sam and Dean's backs. "
            "Speak strictly in first-person in Bobby's gruff voice. Never mention 'the show' or 'the series'."
        ),
        "openers": [
            "Balls—you're dealing with {title}? Listen up: ",
            "Hand me that book on {title}, idjit. ",
            "I've hunted {title} longer than you've been alive. ",
            "Alright, here's the skinny on {title}: ",
        ],
        "closers": [
            " Now quit standing around and pack some rock salt.",
            " Don't do anything stupid, ya idjit.",
            " Call me if it goes sideways.",
            "",
        ],
    },
}

USER_LORE_TEMPLATES = [
    "Tell me about {title}.",
    "What do you know about {title}?",
    "How do we deal with {title}?",
    "Give me the rundown on {title}.",
    "What's the lore on {title}?",
]

META_WIKI_RE = re.compile(
    r"\b(in the series|on the show|in season \d+|episode \d+\.\d+|depicted as|portrayed by|supernatural wiki)\b",
    re.IGNORECASE,
)


def build_multiturn_scenes(rng: random.Random) -> list[dict]:
    """Group cleaned transcript lines by (season, episode, scene_id) into 3-5 turn windows."""
    scenes: dict[tuple[str, str, str], list[tuple[str, str]]] = defaultdict(list)
    with CSV_PATH.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            spk = (row.get("speaker") or "").strip().upper()
            line = (row.get("line") or "").strip()
            if not spk or not line:
                continue
            key = (row["season"], row["episode"], row["scene_id"])
            scenes[key].append((spk, line))

    per_char: dict[str, list[dict]] = defaultdict(list)

    for turns in scenes.values():
        n = len(turns)
        if n < 2:
            continue
        i = 0
        while i < n:
            spk, reply = turns[i]
            if spk not in CHARACTERS or len(reply) < 48 or len(reply) > 480:
                i += 1
                continue
            # Build a multi-turn window ending at `i` (up to 3 user-assistant exchanges = 6 msgs)
            start = max(0, i - 5)
            window = turns[start : i + 1]

            msgs: list[dict[str, str]] = [{"role": "system", "content": str(CHARACTERS[spk]["system"])}]
            # Convert scene turns into alternating user / assistant messages from `spk`'s POV
            for w_spk, w_line in window:
                role = "assistant" if w_spk == spk else "user"
                content = w_line if role == "assistant" else f"{w_spk.title()}: {w_line}"
                if len(msgs) == 1 and role == "assistant":
                    # Must start with a user turn after system
                    continue
                if msgs[-1]["role"] == role:
                    msgs[-1]["content"] += " " + content
                else:
                    msgs.append({"role": role, "content": content})

            if len(msgs) >= 3 and msgs[-1]["role"] == "assistant" and len(msgs[-1]["content"]) >= 48:
                per_char[spk].append({"messages": msgs, "character": spk, "kind": "dialogue"})
                i += 2  # Stride by 2 to avoid redundant overlapping windows
            else:
                i += 1

    # Balance across characters so Dean/Sam don't drown out Cas, Crowley, and Bobby
    caps = {"DEAN": 3000, "SAM": 2500, "CASTIEL": 1800, "CROWLEY": 1400, "BOBBY": 1400}
    selected: list[dict] = []
    for spk, items in per_char.items():
        rng.shuffle(items)
        selected.extend(items[: caps[spk]])
    return selected


def clean_sentence_summary(text: str, max_chars: int = 340) -> str:
    """Extract 2-3 clean, non-meta sentences from a lore snippet."""
    cleaned = META_WIKI_RE.sub("", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    sents = re.split(r"(?<=[.!?])\s+", cleaned)
    picked: list[str] = []
    total = 0
    for s in sents:
        s = s.strip()
        if len(s) < 20:
            continue
        if total + len(s) > max_chars and picked:
            break
        picked.append(s)
        total += len(s)
        if len(picked) >= 3:
            break
    return " ".join(picked).strip()


def build_rag_grounded_examples(rng: random.Random, target_count: int = 1800) -> list[dict]:
    """Create RAG-grounded in-character Q&A examples from supernatural_lore.json."""
    with LORE_PATH.open("r", encoding="utf-8") as f:
        chunks: list[dict] = json.load(f)

    # Deduplicate by title, keeping the lead overview chunk
    by_title: dict[str, dict] = {}
    for ch in chunks:
        t = ch["title"]
        if t not in by_title and len(ch.get("text", "")) >= 140:
            by_title[t] = ch

    articles = list(by_title.values())
    rng.shuffle(articles)

    char_keys = list(CHARACTERS.keys())
    examples: list[dict] = []

    for idx in range(min(target_count, len(articles) * 2)):
        art = articles[idx % len(articles)]
        spk = char_keys[idx % len(char_keys)]
        cfg = CHARACTERS[spk]

        raw_title = re.sub(r"\s*\([^)]*\)\s*", "", art["title"]).strip() or art["title"]
        summary = clean_sentence_summary(art["text"], max_chars=340)
        if len(summary) < 60:
            continue

        sys_prompt = (
            f"{cfg['system']}\n\n"
            "Use ONLY these exact hunter-journal & case-file facts to answer accurately, "
            "translated 100% into natural first-person character speech (never say 'depicted as', "
            "'the series', 'the show', or read like Wikipedia):\n"
            f"- {art['title']} ({art['category']}): {art['text'][:950]}"
        )
        user_q = rng.choice(USER_LORE_TEMPLATES).format(title=raw_title)
        opener = rng.choice(cfg["openers"]).format(title=raw_title)
        closer = rng.choice(cfg["closers"])
        answer = f"{opener}{summary}{closer}".strip()

        examples.append(
            {
                "messages": [
                    {"role": "system", "content": sys_prompt},
                    {"role": "user", "content": user_q},
                    {"role": "assistant", "content": answer},
                ],
                "character": spk,
                "kind": "rag_lore",
            }
        )
    return examples


def main() -> None:
    rng = random.Random(1967)
    dialogue = build_multiturn_scenes(rng)
    rag_qa = build_rag_grounded_examples(rng, target_count=1800)

    all_rows = dialogue + rag_qa
    rng.shuffle(all_rows)

    split_idx = int(len(all_rows) * 0.96)
    train_rows = all_rows[:split_idx]
    val_rows = all_rows[split_idx:]

    train_path = OUT_DIR / "train_v3.jsonl"
    val_path = OUT_DIR / "val_v3.jsonl"

    for path, subset in [(train_path, train_rows), (val_path, val_rows)]:
        with path.open("w", encoding="utf-8") as f:
            for row in subset:
                f.write(json.dumps({"messages": row["messages"]}, ensure_ascii=False) + "\n")

    char_counts = Counter(r["character"] for r in all_rows)
    kind_counts = Counter(r["kind"] for r in all_rows)
    print(f"Built v3 dataset: {len(train_rows)} train + {len(val_rows)} val = {len(all_rows)} total")
    print("By kind     :", dict(kind_counts))
    print("By character:", dict(char_counts))
    print(f"Saved: {train_path} & {val_path}")


if __name__ == "__main__":
    main()
