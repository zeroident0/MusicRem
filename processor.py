import os
import subprocess
import shutil
from pathlib import Path
from moviepy import VideoFileClip, AudioFileClip

class MusicRemover:
    def __init__(self, output_dir="output", temp_dir="temp"):
        self.output_dir = Path(output_dir)
        self.temp_dir = Path(temp_dir)
        self.output_dir.mkdir(exist_ok=True)
        self.temp_dir.mkdir(exist_ok=True)

    def extract_audio(self, video_path):
        """Extracts audio from video file."""
        video = VideoFileClip(str(video_path))
        audio_path = self.temp_dir / "extracted_audio.wav"
        video.audio.write_audiofile(str(audio_path), codec='pcm_s16le')
        video.close()
        return audio_path

    def separate_vocals(self, audio_path):
        """Uses Demucs to separate vocals from the audio."""
        print("Running Demucs separation... This might take a while.")
        # Using python -m demucs is more reliable in virtual environments
        # We also capture output to diagnose failures
        import sys
        cmd = [
            sys.executable,
            "separate_wrapper.py",
            "--two-stems", "vocals",
            "-o", str(self.temp_dir),
            str(audio_path)
        ]
        
        try:
            # Run demucs and capture output with explicit utf-8 encoding
            import sys
            env = os.environ.copy()
            env["PYTHONIOENCODING"] = "utf-8"
            
            result = subprocess.run(cmd, check=True, capture_output=True, text=True, encoding='utf-8', env=env)
            print("Demucs output:", result.stdout)
        except subprocess.CalledProcessError as e:
            print("Demucs failed with exit code", e.returncode)
            # Use e.stdout/stderr which are already decoded if text=True was used
            print("STDOUT:", e.stdout)
            print("STDERR:", e.stderr)
            raise RuntimeError(f"Demucs separation failed: {e.stderr}")
        
        # Demucs creates a folder structure like: temp/htdemucs/extracted_audio/vocals.wav
        # We need to find where it put the vocals.wav
        model_name = "htdemucs" # default
        vocals_path = self.temp_dir / model_name / "extracted_audio" / "vocals.wav"
        
        if not vocals_path.exists():
            # Sometimes it might use a different model or structure, let's look for it
            for p in self.temp_dir.glob("**/vocals.wav"):
                vocals_path = p
                break
                
        return vocals_path

    def process_video(self, input_path, progress_callback=None):
        """Main pipeline to process video or audio."""
        input_path = Path(input_path)
        if not input_path.exists():
            raise FileNotFoundError(f"File not found: {input_path}")

        print(f"Processing: {input_path.name}")
        
        is_audio = input_path.suffix.lower() == '.mp3'
        
        # Get duration for estimation
        if is_audio:
            with AudioFileClip(str(input_path)) as audio:
                duration = audio.duration
        else:
            with VideoFileClip(str(input_path)) as video:
                duration = video.duration
        
        print(f"File duration: {duration} seconds")

        if is_audio:
            # 1. Skip extraction for audio files
            audio_path = input_path
            if progress_callback:
                progress_callback(10, duration, "Preparing audio for isolation...")
        else:
            # 1. Extract audio from video
            if progress_callback:
                progress_callback(5, duration, "Extracting audio from video...")
            audio_path = self.extract_audio(input_path)
        
        if progress_callback:
            progress_callback(15, duration, "Isolating vocals (this takes a while)...")

        # 2. Separate vocals
        vocals_path = self.separate_vocals(audio_path)
        
        if not vocals_path or not vocals_path.exists():
            raise RuntimeError("Failed to extract vocals stem.")

        if is_audio:
            # 3. Finalize audio
            if progress_callback:
                progress_callback(90, duration, "Finalizing audio file...")
            
            output_path = self.output_dir / f"vocals_only_{input_path.name}"
            # Copy or move the vocals.wav to final mp3 output
            # We use moviepy to convert to mp3 for compatibility
            with AudioFileClip(str(vocals_path)) as vocal_audio:
                vocal_audio.write_audiofile(str(output_path), codec='libmp3lame', logger=None)
        else:
            # 3. Re-assemble video
            if progress_callback:
                progress_callback(85, duration, "Re-assembling video with isolated vocals...")
            
            print("Re-assembling video with isolated vocals...")
            with VideoFileClip(str(input_path)) as video:
                with AudioFileClip(str(vocals_path)) as vocal_audio:
                    final_video = video.with_audio(vocal_audio)
                    output_path = self.output_dir / f"vocals_only_{input_path.name}"
                    final_video.write_videofile(str(output_path), codec="libx264", audio_codec="aac", logger=None)
                    final_video.close()
        
        if progress_callback:
            progress_callback(100, duration, "Finalizing...")

        print(f"Successfully created: {output_path}")
        return output_path

    def cleanup(self):
        """Removes temporary files."""
        if self.temp_dir.exists():
            try:
                shutil.rmtree(self.temp_dir)
                print("Temporary files cleaned up.")
            except Exception as e:
                print(f"Cleanup error (non-fatal): {e}")

if __name__ == "__main__":
    # Test stub
    pass
