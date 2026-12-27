"""One-shot Modal L4 (24 GB) Cloud Fine-Tuning Job for Model v3 (Qwen2.5-7B-Instruct QLoRA).

- Hard cost cap: timeout=2700s (45 min) on L4 ($0.80/hr) -> $0.60 absolute max (free Modal credits).
- Zero local ML downloads: runs 100% in Modal's cloud container.
- Trains on data/processed/train_v3.jsonl + val_v3.jsonl (8,636 multi-turn + RAG-grounded samples).
- Quantizes to Q4_K_M GGUF and pushes straight to Hugging Face Hub (<username>/supernatural-qwen25-7b-gguf).

Usage:
  1. Create Modal secret once (never committed to git):
       py -3.13 -m modal secret create huggingface-write HF_TOKEN=hf_YOUR_WRITE_TOKEN
  2. Run training job on Modal L4:
       py -3.13 -m modal run modal_train_v3.py
"""

import modal

image = (
    modal.Image.from_registry(
        "nvidia/cuda:12.4.1-devel-ubuntu22.04",
        add_python="3.11",
    )
    .apt_install("git", "build-essential", "cmake", "curl", "libcurl4-openssl-dev")
    .pip_install(
        "unsloth",
        "huggingface_hub",
        "sentencepiece",
        "protobuf",
        "gguf",
    )
    .add_local_file("data/processed/train_v3.jsonl", "/root/train_v3.jsonl", copy=True)
    .add_local_file("data/processed/val_v3.jsonl", "/root/val_v3.jsonl", copy=True)
)

app = modal.App("supernatural-v3-7b-trainer", image=image)


@app.function(
    gpu="A10G",
    timeout=2700,  # Hard 45-minute cap ($0.82 max on A10G; typically ~15-20 min = ~$0.30)
    secrets=[modal.Secret.from_name("huggingface-write")],
)
def train_and_push_gguf(epochs: int = 2, max_seq_len: int = 2048):
    import os
    import time
    from unsloth import FastLanguageModel, is_bfloat16_supported
    import torch
    from datasets import load_dataset
    from huggingface_hub import HfApi
    from trl import SFTConfig, SFTTrainer

    t0 = time.perf_counter()
    hf_token = os.environ.get("HF_TOKEN", "").strip()
    if not hf_token:
        raise RuntimeError("HF_TOKEN missing from Modal secret 'huggingface-write'.")

    api = HfApi(token=hf_token)
    username = api.whoami()["name"]
    repo_id = f"{username}/supernatural-qwen25-7b-gguf"
    print(f"Authenticated to Hugging Face as '{username}' -> target repo: {repo_id}", flush=True)
    print(f"GPU: {torch.cuda.get_device_name(0)} | VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB", flush=True)

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name="unsloth/Qwen2.5-7B-Instruct-bnb-4bit",
        max_seq_length=max_seq_len,
        dtype=None,
        load_in_4bit=True,
    )

    model = FastLanguageModel.get_peft_model(
        model,
        r=32,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        lora_alpha=64,
        lora_dropout=0.0,
        bias="none",
        use_gradient_checkpointing="unsloth",
        random_state=1967,
    )
    model.print_trainable_parameters()

    ds = load_dataset(
        "json",
        data_files={"train": "/root/train_v3.jsonl", "validation": "/root/val_v3.jsonl"},
    )

    def format_chat(batch):
        texts = [
            tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=False)
            for msgs in batch["messages"]
        ]
        return {"text": texts}

    ds = ds.map(format_chat, batched=True, remove_columns=["messages"])
    print(f"Dataset ready: {len(ds['train'])} train | {len(ds['validation'])} val")

    sft_cfg = SFTConfig(
        output_dir="/tmp/supernatural-v3-7b",
        dataset_text_field="text",
        max_seq_length=max_seq_len,
        packing=True,
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,
        warmup_steps=40,
        num_train_epochs=epochs,
        learning_rate=1.5e-4,
        fp16=not is_bfloat16_supported(),
        bf16=is_bfloat16_supported(),
        logging_steps=20,
        save_strategy="no",
        optim="adamw_8bit",
        weight_decay=0.01,
        lr_scheduler_type="cosine",
        seed=1967,
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=ds["train"],
        eval_dataset=ds["validation"],
        args=sft_cfg,
    )

    print("Starting Qwen2.5-7B-Instruct 4-bit QLoRA training on Modal L4...")
    train_stats = trainer.train()
    train_mins = (time.perf_counter() - t0) / 60.0
    print(f"Training complete in {train_mins:.1f} min! Final loss: {train_stats.training_loss:.4f}")

    # Quick sanity check in Dean's voice
    FastLanguageModel.for_inference(model)
    test_msgs = [
        {
            "role": "system",
            "content": (
                "You are Dean Winchester from Supernatural. Speak strictly in first-person in Dean's gritty, "
                "sarcastic voice.\n\nUse ONLY these exact hunter-journal facts: - The First Blade: Fashioned "
                "from the jawbone of a donkey by Cain, powered by the Mark of Cain, capable of killing Knights of Hell."
            ),
        },
        {"role": "user", "content": "Dean, what do you know about the First Blade?"},
    ]
    inputs = tokenizer.apply_chat_template(
        test_msgs, tokenize=True, add_generation_prompt=True, return_tensors="pt"
    ).to("cuda")
    out = model.generate(input_ids=inputs, max_new_tokens=140, temperature=0.65, top_p=0.9)
    print("\n--- SANITY CHECK (DEAN) ---")
    print(tokenizer.decode(out[0][inputs.shape[-1]:], skip_special_tokens=True))
    print("---------------------------\n")

    print(f"Exporting Q4_K_M GGUF and pushing to https://huggingface.co/{repo_id} ...")
    model.push_to_hub_gguf(
        repo_id,
        tokenizer,
        quantization_method="q4_k_m",
        token=hf_token,
    )

    total_mins = (time.perf_counter() - t0) / 60.0
    print(f"ALL DONE in {total_mins:.1f} min! Repo: https://huggingface.co/{repo_id}")
    return {"repo_id": repo_id, "minutes": round(total_mins, 1), "loss": round(train_stats.training_loss, 4)}


@app.local_entrypoint()
def main(epochs: int = 2):
    result = train_and_push_gguf.remote(epochs=epochs)
    print("Modal v3 7B result:", result)
