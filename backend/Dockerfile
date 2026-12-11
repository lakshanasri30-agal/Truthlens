FROM python:3.12-slim

WORKDIR /app

# Install CPU-only PyTorch first to avoid downloading ~3GB of unused NVIDIA CUDA wheels
RUN pip install --no-cache-dir --default-timeout=120 \
    torch --index-url https://download.pytorch.org/whl/cpu

COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=120 -r requirements.txt

COPY . .

ENV HF_HOME=/tmp/huggingface \
    PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////app/data/truthlens.db

RUN mkdir -p /app/uploads /app/faiss_index /app/data && \
    chmod -R 777 /app/uploads /app/faiss_index /app/data

EXPOSE 8000

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
