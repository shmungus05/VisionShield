FROM python:3.11-slim

# System dependencies for OpenCV & Pillow
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces runs containers as non-root user (UID 1000)
RUN useradd -m -u 1000 user
WORKDIR /app

# Install Python dependencies (CPU PyTorch wheels keep the image smaller and faster to build)
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r backend/requirements.txt && \
    pip install --no-cache-dir gunicorn

# Copy application code, frontend, and model weights
COPY --chown=user:user backend ./backend
COPY --chown=user:user frontend ./frontend

# Ensure uploads directory exists and is writable by UID 1000
RUN mkdir -p /app/backend/uploads && chown -R user:user /app/backend/uploads

USER user

EXPOSE 7860

CMD ["gunicorn", "--chdir", "backend", "--bind", "0.0.0.0:7860", "--workers", "1", "--threads", "4", "--timeout", "120", "app:app"]
