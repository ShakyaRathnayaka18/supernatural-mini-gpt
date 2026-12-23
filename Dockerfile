FROM python:3.12-slim

WORKDIR /app

# Install Gradio, Hugging Face Hub, and prebuilt CPU llama-cpp-python wheel
COPY hf_space/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY hf_space/app.py ./app.py
COPY hf_space/ui.html ./ui.html
COPY hf_space/lore_rag.py ./lore_rag.py
COPY hf_space/supernatural_lore.json ./supernatural_lore.json

ENV PYTHONUNBUFFERED="1"
ENV HF_MODEL_REPO="Shakya18/supernatural-qwen25-3b-gguf"
ENV HF_MODEL_FILE="Qwen2.5-3B-Instruct.Q4_K_M.gguf"
ENV PORT="7860"

EXPOSE 7860

CMD ["python", "app.py"]
