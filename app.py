import os
import uuid
import threading
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_cors import CORS
from processor import MusicRemover
from werkzeug.utils import secure_filename
import subprocess

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'output'
ALLOWED_EXTENSIONS = {'mp4', 'avi', 'mov', 'mkv', 'webm', 'mp3'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

# Status tracking
tasks = {}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def background_processing(task_id, input_path):
    try:
        import time
        start_time = time.time()
        tasks[task_id]['status'] = 'processing'
        tasks[task_id]['progress'] = 0
        tasks[task_id]['start_time'] = start_time
        
        def progress_callback(progress, duration, status_msg=None):
            tasks[task_id]['progress'] = progress
            if status_msg:
                tasks[task_id]['current_phase'] = status_msg
            # Heuristic: Processing takes roughly 4x duration on CPU
            estimated_total = duration * 4
            tasks[task_id]['estimated_completion'] = start_time + estimated_total

        remover = MusicRemover(output_dir=OUTPUT_FOLDER, temp_dir=f'temp_{task_id}')
        output_path = remover.process_video(input_path, progress_callback=progress_callback)
        tasks[task_id]['status'] = 'completed'
        tasks[task_id]['progress'] = 100
        tasks[task_id]['output_file'] = os.path.basename(output_path)
        tasks[task_id]['original_file'] = os.path.basename(input_path)
    except Exception as e:
        tasks[task_id]['status'] = 'failed'
        tasks[task_id]['error'] = str(e)
    finally:
        # Cleanup temp dir if it exists
        if 'remover' in locals():
            remover.cleanup()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'video' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['video']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if file and allowed_file(file.filename):
        original_filename = secure_filename(file.filename)
        # Truncate long filenames to avoid path length limits
        name, ext = os.path.splitext(original_filename)
        if len(name) > 50:
            name = name[:50]
        filename = f"{name}{ext}"
        
        task_id = str(uuid.uuid4())
        input_path = os.path.join(app.config['UPLOAD_FOLDER'], f"{task_id}_{filename}")
        file.save(input_path)
        
        tasks[task_id] = {
            'status': 'queued',
            'filename': filename,
            'task_id': task_id
        }
        
        thread = threading.Thread(target=background_processing, args=(task_id, input_path))
        thread.start()
        
        return jsonify({'task_id': task_id})
    
    return jsonify({'error': 'File type not allowed'}), 400

@app.route('/download_url', methods=['POST'])
def download_url():
    data = request.json
    url = data.get('url')
    if not url:
        return jsonify({'error': 'No URL provided'}), 400
    
    task_id = str(uuid.uuid4())
    # We'll use a specific template for yt-dlp to ensure we get a compatible filename
    # and save it to the upload folder.
    output_template = os.path.join(app.config['UPLOAD_FOLDER'], f"{task_id}_%(title)s.%(ext)s")
    
    tasks[task_id] = {
        'status': 'downloading',
        'filename': 'URL content',
        'task_id': task_id,
        'current_phase': 'Downloading from URL...'
    }

    def download_and_process(task_id, url, output_template):
        try:
            # Run yt-dlp to download the video with explicit utf-8 encoding
            import sys
            env = os.environ.copy()
            env["PYTHONIOENCODING"] = "utf-8"
            
            cmd = [
                'yt-dlp',
                '-o', output_template,
                '--no-playlist',
                '--restrict-filenames', # This helps avoid many encoding issues in filesystems
                '--merge-output-format', 'mp4',
                '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                url
            ]
            
            result = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', env=env)
            if result.returncode != 0:
                raise RuntimeError(f"yt-dlp failed: {result.stderr}")
            
            # Find the downloaded file (yt-dlp might have changed the extension or name slightly)
            # We look for files starting with task_id in the upload folder
            downloaded_files = [f for f in os.listdir(app.config['UPLOAD_FOLDER']) if f.startswith(task_id)]
            if not downloaded_files:
                raise RuntimeError("Downloaded file not found")
            
            input_path = os.path.join(app.config['UPLOAD_FOLDER'], downloaded_files[0])
            tasks[task_id]['filename'] = downloaded_files[0]
            
            background_processing(task_id, input_path)
            
        except Exception as e:
            tasks[task_id]['status'] = 'failed'
            tasks[task_id]['error'] = str(e)

    thread = threading.Thread(target=download_and_process, args=(task_id, url, output_template))
    thread.start()
    
    return jsonify({'task_id': task_id})

@app.route('/status/<task_id>')
def get_status(task_id):
    if task_id not in tasks:
        return jsonify({'error': 'Task not found'}), 404
    return jsonify(tasks[task_id])

@app.route('/download/<filename>')
def download_file(filename):
    return send_from_directory(app.config['OUTPUT_FOLDER'], filename)

@app.route('/uploads/<filename>')
def serve_upload(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
