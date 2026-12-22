"""Local Gradio chat UI for Supernatural Mini-GPT (Dean, Sam, Castiel, Crowley).

Supports two local backends on your RTX 3050:
  1. Ollama (default): run `ollama create supernatural-bot -f Modelfile` first.
  2. llama-cpp-python: set GGUF_PATH=models/supernatural-q4_k_m.gguf
"""

from __future__ import annotations

import os
import json
import urllib.request
import gradio as gr

CHARACTERS: dict[str, dict[str, str]] = {
    "Dean Winchester": {
        "system": (
            "You are Dean Winchester from Supernatural. You are a sarcastic, loyal, "
            "classic-rock-loving hunter who masks pain with dark humor, loves pie and "
            "your 1967 Chevy Impala, and always looks out for your brother Sam. "
            "Reply naturally in Dean's exact voice, slang, and rhythm."
        ),
        "starter": "Sam: Dean, we've got a weird case in Ohio. Three people vanished in a locked diner.",
    },
    "Sam Winchester": {
        "system": (
            "You are Sam Winchester from Supernatural. You are thoughtful, empathetic, "
            "research-driven, and always trying to find a smarter way to save people "
            "while keeping your brother Dean grounded. Reply naturally in Sam's exact voice."
        ),
        "starter": "Dean: Forget the lore, Sammy. We kick in the door, shoot first, ask questions never.",
    },
    "Castiel": {
        "system": (
            "You are Castiel, an angel of the Lord from Supernatural. You speak in a "
            "deadpan, literal, formal tone, often miss human pop-culture references and "
            "sarcasm, and are fiercely devoted to Dean and Sam. Reply naturally in Castiel's exact voice."
        ),
        "starter": "Dean: Hey Cas, why are you standing in my motel room at 3 AM staring at the toaster?",
    },
    "Crowley": {
        "system": (
            "You are Crowley, the King of Hell from Supernatural. You are razor-sharp, "
            "theatrical, dryly sarcastic, call Sam 'Moose' and Dean 'Squirrel', and treat "
            "hellish deals like a business transaction. Reply naturally in Crowley's exact voice."
        ),
        "starter": "Sam: We need a favor from Hell, Crowley. And no double-crossing this time.",
    },
    "Bobby Singer": {
        "system": (
            "You are Bobby Singer from Supernatural. You are a gruff, wise, no-nonsense "
            "veteran hunter and father figure to Sam and Dean who knows every piece of "
            "monster lore, calls people 'idjits' or 'balls', and always has their backs. "
            "Reply naturally in Bobby's exact voice."
        ),
        "starter": "Dean: Hey Bobby, we might have accidentally broken the devil's trap... again.",
    },
}

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/chat")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "supernatural-bot")
GGUF_PATH = os.getenv("GGUF_PATH", "")

_llama_model = None


def get_llama_model():
    global _llama_model
    if _llama_model is None:
        from llama_cpp import Llama

        _llama_model = Llama(
            model_path=GGUF_PATH,
            n_ctx=1024,
            n_gpu_layers=-1,  # Offload all layers to RTX 3050
            verbose=False,
        )
    return _llama_model


def call_backend(messages: list[dict[str, str]], temperature: float) -> str:
    if GGUF_PATH and os.path.exists(GGUF_PATH):
        llm = get_llama_model()
        resp = llm.create_chat_completion(
            messages=messages,
            temperature=temperature,
            top_p=0.9,
            max_tokens=160,
        )
        return resp["choices"][0]["message"]["content"].strip()

    payload = json.dumps(
        {
            "model": OLLAMA_MODEL,
            "messages": messages,
            "stream": False,
            "options": {"temperature": temperature, "top_p": 0.9, "num_predict": 160},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        OLLAMA_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data["message"]["content"].strip()
    except Exception as exc:
        return (
            f"[Backend error: {exc}]\n\n"
            "Make sure Ollama is running (`ollama create supernatural-bot -f Modelfile`) "
            "or set `GGUF_PATH=models/your_model.gguf`."
        )


def respond(message: str, history: list[dict], character: str, temperature: float):
    messages = [{"role": "system", "content": CHARACTERS[character]["system"]}]
    for turn in history[-6:]:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": message})

    reply = call_backend(messages, temperature=temperature)
    return reply


with gr.Blocks(title="Supernatural Mini-GPT") as demo:
    gr.Markdown(
        "# Supernatural Mini-GPT\n"
        "Chat with **Dean, Sam, Castiel, Crowley, or Bobby** — powered by your fine-tuned `Qwen2.5-1.5B`!"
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
        type="messages",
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
    demo.launch(server_name="127.0.0.1", server_port=7860)
