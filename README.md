# Supernatural Mini-GPT (Dean, Sam, Castiel, Crowley & Bobby)

<p align="center">
  <img src="https://i.etsystatic.com/8402610/r/il/849c94/1964111719/il_570xN.1964111719_ep0i.jpg" alt="Supernatural Mini-GPT" width="420" />
</p>

A fun, multi-character **`Qwen2.5-3B-Instruct`** model fine-tuned with **4-bit QLoRA** on **327 real *Supernatural* episode transcripts** (55,595 spoken dialogue lines across all 15 seasons), quantized to a **~1.9 GB `Q4_K_M` GGUF**, and served via **Gradio + `llama-cpp-python`** on **Google Cloud Run**.

* **Live Demo (Modal T4 GPU — ~1–2s replies):** [officials-shakya--supernatural-mini-gpt-web-app.us-east.modal.run](https://officials-shakya--supernatural-mini-gpt-web-app.us-east.modal.run)
* **Backup Demo (Google Cloud Run CPU):** [supernatural-mini-gpt-593646386735.us-central1.run.app](https://supernatural-mini-gpt-593646386735.us-central1.run.app)
* **Published v2 Model (3B, Hugging Face):** [Shakya18/supernatural-qwen25-3b-gguf](https://huggingface.co/Shakya18/supernatural-qwen25-3b-gguf)
* **v1 Baseline Model (1.5B):** [Shakya18/supernatural-qwen25-1.5b-gguf](https://huggingface.co/Shakya18/supernatural-qwen25-1.5b-gguf)

---

## Training Summary (Colab Free T4, 4-bit QLoRA via Unsloth)

* **Dataset:** 327 episodes fetched via Super-wiki MediaWiki API → 55,595 cleaned dialogue lines → **8,796 train / 3,129 val** ChatML pairs (episode-level 90/10 split, zero leakage).
* **Base Model:** `unsloth/Qwen2.5-1.5B-Instruct-bnb-4bit` (`r=16`, `lora_alpha=32`, cosine LR `2e-4`).

| Step | Training Loss | Validation Loss | Entropy | Mean Token Accuracy | Tokens Seen |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1.647 | 1.618 | 1.622 | 68.3% | 817,636 |
| 200 | 1.488 | 1.544 | 1.498 | 69.3% | 1,628,963 |
| 250 | **1.478** | **1.541** | 1.496 | **69.4%** | **2,037,611** |

---

## Project Structure

```text
supernatural-mini-gpt/
├── scripts/
│   ├── fetch_transcripts.py            # Fetches all 327 episodes via Super-wiki MediaWiki API
│   └── build_dataset.py                # Cleans dialogue -> CSV + episode-split ChatML JSONL
├── notebooks/
│   └── train_supernatural_qlora.ipynb  # Google Colab Free T4 QLoRA trainer + HF GGUF push
├── hf_space/
│   ├── app.py                          # Streaming Gradio chat UI (downloads GGUF from HF)
│   └── requirements.txt
├── hf_static_space/
│   └── index.html                      # Pure in-browser WebAssembly UI (wllama)
├── app/
│   └── chat_ui.py                      # Local Ollama / llama-cpp-python Gradio UI
├── Dockerfile                          # Production VPS / Dokploy container (port 7860)
└── docker-compose.yml                  # One-command VPS boot with persistent HF cache
```

---

## Deploy on a VPS / Dokploy (Recommended)

```bash
git clone https://github.com/ShakyaRathnayaka18/supernatural-mini-gpt.git
cd supernatural-mini-gpt
docker compose up -d --build
```
The container automatically downloads `Qwen2.5-1.5B-Instruct.Q4_K_M.gguf` once into the `hf_cache` volume and serves the Gradio UI on **port `7860`**.

---

## Rebuild Dataset Locally (Optional)

```powershell
py -3.13 scripts\fetch_transcripts.py
py -3.13 scripts\build_dataset.py
```
