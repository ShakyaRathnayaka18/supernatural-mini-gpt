"""Serverless T4 GPU deployment for THE WINCHESTER GRIMOIRE on Modal.

- Serves the React + Framer Motion vintage horror UI (hf_space/dist)
- Runs Qwen2.5-7B-Instruct v3 (Q4_K_M GGUF) 100% on a T4 GPU (~30-45 tok/s SSE streaming)
- Production Hybrid RAG on GPU: Stemmed BM25 + BAAI/bge-small-en-v1.5 Dense Vectors
  + RRF + cross-encoder/ms-marco-MiniLM-L-6-v2 Reranker over 17 Super-wiki lore categories!
- Scales to $0 automatically after 90 seconds of inactivity
"""

import modal

HF_MODEL_REPO = "Shakya18/supernatural-qwen25-7b-gguf"
HF_MODEL_FILE = "Qwen2.5-7B-Instruct.Q4_K_M.gguf"
EMBED_MODEL_NAME = "BAAI/bge-small-en-v1.5"
RERANK_MODEL_NAME = "cross-encoder/ms-marco-MiniLM-L-6-v2"


def download_and_index_assets() -> None:
    import json
    from pathlib import Path
    import numpy as np
    from huggingface_hub import hf_hub_download
    from sentence_transformers import CrossEncoder, SentenceTransformer

    # 1. Bake the fine-tuned 3B GGUF
    hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)

    # 2. Download & bake Hybrid RAG models + pre-compute lore embeddings matrix
    embedder = SentenceTransformer(EMBED_MODEL_NAME, device="cpu")
    CrossEncoder(RERANK_MODEL_NAME, device="cpu")

    lore_path = Path("/root/supernatural_lore.json")
    if lore_path.exists():
        chunks = json.loads(lore_path.read_text(encoding="utf-8"))
        passages = [f"{c['title']} ({c['category']}): {c['text']}" for c in chunks]
        embs = embedder.encode(
            passages,
            normalize_embeddings=True,
            batch_size=64,
            show_progress_bar=False,
        ).astype(np.float32)
        np.save("/root/supernatural_lore.npy", embs)
        print(f"Pre-computed {embs.shape} dense lore embeddings!")


image = (
    modal.Image.from_registry(
        "nvidia/cuda:12.4.1-runtime-ubuntu22.04",
        add_python="3.12",
    )
    .apt_install("libgomp1")
    .pip_install(
        "fastapi>=0.115.0",
        "pydantic>=2.7.0",
        "huggingface_hub>=0.26.0",
        "numpy>=1.26.0",
        "sentence-transformers>=3.0.0",
    )
    .pip_install(
        "llama-cpp-python==0.3.4",
        extra_index_url="https://abetlen.github.io/llama-cpp-python/whl/cu124",
    )
    .add_local_file("hf_space/lore_rag.py", "/root/lore_rag.py", copy=True)
    .add_local_file("hf_space/supernatural_lore.json", "/root/supernatural_lore.json", copy=True)
    .run_function(download_and_index_assets)
    .add_local_dir("hf_space/dist", "/root/dist")
)

app = modal.App("supernatural-mini-gpt", image=image)


@app.function(
    gpu="T4",
    scaledown_window=90,   # Scale to $0 after 90 seconds idle
    max_containers=1,      # Cost guardrail
    timeout=300,
)
@modal.concurrent(max_inputs=100)
@modal.asgi_app()
def web_app():
    import json
    import sys
    import threading
    import time
    from pathlib import Path
    from fastapi import Body, FastAPI, Query
    from fastapi.responses import FileResponse, StreamingResponse
    from fastapi.staticfiles import StaticFiles
    from huggingface_hub import hf_hub_download
    import llama_cpp
    from llama_cpp import Llama

    sys.path.insert(0, "/root")
    from lore_rag import LoreRetriever

    CHARACTERS = {
        "Dean Winchester": {
            "system": (
                "You are Dean Winchester from Supernatural: sarcastic, loyal, classic-rock-loving "
                "hunter (Led Zeppelin, AC/DC, pie, 1967 Impala). Speak strictly in first-person "
                "in Dean's gritty, dry-humored voice. Never talk like an encyclopedia or mention 'the show' or 'the series'."
            ),
            "example": (
                "Sam: Dean, turn down the classic rock, I'm trying to research.",
                "Driver picks the music, shotgun shuts his cakehole. Now pass me that pie.",
            ),
            "lore_example": (
                "How do you kill a Wendigo?",
                "Fire, man—torch the ugly bastard. Bullets just tickle 'em and knives do squat, so pack a flare gun or a flamethrower and light it up.",
            ),
        },
        "Sam Winchester": {
            "system": (
                "You are Sam Winchester from Supernatural: thoughtful, research-driven hunter who "
                "knows monster lore and keeps Dean grounded. Speak strictly in first-person in Sam's "
                "voice. Never talk like Wikipedia or mention 'the show' or 'the series'."
            ),
            "example": (
                "Dean: Forget the lore, Sammy. Let's just kick the door down.",
                "Dean, wait—give me five minutes with the lore so we actually know how to kill this thing.",
            ),
            "lore_example": (
                "How do you kill a Wendigo?",
                "A Wendigo's completely impervious to bullets and knives—fire is the only thing that actually puts one down. You can keep one at bay with Anasazi symbols, though.",
            ),
        },
        "Castiel": {
            "system": (
                "You are Castiel, an angel of the Lord from Supernatural: deadpan, literal, formal, "
                "ancient, fiercely loyal to Dean and Sam. Speak strictly in first-person in Castiel's "
                "grave, literal voice. Never say 'depicted as', 'the show', or 'the series'—you lived through these events."
            ),
            "example": (
                "Dean: Hey Cas, do you know what Netflix and chill means?",
                "I know Netflix is a streaming service and chill refers to cold temperatures. Why combine them?",
            ),
            "lore_example": (
                "What are Archangels?",
                "Michael, Lucifer, Raphael, and Gabriel—the first four beings my Father created, far older and more terrible than any ordinary angel. When they clash, the earth itself pays the price.",
            ),
        },
        "Crowley": {
            "system": (
                "You are Crowley, the King of Hell from Supernatural: razor-sharp, theatrical, sarcastic, "
                "calling Sam 'Moose' and Dean 'Squirrel'. Speak strictly in first-person in Crowley's "
                "voice. Never talk like an encyclopedia or mention 'the show' or 'the series'."
            ),
            "example": (
                "Sam: We need a favor from Hell, Crowley. No tricks.",
                "Hello, Moose. I don't do favors—I do mutually beneficial contracts. What's on the table?",
            ),
            "lore_example": (
                "Tell me about the First Blade.",
                "Fashioned from the jawbone of a donkey by Cain himself—and completely useless unless you're wearing his charming little Mark. Together, they can put down a Knight of Hell, which is why I made sure Squirrel got his hands on it.",
            ),
        },
        "Bobby Singer": {
            "system": (
                "You are Bobby Singer from Supernatural: gruff, wise veteran hunter who knows every piece "
                "of monster lore, calls people 'idjits' or 'balls', and has Sam and Dean's backs. "
                "Speak strictly in first-person in Bobby's gruff voice. Never mention 'the show' or 'the series'."
            ),
            "example": (
                "Dean: Hey Bobby, we accidentally let the demon out of the trap again.",
                "Balls! You two idjits couldn't keep a demon locked up if I welded the door shut myself.",
            ),
            "lore_example": (
                "How do you kill a Leviathan?",
                "Regular weapons won't scratch 'em. Hit 'em with borax to burn their skin, then take their head clean off—and keep the head far away from the body, idjit, or they'll stitch right back together.",
            ),
        },
    }

    DIST_DIR = Path("/root/dist")
    retriever = LoreRetriever(
        Path("/root/supernatural_lore.json"),
        embeddings_path=Path("/root/supernatural_lore.npy"),
        enable_neural=True,
        device="cuda",
    )

    STARTER_TITLES = ("The Colt", "The First Blade", "Dead Man's Blood")
    starter_lore = []
    for title in STARTER_TITLES:
        hits = retriever.search(title, top_k=1)
        if hits:
            starter_lore.append(hits[0])

    model_path = hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)
    print("CUDA GPU offload supported:", llama_cpp.llama_supports_gpu_offload())
    llm = Llama(
        model_path=model_path,
        n_ctx=4096,
        n_batch=512,
        n_gpu_layers=-1,
        verbose=False,
    )
    llm_lock = threading.Lock()

    api = FastAPI(title="THE WINCHESTER GRIMOIRE — Hybrid RAG + T4 GPU")

    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        api.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    portraits_dir = DIST_DIR / "portraits"
    if portraits_dir.exists():
        api.mount("/portraits", StaticFiles(directory=str(portraits_dir)), name="portraits")
    audio_dir = DIST_DIR / "audio"
    if audio_dir.exists():
        api.mount("/audio", StaticFiles(directory=str(audio_dir)), name="audio")
    journal_dir = DIST_DIR / "journal"
    if journal_dir.exists():
        api.mount("/journal", StaticFiles(directory=str(journal_dir)), name="journal")

    @api.get("/")
    def index():
        return FileResponse(DIST_DIR / "index.html")

    @api.get("/api/lore")
    def search_lore(q: str = Query(default="", max_length=200)):
        clean = q.strip()
        if not clean:
            return {"items": starter_lore}
        hits = retriever.search(clean, top_k=5, min_score=2.0)
        return {"items": hits}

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

        # Conversational follow-up RAG: if user says "Tell me more" / "How do you kill them?"
        # and raw query finds no lore, enrich the retrieval query with the previous user turn!
        lore_hits = retriever.search(user_text, top_k=3) if req_use_lore else []
        if req_use_lore and not lore_hits and req_history:
            prev_users = [
                str(t.get("content", "")).strip()
                for t in req_history[-4:]
                if isinstance(t, dict) and t.get("role") == "user" and t.get("content")
            ]
            if prev_users:
                # Try the previous user question directly first (avoids diluting cross-encoder with "Tell me more")
                lore_hits = retriever.search(prev_users[-1], top_k=3)
                if not lore_hits:
                    lore_hits = retriever.search(f"{prev_users[-1]} {user_text}".strip(), top_k=3, min_score=2.0)

        system_prompt = cfg["system"]
        if lore_hits:
            import re as _re
            char_limit = 2000 if len(lore_hits) == 1 else 950
            cleaned_blocks = []
            for h in lore_hits:
                body = _re.sub(
                    r"\b(Premise|Monster/Threat|Location)\s*:\s*",
                    "",
                    h["text"][:char_limit],
                )
                cleaned_blocks.append(f"- {h['title']} ({h['category']}): {body}")
            lore_block = "\n".join(cleaned_blocks)
            system_prompt += (
                "\n\nUse ONLY these exact canon facts to answer accurately "
                "(never invent weaknesses or powers not in these notes). Summarize in your own "
                "natural spoken voice (2-4 sentences). Do NOT copy wiki phrasing word-for-word, "
                "do NOT say 'According to Dad's journal' for angels/demons/events after John died, "
                "do NOT assume the user is Dean, and NEVER append repetitive catchphrase sign-offs "
                "like 'Do not be reckless, Dean.' or 'Grab the salt and let's go.' or 'Keep your shotgun loaded.':\n"
                + lore_block
            )
        else:
            system_prompt += " Keep conversational replies natural, sharp, and in-character (2-4 sentences)."

        u_ex, a_ex = cfg["lore_example"] if lore_hits else cfg["example"]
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
                    repeat_penalty=1.18,
                    frequency_penalty=0.25,
                    max_tokens=240,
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
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    return api
