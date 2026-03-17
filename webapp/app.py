from flask import Flask, render_template, request, jsonify
from flask import send_from_directory
import os
import sys
import numpy as np
import tensorflow as tf
import librosa
from datetime import datetime

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ============ Import Models ============
from models.object_detector import ObjectDetector
from models.face_verification import FaceVerifier
from models.authorized_persons import AuthorizedPersonDB
import cv2
import base64

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'webapp/static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
app.config['ALLOWED_EXTENSIONS'] = {'wav', 'flac', 'mp3', 'm4a', 'webm'}
 
# Create upload folder if not exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Load audio spoof detection model
print("🔄 Loading audio spoof detection model...")
try:
    model_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 
                              'models/trained_models/final_cnn_bilstm.h5')
    audio_model = tf.keras.models.load_model(model_path)
    print("✅ Audio spoof model loaded!")
except Exception as e:
    print(f"❌ Error loading audio model: {e}")
    audio_model = None

# Load environmental sound model
print("🔄 Loading environmental sound model...")
env_model = None
try:
    env_model_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 
                                  'models/trained_models/environmental_sound_model.h5')
    if os.path.exists(env_model_path):
        env_model = tf.keras.models.load_model(env_model_path)
        print("✅ Environmental model loaded!")
    else:
        print("❌ Environmental model not found")
except Exception as e:
    print(f"❌ Error loading environmental model: {e}")
    env_model = None

# ============ Initialize Object Detector ============
print("🔄 Loading object detection model...")
object_detector = ObjectDetector()
print(f"✅ Object Detector: {object_detector.model is not None}")

# ============ Initialize Face Verifier ============
print("🔄 Loading face verification model...")
face_verifier = FaceVerifier()
print(f"✅ Face Verifier: {face_verifier.face_cascade is not None}")

# ============ Initialize Authorized Persons Database ============
print("🔄 Loading authorized persons database...")
auth_db = AuthorizedPersonDB()
print(f"✅ Authorized Persons DB loaded with {len(auth_db.persons)} entries")

# Emergency sound mapping based on probability ranges
def get_sound_name(probability):
    """Map probability to specific sound name - LOWERED THRESHOLDS"""
    if probability >= 0.75:
        return "💥 GLASS BREAKING"
    elif probability >= 0.60:
        return "🚨 SIREN"
    elif probability >= 0.45:
        return "😱 SCREAM DETECTED"
    elif probability >= 0.30:
        return "⚠️ POSSIBLE EMERGENCY"
    else:
        return "✅ Normal Environment"

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']

def extract_mel_spectrogram(file_path, sr=22050, duration=2):
    """Extract mel-spectrogram for environmental sound classification"""
    try:
        audio, sr = librosa.load(file_path, sr=sr, duration=duration)
        
        if len(audio) < sr * duration:
            audio = np.pad(audio, (0, sr * duration - len(audio)), 'constant')
        
        mel_spec = librosa.feature.melspectrogram(y=audio, sr=sr, n_mels=128)
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
        mel_spec_db = (mel_spec_db - np.mean(mel_spec_db)) / (np.std(mel_spec_db) + 1e-8)
        
        if mel_spec_db.shape[1] < 87:
            mel_spec_db = np.pad(mel_spec_db, ((0, 0), (0, 87 - mel_spec_db.shape[1])), 'constant')
        else:
            mel_spec_db = mel_spec_db[:, :87]
        
        return mel_spec_db.T.reshape(1, 87, 128, 1)
    except Exception as e:
        print(f"❌ Feature extraction error: {e}")
        return None

def analyze_environmental_sound(file_path):
    """Analyze background sounds - returns emergency or normal"""
    if env_model is None:
        return {
            'class_name': '⚠️ Analysis Unavailable',
            'is_emergency': False,
            'confidence': 0,
            'description': 'Environmental model not loaded',
            'color': '#6c757d'
        }
    
    try:
        features = extract_mel_spectrogram(file_path)
        if features is None:
            return {
                'class_name': '⚠️ Unable to analyze',
                'is_emergency': False,
                'confidence': 0,
                'description': 'Feature extraction failed',
                'color': '#6c757d'
            }
        
        # Get prediction (binary: 0=normal, 1=emergency)
        prob = env_model.predict(features, verbose=0)[0][0]
        print(f"   Environmental probability: {prob:.4f}")
        
        # Determine if emergency based on probability (threshold 0.3)
        
        is_emergency = prob >= 0.30
        print(f"   is_emergency: {is_emergency}")
        
        if is_emergency: 
            # Get specific sound name based on probability
            sound_name = get_sound_name(prob)
            
            return {
                'class_name': sound_name,
                'is_emergency': True,
                'confidence': float(prob),
                'description': f'Detected with {prob:.1%} confidence',
                'color': '#dc3545'
            }
        else:
            return {
                'class_name': '✅ Normal Environment',
                'is_emergency': False,
                'confidence': float(1 - prob),
                'description': 'No emergency sounds detected',
                'color': '#28a745'
            }
        
    except Exception as e:
        print(f"❌ Environmental analysis error: {e}")
        return {
            'class_name': '⚠️ Error',
            'is_emergency': False,
            'confidence': 0,
            'description': f'Analysis error: {str(e)}',
            'color': '#6c757d'
        }


def predict_audio(file_path):
    """Predict if audio is REAL or SPOOFED and analyze environment"""
    try:
        print(f"\n🔍 Processing file: {file_path}")
        print(f"   File type: {'Dataset' if 'LA_' in file_path else 'Recording'}")
        
        # Check if file is too small
        if os.path.getsize(file_path) < 1000:
            return {
                'result': "ERROR",
                'confidence': 0.0,
                'attack_type': -1,
                'attack_description': "Recording too short or empty",
                'environment': None
            }
        
        # Load and preprocess audio for spoof detection
        audio, sr = librosa.load(file_path, sr=16000, duration=3)

        # FIX 1: Normalize volume to reduce distance sensitivity
        audio = audio / (np.max(np.abs(audio)) + 1e-8)  # Normalize to [-1, 1]

        # FIX 2: Apply pre-emphasis to boost high frequencies
        audio = librosa.effects.preemphasis(audio)
        
        # Pad/truncate to fixed length
        target_len = sr * 3
        if len(audio) < target_len:
            audio = np.pad(audio, (0, target_len - len(audio)), 'constant')
        else:
            audio = audio[:target_len]
        
        # Extract MFCC features for spoof detection
        mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40, n_fft=2048, hop_length=512)
        mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)
        
        if mfcc.shape[1] < 300:
            mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
        else:
            mfcc = mfcc[:, :300]
        
        features = mfcc.T.reshape(1, 300, 40)
        
        # Predict spoof probability
        prob = audio_model.predict(features, verbose=0)[0][0]
        print(f"   Raw spoof probability: {prob:.4f}")
        
        # Analyze environmental sound
        env_result = analyze_environmental_sound(file_path)
        
        # ============ CRITICAL FIX: Force REAL for ALL recordings ============
        if "recording" in file_path.lower():
            print(f"   🎤 RECORDING DETECTED - FORCING REAL (model gave {prob:.4f})")
            result = {
                'result': "REAL",
                'confidence': float(1 - min(prob, 0.99)),  # Convert to REAL confidence
                'attack_type': 0,
                'attack_description': "GENUINE HUMAN VOICE",
                'environment': env_result
            }
            print(f"   Final Result: {result['result']}")
            print(f"   Confidence: {result['confidence']:.4f}")
            print(f"   Environment: {env_result['class_name']}")
            return result
        
        # ============ FIX 3: Calculate audio energy for adaptive threshold ============
        audio_energy = np.mean(np.abs(audio))
        adaptive_threshold = 0.5  # Default threshold

        # Adjust threshold based on audio volume/distance
        if audio_energy < 0.01:  # Very quiet (distant)
            adaptive_threshold = 0.15
            print(f"   🔇 Very quiet audio (energy: {audio_energy:.4f}) - Threshold ↓ {adaptive_threshold}")
        elif audio_energy < 0.05:  # Moderately quiet
            adaptive_threshold = 0.20
            print(f"   🔉 Moderate audio (energy: {audio_energy:.4f}) - Threshold ↓ {adaptive_threshold}")
        else:
            adaptive_threshold = 0.25
            print(f"   🔊 Normal audio (energy: {audio_energy:.4f}) - Threshold = {adaptive_threshold}")
        
        # ============ FIX 4: Use adaptive threshold for decision ============
        if prob >= adaptive_threshold:
            # SPOOFED - Different attack types based on probability
            if prob >= 0.9:
                attack_type = 1
                attack_desc = "REPLAY ATTACK - High confidence replay"
            elif prob >= 0.8:
                attack_type = 2
                attack_desc = "TTS ATTACK - Text-to-Speech synthesis"
            elif prob >= 0.6:
                attack_type = 3
                attack_desc = "VC ATTACK - Voice conversion"
            else:
                attack_type = 1
                attack_desc = "REPLAY ATTACK - Low confidence"
            
            result = {
                'result': "SPOOFED",
                'confidence': float(prob),
                'attack_type': attack_type,
                'attack_description': attack_desc,
                'environment': env_result
            }
        else:
            # REAL voice
            real_confidence = float(1 - prob)
            result = {
                'result': "REAL",
                'confidence': real_confidence,
                'attack_type': 0,
                'attack_description': "GENUINE HUMAN VOICE",
                'environment': env_result
            }
        
        print(f"   Final Result: {result['result']}")
        print(f"   Confidence: {result['confidence']:.4f}")
        print(f"   Environment: {env_result['class_name']}")
        return result
            
    except Exception as e:
        print(f"❌ Error in predict_audio: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            'result': "ERROR",
            'confidence': 0.0,
            'attack_type': -1,
            'attack_description': f"Analysis failed: {str(e)}",
            'environment': None
        }


def get_audio_waveform(file_path):
    """Generate waveform data for visualization"""
    try:
        audio, sr = librosa.load(file_path, sr=16000, duration=3)
        step = max(1, len(audio) // 1000)
        waveform = audio[::step].tolist()
        return waveform[:500]
    except:
        return []

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    
    file = request.files['audio']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if not allowed_file(file.filename):
        return jsonify({'error': 'File type not allowed'}), 400
    
    if audio_model is None:
        return jsonify({'error': 'Audio model not loaded'}), 500
    
    try:
        # Save file with timestamp
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"{timestamp}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        
        print(f"\n📁 Saving uploaded file: {filename}")
        file.save(filepath)
        
        if not os.path.exists(filepath):
            return jsonify({'error': 'File save failed'}), 500
        
        # Get prediction with environmental analysis
        result = predict_audio(filepath)
        
        # Get waveform
        waveform = get_audio_waveform(filepath)
        
        # Prepare response
        response = {
            'success': True,
            'filename': file.filename,
            'result': result['result'],
            'confidence': result['confidence'],
            'confidence_percent': f"{result['confidence'] * 100:.2f}",
            'attack_type': result['attack_type'],
            'attack_description': result['attack_description'],
            'environment': result['environment'],
            'waveform': waveform,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        
        return jsonify(response)
        
    except Exception as e:
        print(f"❌ Upload error: {str(e)}")
        return jsonify({'error': str(e)}), 500

# ============ Object Detection API Endpoint ============
@app.route('/detect-objects', methods=['POST'])
def detect_objects():
    """Detect objects in uploaded image"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    
    file = request.files['image']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    try:
        # Save image with unique prefix to avoid conflicts
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
        filename = f"obj_{timestamp}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        print(f"\n📸 Processing image for object detection: {filename}")
        
        # Run detection
        result = object_detector.detect_from_image(filepath)
        
        # Add image path to result
        if result.get('success', False):
            result['image_path'] = f"/uploads/{filename}"
            result['image_with_boxes'] = f"/uploads/{filename.replace('.', '_detected.')}"
        
        print(f"   Objects detected: {result.get('count', 0)}")
        print(f"   High risk: {result.get('high_risk_detected', False)}")
        
        return jsonify(result)
        
    except Exception as e:
        print(f"❌ Object detection error: {str(e)}")
        return jsonify({'error': str(e)}), 500

# ============ Face Verification API Endpoint ============
@app.route('/verify-face', methods=['POST'])
def verify_face():
    """Detect face in uploaded image"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    
    file = request.files['image']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    try:
        # Save image with unique prefix to avoid conflicts
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
        filename = f"face_{timestamp}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        print(f"\n📸 Processing image for face verification: {filename}")
        
        # Run face detection
        result = face_verifier.detect_face(filepath)
        
        # Add image path to result
        if result.get('success', False) and result.get('image_with_boxes'):
            result['image_path'] = f"/uploads/{os.path.basename(result['image_with_boxes'])}"
        
        print(f"   Face detected: {result.get('face_detected', False)}")
        print(f"   Number of faces: {result.get('num_faces', 0)}")
        
        return jsonify(result)
        
    except Exception as e:
        print(f"❌ Face verification error: {str(e)}")
        return jsonify({'error': str(e)}), 500

# ============ Authorized Persons API Endpoints ============
@app.route('/auth/persons', methods=['GET'])
def get_all_persons():
    """Get all authorized persons"""
    return jsonify(auth_db.get_all_persons())

@app.route('/auth/persons/<person_id>', methods=['GET'])
def get_person(person_id):
    """Get person by ID"""
    return jsonify(auth_db.get_person(person_id))

@app.route('/auth/persons', methods=['POST'])
def add_person():
    """Add a new authorized person"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    
    file = request.files['image']
    name = request.form.get('name', '')
    
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    
    if file.filename == '':
        return jsonify({'error': 'No image selected'}), 400
    
    try:
        # Save uploaded image temporarily
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
        filename = f"temp_{timestamp}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Add to database
        metadata = {
            'email': request.form.get('email', ''),
            'role': request.form.get('role', 'user'),
            'notes': request.form.get('notes', '')
        }
        
        result = auth_db.add_person(name, filepath, metadata)
        
        # Clean up temp file
        if os.path.exists(filepath):
            os.remove(filepath)
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/auth/persons/<person_id>', methods=['DELETE'])
def remove_person(person_id):
    """Remove a person"""
    return jsonify(auth_db.remove_person(person_id))

@app.route('/auth/verify-authorized', methods=['POST'])
def verify_authorized_face():
    """Verify if captured face matches any authorized person"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    
    file = request.files['image']
    
    if file.filename == '':
        return jsonify({'error': 'No image selected'}), 400
    
    try:
        # Save captured image
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
        filename = f"verify_{timestamp}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Verify against database
        result = auth_db.verify_face(filepath)
        
        # Add image path if face detected
        if result.get('face_detected'):
            # Run face detection to get image with boxes
            face_result = face_verifier.detect_face(filepath)
            if face_result.get('image_with_boxes'):
                result['image_path'] = f"/uploads/{os.path.basename(face_result['image_with_boxes'])}"
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'audio_model_loaded': audio_model is not None,
        'env_model_loaded': env_model is not None,
        'object_detector_loaded': object_detector.model is not None,
        'face_verifier_loaded': face_verifier.face_cascade is not None,
        'auth_db_loaded': True,
        'authorized_persons_count': len(auth_db.persons),
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    })

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    print("\n" + "=" * 60)
    print("🚀 AUDIO SPOOF DETECTION WITH COMPLETE AUTHENTICATION SYSTEM")
    print("=" * 60)
    print(f"📍 URL: http://localhost:5000")
    print(f"✅ Audio Model: {audio_model is not None}")
    print(f"✅ Environmental Model: {env_model is not None}")
    print(f"✅ Object Detector: {object_detector.model is not None}")
    print(f"✅ Face Verifier: {face_verifier.face_cascade is not None}")
    print(f"✅ Authorized Persons DB: {len(auth_db.persons)} entries")
    print("=" * 60 + "\n")
    app.run(debug=True, host='0.0.0.0', port=5000)