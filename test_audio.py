# Test audio loading
import os
import librosa
import matplotlib.pyplot as plt

print("Testing audio loading...")

# Find first audio file
audio_path = "dataset/LA/LA/ASVspoof2019_LA_train/flac/LA_T_1000137.flac"
print(f"Loading: {audio_path}")
print(f"File exists: {os.path.exists(audio_path)}")

# Try to load
try:
    audio, sr = librosa.load(audio_path, sr=16000, duration=2)
    print(f"Success! Sample rate: {sr}, Length: {len(audio)}")
    
    # Plot
    plt.figure(figsize=(10, 4))
    plt.plot(audio)
    plt.title("Audio Waveform")
    plt.xlabel("Samples")
    plt.ylabel("Amplitude")
    plt.savefig("test_waveform.png")
    print("Saved plot as test_waveform.png")
    
except Exception as e:
    print(f"Error: {e}")
