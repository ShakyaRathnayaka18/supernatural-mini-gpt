FROM python:3.12-slim

WORKDIR /app

# Install Gradio, Hugging Face Hub, and prebuilt CPU llama-cpp-python wheel
COPY hf_space/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY hf_space/app.py ./app.py

ENV PYTHONUNBUFFERED="1"
ENV HF_MODEL_REPO="Shakya18/supernatural-qwen25-1.5b-gguf"
ENV HF_MODEL_FILE="Qwen2.5-1.5B-Instruct.Q4_K_M.gguf"
ENV PORT="7860"

EXPOSE 7860

CMD ["python", "app.py"]
