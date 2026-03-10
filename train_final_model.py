# train_final_model.py
import numpy as np
import tensorflow as tf
from tensorflow.keras import layers, Model, callbacks
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_class_weight
import matplotlib.pyplot as plt
import os
import sys
import pickle
from datetime import datetime

print("🚀 STEP 4: TRAINING CNN-BiLSTM MODEL")
print("=" * 60)
print(f"Date: {datetime.now().strftime('%d-%m-%Y')}")
print("=" * 60)

# ============================================
# 1. DATA LOADER
# ============================================
class DataLoader:
    def __init__(self, data_path="dataset/LA/LA/"):
        self.data_path = data_path
        self.label_map = {'bonafide': 0, 'spoof': 1}
        
    def load_protocol(self, split='train'):
        file_names = {
            'train': 'ASVspoof2019.LA.cm.train.trn.txt',
            'dev': 'ASVspoof2019.LA.cm.dev.trl.txt',
            'eval': 'ASVspoof2019.LA.cm.eval.trl.txt'
        }
        protocol_file = os.path.join(self.data_path, f'ASVspoof2019_LA_cm_protocols/{file_names[split]}')
        import pandas as pd
        protocol = pd.read_csv(protocol_file, sep=' ', header=None,
                              names=['speaker', 'filename', 'system_id', 'unknown', 'label'])
        return protocol
    
    def get_audio_path(self, filename, split='train'):
        path = os.path.join(self.data_path, f'ASVspoof2019_LA_{split}/flac/{filename}.flac')
        return path if os.path.exists(path) else None
    
    def extract_features(self, audio_path, sr=16000, n_mfcc=40, duration=3):
        import librosa
        try:
            audio, sr = librosa.load(audio_path, sr=sr, duration=duration)
            target_len = sr * duration
            if len(audio) < target_len:
                audio = np.pad(audio, (0, target_len - len(audio)), 'constant')
            else:
                audio = audio[:target_len]
            
            mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=n_mfcc,
                                        n_fft=2048, hop_length=512)
            mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
            
            if mfcc.shape[1] < 300:
                mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
            else:
                mfcc = mfcc[:, :300]
            
            return mfcc.T
        except Exception as e:
            print(f"Error: {e}")
            return None
    
    def load_balanced_data(self, split='train', samples_per_class=1000):
        print(f"\n📦 Loading balanced data from {split}...")
        import pandas as pd
        protocol = self.load_protocol(split)
        
        real_samples = protocol[protocol['label'] == 'bonafide']
        spoof_samples = protocol[protocol['label'] == 'spoof']
        
        print(f"   Available - Real: {len(real_samples)}, Spoof: {len(spoof_samples)}")
        
        real_samples = real_samples.sample(min(samples_per_class, len(real_samples)), random_state=42)
        spoof_samples = spoof_samples.sample(min(samples_per_class, len(spoof_samples)), random_state=42)
        
        balanced = pd.concat([real_samples, spoof_samples])
        
        X, y = [], []
        from tqdm import tqdm
        for idx, row in tqdm(balanced.iterrows(), total=len(balanced)):
            audio_path = self.get_audio_path(row['filename'], split)
            if audio_path:
                features = self.extract_features(audio_path)
                if features is not None:
                    X.append(features)
                    y.append(self.label_map[row['label']])
        
        X = np.array(X)
        y = np.array(y)
        print(f"\n✅ Loaded: {X.shape}, Real: {np.sum(y==0)}, Spoof: {np.sum(y==1)}")
        return X, y

# ============================================
# 2. CNN-BiLSTM MODEL
# ============================================
def create_cnn_bilstm(input_shape=(300, 40), num_classes=2):
    inputs = layers.Input(shape=input_shape)
    
    # Reshape for CNN
    x = layers.Reshape((input_shape[0], input_shape[1], 1))(inputs)
    
    # CNN Block 1
    x = layers.Conv2D(32, (3, 3), activation='relu', padding='same')(x)
    x = layers.BatchNormalization()(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.2)(x)
    
    # CNN Block 2
    x = layers.Conv2D(64, (3, 3), activation='relu', padding='same')(x)
    x = layers.BatchNormalization()(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.2)(x)
    
    # CNN Block 3
    x = layers.Conv2D(128, (3, 3), activation='relu', padding='same')(x)
    x = layers.BatchNormalization()(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.3)(x)
    
    # Reshape for BiLSTM
    x = layers.Reshape((-1, 128))(x)
    
    # BiLSTM layers
    x = layers.Bidirectional(layers.LSTM(64, return_sequences=True))(x)
    x = layers.Bidirectional(layers.LSTM(32))(x)
    
    # Dense layers
    x = layers.Dense(64, activation='relu')(x)
    x = layers.Dropout(0.5)(x)
    x = layers.Dense(32, activation='relu')(x)
    x = layers.Dropout(0.3)(x)
    
    # Output
    if num_classes == 2:
        outputs = layers.Dense(1, activation='sigmoid')(x)
        loss = 'binary_crossentropy'
        metrics = ['accuracy', tf.keras.metrics.Precision(), tf.keras.metrics.Recall(), tf.keras.metrics.AUC()]
    else:
        outputs = layers.Dense(num_classes, activation='softmax')(x)
        loss = 'sparse_categorical_crossentropy'
        metrics = ['accuracy']
    
    model = Model(inputs=inputs, outputs=outputs)
    model.compile(optimizer=tf.keras.optimizers.Adam(0.001), loss=loss, metrics=metrics)
    
    return model

# ============================================
# 3. TRAINING FUNCTION
# ============================================
def train_model():
    print("\n1️⃣ LOADING DATA...")
    loader = DataLoader()
    X, y = loader.load_balanced_data('train', samples_per_class=1500)
    
    print("\n2️⃣ SPLITTING DATA...")
    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    print(f"   Train: {X_train.shape}, Val: {X_val.shape}")
    
    print("\n3️⃣ CALCULATING CLASS WEIGHTS...")
    class_weights = compute_class_weight('balanced', classes=np.unique(y_train), y=y_train)
    class_weight_dict = {0: class_weights[0], 1: class_weights[1]}
    print(f"   Real weight: {class_weights[0]:.2f}, Spoof weight: {class_weights[1]:.2f}")
    
    print("\n4️⃣ CREATING MODEL...")
    model = create_cnn_bilstm(input_shape=(300, 40), num_classes=2)
    model.summary()
    
    print("\n5️⃣ SETUP CALLBACKS...")
    callbacks_list = [
        callbacks.EarlyStopping(monitor='val_loss', patience=10, restore_best_weights=True),
        callbacks.ModelCheckpoint('models/trained_models/best_model.h5', monitor='val_accuracy', save_best_only=True),
        callbacks.ReduceLROnPlateau(monitor='val_loss', factor=0.5, patience=5),
        callbacks.CSVLogger('training_log.csv')
    ]
    
    print("\n6️⃣ TRAINING MODEL...")
    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=30,
        batch_size=32,
        class_weight=class_weight_dict,
        callbacks=callbacks_list,
        verbose=1
    )
    
    print("\n7️⃣ EVALUATING MODEL...")
    results = model.evaluate(X_val, y_val, verbose=0)
    print(f"\n📊 VALIDATION RESULTS:")
    print(f"   Loss: {results[0]:.4f}")
    print(f"   Accuracy: {results[1]:.4f}")
    print(f"   Precision: {results[2]:.4f}")
    print(f"   Recall: {results[3]:.4f}")
    print(f"   AUC: {results[4]:.4f}")
    
    print("\n8️⃣ SAVING MODEL...")
    model.save('models/trained_models/final_cnn_bilstm.h5')
    with open('models/trained_models/history.pkl', 'wb') as f:
        pickle.dump(history.history, f)
    
    print("\n9️⃣ PLOTTING RESULTS...")
    plt.figure(figsize=(12, 4))
    
    plt.subplot(1, 2, 1)
    plt.plot(history.history['accuracy'], label='Train')
    plt.plot(history.history['val_accuracy'], label='Validation')
    plt.title('Model Accuracy')
    plt.xlabel('Epoch')
    plt.ylabel('Accuracy')
    plt.legend()
    plt.grid(True)
    
    plt.subplot(1, 2, 2)
    plt.plot(history.history['loss'], label='Train')
    plt.plot(history.history['val_loss'], label='Validation')
    plt.title('Model Loss')
    plt.xlabel('Epoch')
    plt.ylabel('Loss')
    plt.legend()
    plt.grid(True)
    
    plt.tight_layout()
    plt.savefig('training_results.png')
    plt.show()
    
    return model, history

# ============================================
# 4. TEST PREDICTIONS
# ============================================
def test_predictions(model, loader, X_val, y_val):
    print("\n🔍 TESTING PREDICTIONS...")
    
    # Get predictions
    pred_probs = model.predict(X_val[:20], verbose=0)
    
    print("\n   First 10 Predictions:")
    print("   " + "-" * 60)
    print("   | Sample | Prediction | Actual   | Confidence | Result |")
    print("   " + "-" * 60)
    
    correct = 0
    for i in range(10):
        prob = pred_probs[i][0]
        pred_class = 1 if prob >= 0.5 else 0
        actual_class = y_val[i]
        
        actual_label = "SPOOF" if actual_class == 1 else "REAL"
        pred_label = "SPOOF" if pred_class == 1 else "REAL"
        confidence = prob if pred_class == 1 else 1 - prob
        
        if pred_class == actual_class:
            correct += 1
            mark = "✓"
        else:
            mark = "✗"
        
        print(f"   | {i:6d} | {pred_label:10s} | {actual_label:8s} | {confidence:.4f}    |  {mark}   |")
    
    print("   " + "-" * 60)
    print(f"   Accuracy on 10 samples: {correct}/10 = {correct*10}%")

# ============================================
# MAIN EXECUTION
# ============================================
if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("🚀 STARTING TRAINING...")
    print("=" * 60)
    
    # Create models directory if not exists
    os.makedirs('models/trained_models', exist_ok=True)
    
    # Train model
    model, history = train_model()
    
    print("\n" + "=" * 60)
    print("✅ TRAINING COMPLETE!")
    print("=" * 60)
    print("\n📁 FILES CREATED:")
    print("   1. models/trained_models/best_model.h5")
    print("   2. models/trained_models/final_cnn_bilstm.h5")
    print("   3. models/trained_models/history.pkl")
    print("   4. training_log.csv")
    print("   5. training_results.png")
    print("\n🎯 NEXT STEP: Test model on new audio files")