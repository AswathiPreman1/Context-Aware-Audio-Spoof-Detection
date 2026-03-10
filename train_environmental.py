# train_environmental.py
import os
import numpy as np
import pandas as pd
import librosa
import tensorflow as tf
from tensorflow.keras import layers, models
from sklearn.model_selection import train_test_split
from tqdm import tqdm

print("🔊 TRAINING EMERGENCY SOUND DETECTOR")
print("=" * 50)

# Emergency sounds with their target numbers from ESC-50
EMERGENCY_TARGETS = [42, 39, 23, 41, 48]  # siren, glass, crying (scream), chainsaw, fireworks
EMERGENCY_NAMES = {
    42: "🚨 SIREN",
    39: "💥 GLASS BREAKING", 
    23: "😱 SCREAM (crying baby)",
    41: "🔫 CHAINSAW",
    48: "💥 FIREWORKS"
}
print(f"🎯 Detecting targets: {EMERGENCY_TARGETS}")
for target, name in EMERGENCY_NAMES.items():
    print(f"   {target}: {name}")

# Load ESC-50 metadata
metadata = pd.read_csv('dataset/ESC-50-master/meta/esc50.csv')
print(f"\n📊 Total samples: {len(metadata)}")

X, y = [], []
emergency_counts = {t: 0 for t in EMERGENCY_TARGETS}

for idx, row in tqdm(metadata.iterrows(), total=len(metadata)):
    try:
        # Load audio
        file_path = f"dataset/ESC-50-master/audio/{row['filename']}"
        audio, sr = librosa.load(file_path, sr=22050, duration=2)
        
        # Pad if needed
        if len(audio) < sr * 2:
            audio = np.pad(audio, (0, sr * 2 - len(audio)), 'constant')
        
        # Extract mel-spectrogram
        mel_spec = librosa.feature.melspectrogram(y=audio, sr=sr, n_mels=128)
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
        mel_spec_db = (mel_spec_db - np.mean(mel_spec_db)) / (np.std(mel_spec_db) + 1e-8)
        
        # Ensure fixed size
        if mel_spec_db.shape[1] < 87:
            mel_spec_db = np.pad(mel_spec_db, ((0, 0), (0, 87 - mel_spec_db.shape[1])), 'constant')
        else:
            mel_spec_db = mel_spec_db[:, :87]
        
        X.append(mel_spec_db.T)
        
        # Label: 1 for emergency, 0 for normal
        if row['target'] in EMERGENCY_TARGETS:
            label = 1
            emergency_counts[row['target']] += 1
        else:
            label = 0
        
        y.append(label)
        
    except Exception as e:
        print(f"Error: {e}")

X = np.array(X).reshape(-1, 87, 128, 1)
y = np.array(y)

emergency_count = np.sum(y==1)
normal_count = np.sum(y==0)

print(f"\n✅ Loaded {len(X)} samples")
print(f"   Emergency sounds total: {emergency_count}")
for target, count in emergency_counts.items():
    if count > 0:
        print(f"     {EMERGENCY_NAMES[target]}: {count} samples")
print(f"   Normal sounds: {normal_count}")

# Split data
X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

# Build model
model = models.Sequential([
    layers.Input(shape=(87, 128, 1)),
    layers.Conv2D(32, (3, 3), activation='relu', padding='same'),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(64, (3, 3), activation='relu', padding='same'),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(128, (3, 3), activation='relu', padding='same'),
    layers.GlobalAveragePooling2D(),
    layers.Dense(64, activation='relu'),
    layers.Dropout(0.5),
    layers.Dense(1, activation='sigmoid')
])

model.compile(optimizer='adam', loss='binary_crossentropy', metrics=['accuracy'])

print("\n📋 Model Summary:")
model.summary()

# Calculate class weights to handle imbalance
total = emergency_count + normal_count
weight_for_emergency = (1 / emergency_count) * (total / 2.0) if emergency_count > 0 else 1
weight_for_normal = (1 / normal_count) * (total / 2.0) if normal_count > 0 else 1
class_weight = {0: weight_for_normal, 1: weight_for_emergency}
print(f"\n⚖️ Class weights: Emergency={weight_for_emergency:.2f}, Normal={weight_for_normal:.2f}")

# Train
print("\n🚀 Training...")
history = model.fit(
    X_train, y_train,
    validation_data=(X_val, y_val),
    epochs=30,
    batch_size=32,
    class_weight=class_weight,
    verbose=1
)

# Save
model.save('models/trained_models/environmental_sound_model.h5')
print("\n✅ Model saved to models/trained_models/environmental_sound_model.h5")

# Test on sample files
print("\n🔍 Testing on sample files:")
test_files = [
    ('dataset/ESC-50-master/audio/1-31482-A-42.wav', 'Siren'),
    ('dataset/ESC-50-master/audio/1-20133-A-39.wav', 'Glass Breaking'),
    ('dataset/ESC-50-master/audio/1-4398-A-25.wav', 'Crying Baby (Scream)')
]

for file_path, name in test_files:
    if os.path.exists(file_path):
        # Find index in dataset
        filename = os.path.basename(file_path)
        idx = metadata[metadata['filename'] == filename].index[0]
        features = X[idx].reshape(1, 87, 128, 1)
        prob = model.predict(features, verbose=0)[0][0]
        print(f"   {name}: probability = {prob:.4f} -> {'EMERGENCY' if prob >= 0.5 else 'NORMAL'}")