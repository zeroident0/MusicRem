import sys
import torch
import torchaudio
import soundfile as sf
import demucs.separate
from pathlib import Path

def patched_save(uri, src, sample_rate, channels_first=True, **kwargs):
    """
    Patched version of torchaudio.save that uses soundfile.
    Bypasses torchcodec and FFmpeg DLL issues on Windows.
    """
    print(f"DEBUG: Using patched_save for {uri}")
    
    # Convert to numpy
    audio_data = src.detach().cpu().numpy()
    
    # soundfile expects [time, channels]
    # torchaudio default is [channels, time]
    if channels_first and audio_data.ndim > 1:
        audio_data = audio_data.T
    
    # Bits per sample mapping
    # soundfile uses 'PCM_16', 'PCM_24', 'FLOAT', etc.
    subtype = 'PCM_16'
    bits = kwargs.get('bits_per_sample', 16)
    if bits == 24:
        subtype = 'PCM_24'
    elif bits == 32:
        subtype = 'PCM_32'
    
    if kwargs.get('encoding') == 'PCM_F':
        subtype = 'FLOAT'

    sf.write(uri, audio_data, sample_rate, subtype=subtype)

def patched_load(uri, frame_offset=0, num_frames=-1, normalize=True, channels_first=True, **kwargs):
    """
    Patched version of torchaudio.load that uses soundfile.
    """
    print(f"DEBUG: Using patched_load for {uri}")
    data, samplerate = sf.read(uri, start=frame_offset, frames=num_frames if num_frames > 0 else None, always_2d=True)
    
    tensor = torch.from_numpy(data).float()
    
    if channels_first:
        tensor = tensor.T
    
    return tensor, samplerate

# Apply patches
torchaudio.save = patched_save
torchaudio.load = patched_load

if __name__ == "__main__":
    # Call demucs main
    demucs.separate.main()
