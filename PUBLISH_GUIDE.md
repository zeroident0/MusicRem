# How to Publish MusicRem to Hugging Face Spaces (Free)

Follow these steps to host your application for free on Hugging Face Spaces.

## 1. Create a Hugging Face Account
Go to [huggingface.co](https://huggingface.co/) and sign up for a free account if you don't have one.

## 2. Create a New Space
1. Click on your profile icon (top right) and select **"New Space"**.
2. **Space Name**: Give it a name (e.g., `MusicRem`).
3. **License**: Select `apache-2.0` (or your choice).
4. **SDK**: Select **Docker**.
5. **Template**: Choose `Blank`.
6. **Space Hardware**: Keep it on the default **CPU Basic (Free - 2 vCPU, 16GB RAM)**.
7. **Visibility**: Select **Public** (required for the free tier).
8. Click **Create Space**.

## 3. Upload Your Files
You can upload files directly through the web interface or use Git.

### Option A: Web Upload (Easiest)
1. Go to the **Files and versions** tab in your new Space.
2. Click **Add file** -> **Upload files**.
3. Drag and drop all the files from your `MusicRem` folder **EXCEPT** the `venv`, `uploads`, `output`, and any `temp_...` folders.
   - **Important files to include**:
     - `app.py`
     - `processor.py`
     - `separate_wrapper.py`
     - `requirements.txt`
     - `Dockerfile`
     - `README.md`
     - `static/` (the entire folder)
     - `templates/` (the entire folder)
4. Add a commit message (e.g., "Initial deployment") and click **Commit changes to main**.

### Option B: Git Upload (For Developers)
1. **Initialize Git** and rename branch to `main`:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Initial commit"
   ```
2. **Add the Hugging Face Remote**:
   - Go to your Space on Hugging Face.
   - Click the **"Clone repository"** button (top right).
   - Copy the command that looks like: `git remote add origin https://huggingface.co/spaces/YOUR_USERNAME/YOUR_SPACE_NAME`
   - Paste and run that command in your terminal.
3. **Push to Hugging Face**:
   ```bash
   git push -u origin main --force
   ```
   *(Note: The `--force` flag is often needed the first time because Hugging Face creates default files like `README.md` that aren't in your local folder yet. This will overwrite them with your code).*

## 4. Wait for Build
Hugging Face will automatically detect the `Dockerfile` and start building your application. This may take 5-10 minutes because it needs to install `torch` and `demucs`.

## 5. Use Your App!
Once the status changes to **Running**, your app will be accessible via the "App" tab in your Space.

---

### Why Hugging Face Spaces?
- **16GB RAM**: This is the only free platform that gives you enough memory to run the `demucs` model without crashing.
- **Persistent Links**: You get a stable URL to share.
- **Automatic Updates**: Every time you update the files, the app redeploys automatically.
