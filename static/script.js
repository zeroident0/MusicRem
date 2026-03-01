document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    const videoInput = document.getElementById('video-input');
    const fileInfo = document.getElementById('file-info');
    const filenameDisplay = document.getElementById('filename-display');
    const uploadSection = document.querySelector('.upload-section');
    const processingSection = document.getElementById('processing-section');
    const statusText = document.getElementById('status-text');
    const progressBar = document.getElementById('progress-bar');
    const resultSection = document.getElementById('result-section');
    const downloadLink = document.getElementById('download-link');
    const resetBtn = document.getElementById('reset-btn');
    const etaContainer = document.getElementById('eta-container');
    const etaText = document.getElementById('eta-text');
    const urlInput = document.getElementById('url-input');
    const urlBtn = document.getElementById('url-btn');

    // Comparison Elements
    const previewGrid = document.getElementById('preview-grid');
    const videoOriginal = document.getElementById('video-original');
    const videoVocal = document.getElementById('video-preview');
    const originalContainer = document.querySelector('.original-container');
    const soloBtn = document.getElementById('solo-btn');
    const compareBtn = document.getElementById('compare-btn');

    let currentTaskId = null;
    let progressInterval = null;
    let targetProgress = 0;
    let displayProgress = 0;
    let originalVideoUrl = null;
    let targetCompletion = null;
    let countdownInterval = null;

    function updateProgressBar() {
        if (displayProgress < targetProgress) {
            displayProgress += (targetProgress - displayProgress) * 0.1;
            if (targetProgress - displayProgress < 0.5) displayProgress = targetProgress;
            progressBar.style.width = `${displayProgress}%`;
        }
        if (displayProgress < 100) {
            requestAnimationFrame(updateProgressBar);
        }
    }

    function switchSection(from, to) {
        from.classList.add('hidden');
        setTimeout(() => {
            to.classList.remove('hidden');
        }, 400); // Match CSS transition
    }

    // Mode Switching
    const container = document.querySelector('.container');

    function setPreviewMode(mode) {
        if (mode === 'compare') {
            soloBtn.classList.remove('active');
            compareBtn.classList.add('active');
            previewGrid.classList.remove('solo-mode');
            previewGrid.classList.add('compare-mode');
            originalContainer.classList.remove('hidden');
            container.classList.add('wide');

            // Just sync current time once when switching, but don't force play
            videoOriginal.currentTime = videoVocal.currentTime;
        } else {
            compareBtn.classList.remove('active');
            soloBtn.classList.add('active');
            previewGrid.classList.remove('compare-mode');
            previewGrid.classList.add('solo-mode');
            originalContainer.classList.add('hidden');
            container.classList.remove('wide');
            videoOriginal.pause();
        }
    }

    soloBtn.addEventListener('click', () => setPreviewMode('solo'));
    compareBtn.addEventListener('click', () => setPreviewMode('compare'));

    // Video Synchronization - Removed as requested (controls are now independent)
    function setupVideoSync() {
        // Handlers removed to keep videos independent
        videoVocal.onplay = null;
        videoVocal.onpause = null;
        videoVocal.onseeking = null;
        videoVocal.ontimeupdate = null;

        videoOriginal.onplay = null;
        videoOriginal.onpause = null;
        videoOriginal.onseeking = null;
    }

    // Drag & Drop
    dropZone.addEventListener('click', () => videoInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('active');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('active');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('active');
        if (e.dataTransfer.files.length) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    });

    videoInput.addEventListener('change', () => {
        if (videoInput.files.length) {
            handleFileSelect(videoInput.files[0]);
        }
    });

    function handleFileSelect(file) {
        console.log("File selected:", file.name, "Type:", file.type);

        // Robust check: accept if it starts with video/audio OR has common extensions
        const allowedExtensions = ['.mp4', '.mkv', '.mov', '.avi', '.webm', '.flv', '.mp3'];
        const isAllowedExt = allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
        const isAudio = file.type.startsWith('audio/') || file.name.toLowerCase().endsWith('.mp3');

        if (!file.type.startsWith('video/') && !file.type.startsWith('audio/') && !isAllowedExt) {
            alert('Please select a valid video or MP3 file.');
            return;
        }

        // Update UI text based on file type
        const typeLabel = isAudio ? 'MP3' : 'Video';
        document.querySelector('#processing-section h3').textContent = `Processing Your ${typeLabel}`;
        document.querySelector('#result-section h3').textContent = `Isolation Complete!`;
        downloadLink.textContent = `Download Vocal ${typeLabel}`;

        // Label the preview
        document.querySelector('.vocal-container .video-label').textContent = `Isolated Vocals (${typeLabel})`;
        document.querySelector('.original-container .video-label').textContent = `Original (${typeLabel})`;

        // Create URL for original video preview
        if (originalVideoUrl) URL.revokeObjectURL(originalVideoUrl);
        originalVideoUrl = URL.createObjectURL(file);
        videoOriginal.src = originalVideoUrl;
        videoOriginal.load();

        filenameDisplay.textContent = file.name;
        startIsolation(file);
    }

    // Process
    async function startIsolation(file) {
        if (!file) return;

        // Immediate switch for feedback
        switchSection(uploadSection, processingSection);

        const formData = new FormData();
        formData.append('video', file);

        const isAudio = file.name.toLowerCase().endsWith('.mp3');
        statusText.textContent = `Uploading ${isAudio ? 'audio' : 'video'}...`;
        targetProgress = 15;
        displayProgress = 0;
        updateProgressBar();

        try {
            console.log("Starting upload...");
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });
            const data = await response.json();

            if (data.task_id) {
                console.log("Upload successful, task ID:", data.task_id);
                currentTaskId = data.task_id;
                targetProgress = 30;
                pollStatus();
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (err) {
            console.error("Isolation error:", err);
            alert('Error: ' + err.message);
            resetUI();
        }
    }

    urlBtn.addEventListener('click', () => {
        const url = urlInput.value.trim();
        if (!url) {
            alert('Please paste a link first.');
            return;
        }
        startUrlIsolation(url);
    });

    async function startUrlIsolation(url) {
        switchSection(uploadSection, processingSection);
        statusText.textContent = "Requesting download...";
        targetProgress = 5;
        displayProgress = 0;
        updateProgressBar();

        try {
            const response = await fetch('/download_url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });
            const data = await response.json();

            if (data.task_id) {
                currentTaskId = data.task_id;
                pollStatus();
            } else {
                throw new Error(data.error || 'Failed to start download');
            }
        } catch (err) {
            console.error("URL processing error:", err);
            alert('Error: ' + err.message);
            resetUI();
        }
    }

    async function pollStatus() {
        if (!currentTaskId) return;

        progressInterval = setInterval(async () => {
            try {
                const response = await fetch(`/status/${currentTaskId}`);
                const data = await response.json();

                if (data.status === 'processing') {
                    // Use real progress from backend
                    if (data.progress !== undefined) {
                        targetProgress = data.progress;
                    }

                    // Display real-time status from backend
                    if (data.current_phase) {
                        statusText.textContent = data.current_phase;
                    }

                    // Sync completion timestamp from backend
                    if (data.estimated_completion !== undefined) {
                        targetCompletion = data.estimated_completion;
                        updateETADisplay();

                        // Start local countdown if not already running
                        if (!countdownInterval) {
                            startCountdown();
                        }
                    }
                } else if (data.status === 'completed') {
                    clearInterval(progressInterval);
                    clearInterval(countdownInterval);
                    countdownInterval = null;
                    targetProgress = 100;
                    setTimeout(() => showResult(data.output_file, data.original_file), 800);
                } else if (data.status === 'failed') {
                    clearInterval(progressInterval);
                    clearInterval(countdownInterval);
                    countdownInterval = null;
                    alert('Processing failed: ' + data.error);
                    resetUI();
                }
            } catch (err) {
                clearInterval(progressInterval);
                countdownInterval = null;
                console.error('Polling error:', err);
            }
        }, 3000);
    }

    function startCountdown() {
        if (countdownInterval) clearInterval(countdownInterval);
        countdownInterval = setInterval(() => {
            updateETADisplay();
        }, 1000);
    }

    function updateETADisplay() {
        if (!targetCompletion) {
            etaText.textContent = "Calculating...";
            return;
        }

        const now = Date.now() / 1000;
        const diff = Math.max(0, Math.ceil(targetCompletion - now));

        if (diff <= 0) {
            etaText.textContent = "Almost done...";
            return;
        }

        etaContainer.classList.remove('hidden');
        if (diff > 60) {
            const m = Math.floor(diff / 60);
            const s = diff % 60;
            etaText.textContent = `${m}m ${s}s`;
        } else {
            etaText.textContent = `${diff}s`;
        }
    }

    function showResult(filename, originalFilename) {
        const videoUrl = `/download/${filename}`;

        switchSection(processingSection, resultSection);
        downloadLink.href = videoUrl;

        // If this was a URL download, we need to set the original source
        if (originalFilename && !originalVideoUrl) {
            videoOriginal.src = `/uploads/${originalFilename}`;
            videoOriginal.load();
        }

        // Setup vocal preview
        videoVocal.src = videoUrl;
        videoVocal.load();

        // Reset to solo mode by default
        setPreviewMode('solo');
        setupVideoSync();
    }

    function resetUI() {
        clearInterval(progressInterval);
        currentTaskId = null;

        // Reset videos
        videoVocal.pause();
        videoVocal.src = "";
        videoVocal.load();

        videoOriginal.pause();
        videoOriginal.src = "";
        videoOriginal.load();

        if (originalVideoUrl) {
            URL.revokeObjectURL(originalVideoUrl);
            originalVideoUrl = null;
        }

        resultSection.classList.add('hidden');
        processingSection.classList.add('hidden');
        setTimeout(() => {
            uploadSection.classList.remove('hidden');
            fileInfo.classList.add('hidden');
        }, 400);

        videoInput.value = '';
        targetProgress = 0;
        displayProgress = 0;
        progressBar.style.width = '0%';
        targetCompletion = null;
        clearInterval(countdownInterval);
        countdownInterval = null;
        etaContainer.classList.add('hidden');
        etaText.textContent = "Calculating...";
    }

    resetBtn.addEventListener('click', resetUI);
});
