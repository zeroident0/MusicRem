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

    // Comparison Elements
    const previewGrid = document.getElementById('preview-grid');
    const videoOriginal = document.getElementById('video-original');
    const videoVocal = document.getElementById('video-preview');
    const originalContainer = document.querySelector('.original-container');
    const soloBtn = document.getElementById('solo-btn');
    const compareBtn = document.getElementById('compare-btn');

    let currentTaskId = null;
    let progressInterval = null;
    let statusCycleInterval = null;
    let targetProgress = 0;
    let displayProgress = 0;
    let originalVideoUrl = null;

    const statusMessages = [
        "Analyzing audio frequencies...",
        "Identifying vocal patterns...",
        "De-mixing background tracks...",
        "Polishing vocal clarity...",
        "Finalizing Halal conversion...",
        "Almost there, stay tuned..."
    ];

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

    function startStatusCycling() {
        let index = 0;
        statusCycleInterval = setInterval(() => {
            statusText.style.opacity = 0;
            setTimeout(() => {
                statusText.textContent = statusMessages[index];
                statusText.style.opacity = 1;
                index = (index + 1) % statusMessages.length;
            }, 300);
        }, 4000);
    }

    // Mode Switching
    // Mode Switching
    function setPreviewMode(mode) {
        if (mode === 'compare') {
            soloBtn.classList.remove('active');
            compareBtn.classList.add('active');
            previewGrid.classList.remove('solo-mode');
            previewGrid.classList.add('compare-mode');
            originalContainer.classList.remove('hidden');

            // Just sync current time once when switching, but don't force play
            videoOriginal.currentTime = videoVocal.currentTime;
        } else {
            compareBtn.classList.remove('active');
            soloBtn.classList.add('active');
            previewGrid.classList.remove('compare-mode');
            previewGrid.classList.add('solo-mode');
            originalContainer.classList.add('hidden');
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

        // Robust check: accept if it starts with video/ OR has a common video extension
        const videoExtensions = ['.mp4', '.mkv', '.mov', '.avi', '.webm', '.flv'];
        const isVideoExt = videoExtensions.some(ext => file.name.toLowerCase().endsWith(ext));

        if (!file.type.startsWith('video/') && !isVideoExt) {
            alert('Please select a valid video file.');
            return;
        }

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

        statusText.textContent = "Uploading video...";
        targetProgress = 15;
        displayProgress = 0;
        updateProgressBar();
        startStatusCycling();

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

    async function pollStatus() {
        if (!currentTaskId) return;

        progressInterval = setInterval(async () => {
            try {
                const response = await fetch(`/status/${currentTaskId}`);
                const data = await response.json();

                if (data.status === 'processing') {
                    // Slowly increment target progress to feel "moving"
                    if (targetProgress < 90) targetProgress += 2;
                } else if (data.status === 'completed') {
                    clearInterval(progressInterval);
                    clearInterval(statusCycleInterval);
                    targetProgress = 100;
                    setTimeout(() => showResult(data.output_file), 800);
                } else if (data.status === 'failed') {
                    clearInterval(progressInterval);
                    clearInterval(statusCycleInterval);
                    alert('Processing failed: ' + data.error);
                    resetUI();
                }
            } catch (err) {
                clearInterval(progressInterval);
                clearInterval(statusCycleInterval);
                console.error('Polling error:', err);
            }
        }, 3000);
    }

    function showResult(filename) {
        const videoUrl = `/download/${filename}`;

        switchSection(processingSection, resultSection);
        downloadLink.href = videoUrl;

        // Setup vocal preview
        videoVocal.src = videoUrl;
        videoVocal.load();

        // Reset to solo mode by default
        setPreviewMode('solo');
        setupVideoSync();
    }

    function resetUI() {
        clearInterval(progressInterval);
        clearInterval(statusCycleInterval);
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
    }

    resetBtn.addEventListener('click', resetUI);
});
