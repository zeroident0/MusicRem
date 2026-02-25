# Use a standard Python slim image
FROM python:3.10-slim-bullseye

# Set the working directory
WORKDIR /app

# Install system dependencies (ffmpeg is required for moviepy/demucs)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    libsndfile1 \
    libsox-dev \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first
COPY requirements.txt .

# Install Python dependencies
# Using --no-cache-dir saves space and reduces build time
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application code
# (.dockerignore will skip the venv and other heavy folders)
COPY . .

# Create necessary directories and set permissions
RUN mkdir -p uploads output && chmod -R 777 uploads output

# Expose the port
EXPOSE 7860

# Run the app
CMD ["gunicorn", "--bind", "0.0.0.0:7860", "--workers", "1", "--timeout", "0", "app:app"]
