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
            # Run demucs and capture output
            result = subprocess.run(cmd, check=True, capture_output=True, text=True)
            print("Demucs output:", result.stdout)
        except subprocess.CalledProcessError as e:
            print("Demucs failed with exit code", e.returncode)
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

    def process_video(self, video_path, progress_callback=None):
        """Main pipeline to process video."""
        video_path = Path(video_path)
        if not video_path.exists():
            raise FileNotFoundError(f"Video file not found: {video_path}")

        print(f"Processing: {video_path.name}")
        
        # Get video duration for estimation
        with VideoFileClip(str(video_path)) as video:
            duration = video.duration
            print(f"Video duration: {duration} seconds")

        if progress_callback:
            progress_callback(5, duration, "Extracting audio from video...")

        # 1. Extract audio
        audio_path = self.extract_audio(video_path)
        
        if progress_callback:
            progress_callback(15, duration, "Isolating vocals (this takes a while)...")

        # 2. Separate vocals
        vocals_path = self.separate_vocals(audio_path)
        
        if not vocals_path or not vocals_path.exists():
            raise RuntimeError("Failed to extract vocals stem.")

        if progress_callback:
            progress_callback(85, duration, "Re-assembling video with isolated vocals...")

        # 3. Re-assemble video
        print("Re-assembling video with isolated vocals...")
        with VideoFileClip(str(video_path)) as video:
            with AudioFileClip(str(vocals_path)) as vocal_audio:
                # Set the audio of the video to the isolated vocals
                final_video = video.with_audio(vocal_audio)
                
                output_path = self.output_dir / f"vocals_only_{video_path.name}"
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
