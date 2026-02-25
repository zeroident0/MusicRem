---
title: MusicRem
emoji: 🎵
colorFrom: blue
colorTo: indigo
sdk: docker
app_file: app.py
pinned: false
---

# MusicRem

A web application to remove music/background noise from videos while preserving vocals.

## How to run locally
1. Create a virtual environment: `python -m venv venv`
2. Activate it: `venv\Scripts\activate` (Windows) or `source venv/bin/activate` (Mac/Linux)
3. Install dependencies: `pip install -r requirements.txt`
4. Run the app: `python app.py`

## Features
- AI-powered vocal isolation using Demucs.
- Fast video processing.
- Simple web interface.
