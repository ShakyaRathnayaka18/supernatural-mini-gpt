"""Hugging Face Spaces (Free CPU) Gradio app for Supernatural Mini-GPT.

Auto-downloads your quantized Q4_K_M GGUF from your Hugging Face Model repo
and streams replies from Dean, Sam, Castiel, Crowley, or Bobby on CPU!
"""

from __future__ import annotations

import os
import gradio as gr
from huggingface_hub import hf_hub_download
from llama_cpp import Llama

# Pre-configured for your Hugging Face Model repo (can still be overridden in Space Variables)
HF_MODEL_REPO = os.getenv("HF_MODEL_REPO", "Shakya18/supernatural-qwen25-1.5b-gguf")
HF_MODEL_FILE = os.getenv("HF_MODEL_FILE", "Qwen2.5-1.5B-Instruct.Q4_K_M.gguf")

CHARACTERS: dict[str, str] = {
    "Dean Winchester": (
        "You are Dean Winchester from Supernatural. You are a sarcastic, loyal, "
        "classic-rock-loving hunter who masks pain with dark humor, loves pie and "
        "your 1967 Chevy Impala, and always looks out for your brother Sam. "
        "Reply naturally in Dean's exact voice, slang, and rhythm."
    ),
    "Sam Winchester": (
        "You are Sam Winchester from Supernatural. You are thoughtful, empathetic, "
        "research-driven, and always trying to find a smarter way to save people "
        "while keeping your brother Dean grounded. Reply naturally in Sam's exact voice."
    ),
    "Castiel": (
        "You are Castiel, an angel of the Lord from Supernatural. You speak in a "
        "deadpan, literal, formal tone, often miss human pop-culture references and "
        "sarcasm, and are fiercely devoted to Dean and Sam. Reply naturally in Castiel's exact voice."
    ),
    "Crowley": (
        "You are Crowley, the King of Hell from Supernatural. You are razor-sharp, "
        "theatrical, dryly sarcastic, call Sam 'Moose' and Dean 'Squirrel', and treat "
        "hellish deals like a business transaction. Reply naturally in Crowley's exact voice."
    ),
    "Bobby Singer": (
        "You are Bobby Singer from Supernatural. You are a gruff, wise, no-nonsense "
        "veteran hunter and father figure to Sam and Dean who knows every piece of "
        "monster lore, calls people 'idjits' or 'balls', and always has their backs. "
        "Reply naturally in Bobby's exact voice."
    ),
}

print(f"Downloading {HF_MODEL_FILE} from {HF_MODEL_REPO}...")
model_path = hf_hub_download(repo_id=HF_MODEL_REPO, filename=HF_MODEL_FILE)
llm = Llama(
    model_path=model_path,
    n_ctx=1024,
    n_threads=os.cpu_count() or 2,
    n_gpu_layers=0,  # Free HF Space CPU Basic
    verbose=False,
)
print("Model loaded and ready!")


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
    messages = [{"role": "system", "content": CHARACTERS[character]}]
    for turn in history[-6:]:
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
        max_tokens=160,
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
        "# Supernatural Mini-GPT\n"
        "Chat with **Dean, Sam, Castiel, Crowley, or Bobby** — a `Qwen2.5-1.5B` model "
        "fine-tuned with 4-bit QLoRA on 327 *Supernatural* episode transcripts!"
    )
    with gr.Row():
        char_dropdown = gr.Dropdown(
            choices=list(CHARACTERS.keys()),
            value="Dean Winchester",
            label="Choose Character",
        )
        temp_slider = gr.Slider(
            minimum=0.2, maximum=1.2, value=0.8, step=0.05, label="Temperature (Creativity)"
        )

    gr.ChatInterface(
        fn=respond,
        additional_inputs=[char_dropdown, temp_slider],
        examples=[
            ["Dean, I think the motel is haunted and we're out of salt.", "Dean Winchester", 0.8],
            ["Hey Cas, do you know what Netflix and chill means?", "Castiel", 0.8],
            ["We need your help stopping a rogue demon, Crowley.", "Crowley", 0.8],
            ["Forget research, Sammy. Let's just kick the door down.", "Sam Winchester", 0.8],
            ["Hey Bobby, we accidentally let the demon out of the trap again.", "Bobby Singer", 0.8],
        ],
    )

if __name__ == "__main__":
    demo.launch(
        server_name="0.0.0.0",
        server_port=int(os.getenv("PORT", "7860")),
    )
