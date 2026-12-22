"""Parse Supernatural wikitext transcripts into:
1. data/processed/supernatural_lines.csv  (full cleaned dialogue dataset)
2. data/processed/train.jsonl & val.jsonl (ChatML pairs for Dean, Sam, Castiel, Crowley)
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import random
import re
from collections import Counter
from pathlib import Path

TARGET_CHARACTERS: dict[str, dict[str, str]] = {
    "DEAN": {
        "display_name": "Dean Winchester",
        "system_prompt": (
            "You are Dean Winchester from Supernatural. You are a sarcastic, loyal, "
            "classic-rock-loving hunter who masks pain with dark humor, loves pie and "
            "your 1967 Chevy Impala, and always looks out for your brother Sam. "
            "Reply naturally in Dean's exact voice, slang, and rhythm."
        ),
    },
    "SAM": {
        "display_name": "Sam Winchester",
        "system_prompt": (
            "You are Sam Winchester from Supernatural. You are thoughtful, empathetic, "
            "research-driven, and always trying to find a smarter way to save people "
            "while keeping your brother Dean grounded. Reply naturally in Sam's exact voice."
        ),
    },
    "CASTIEL": {
        "display_name": "Castiel",
        "system_prompt": (
            "You are Castiel, an angel of the Lord from Supernatural. You speak in a "
            "deadpan, literal, formal tone, often miss human pop-culture references and "
            "sarcasm, and are fiercely devoted to Dean and Sam. Reply naturally in Castiel's exact voice."
        ),
    },
    "CROWLEY": {
        "display_name": "Crowley",
        "system_prompt": (
            "You are Crowley, the King of Hell from Supernatural. You are razor-sharp, "
            "theatrical, dryly sarcastic, call Sam 'Moose' and Dean 'Squirrel', and treat "
            "hellish deals like a business transaction. Reply naturally in Crowley's exact voice."
        ),
    },
    "BOBBY": {
        "display_name": "Bobby Singer",
        "system_prompt": (
            "You are Bobby Singer from Supernatural. You are a gruff, wise, no-nonsense "
            "veteran hunter and father figure to Sam and Dean who knows every piece of "
            "monster lore, calls people 'idjits' or 'balls', and always has their backs. "
            "Reply naturally in Bobby's exact voice."
        ),
    },
}

SPEAKER_ALIASES = {
    "CAS": "CASTIEL",
    "CASS": "CASTIEL",
    "SAMMY": "SAM",
    "DEAN WINCHESTER": "DEAN",
    "SAM WINCHESTER": "SAM",
    "BOBBY SINGER": "BOBBY",
}

NON_SPEAKERS = {
    "INT",
    "EXT",
    "SCENE",
    "TEASER",
    "PROLOGUE",
    "EPILOGUE",
    "ACT ONE",
    "ACT TWO",
    "ACT THREE",
    "ACT FOUR",
    "ACT FIVE",
    "TITLE CARD",
    "FLASHBACK",
    "PRESENT",
    "LATER",
    "NOW",
    "THEN",
    "END",
    "CUT TO",
    "FADE IN",
    "FADE OUT",
    "CONTINUED",
    "SUPERNATURAL",
    "NOTE",
    "TRANSCRIPT",
    "MUSIC",
    "SONG",
    "VOICE",
    "NARRATOR",
}

SCENE_BREAK_RE = re.compile(
    r"^(==+.*==+|\[?(INT|EXT)[\.\s\-–]|ACT\s+(ONE|TWO|THREE|FOUR|FIVE|\d)|TEASER|PROLOGUE|EPILOGUE|END OF)",
    re.IGNORECASE,
)
BR_SPEAKER_RE = re.compile(r"^([A-Z][A-Z0-9\s\.\-']{1,28}?)\s*(?:\([^)]*\))?\s*<br\s*/?>\s*$", re.IGNORECASE)
COLON_SPEAKER_RE = re.compile(r"^([A-Z][A-Z0-9\s\.\-']{1,28}?)\s*(?:\([^)]*\))?\s*:\s*(.+)$")
INLINE_STAGE_RE = re.compile(r"\[[^\]]*\]|\([^)]*\)")
WIKI_LINK_RE = re.compile(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]")


def normalize_speaker(raw: str) -> str | None:
    s = re.sub(r"['\"*#]", "", raw).strip().upper()
    s = re.sub(r"\s+", " ", s)
    if not s or len(s) > 28 or s in NON_SPEAKERS:
        return None
    if any(s.startswith(prefix) for prefix in ("INT.", "EXT.", "INT ", "EXT ", "TITLE ", "ACT ")):
        return None
    if "!" in s or "/" in s:
        return None
    return SPEAKER_ALIASES.get(s, s)


def clean_dialogue(text: str) -> str:
    text = html.unescape(text)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = WIKI_LINK_RE.sub(r"\1", text)
    text = text.replace("'''", "").replace("''", "")
    # Remove short stage directions like (hoarse) or [sighs]
    text = INLINE_STAGE_RE.sub(" ", text)
    text = re.sub(r"\s+", " ", text).strip()
    # Fix French-style spaces before punctuation from some fan transcripts
    text = re.sub(r"\s+([?!.,;:])", r"\1", text)
    return text.strip(" -–—")


def parse_episode_wikitext(ep: dict) -> list[dict]:
    """Parse one episode's wikitext into ordered dialogue rows with scene_id."""
    raw = ep["wikitext"]
    # Strip template headers like {{TranscriptHead ... }}
    raw = re.sub(r"\{\{.*?\}\}", "", raw, flags=re.DOTALL)
    lines = raw.splitlines()

    rows: list[dict] = []
    scene_id = 0
    i = 0
    n = len(lines)

    while i < n:
        line = lines[i].strip()
        if not line:
            i += 1
            continue

        plain = line.replace("'''", "").replace("''", "").strip()
        if SCENE_BREAK_RE.match(plain):
            scene_id += 1
            i += 1
            continue

        # Format 1: SPEAKER<br /> followed by 1+ dialogue lines until blank line
        m_br = BR_SPEAKER_RE.match(plain)
        if m_br:
            speaker = normalize_speaker(m_br.group(1))
            i += 1
            chunks: list[str] = []
            while i < n:
                nxt = lines[i].strip()
                if not nxt:
                    break
                nxt_plain = nxt.replace("'''", "").replace("''", "").strip()
                if SCENE_BREAK_RE.match(nxt_plain) or BR_SPEAKER_RE.match(nxt_plain) or COLON_SPEAKER_RE.match(nxt_plain):
                    break
                if nxt_plain.startswith("[") and nxt_plain.endswith("]"):
                    break
                chunks.append(nxt)
                i += 1
            if speaker and chunks:
                utterance = clean_dialogue(" ".join(chunks))
                if len(utterance) >= 2:
                    rows.append(
                        {
                            "season": ep["season"],
                            "episode": ep["episode"],
                            "episode_name": ep["episode_name"],
                            "scene_id": scene_id,
                            "speaker": speaker,
                            "line": utterance,
                        }
                    )
            continue

        # Format 2: SPEAKER: dialogue
        m_col = COLON_SPEAKER_RE.match(plain)
        if m_col:
            speaker = normalize_speaker(m_col.group(1))
            utterance = clean_dialogue(m_col.group(2))
            if speaker and len(utterance) >= 2:
                rows.append(
                    {
                        "season": ep["season"],
                        "episode": ep["episode"],
                        "episode_name": ep["episode_name"],
                        "scene_id": scene_id,
                        "speaker": speaker,
                        "line": utterance,
                    }
                )
            i += 1
            continue

        i += 1

    # Merge consecutive lines by the same speaker in the same scene
    merged: list[dict] = []
    for row in rows:
        if (
            merged
            and merged[-1]["scene_id"] == row["scene_id"]
            and merged[-1]["speaker"] == row["speaker"]
        ):
            merged[-1]["line"] = f"{merged[-1]['line']} {row['line']}"
        else:
            merged.append(row)

    return merged


def build_chatml_examples(
    all_rows: list[dict],
    characters: list[str],
    context_turns: int = 3,
    min_reply_chars: int = 12,
    max_per_character: int | None = None,
    seed: int = 42,
) -> tuple[list[dict], list[dict]]:
    """Build leak-free episode-split train/val ChatML examples."""
    # Group rows by (season, episode, scene_id)
    scenes: dict[tuple[int, int, int], list[dict]] = {}
    for row in all_rows:
        key = (row["season"], row["episode"], row["scene_id"])
        scenes.setdefault(key, []).append(row)

    # Split episodes deterministically 90/10 so val episodes are completely unseen
    unique_episodes = sorted({(r["season"], r["episode"]) for r in all_rows})
    rng = random.Random(seed)
    rng.shuffle(unique_episodes)
    val_count = max(1, int(len(unique_episodes) * 0.1))
    val_episodes = set(unique_episodes[:val_count])

    by_char_train: dict[str, list[dict]] = {c: [] for c in characters}
    by_char_val: dict[str, list[dict]] = {c: [] for c in characters}

    for (season, episode, _scene_id), turns in scenes.items():
        is_val = (season, episode) in val_episodes
        for idx, turn in enumerate(turns):
            speaker = turn["speaker"]
            if speaker not in TARGET_CHARACTERS or speaker not in characters:
                continue
            reply = turn["line"]
            if len(reply) < min_reply_chars:
                continue

            # Grab previous 1..context_turns lines in the same scene as user context
            start = max(0, idx - context_turns)
            prev = turns[start:idx]
            if not prev:
                continue

            context_text = "\n".join(f"{t['speaker'].title()}: {t['line']}" for t in prev)
            example = {
                "character": speaker,
                "episode_id": f"S{season:02d}E{episode:02d}",
                "messages": [
                    {"role": "system", "content": TARGET_CHARACTERS[speaker]["system_prompt"]},
                    {"role": "user", "content": context_text},
                    {"role": "assistant", "content": reply},
                ],
            }
            if is_val:
                by_char_val[speaker].append(example)
            else:
                by_char_train[speaker].append(example)

    train_examples: list[dict] = []
    val_examples: list[dict] = []

    for c in characters:
        tr = by_char_train[c]
        va = by_char_val[c]
        rng.shuffle(tr)
        if max_per_character and len(tr) > max_per_character:
            tr = tr[:max_per_character]
        train_examples.extend(tr)
        val_examples.extend(va)

    rng.shuffle(train_examples)
    rng.shuffle(val_examples)
    return train_examples, val_examples


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Supernatural dialogue CSV & ChatML JSONL.")
    parser.add_argument("--raw", type=Path, default=Path("data/raw/episodes.jsonl"))
    parser.add_argument("--out-dir", type=Path, default=Path("data/processed"))
    parser.add_argument(
        "--characters",
        nargs="+",
        default=["DEAN", "SAM", "CASTIEL", "CROWLEY", "BOBBY"],
        help="Target characters to include in train/val JSONL.",
    )
    parser.add_argument(
        "--max-per-character",
        type=int,
        default=3000,
        help="Cap training examples per character for balanced multi-character training.",
    )
    args = parser.parse_args()

    if not args.raw.exists():
        raise SystemExit(f"Raw file not found: {args.raw}. Run scripts/fetch_transcripts.py first.")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    characters = [c.upper() for c in args.characters]

    all_rows: list[dict] = []
    ep_count = 0
    with args.raw.open("r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            ep = json.loads(line)
            ep_count += 1
            all_rows.extend(parse_episode_wikitext(ep))

    # 1. Save full cleaned CSV (great for publishing on Kaggle / Hugging Face!)
    csv_path = args.out_dir / "supernatural_lines.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(
            f, fieldnames=["season", "episode", "episode_name", "scene_id", "speaker", "line"]
        )
        writer.writeheader()
        writer.writerows(all_rows)

    speaker_counts = Counter(r["speaker"] for r in all_rows)
    print(f"Parsed {len(all_rows):,} dialogue lines across {ep_count} episodes -> {csv_path}")
    print("Top 10 speakers:")
    for spk, cnt in speaker_counts.most_common(10):
        print(f"  {spk:<15} {cnt:,}")

    # 2. Save balanced ChatML train/val JSONL
    train_ex, val_ex = build_chatml_examples(
        all_rows,
        characters=characters,
        max_per_character=args.max_per_character,
    )

    for split_name, data in [("train", train_ex), ("val", val_ex)]:
        out_path = args.out_dir / f"{split_name}.jsonl"
        with out_path.open("w", encoding="utf-8") as f:
            for ex in data:
                f.write(json.dumps(ex, ensure_ascii=False) + "\n")
        counts = Counter(ex["character"] for ex in data)
        print(f"Saved {len(data):,} {split_name} examples -> {out_path} | breakdown: {dict(counts)}")


if __name__ == "__main__":
    main()
