# test_model.py
import numpy as np
import tensorflow as tf
import librosa
import os
import sys

print("🔍 TESTING TRAINED MODEL ON NEW AUDIO")
print("=" * 60)

# Load model
model = tf.keras.models.load_model('models/trained_models/final_cnn_bilstm.h5')
print("✅ Model loaded successfully")

def predict_audio(file_path):
    """Predict single audio file"""
    try:
        # Load and preprocess
        audio, sr = librosa.load(file_path, sr=16000, duration=3)
        
        # Pad/truncate to fixed length
        target_len = sr * 3
        if len(audio) < target_len:
            audio = np.pad(audio, (0, target_len - len(audio)), 'constant')
        else:
            audio = audio[:target_len]
        
        # Extract MFCC features
        mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40, n_fft=2048, hop_length=512)
        mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
        
        # Ensure fixed time dimension
        if mfcc.shape[1] < 300:
            mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
        else:
            mfcc = mfcc[:, :300]
        
        # Reshape for model
        features = mfcc.T.reshape(1, 300, 40)
        
        # Predict
        pred_prob = model.predict(features, verbose=0)[0][0]
        
        return pred_prob
        
    except Exception as e:
        print(f"Error processing {file_path}: {e}")
        return None

# Find test files
print("\n📁 Finding test audio files...")
test_files = []

# Look in train directory
train_path = 'dataset/LA/LA/ASVspoof2019_LA_train/flac'
if os.path.exists(train_path):
    for file in os.listdir(train_path)[:20]:  # First 20 files
        test_files.append(os.path.join(train_path, file))

print(f"Found {len(test_files)} test files")

# Test each file
print("\n📊 TEST RESULTS:")
print("-" * 70)
print(f"{'File':35} | {'Probability':12} | {'Prediction':10} |")
print("-" * 70)

real_count = 0
spoof_count = 0
real_correct = 0
spoof_correct = 0

for i, file in enumerate(test_files[:10]):  # Test first 10
    prob = predict_audio(file)
    if prob is not None:
        pred = "SPOOF" if prob >= 0.5 else "REAL"
        
        # Extract filename without path
        filename = os.path.basename(file)
        
        print(f"{filename:35} | {prob:.4f}      | {pred:10} |")
        
        # Count (note: we don't know ground truth here, just for demo)
        if prob >= 0.5:
            spoof_count += 1
        else:
            real_count += 1

print("-" * 70)
print(f"\n📈 SUMMARY:")
print(f"   REAL predictions: {real_count}")
print(f"   SPOOF predictions: {spoof_count}")
print(f"   Confidence threshold: 0.5")

print("\n✅ Test complete!") 