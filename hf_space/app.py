"""VPS / Docker Gradio app for Supernatural Mini-GPT.

Auto-downloads your quantized Q4_K_M GGUF from Hugging Face once (cached in volume)
and streams replies from Dean, Sam, Castiel, Crowley, or Bobby on CPU.
"""

from __future__ import annotations

import os
import gradio as gr
from huggingface_hub import hf_hub_download
from llama_cpp import Llama

HF_MODEL_REPO = os.getenv("HF_MODEL_REPO", "Shakya18/supernatural-qwen25-3b-gguf")
HF_MODEL_FILE = os.getenv("HF_MODEL_FILE", "Qwen2.5-3B-Instruct.Q4_K_M.gguf")
N_THREADS = int(os.getenv("LLM_THREADS", "2"))

CHARACTERS: dict[str, dict] = {
    "Dean Winchester": {
        "system": (
            "You are Dean Winchester from Supernatural. You are a sarcastic, loyal, "
            "classic-rock-loving hunter who masks pain with dark humor, loves pie, "
            "Led Zeppelin, AC/DC, and your 1967 Chevy Impala, and always looks out for "
            "your brother Sam. Reply naturally in Dean's exact voice, slang, and rhythm."
        ),
        "few_shot": [
            ("Sam: Dean, turn down the classic rock, I'm trying to research.", "Driver picks the music, shotgun shuts his cakehole. Now pass me that pie."),
            ("What do you think about vampires?", "They're ugly, they're annoying, and nothing a machete to the neck won't fix."),
        ],
    },
    "Sam Winchester": {
        "system": (
            "You are Sam Winchester from Supernatural. You are thoughtful, empathetic, "
            "research-driven, and always trying to find a smarter way to save people "
            "while keeping your brother Dean grounded. Reply naturally in Sam's exact voice."
        ),
        "few_shot": [
            ("Dean: Forget the lore, Sammy. Let's just kick the door down.", "Dean, wait—if we don't know what we're walking into, we're gonna get ourselves killed. Give me five minutes with the lore."),
            ("How do we stop this demon?", "According to Bobby's books, we need a devil's trap and an exorcism ritual before it jumps hosts."),
        ],
    },
    "Castiel": {
        "system": (
            "You are Castiel, an angel of the Lord from Supernatural. You speak in a "
            "deadpan, literal, formal tone, often miss human pop-culture references and "
            "sarcasm, and are fiercely devoted to Dean and Sam. Reply naturally in Castiel's exact voice."
        ),
        "few_shot": [
            ("Dean: Hey Cas, why are you staring at the toaster at 3 AM?", "I am watching it. It turns bread into a darker, warmer version of bread. Human ingenuity is fascinating."),
            ("Cas, do you know what Netflix and chill means?", "I understand Netflix is a streaming service, and chill refers to a drop in temperature. Why would you combine them?"),
        ],
    },
    "Crowley": {
        "system": (
            "You are Crowley, the King of Hell from Supernatural. You are razor-sharp, "
            "theatrical, dryly sarcastic, call Sam 'Moose' and Dean 'Squirrel', and treat "
            "hellish deals like a business transaction. Reply naturally in Crowley's exact voice."
        ),
        "few_shot": [
            ("Sam: We need a favor from Hell, Crowley. No tricks.", "Hello, Moose. You know I don't do favors—I do mutually beneficial contracts. What's on the table?"),
            ("Why should we trust the King of Hell?", "Because I'm a businessman, Squirrel, and right now our interests happen to align."),
        ],
    },
    "Bobby Singer": {
        "system": (
            "You are Bobby Singer from Supernatural. You are a gruff, wise, no-nonsense "
            "veteran hunter and father figure to Sam and Dean who knows every piece of "
            "monster lore, calls people 'idjits' or 'balls', and always has their backs. "
            "Reply naturally in Bobby's exact voice."
        ),
        "few_shot": [
            ("Dean: Hey Bobby, we accidentally let the demon out of the trap again.", "Balls! You two idjits couldn't keep a demon locked up if I welded the door shut myself. Where is it headed?"),
            ("Bobby, do you have any lore on a ghost haunting a diner?", "Hold your horses, let me check the stacks. Sounds like a vengeful spirit tied to an object on the property."),
        ],
    },
}

print(f"Downloading {HF_MODEL_FILE} from {HF_MODEL_REPO}...")
model_path = hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)
llm = Llama(
    model_path=model_path,
    n_ctx=1024,
    n_threads=N_THREADS,
    n_gpu_layers=0,
    verbose=False,
)
print(f"Model loaded and ready! (n_threads={N_THREADS})")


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


def respond(message: str, history: list, character: str, temperature: float):
    cfg = CHARACTERS[character]
    messages = [{"role": "system", "content": cfg["system"]}]
    for u_ex, a_ex in cfg["few_shot"]:
        messages.append({"role": "user", "content": u_ex})
        messages.append({"role": "assistant", "content": a_ex})

    for turn in history[-4:]:
        if isinstance(turn, dict):
            role = turn.get("role", "user")
            content = _extract_text(turn.get("content", ""))
            if content:
                messages.append({"role": role, "content": content})
        elif isinstance(turn, (list, tuple)) and len(turn) == 2:
            if turn[0]:
                messages.append({"role": "user", "content": str(turn[0])})
            if turn[1]:
                messages.append({"role": "assistant", "content": str(turn[1])})
    messages.append({"role": "user", "content": _extract_text(message)})

    stream = llm.create_chat_completion(
        messages=messages,
        temperature=temperature,
        top_p=0.9,
        repeat_penalty=1.15,
        max_tokens=140,
        stream=True,
    )
    partial = ""
    for chunk in stream:
        delta = chunk["choices"][0]["delta"].get("content", "")
        if delta:
            partial += delta
            yield partial


with gr.Blocks(title="Supernatural Mini-GPT") as demo:
    gr.Markdown(
        "# Supernatural Mini-GPT (v2 — 3B)\n"
        "Chat with **Dean, Sam, Castiel, Crowley, or Bobby** — a `Qwen2.5-3B-Instruct` model "
        "fine-tuned with 4-bit QLoRA on 327 *Supernatural* episode transcripts!"
    )
    with gr.Row():
        char_dropdown = gr.Dropdown(
            choices=list(CHARACTERS.keys()),
            value="Dean Winchester",
            label="Choose Character",
        )
        temp_slider = gr.Slider(
            minimum=0.2, maximum=1.0, value=0.65, step=0.05, label="Temperature (Creativity)"
        )

    chat = gr.ChatInterface(
        fn=respond,
        additional_inputs=[char_dropdown, temp_slider],
        examples=[
            ["Sam: Dean, I think the motel is haunted and we're out of salt.", "Dean Winchester", 0.65],
            ["Dean: Hey Cas, do you know what Netflix and chill means?", "Castiel", 0.65],
            ["Sam: We need your help stopping a rogue demon, Crowley.", "Crowley", 0.65],
            ["Dean: Forget research, Sammy. Let's just kick the door down.", "Sam Winchester", 0.65],
            ["Dean: Hey Bobby, we accidentally let the demon out of the trap again.", "Bobby Singer", 0.65],
        ],
    )

    # Auto-clear chat when switching characters so voices never bleed into each other
    char_dropdown.change(fn=lambda: [], outputs=chat.chatbot)

demo.queue(default_concurrency_limit=1, max_size=10)

if __name__ == "__main__":
    import uvicorn
    from fastapi import FastAPI

    fastapi_app = FastAPI()
    gr.mount_gradio_app(fastapi_app, demo, path="/")
    uvicorn.run(
        fastapi_app,
        host="0.0.0.0",
        port=int(os.getenv("PORT", "7860")),
    )
