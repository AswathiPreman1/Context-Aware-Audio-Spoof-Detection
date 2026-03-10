"""
Audio Data Loader for ASVspoof 2019 Dataset - FIXED VERSION
This loads audio files and extracts features for training
"""
import os
import numpy as np
import pandas as pd
import librosa
from tqdm import tqdm
import matplotlib.pyplot as plt

class ASVspoof2019Loader:
    def __init__(self, data_path="dataset/LA/LA/"):
        """
        Initialize the ASVspoof 2019 dataset loader
        
        Args:
            data_path: Path to the LA dataset folder
        """
        self.data_path = data_path
        
        # Define label mappings
        self.label_map = {
            "bonafide": 0,  # Real voice
            "spoof": 1      # Fake/spoofed voice
        }
        
        # Spoof type mapping (from protocol files)
        self.spoof_type_map = {
            "-": "bonafide",      # Real voice
            "A01": "TTS_neural",  # Text-to-Speech (neural)
            "A02": "TTS_waveform",# Text-to-Speech (waveform)
            "A03": "VC_neural",   # Voice Conversion (neural)
            "A04": "VC_waveform", # Voice Conversion (waveform)
            "A05": "replay",      # Replay attack
            "A06": "replay"       # Replay attack
        }
        
        print(f"🎵 ASVspoof 2019 Data Loader Initialized")
        print(f"📁 Data path: {data_path}")
        
    def load_protocol(self, split="train"):
        """
        Load protocol file for a specific split
        
        Args:
            split: "train", "dev", or "eval"
        
        Returns:
            DataFrame with columns: [speaker, filename, system_id, unknown, label]
        """
        # Map split to correct filename
        file_map = {
            "train": "ASVspoof2019.LA.cm.train.trn.txt",
            "dev": "ASVspoof2019.LA.cm.dev.trl.txt",
            "eval": "ASVspoof2019.LA.cm.eval.trl.txt"
        }
        
        if split not in file_map:
            print(f"❌ Invalid split: {split}. Use 'train', 'dev', or 'eval'")
            return None
        
        protocol_file = os.path.join(
            self.data_path, 
            f"ASVspoof2019_LA_cm_protocols/{file_map[split]}"
        )
        
        if os.path.exists(protocol_file):
            print(f"📄 Loading protocol: {protocol_file}")
            protocol = pd.read_csv(
                protocol_file,
                sep=" ",
                header=None,
                names=["speaker", "filename", "system_id", "unknown", "label"]
            )
            print(f"   Found {len(protocol)} entries")
            return protocol
        else:
            print(f"❌ Protocol file not found: {protocol_file}")
            return None
    
    def get_audio_path(self, filename, split="train"):
        """
        Get full path to audio file
        
        Args:
            filename: Audio filename without extension
            split: "train", "dev", or "eval"
        
        Returns:
            Full path to audio file
        """
        audio_path = os.path.join(
            self.data_path, 
            f"ASVspoof2019_LA_{split}/flac/{filename}.flac"
        )
        
        if os.path.exists(audio_path):
            return audio_path
        else:
            # Try alternative path
            audio_path = os.path.join(
                self.data_path, 
                f"ASVspoof2019_LA_{split}/{filename}.flac"
            )
            if os.path.exists(audio_path):
                return audio_path
        
        print(f"⚠️ Audio file not found: {filename}")
        return None
    
    def extract_mfcc_features(self, audio_path, sr=16000, n_mfcc=40, duration=3):
        """
        Extract MFCC features from audio file
        
        Args:
            audio_path: Path to audio file
            sr: Sample rate
            n_mfcc: Number of MFCC coefficients
            duration: Duration in seconds (truncate/pad to this)
        
        Returns:
            MFCC features as numpy array
        """
        try:
            # Load audio file
            audio, sr = librosa.load(audio_path, sr=sr, duration=duration)
            
            # Pad or truncate to fixed duration
            target_length = sr * duration
            if len(audio) < target_length:
                # Pad with zeros
                audio = np.pad(audio, (0, target_length - len(audio)), "constant")
            else:
                # Truncate
                audio = audio[:target_length]
            
            # Extract MFCC features
            mfcc = librosa.feature.mfcc(
                y=audio,
                sr=sr,
                n_mfcc=n_mfcc,
                n_fft=2048,
                hop_length=512,
                n_mels=128
            )
            
            # Normalize features
            mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
            
            # Ensure fixed time dimension (300 frames for 3 seconds)
            if mfcc.shape[1] < 300:
                mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), "constant")
            else:
                mfcc = mfcc[:, :300]
            
            return mfcc.T  # Transpose to (time, features)
            
        except Exception as e:
            print(f"❌ Error processing {audio_path}: {e}")
            return None
    
    def load_sample_data(self, split="train", num_samples=100):
        """
        Load a small sample of data for testing
        
        Args:
            split: "train", "dev", or "eval"
            num_samples: Number of samples to load
        
        Returns:
            X: MFCC features
            y_binary: Binary labels (0=real, 1=spoof)
            y_type: Spoof type labels
        """
        print(f"\n📊 Loading {num_samples} samples from {split} set...")
        
        # Load protocol
        protocol = self.load_protocol(split)
        if protocol is None:
            return None, None, None
        
        # Take sample
        if num_samples < len(protocol):
            protocol = protocol.sample(num_samples, random_state=42)
        
        X, y_binary, y_type = [], [], []
        
        for idx, row in tqdm(protocol.iterrows(), total=len(protocol), desc="Processing"):
            # Get audio path
            audio_path = self.get_audio_path(row["filename"], split)
            
            if audio_path and os.path.exists(audio_path):
                # Extract features
                features = self.extract_mfcc_features(audio_path)
                
                if features is not None:
                    X.append(features)
                    
                    # Binary label
                    y_binary.append(self.label_map[row["label"]])
                    
                    # Spoof type
                    spoof_type = self.spoof_type_map.get(row["system_id"], "bonafide")
                    # Convert to numeric ID
                    if spoof_type == "bonafide":
                        y_type.append(0)
                    elif "TTS" in spoof_type:
                        y_type.append(1)
                    elif "VC" in spoof_type:
                        y_type.append(2)
                    else:  # replay
                        y_type.append(3)
        
        # Convert to numpy arrays
        X = np.array(X)
        y_binary = np.array(y_binary)
        y_type = np.array(y_type)
        
        print(f"\n✅ Loaded {len(X)} samples")
        print(f"   Feature shape: {X.shape}")
        print(f"   Binary labels - Real: {np.sum(y_binary==0)}, Spoof: {np.sum(y_binary==1)}")
        
        # Show type distribution if we have spoof types
        if len(np.unique(y_type)) > 1:
            print(f"   Type distribution: {np.unique(y_type, return_counts=True)}")
        
        return X, y_binary, y_type

# Test function
def test_audio_loader():
    """Test the audio loader"""
    print("🧪 Testing ASVspoof 2019 Data Loader - FIXED VERSION")
    print("=" * 50)
    
    # Initialize loader
    loader = ASVspoof2019Loader()
    
    # Test protocol loading
    print("\n1. Testing protocol loading...")
    for split in ["train", "dev", "eval"]:
        protocol = loader.load_protocol(split)
        if protocol is not None:
            print(f"   {split}: {len(protocol)} entries")
    
    # Load sample data
    print("\n2. Loading sample data...")
    X, y_binary, y_type = loader.load_sample_data("train", num_samples=20)
    
    if X is not None:
        print(f"\n✅ Data loaded successfully!")
        print(f"   X shape: {X.shape}")
        print(f"   y_binary shape: {y_binary.shape}")
        print(f"   y_type shape: {y_type.shape}")
        
        # Test one audio file
        print("\n3. Testing single audio file...")
        protocol = loader.load_protocol("train")
        if protocol is not None:
            sample_file = protocol.iloc[0]["filename"]
            audio_path = loader.get_audio_path(sample_file, "train")
            if audio_path:
                print(f"   Sample file: {sample_file}")
                print(f"   Path: {audio_path}")
                print(f"   Exists: {os.path.exists(audio_path)}")
                
                # Test feature extraction
                features = loader.extract_mfcc_features(audio_path)
                if features is not None:
                    print(f"   Features shape: {features.shape}")
    
    print("\n" + "=" * 50)
    print("🎉 Data Loader Test Complete!")
    
    return loader

if __name__ == "__main__":
    test_audio_loader()
