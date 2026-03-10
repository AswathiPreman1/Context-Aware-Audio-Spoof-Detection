# models/environmental_model.py
import numpy as np
import tensorflow as tf
from tensorflow.keras import layers, models
import librosa
import os

print("🔊 CREATING ENVIRONMENTAL SOUND MODEL")
print("=" * 50)

class EnvironmentalSoundDetector:
    def __init__(self):
        self.model = self.build_model()
        self.sound_classes = {
            0: "Normal Environment",
            1: "🔫 Gunshot Detected",
            2: "😱 Screaming Detected",
            3: "💥 Glass Break Detected",
            4: "🚨 Siren Detected"
        }
        self.emergency_classes = [1, 2, 3, 4]  # Classes that trigger alerts
        
    def build_model(self):
        """Build CNN model for environmental sound classification"""
        model = models.Sequential([
            layers.Input(shape=(128, 87, 1)),  # Mel-spectrogram input
            
            layers.Conv2D(32, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.2),
            
            layers.Conv2D(64, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.MaxPooling2D((2, 2)),
            layers.Dropout(0.2),
            
            layers.Conv2D(128, (3, 3), activation='relu', padding='same'),
            layers.BatchNormalization(),
            layers.GlobalAveragePooling2D(),
            layers.Dropout(0.3),
            
            layers.Dense(64, activation='relu'),
            layers.Dropout(0.3),
            layers.Dense(5, activation='softmax')  # 5 sound classes
        ])
        
        model.compile(
            optimizer='adam',
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        
        return model
    
    def extract_features(self, audio_path, sr=22050, duration=2):
        """Extract mel-spectrogram features from audio"""
        try:
            # Load audio
            audio, sr = librosa.load(audio_path, sr=sr, duration=duration)
            
            # Pad if shorter
            if len(audio) < sr * duration:
                audio = np.pad(audio, (0, sr * duration - len(audio)), 'constant')
            
            # Extract mel-spectrogram
            mel_spec = librosa.feature.melspectrogram(
                y=audio, sr=sr, n_mels=128,
                n_fft=2048, hop_length=512
            )
            mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
            
            # Normalize
            mel_spec_db = (mel_spec_db - np.mean(mel_spec_db)) / (np.std(mel_spec_db) + 1e-8)
            
            # Ensure fixed size
            if mel_spec_db.shape[1] < 87:
                mel_spec_db = np.pad(mel_spec_db, ((0, 0), (0, 87 - mel_spec_db.shape[1])), 'constant')
            else:
                mel_spec_db = mel_spec_db[:, :87]
            
            return mel_spec_db.T.reshape(1, 128, 87, 1)
            
        except Exception as e:
            print(f"Error: {e}")
            return None
    
    def predict_sound(self, audio_path):
        """Predict environmental sound class"""
        features = self.extract_features(audio_path)
        if features is not None:
            predictions = self.model.predict(features, verbose=0)[0]
            class_id = np.argmax(predictions)
            confidence = predictions[class_id]
            
            return {
                'class_id': class_id,
                'class_name': self.sound_classes[class_id],
                'confidence': float(confidence),
                'is_emergency': class_id in self.emergency_classes
            }
        return None

# Create and save a pre-trained model (simulated)
def create_sample_model():
    detector = EnvironmentalSoundDetector()
    
    # Save model architecture and weights
    os.makedirs('models/trained_models', exist_ok=True)
    detector.model.save('models/trained_models/environmental_sound_model.h5')
    print("✅ Model saved: models/trained_models/environmental_sound_model.h5")
    
    return detector

if __name__ == "__main__":
    detector = create_sample_model()
    print("\n📊 Model Summary:")
    detector.model.summary()
    print("\n✅ Environmental Sound Detector Ready!")