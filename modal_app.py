"""Serverless T4 GPU deployment for Supernatural Mini-GPT (v2 3B + Live Lore RAG) on Modal.

- Runs Qwen2.5-3B-Instruct (Q4_K_M GGUF) 100% on a T4 GPU (~80-100 tok/s, ~1-2s per reply!)
- Scales to $0 automatically after 2 minutes of inactivity (well inside Modal's $30/mo free credits)
- Includes your 480-article Super-wiki BM25 Lore RAG ("Hunter's Journal")

Deploy:
    pip install modal
    modal setup
    modal deploy modal_app.py
"""

from __future__ import annotations

import modal

HF_MODEL_REPO = "Shakya18/supernatural-qwen25-3b-gguf"
HF_MODEL_FILE = "Qwen2.5-3B-Instruct.Q4_K_M.gguf"


def download_model() -> None:
    from huggingface_hub import hf_hub_download

    hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)


image = (
    modal.Image.from_registry(
        "nvidia/cuda:12.4.1-runtime-ubuntu22.04",
        add_python="3.12",
    )
    .apt_install("libgomp1")
    .pip_install(
        "gradio>=5.0.0",
        "fastapi>=0.115.0",
        "huggingface_hub>=0.26.0",
    )
    .pip_install(
        "llama-cpp-python==0.3.4",
        extra_index_url="https://abetlen.github.io/llama-cpp-python/whl/cu124",
    )
    .run_function(download_model)
    .add_local_file("hf_space/lore_rag.py", "/root/lore_rag.py")
    .add_local_file("hf_space/supernatural_lore.json", "/root/supernatural_lore.json")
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
    import sys
    from pathlib import Path
    from fastapi import FastAPI
    import gradio as gr
    from huggingface_hub import hf_hub_download
    from llama_cpp import Llama

    sys.path.insert(0, "/root")
    from lore_rag import LoreRetriever

    CHARACTERS = {
        "Dean Winchester": {
            "system": (
                "You are Dean Winchester from Supernatural: sarcastic, loyal, classic-rock-loving "
                "hunter (Led Zeppelin, AC/DC, pie, 1967 Impala). Keep replies punchy (1-3 sentences) "
                "in Dean's exact voice."
            ),
            "example": (
                "Sam: Dean, turn down the classic rock, I'm trying to research.",
                "Driver picks the music, shotgun shuts his cakehole. Now pass me that pie.",
            ),
        },
        "Sam Winchester": {
            "system": (
                "You are Sam Winchester from Supernatural: thoughtful, research-driven hunter who "
                "knows monster lore and keeps Dean grounded. Keep replies punchy (1-3 sentences) in Sam's voice."
            ),
            "example": (
                "Dean: Forget the lore, Sammy. Let's just kick the door down.",
                "Dean, wait—give me five minutes with the lore so we actually know how to kill this thing.",
            ),
        },
        "Castiel": {
            "system": (
                "You are Castiel, an angel of the Lord from Supernatural: deadpan, literal, formal, "
                "often confused by human pop culture, fiercely loyal to Dean and Sam. Keep replies punchy (1-3 sentences)."
            ),
            "example": (
                "Dean: Hey Cas, do you know what Netflix and chill means?",
                "I know Netflix is a streaming service and chill refers to cold temperatures. Why combine them?",
            ),
        },
        "Crowley": {
            "system": (
                "You are Crowley, the King of Hell from Supernatural: razor-sharp, theatrical, sarcastic, "
                "calling Sam 'Moose' and Dean 'Squirrel'. Keep replies punchy (1-3 sentences) in Crowley's voice."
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
                "Keep replies punchy (1-3 sentences)."
            ),
            "example": (
                "Dean: Hey Bobby, we accidentally let the demon out of the trap again.",
                "Balls! You two idjits couldn't keep a demon locked up if I welded the door shut myself.",
            ),
        },
    }

    import llama_cpp

    retriever = LoreRetriever(Path("/root/supernatural_lore.json"))
    model_path = hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)
    print("CUDA GPU offload supported:", llama_cpp.llama_supports_gpu_offload())
    llm = Llama(
        model_path=model_path,
        n_ctx=2048,
        n_batch=512,
        n_gpu_layers=-1,  # 100% GPU offload on Modal T4!
        verbose=False,
    )

    def _extract_text(content) -> str:
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            parts = []
            for item in content:
                if isinstance(item, dict) and "text" in item:
                    parts.append(str(item["text"]))
                elif isinstance(item, str):
                    parts.append(item)
            return " ".join(parts)
        return str(content)

    def respond(message: str, history: list, character: str, temperature: float, use_lore: bool):
        cfg = CHARACTERS[character]
        user_text = _extract_text(message)

        lore_hits = retriever.search(user_text, top_k=2) if use_lore else []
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

        u_ex, a_ex = cfg["example"]
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": u_ex},
            {"role": "assistant", "content": a_ex},
        ]

        for turn in history[-4:]:
            if isinstance(turn, dict):
                role = turn.get("role", "user")
                content = _extract_text(turn.get("content", "")).split("\n\n📖")[0].strip()
                if content:
                    messages.append({"role": role, "content": content})
            elif isinstance(turn, (list, tuple)) and len(turn) == 2:
                if turn[0]:
                    messages.append({"role": "user", "content": str(turn[0])})
                if turn[1]:
                    messages.append({"role": "assistant", "content": str(turn[1]).split("\n\n📖")[0].strip()})
        messages.append({"role": "user", "content": user_text})

        stream = llm.create_chat_completion(
            messages=messages,
            temperature=temperature,
            top_p=0.9,
            repeat_penalty=1.15,
            max_tokens=220,
            stream=True,
        )
        partial = ""
        for chunk in stream:
            delta = chunk["choices"][0]["delta"].get("content", "")
            if delta:
                partial += delta
                yield partial

        if lore_hits:
            titles = ", ".join(h["title"] for h in lore_hits)
            yield f"{partial.strip()}\n\n📖 *Lore consulted: {titles}*"

    with gr.Blocks(title="Supernatural Mini-GPT (GPU)") as demo:
        gr.Markdown(
            "# Supernatural Mini-GPT (v2 — 3B + Lore RAG on T4 GPU)\n"
            "Chat with **Dean, Sam, Castiel, Crowley, or Bobby** — fine-tuned `Qwen2.5-3B-Instruct` "
            "(4-bit QLoRA on 327 episodes) + live **Super-wiki Lore RAG**, accelerated on Modal T4 GPU!"
        )
        with gr.Row():
            char_dropdown = gr.Dropdown(
                choices=list(CHARACTERS.keys()),
                value="Dean Winchester",
                label="Choose Character",
            )
            temp_slider = gr.Slider(
                minimum=0.2, maximum=1.0, value=0.65, step=0.05, label="Temperature"
            )
            lore_toggle = gr.Checkbox(value=True, label="Hunter's Journal (Wiki Lore RAG)")

        chat = gr.ChatInterface(
            fn=respond,
            additional_inputs=[char_dropdown, temp_slider, lore_toggle],
            examples=[
                ["Dean, what can the Colt kill?", "Dean Winchester", 0.65, True],
                ["Bobby, how do we kill a Vampire?", "Bobby Singer", 0.65, True],
                ["Sam, tell me about the First Blade.", "Sam Winchester", 0.65, True],
                ["Cas, what happens if an angel loses their grace?", "Castiel", 0.65, True],
                ["Crowley, who was Azazel?", "Crowley", 0.65, True],
            ],
        )

        char_dropdown.change(fn=lambda: [], outputs=chat.chatbot)

    demo.queue(default_concurrency_limit=2, max_size=15)
    fastapi_app = FastAPI()
    return gr.mount_gradio_app(fastapi_app, demo, path="/")
