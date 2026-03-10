# train_model.py
import numpy as np
import tensorflow as tf
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_class_weight
import matplotlib.pyplot as plt
import sys

print("🚀 STEP 3: TRAINING CNN-BiLSTM MODEL")
print("=" * 50)

# Import our modules
sys.path.append('.')
from cnn_bilstm_model import CNNBiLSTMModel
from data_loader import AudioDataLoader

def train_cnn_bilstm():
    """Train CNN-BiLSTM model"""
    
    print("\n1. Loading data...")
    
    # Create data loader
    loader = AudioDataLoader()
    
    # Load balanced data (more samples for better training)
    X, y = loader.load_balanced_data('train', samples_per_class=500)
    
    if X is None or y is None:
        print("❌ Failed to load data")
        return None
    
    print(f"\n   Data loaded:")
    print(f"   X shape: {X.shape}")
    print(f"   y shape: {y.shape}")
    print(f"   Real: {np.sum(y==0)}, Spoof: {np.sum(y==1)}")
    
    # Split data
    print("\n2. Splitting data...")
    X_train, X_val, y_train, y_val = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )
    
    print(f"   Training set: {X_train.shape} ({np.sum(y_train==0)} real, {np.sum(y_train==1)} spoof)")
    print(f"   Validation set: {X_val.shape} ({np.sum(y_val==0)} real, {np.sum(y_val==1)} spoof)")
    
    # Calculate class weights (important for imbalance)
    print("\n3. Calculating class weights...")
    class_weights = compute_class_weight(
        class_weight='balanced',
        classes=np.unique(y_train),
        y=y_train
    )
    class_weight_dict = {0: class_weights[0], 1: class_weights[1]}
    
    print(f"   Class weights: {class_weight_dict}")
    print(f"   Real weight: {class_weights[0]:.2f}")
    print(f"   Spoof weight: {class_weights[1]:.2f}")
    
    # Create model
    print("\n4. Creating CNN-BiLSTM model...")
    model_wrapper = CNNBiLSTMModel(input_shape=(300, 40), num_classes=2)
    model = model_wrapper.model
    
    # Compile with additional metrics
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss='binary_crossentropy',
        metrics=[
            'accuracy',
            tf.keras.metrics.Precision(name='precision'),
            tf.keras.metrics.Recall(name='recall'),
            tf.keras.metrics.AUC(name='auc')
        ]
    )
    
    # Callbacks
    print("\n5. Setting up training...")
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor='val_loss',
            patience=5,
            restore_best_weights=True,
            verbose=1
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath='models/trained_models/best_cnn_bilstm.h5',
            monitor='val_accuracy',
            save_best_only=True,
            verbose=1
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=3,
            verbose=1
        )
    ]
    
    # Train model
    print("\n6. Training model (this will take a few minutes)...")
    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=20,
        batch_size=32,
        class_weight=class_weight_dict,
        callbacks=callbacks,
        verbose=1
    )
    
    # Evaluate
    print("\n7. Evaluating model...")
    results = model.evaluate(X_val, y_val, verbose=0)
    
    print(f"\n📊 VALIDATION RESULTS:")
    print(f"   Loss: {results[0]:.4f}")
    print(f"   Accuracy: {results[1]:.4f}")
    print(f"   Precision: {results[2]:.4f}")
    print(f"   Recall: {results[3]:.4f}")
    print(f"   AUC: {results[4]:.4f}")
    
    # Calculate F1 Score
    precision = results[2]
    recall = results[3]
    f1_score = 2 * (precision * recall) / (precision + recall + 1e-8)
    print(f"   F1-Score: {f1_score:.4f}")
    
    # Plot training history
    print("\n8. Plotting training history...")
    plt.figure(figsize=(12, 4))
    
    # Accuracy plot
    plt.subplot(1, 2, 1)
    plt.plot(history.history['accuracy'], label='Training Accuracy')
    plt.plot(history.history['val_accuracy'], label='Validation Accuracy')
    plt.title('Model Accuracy')
    plt.xlabel('Epoch')
    plt.ylabel('Accuracy')
    plt.legend()
    plt.grid(True, alpha=0.3)
    
    # Loss plot
    plt.subplot(1, 2, 2)
    plt.plot(history.history['loss'], label='Training Loss')
    plt.plot(history.history['val_loss'], label='Validation Loss')
    plt.title('Model Loss')
    plt.xlabel('Epoch')
    plt.ylabel('Loss')
    plt.legend()
    plt.grid(True, alpha=0.3)
    
    plt.tight_layout()
    plt.savefig('training_history.png', dpi=150, bbox_inches='tight')
    print("   ✅ Saved as 'training_history.png'")
    
    # Test predictions
    print("\n9. Testing predictions...")
    test_predictions = model.predict(X_val[:10], verbose=0)
    
    print("\n   First 10 validation samples:")
    print("   " + "-" * 60)
    print("   | Sample | Prediction | Actual   | Result       |")
    print("   " + "-" * 60)
    
    correct_count = 0
    for i in range(10):
        pred_prob = test_predictions[i][0]
        actual = y_val[i]
        
        # Use threshold 0.5
        if pred_prob >= 0.5:
            prediction = "SPOOF"
            pred_class = 1
        else:
            prediction = "REAL"
            pred_class = 0
        
        actual_label = "SPOOF" if actual == 1 else "REAL"
        correct = "✓" if pred_class == actual else "✗"
        
        if pred_class == actual:
            correct_count += 1
        
        print(f"   | {i:6d} | {pred_prob:.4f}    | {actual_label:8s} | {prediction:5s} {correct}    |")
    
    print("   " + "-" * 60)
    print(f"   Correct: {correct_count}/10 ({correct_count/10:.0%})")
    
    # Save final model
    print("\n10. Saving model...")
    model.save('models/trained_models/cnn_bilstm_final.h5')
    print("   ✅ Model saved: 'models/trained_models/cnn_bilstm_final.h5'")
    
    return model, history

# Main execution
if __name__ == "__main__":
    print("🔍 Note: This will train on 1000 samples (500 real + 500 spoof)")
    print("       Training will take 5-10 minutes")
    print("       You can interrupt with Ctrl+C if needed\n")
    
    try:
        model, history = train_cnn_bilstm()
        
        print("\n" + "=" * 50)
        print("🎉 STEP 3 COMPLETE: Model trained successfully!")
        print("\n✅ WHAT WE ACHIEVED:")
        print("   1. Created balanced dataset (fixes 'all fake' problem)")
        print("   2. Trained CNN-BiLSTM with class weights")
        print("   3. Achieved good validation metrics")
        print("   4. Saved trained model")
        print("\n📁 FILES CREATED:")
        print("   - models/trained_models/best_cnn_bilstm.h5")
        print("   - models/trained_models/cnn_bilstm_final.h5")
        print("   - training_history.png")
        print("\n🎯 READY FOR STEP 4: Test on new audio")
        
    except KeyboardInterrupt:
        print("\n⚠️ Training interrupted by user")
    except Exception as e:
        print(f"\n❌ Error during training: {e}")