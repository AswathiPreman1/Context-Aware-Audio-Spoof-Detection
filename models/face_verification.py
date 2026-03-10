# models/face_verification.py
import cv2
import numpy as np
import os

class FaceVerifier:
    def __init__(self):
        """Initialize face detector using OpenCV"""
        self.face_cascade = None
        self.load_face_detector()
        
    def load_face_detector(self):
        """Load OpenCV's pre-trained face detector"""
        try:
            # Try multiple possible paths for the cascade file
            cascade_paths = [
                cv2.data.haarcascades + 'haarcascade_frontalface_default.xml',
                'haarcascade_frontalface_default.xml',
                os.path.join(os.path.dirname(cv2.__file__), 'data', 'haarcascade_frontalface_default.xml')
            ]
            
            for path in cascade_paths:
                if os.path.exists(path):
                    self.face_cascade = cv2.CascadeClassifier(path)
                    print(f"✅ Face detector loaded from {path}")
                    return True
            
            print("❌ Could not find face cascade file")
            return False
            
        except Exception as e:
            print(f"❌ Error loading face detector: {e}")
            return False
    
    def detect_face(self, image_path):
        """
        Detect face in an image
        
        Args:
            image_path: Path to image file
            
        Returns:
            Dictionary with face detection results
        """
        if self.face_cascade is None:
            return {
                'success': False,
                'error': 'Face detector not loaded',
                'face_detected': False
            }
        
        try:
            # Read image
            img = cv2.imread(image_path)
            if img is None:
                return {
                    'success': False,
                    'error': 'Could not read image',
                    'face_detected': False
                }
            
            # Convert to grayscale
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            
            # Detect faces
            faces = self.face_cascade.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(30, 30)
            )
            
            # Draw rectangles on image
            img_with_boxes = img.copy()
            for (x, y, w, h) in faces:
                cv2.rectangle(img_with_boxes, (x, y), (x+w, y+h), (0, 255, 0), 2)
            
            # Save image with boxes
            output_path = image_path.replace('.', '_face.')
            cv2.imwrite(output_path, img_with_boxes)
            
            return {
                'success': True,
                'face_detected': len(faces) > 0,
                'num_faces': len(faces),
                'faces': [{'x': int(x), 'y': int(y), 'width': int(w), 'height': int(h)} 
                         for (x, y, w, h) in faces],
                'image_with_boxes': output_path if len(faces) > 0 else None
            }
            
        except Exception as e:
            print(f"❌ Face detection error: {e}")
            return {
                'success': False,
                'error': str(e),
                'face_detected': False
            }

# Quick test
if __name__ == "__main__":
    verifier = FaceVerifier()
    print("✅ Face verifier ready")
    
    # Test with webcam
    cap = cv2.VideoCapture(0)
    print("🎥 Press SPACE to capture and verify, 'q' to quit")
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        cv2.imshow('Face Verification - Press SPACE to capture', frame)
        
        key = cv2.waitKey(1) & 0xFF
        if key == ord(' '):  # Space bar
            # Save frame
            cv2.imwrite('face_test.jpg', frame)
            
            # Detect face
            result = verifier.detect_face('face_test.jpg')
            
            if result['face_detected']:
                print(f"✅ Face detected! Found {result['num_faces']} face(s)")
                if result['image_with_boxes']:
                    img = cv2.imread(result['image_with_boxes'])
                    cv2.imshow('Detected Face', img)
            else:
                print("❌ No face detected")
            
        elif key == ord('q'):
            break
    
    cap.release()
    cv2.destroyAllWindows()