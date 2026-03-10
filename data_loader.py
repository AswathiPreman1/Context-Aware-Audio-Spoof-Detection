# data_loader.py
import os
import numpy as np
import pandas as pd
import librosa
from tqdm import tqdm

print("📊 STEP 2: LOADING TRAINING DATA")
print("=" * 50)

class AudioDataLoader:
    def __init__(self, data_path="dataset/LA/LA/"):
        """
        Initialize audio data loader
        
        Args:
            data_path: Path to dataset folder
        """
        self.data_path = data_path
        
        # Label mappings
        self.label_map = {'bonafide': 0, 'spoof': 1}
        
        print(f"✅ Data Loader Initialized")
        print(f"   Path: {data_path}")
    
    def load_protocol(self, split='train'):
        """
        Load protocol file
        
        Args:
            split: 'train', 'dev', or 'eval'
        
        Returns:
            DataFrame with file information
        """
        # File name mapping
        file_names = {
            'train': 'ASVspoof2019.LA.cm.train.trn.txt',
            'dev': 'ASVspoof2019.LA.cm.dev.trl.txt',
            'eval': 'ASVspoof2019.LA.cm.eval.trl.txt'
        }
        
        if split not in file_names:
            print(f"❌ Invalid split: {split}")
            return None
        
        protocol_file = os.path.join(
            self.data_path,
            f'ASVspoof2019_LA_cm_protocols/{file_names[split]}'
        )
        
        if not os.path.exists(protocol_file):
            print(f"❌ Protocol file not found: {protocol_file}")
            return None
        
        print(f"📄 Loading {split} protocol...")
        protocol = pd.read_csv(
            protocol_file,
            sep=' ',
            header=None,
            names=['speaker', 'filename', 'system_id', 'unknown', 'label']
        )
        
        print(f"   Found {len(protocol)} samples")
        return protocol
    
    def get_audio_path(self, filename, split='train'):
        """
        Get full path to audio file
        """
        audio_path = os.path.join(
            self.data_path,
            f'ASVspoof2019_LA_{split}/flac/{filename}.flac'
        )
        
        if os.path.exists(audio_path):
            return audio_path
        
        # Try alternative
        audio_path = os.path.join(
            self.data_path,
            f'ASVspoof2019_LA_{split}/{filename}.flac'
        )
        
        return audio_path if os.path.exists(audio_path) else None
    
    def extract_features(self, audio_path, sr=16000, n_mfcc=40, duration=3):
        """
        Extract MFCC features from audio file
        """
        try:
            # Load audio
            audio, sr = librosa.load(audio_path, sr=sr, duration=duration)
            
            # Fixed length
            target_len = sr * duration
            if len(audio) < target_len:
                audio = np.pad(audio, (0, target_len - len(audio)), 'constant')
            else:
                audio = audio[:target_len]
            
            # Extract MFCC
            mfcc = librosa.feature.mfcc(
                y=audio, sr=sr, n_mfcc=n_mfcc,
                n_fft=2048, hop_length=512
            )
            
            # Normalize
            mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
            
            # Fixed time dimension (300 frames)
            if mfcc.shape[1] < 300:
                mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
            else:
                mfcc = mfcc[:, :300]
            
            return mfcc.T  # Shape: (300, 40)
            
        except Exception as e:
            print(f"❌ Error processing {audio_path}: {e}")
            return None
    
    def load_balanced_data(self, split='train', samples_per_class=1000):
        """
        Load balanced dataset (equal real and spoof samples)
        
        Args:
            split: 'train' or 'dev'
            samples_per_class: Number of samples from each class
        
        Returns:
            X: Features, y: Labels
        """
        print(f"\n📦 Loading balanced data from {split} set...")
        
        # Load protocol
        protocol = self.load_protocol(split)
        if protocol is None:
            return None, None
        
        # Separate real and spoof
        real_samples = protocol[protocol['label'] == 'bonafide']
        spoof_samples = protocol[protocol['label'] == 'spoof']
        
        print(f"   Real samples available: {len(real_samples)}")
        print(f"   Spoof samples available: {len(spoof_samples)}")
        
        # Take balanced samples
        real_samples = real_samples.sample(
            min(samples_per_class, len(real_samples)),
            random_state=42
        )
        spoof_samples = spoof_samples.sample(
            min(samples_per_class, len(spoof_samples)),
            random_state=42
        )
        
        print(f"   Selected {len(real_samples)} real samples")
        print(f"   Selected {len(spoof_samples)} spoof samples")
        
        # Combine
        balanced_protocol = pd.concat([real_samples, spoof_samples])
        
        # Load features
        X, y = [], []
        
        print(f"\n⏳ Extracting features...")
        for idx, row in tqdm(balanced_protocol.iterrows(), total=len(balanced_protocol)):
            audio_path = self.get_audio_path(row['filename'], split)
            
            if audio_path and os.path.exists(audio_path):
                features = self.extract_features(audio_path)
                
                if features is not None:
                    X.append(features)
                    y.append(self.label_map[row['label']])
        
        # Convert to numpy arrays
        X = np.array(X)
        y = np.array(y)
        
        print(f"\n✅ Data loaded successfully!")
        print(f"   Features shape: {X.shape}")
        print(f"   Labels shape: {y.shape}")
        print(f"   Real samples: {np.sum(y==0)}")
        print(f"   Spoof samples: {np.sum(y==1)}")
        
        return X, y

# Test function
def test_data_loading():
    """Test data loading"""
    print("\n🧪 Testing data loading...")
    
    try:
        # Create loader
        loader = AudioDataLoader()
        
        # Test protocol loading
        print("\n1. Testing protocol files...")
        for split in ['train', 'dev']:
            protocol = loader.load_protocol(split)
            if protocol is not None:
                real = (protocol['label'] == 'bonafide').sum()
                spoof = (protocol['label'] == 'spoof').sum()
                print(f"   {split}: {len(protocol)} samples (Real: {real}, Spoof: {spoof})")
        
        # Test balanced loading
        print("\n2. Testing balanced data loading...")
        X, y = loader.load_balanced_data('train', samples_per_class=100)
        
        if X is not None:
            print(f"\n🎉 STEP 2 COMPLETE: Data loading works!")
            print(f"\n✅ READY FOR STEP 3: Train model")
            return True
            
    except Exception as e:
        print(f"\n❌ Error: {e}")
        return False

# Run test
if __name__ == "__main__":
    success = test_data_loading()
    
    if success:
        print("\n📋 NEXT: Train CNN-BiLSTM with this data")
    else:
        print("\n❴ FIX ERRORS BEFORE PROCEEDING")