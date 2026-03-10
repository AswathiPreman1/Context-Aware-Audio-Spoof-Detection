# Advanced audio test with MFCC features
import os
import librosa
import numpy as np
import matplotlib.pyplot as plt

print("Advanced Audio Test with MFCC Features")
print("=" * 50)

# Load audio
audio_path = "dataset/LA/LA/ASVspoof2019_LA_train/flac/LA_T_1000137.flac"
audio, sr = librosa.load(audio_path, sr=16000, duration=3)

print(f"1. Audio loaded:")
print(f"   - Sample rate: {sr} Hz")
print(f"   - Duration: {len(audio)/sr:.2f} seconds")
print(f"   - Samples: {len(audio)}")

# Extract MFCC features (what we'll use for spoof detection)
print(f"\n2. Extracting MFCC features...")
mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40, n_fft=2048, hop_length=512)
print(f"   MFCC shape: {mfcc.shape}")
print(f"   - {mfcc.shape[0]} MFCC coefficients")
print(f"   - {mfcc.shape[1]} time frames")

# Extract other features
print(f"\n3. Extracting other features...")
mel_spec = librosa.feature.melspectrogram(y=audio, sr=sr, n_mels=128)
chroma = librosa.feature.chroma_stft(y=audio, sr=sr)
print(f"   Mel spectrogram shape: {mel_spec.shape}")
print(f"   Chroma shape: {chroma.shape}")

# Create visualization
print(f"\n4. Creating visualization...")
fig, axes = plt.subplots(2, 2, figsize=(12, 8))

# Waveform
axes[0, 0].plot(audio)
axes[0, 0].set_title("Audio Waveform")
axes[0, 0].set_xlabel("Samples")
axes[0, 0].set_ylabel("Amplitude")
axes[0, 0].grid(True, alpha=0.3)

# MFCC
img = axes[0, 1].imshow(mfcc, aspect="auto", origin="lower", cmap="viridis")
axes[0, 1].set_title("MFCC Features (40 coefficients)")
axes[0, 1].set_xlabel("Time frames")
axes[0, 1].set_ylabel("MFCC coefficients")
plt.colorbar(img, ax=axes[0, 1])

# Mel Spectrogram (in dB)
mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
img = axes[1, 0].imshow(mel_spec_db, aspect="auto", origin="lower", cmap="magma")
axes[1, 0].set_title("Mel Spectrogram (dB)")
axes[1, 0].set_xlabel("Time frames")
axes[1, 0].set_ylabel("Mel bins")
plt.colorbar(img, ax=axes[1, 0])

# Chroma
img = axes[1, 1].imshow(chroma, aspect="auto", origin="lower", cmap="coolwarm")
axes[1, 1].set_title("Chroma Features")
axes[1, 1].set_xlabel("Time frames")
axes[1, 1].set_ylabel("Chroma bins")
plt.colorbar(img, ax=axes[1, 1])

plt.tight_layout()
plt.savefig("audio_features_test.png", dpi=150, bbox_inches="tight")
print(f"\n✅ Saved visualization as 'audio_features_test.png'")

print(f"\n" + "=" * 50)
print(f"🎉 SUCCESS! Audio feature extraction works!")
print(f"\n🎯 You've successfully:")
print(f"   1. Loaded audio file")
print(f"   2. Extracted MFCC features")
print(f"   3. Created visualizations")
print(f"\nNext: Create data loader for the dataset")
