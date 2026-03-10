# main_system.py - Complete system with decision flow
import numpy as np
import tensorflow as tf
import librosa
import cv2
import os
from datetime import datetime

print("🔐 COMPLETE AUTHENTICATION SYSTEM")
print("=" * 60)

# Load audio spoof detection model
audio_model = tf.keras.models.load_model('models/trained_models/final_cnn_bilstm.h5')
print("✅ Audio Spoof Detection Model Loaded")

def detect_audio_spoof(audio_path):
    """Step 1: Check if audio is REAL or SPOOFED"""
    try:
        # Load and preprocess audio
        audio, sr = librosa.load(audio_path, sr=16000, duration=3)
        
        # Pad/truncate
        target_len = sr * 3
        if len(audio) < target_len:
            audio = np.pad(audio, (0, target_len - len(audio)), 'constant')
        else:
            audio = audio[:target_len]
        
        # Extract MFCC
        mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40, n_fft=2048, hop_length=512)
        mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
        
        if mfcc.shape[1] < 300:
            mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
        else:
            mfcc = mfcc[:, :300]
        
        features = mfcc.T.reshape(1, 300, 40)
        
        # Predict
        prob = audio_model.predict(features, verbose=0)[0][0]
        
        if prob >= 0.5:
            return "SPOOFED", prob
        else:
            return "REAL", 1 - prob
            
    except Exception as e:
        return "ERROR", str(e)

def face_detection():
    """Step 2: Check if face is present (will implement next)"""
    print("   🔲 Face Detection - Coming Soon")
    return True

def object_detection():
    """Step 3: Check for weapons (will implement next)"""
    print("   🔲 Object Detection - Coming Soon")
    return False

def environmental_sound():
    """Step 4: Check background sounds (will implement next)"""
    print("   🔲 Environmental Sound - Coming Soon")
    return False

def send_admin_alert(audio_result, image_path=None):
    """Step 5: Alert admin if spoofed"""
    print("\n   📧 ALERT SENT TO ADMIN:")
    print(f"      - Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"      - Audio Result: {audio_result}")
    print(f"      - Image: {'Captured' if image_path else 'Not available'}")
    print(f"      - Action: Access Denied")

# ============================================
# MAIN AUTHENTICATION FLOW
# ============================================
def authenticate_user(audio_file, capture_image=True):
    """Complete authentication workflow"""
    
    print("\n" + "=" * 60)
    print("🚀 AUTHENTICATION PROCESS STARTED")
    print("=" * 60)
    
    # STEP 1: AUDIO SPOOF DETECTION
    print("\n📢 STEP 1: Audio Spoof Detection")
    print("-" * 40)
    
    result, confidence = detect_audio_spoof(audio_file)
    print(f"   Audio File: {os.path.basename(audio_file)}")
    print(f"   Result: {result}")
    print(f"   Confidence: {confidence:.4f}")
    
    # DECISION POINT 1
    if result == "SPOOFED":
        print("\n❌ ACCESS DENIED - Spoofed Voice Detected")
        
        # Capture image for evidence
        if capture_image:
            print("   📸 Capturing image for evidence...")
            # Image capture code will go here
        
        # Alert admin
        send_admin_alert(result, "evidence.jpg")
        
        return {
            "access": "DENIED",
            "reason": "SPOOFED_VOICE",
            "audio_result": result,
            "confidence": confidence
        }
    
    # STEP 2: BONAFIDE PATH - Check other modules
    print("\n✅ STEP 2: Bonafide Voice - Checking Context")
    print("-" * 40)
    
    face_present = face_detection()
    weapon_detected = object_detection()
    unsafe_environment = environmental_sound()
    
    # DECISION POINT 2
    if weapon_detected or unsafe_environment:
        print("\n⚠️ ACCESS DENIED - Security Risk Detected")
        
        if weapon_detected:
            print("   - Weapon detected in environment")
        if unsafe_environment:
            print("   - Unsafe background sounds detected")
        
        send_admin_alert("BONAFIDE_BUT_RISKY", "evidence.jpg")
        
        return {
            "access": "DENIED",
            "reason": "SECURITY_RISK",
            "weapon": weapon_detected,
            "unsafe_environment": unsafe_environment
        }
    
    # STEP 3: ACCESS GRANTED
    print("\n🎉 ACCESS GRANTED - All checks passed")
    print("   - Voice: Bonafide")
    print(f"   - Face Present: {face_present}")
    print("   - No weapons detected")
    print("   - Environment safe")
    
    return {
        "access": "GRANTED",
        "audio_result": result,
        "confidence": confidence,
        "face_present": face_present
    }

# ============================================
# TEST THE SYSTEM
# ============================================
if __name__ == "__main__":
    # Test with your audio files
    test_files = [
        'dataset/LA/LA/ASVspoof2019_LA_train/flac/LA_T_1000406.flac',  # REAL
        'dataset/LA/LA/ASVspoof2019_LA_train/flac/LA_T_1000137.flac',  # SPOOF
    ]
    
    for audio_file in test_files:
        if os.path.exists(audio_file):
            result = authenticate_user(audio_file, capture_image=False)
            print("\n📋 FINAL RESULT:")
            for key, value in result.items():
                print(f"   {key}: {value}")
            print("\n" + "=" * 60)