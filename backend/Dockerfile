FROM python:3.12-slim

WORKDIR /app

# Install uv for fast dependency resolution
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

# OCP runs containers as arbitrary non-root UID
# uv and transformers need writable cache dirs
ENV UV_CACHE_DIR=/tmp/uv-cache
ENV HF_HOME=/tmp/hf-cache
ENV TRANSFORMERS_CACHE=/tmp/hf-cache

# Copy dependency files first for layer caching
COPY pyproject.toml uv.lock ./

# Install dependencies
RUN uv sync --frozen --no-dev

# Copy application code
COPY llmd_playground/ llmd_playground/

EXPOSE 8000

# Run uvicorn directly from the venv (no uv at runtime, avoids cache permission issues)
CMD [".venv/bin/uvicorn", "llmd_playground.main:app", "--host", "0.0.0.0", "--port", "8000"]
