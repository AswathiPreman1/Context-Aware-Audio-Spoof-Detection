# test_my_voice.py
import tensorflow as tf
import librosa
import numpy as np
import os

model = tf.keras.models.load_model('models/trained_models/final_cnn_bilstm.h5')
print("✅ Model loaded")

# Find your latest recording
recordings_dir = 'webapp/static/uploads'
recordings = [f for f in os.listdir(recordings_dir) if f.endswith('.wav')]
if recordings:
    latest = max(recordings, key=lambda x: os.path.getctime(os.path.join(recordings_dir, x)))
    file_path = os.path.join(recordings_dir, latest)
    print(f"Testing: {latest}")
    
    audio, sr = librosa.load(file_path, sr=16000, duration=3)
    audio = audio / (np.max(np.abs(audio)) + 1e-8)
    
    mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40)
    mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
    
    if mfcc.shape[1] < 300:
        mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
    
    features = mfcc.T.reshape(1, 300, 40)
    prob = model.predict(features, verbose=0)[0][0]
    
    print(f"\n📊 Your voice spoof probability: {prob:.4f}")
    print(f"   Should be REAL if prob < 0.5")
    print(f"   Currently: {'SPOOFED' if prob >= 0.5 else 'REAL'}")