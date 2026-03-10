# models/object_detector.py
from ultralytics import YOLO
import cv2
import os
import numpy as np

class ObjectDetector:
    def __init__(self, model_path='models/trained_models/yolo_object.pt'):
        """Initialize YOLO object detector"""
        self.model_path = model_path
        self.model = None
        self.load_model()
        
        # Define high-risk objects to detect
        self.high_risk_classes = ['gun', 'knife', 'pistol', 'weapon', 'rifle', 'blade', 'sword', 'dagger', 'knives']

    def load_model(self):
        """Load YOLO model"""
        try:
            # Use absolute path to be sure
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            abs_path = os.path.join(base_dir, 'models/trained_models/yolo_object.pt')
            
            print(f"🔍 Looking for model at: {abs_path}")
            
            if os.path.exists(abs_path):
                self.model = YOLO(abs_path)
                print(f"✅ YOLO model loaded from {abs_path}")
                return True
            elif os.path.exists(self.model_path):
                self.model = YOLO(self.model_path)
                print(f"✅ YOLO model loaded from {self.model_path}")
                return True
            else:
                print(f"❌ Model not found at {abs_path}")
                print(f"❌ Also not found at {self.model_path}")
                return False
                
        except Exception as e:
            print(f"❌ Error loading YOLO model: {e}")
            return False
    
    def detect_from_image(self, image_path):
        """Detect objects in an image file"""
        if self.model is None:
            return {'error': 'Model not loaded'}
        
        try:
            # Lower threshold to catch more detections
            results = self.model(image_path, conf=0.15)  # Lowered from 0.25
            
            detections = []
            high_risk_detected = False
            
            for result in results:
                boxes = result.boxes
                if boxes is not None:
                    for box in boxes:
                        x1, y1, x2, y2 = box.xyxy[0].tolist()
                        conf = float(box.conf[0])
                        cls = int(box.cls[0])
                        class_name = result.names[cls]
                        print(f"   🔍 Detected: {class_name} with confidence {conf:.2f}")
                        
                        # Check if high risk
                        is_high_risk = any(risk in class_name.lower() for risk in self.high_risk_classes)
                        
                        detections.append({
                            'class': class_name,
                            'confidence': conf,
                            'bbox': [x1, y1, x2, y2],
                            'is_high_risk': is_high_risk
                        })
                        
                        if is_high_risk:
                            high_risk_detected = True
            
            return {
                'success': True,
                'detections': detections,
                'high_risk_detected': high_risk_detected,
                'count': len(detections)
            }
            
        except Exception as e:
            return {'error': str(e)}
    
    def detect_from_frame(self, frame):
        """Detect objects in a video frame (numpy array)"""
        if self.model is None:
            return None
        
        try:
            # Use lower confidence threshold for better detection
            results = self.model(frame, conf=0.15)  # Lowered from 0.25
            
            detections = []
            high_risk_detected = False
            frame_with_boxes = frame.copy()
            
            for result in results:
                boxes = result.boxes
                if boxes is not None:
                    for box in boxes:
                        x1, y1, x2, y2 = box.xyxy[0].tolist()
                        conf = float(box.conf[0])
                        cls = int(box.cls[0])
                        class_name = result.names[cls]
                        
                        # DEBUG: Print what was detected
                        print(f"   🔍 Detected: {class_name} with confidence {conf:.2f}")
                        
                        # Check if high risk - expanded list
                        is_high_risk = any(risk in class_name.lower() for risk in self.high_risk_classes)
                        
                        detections.append({
                            'class': class_name,
                            'confidence': conf,
                            'bbox': [x1, y1, x2, y2],
                            'is_high_risk': is_high_risk
                        })
                        
                        if is_high_risk:
                            high_risk_detected = True
                        
                        # Draw on frame
                        color = (0, 0, 255) if is_high_risk else (0, 255, 0)
                        cv2.rectangle(frame_with_boxes, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
                        label = f"{class_name}: {conf:.2f}"
                        cv2.putText(frame_with_boxes, label, (int(x1), int(y1)-10), 
                                   cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            
            return {
                'frame': frame_with_boxes,
                'detections': detections,
                'high_risk_detected': high_risk_detected
            }
            
        except Exception as e:
            print(f"Detection error: {e}")
            return None

# Quick test if run directly
if __name__ == "__main__":
    detector = ObjectDetector()
    print("✅ Object detector ready")
    
    # Test with webcam
    cap = cv2.VideoCapture(0)
    print("🎥 Press 'q' to quit")
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        result = detector.detect_from_frame(frame)
        if result:
            cv2.imshow('Object Detection', result['frame'])
            
            if result['high_risk_detected']:
                print("⚠️ HIGH RISK OBJECT DETECTED!")
        
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
    
    cap.release()
    cv2.destroyAllWindows()