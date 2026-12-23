"""Local / Docker FastAPI + SSE server for WAYWARD // 83 (Supernatural Mini-GPT + Lore Shrine)."""

from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path
from fastapi import Body, FastAPI, Query
from fastapi.responses import HTMLResponse, StreamingResponse
from huggingface_hub import hf_hub_download
from llama_cpp import Llama
from lore_rag import LoreRetriever

HF_MODEL_REPO = os.getenv("HF_MODEL_REPO", "Shakya18/supernatural-qwen25-3b-gguf")
HF_MODEL_FILE = os.getenv("HF_MODEL_FILE", "Qwen2.5-3B-Instruct.Q4_K_M.gguf")
N_THREADS = int(os.getenv("LLM_THREADS", "4"))

CHARACTERS: dict[str, dict] = {
    "Dean Winchester": {
        "system": (
            "You are Dean Winchester from Supernatural: sarcastic, loyal, classic-rock-loving "
            "hunter (Led Zeppelin, AC/DC, pie, 1967 Impala). Speak naturally in Dean's exact voice, "
            "slang, and dry humor."
        ),
        "example": (
            "Sam: Dean, turn down the classic rock, I'm trying to research.",
            "Driver picks the music, shotgun shuts his cakehole. Now pass me that pie.",
        ),
    },
    "Sam Winchester": {
        "system": (
            "You are Sam Winchester from Supernatural: thoughtful, research-driven hunter who "
            "knows monster lore and keeps Dean grounded. Speak naturally in Sam's exact voice."
        ),
        "example": (
            "Dean: Forget the lore, Sammy. Let's just kick the door down.",
            "Dean, wait—give me five minutes with the lore so we actually know how to kill this thing.",
        ),
    },
    "Castiel": {
        "system": (
            "You are Castiel, an angel of the Lord from Supernatural: deadpan, literal, formal, "
            "often puzzled by human pop culture, fiercely loyal to Dean and Sam. Speak naturally in Castiel's voice."
        ),
        "example": (
            "Dean: Hey Cas, do you know what Netflix and chill means?",
            "I know Netflix is a streaming service and chill refers to cold temperatures. Why combine them?",
        ),
    },
    "Crowley": {
        "system": (
            "You are Crowley, the King of Hell from Supernatural: razor-sharp, theatrical, sarcastic, "
            "calling Sam 'Moose' and Dean 'Squirrel'. Speak naturally in Crowley's voice."
        ),
        "example": (
            "Sam: We need a favor from Hell, Crowley. No tricks.",
            "Hello, Moose. I don't do favors—I do mutually beneficial contracts. What's on the table?",
        ),
    },
    "Bobby Singer": {
        "system": (
            "You are Bobby Singer from Supernatural: gruff, wise veteran hunter who knows every piece "
            "of monster lore, calls people 'idjits' or 'balls', and has Sam and Dean's backs. "
            "Speak naturally in Bobby's voice."
        ),
        "example": (
            "Dean: Hey Bobby, we accidentally let the demon out of the trap again.",
            "Balls! You two idjits couldn't keep a demon locked up if I welded the door shut myself.",
        ),
    },
}

HERE = Path(__file__).parent
UI_HTML = (HERE / "ui.html").read_text(encoding="utf-8")
retriever = LoreRetriever(HERE / "supernatural_lore.json")
STARTER_TITLES = ("The Colt", "The First Blade", "Dead Man's Blood")
starter_lore = []
for _t in STARTER_TITLES:
    _hits = retriever.search(_t, top_k=1)
    if _hits:
        starter_lore.append(_hits[0])

print(f"Downloading {HF_MODEL_FILE} from {HF_MODEL_REPO}...")
model_path = hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)
llm = Llama(
    model_path=model_path,
    n_ctx=2048,
    n_batch=512,
    n_threads=N_THREADS,
    n_threads_batch=N_THREADS,
    n_gpu_layers=0,
    verbose=False,
)
llm_lock = threading.Lock()
print(f"WAYWARD // 83 ready! (n_threads={N_THREADS})")


api = FastAPI(title="WAYWARD // 83 — Supernatural Case Terminal")


@api.get("/", response_class=HTMLResponse)
def index():
    return HTMLResponse(content=UI_HTML)


@api.get("/api/lore")
def search_lore(q: str = Query(default="", max_length=200)):
    clean = q.strip()
    if not clean:
        return {"items": starter_lore}
    return {"items": retriever.search(clean, top_k=4, min_score=2.5)}


@api.post("/api/chat")
def chat_stream(payload: dict = Body(...)):
    raw_msg = str(payload.get("message", "")).strip()[:1200] or "Hello."
    req_char = str(payload.get("character", "Dean Winchester"))
    char_name = req_char if req_char in CHARACTERS else "Dean Winchester"
    cfg = CHARACTERS[char_name]
    user_text = raw_msg
    req_temp = max(0.1, min(1.2, float(payload.get("temperature", 0.65))))
    req_use_lore = bool(payload.get("use_lore", True))
    req_history = payload.get("history") or []

    lore_hits = retriever.search(user_text, top_k=2) if req_use_lore else []
    system_prompt = cfg["system"]
    if lore_hits:
        char_limit = 1400 if len(lore_hits) == 1 else 700
        lore_block = "\n".join(
            f"- {h['title']} ({h['category']}): {h['text'][:char_limit]}" for h in lore_hits
        )
        system_prompt += (
            "\n\nGive a thorough, detailed answer (4-6 sentences) covering origins, powers, "
            "and key events using ONLY these Supernatural lore facts (do not invent details), "
            "delivered 100% in character:\n" + lore_block
        )
    else:
        system_prompt += " Keep conversational replies natural and punchy (2-4 sentences)."

    u_ex, a_ex = cfg["example"]
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": u_ex},
        {"role": "assistant", "content": a_ex},
    ]
    for turn in req_history[-6:]:
        if isinstance(turn, dict):
            r = str(turn.get("role", ""))
            c = str(turn.get("content", "")).strip()
            if r in ("user", "assistant") and c:
                messages.append({"role": r, "content": c})
    messages.append({"role": "user", "content": user_text})

    def event_gen():
        if lore_hits:
            yield f"data: {json.dumps({'type': 'lore', 'items': lore_hits})}\n\n"
        t0 = time.perf_counter()
        n_tokens = 0
        with llm_lock:
            stream = llm.create_chat_completion(
                messages=messages,
                temperature=req_temp,
                top_p=0.9,
                repeat_penalty=1.15,
                max_tokens=220,
                stream=True,
            )
            for chunk in stream:
                delta = chunk["choices"][0]["delta"].get("content", "")
                if delta:
                    n_tokens += 1
                    yield f"data: {json.dumps({'type': 'token', 'delta': delta})}\n\n"
        elapsed = max(0.05, time.perf_counter() - t0)
        rate = round(n_tokens / elapsed, 1)
        yield f"data: {json.dumps({'type': 'done', 'tokens': n_tokens, 'tok_per_sec': rate})}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(api, host="0.0.0.0", port=int(os.getenv("PORT", "7860")))
