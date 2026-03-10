# cnn_bilstm_model.py
import tensorflow as tf
from tensorflow.keras import layers, Model
import numpy as np

print("🤖 STEP 1: CREATING CNN-BiLSTM MODEL")
print("=" * 50)

class CNNBiLSTMModel:
    def __init__(self, input_shape=(300, 40), num_classes=2):
        """
        Initialize CNN-BiLSTM model for audio spoof detection
        
        Args:
            input_shape: Shape of input features (time_steps, features)
            num_classes: Number of output classes (2 for binary)
        """
        self.input_shape = input_shape
        self.num_classes = num_classes
        self.model = self.build_model()
        
        print(f"✅ CNN-BiLSTM Model Created")
        print(f"   Input shape: {input_shape}")
        print(f"   Output classes: {num_classes}")
    
    def build_model(self):
        """
        Build CNN-BiLSTM architecture
        """
        print("\nBuilding model architecture...")
        
        # Input layer
        inputs = layers.Input(shape=self.input_shape)
        
        # Reshape for CNN (add channel dimension)
        x = layers.Reshape((self.input_shape[0], self.input_shape[1], 1))(inputs)
        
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
        
        # BiLSTM Block 1
        x = layers.Bidirectional(layers.LSTM(64, return_sequences=True))(x)
        
        # BiLSTM Block 2
        x = layers.Bidirectional(layers.LSTM(32))(x)
        
        # Dense layers
        x = layers.Dense(64, activation='relu')(x)
        x = layers.Dropout(0.5)(x)
        x = layers.Dense(32, activation='relu')(x)
        x = layers.Dropout(0.3)(x)
        
        # Output layer
        if self.num_classes == 2:
            outputs = layers.Dense(1, activation='sigmoid')(x)
        else:
            outputs = layers.Dense(self.num_classes, activation='softmax')(x)
        
        # Create model
        model = Model(inputs=inputs, outputs=outputs)
        
        return model
    
    def compile_model(self, learning_rate=0.001):
        """Compile the model"""
        if self.num_classes == 2:
            loss = 'binary_crossentropy'
        else:
            loss = 'sparse_categorical_crossentropy'
        
        self.model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
            loss=loss,
            metrics=['accuracy']
        )
        
        print("✅ Model compiled successfully")
    
    def summary(self):
        """Print model summary"""
        print("\n📋 MODEL SUMMARY:")
        print("-" * 50)
        self.model.summary()
        print("-" * 50)

# Test function
def test_model_creation():
    """Test if model can be created"""
    print("\n🧪 Testing model creation...")
    
    try:
        # Create model
        model = CNNBiLSTMModel(input_shape=(300, 40), num_classes=2)
        
        # Compile
        model.compile_model()
        
        # Show summary
        model.summary()
        
        print("\n🎉 STEP 1 COMPLETE: Model created successfully!")
        return True
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        return False

# Run test if this file is executed directly
if __name__ == "__main__":
    success = test_model_creation()
    
    if success:
        print("\n✅ READY FOR STEP 2: Load training data")
    else:
        print("\n❴ FIX ERRORS BEFORE PROCEEDING")
