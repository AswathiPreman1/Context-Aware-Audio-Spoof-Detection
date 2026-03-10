# test_integration.py
from models.object_detector import ObjectDetector
import cv2
import os

# Initialize detector
detector = ObjectDetector()
print("✅ Object detector ready")

# Test with a saved image if you have one
test_image = 'test_image.jpg'
if os.path.exists(test_image):
    result = detector.detect_from_image(test_image)
    print(f"Detection result: {result}")
else:
    print("No test image found. Testing with webcam...")
    
    cap = cv2.VideoCapture(0)
    print("🎥 Press SPACE to capture and analyze, 'q' to quit")
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        # Show live feed
        cv2.imshow('Object Detection - Press SPACE to analyze', frame)
        
        key = cv2.waitKey(1) & 0xFF
        if key == ord(' '):  # Space bar
            # Analyze current frame
            result = detector.detect_from_frame(frame)
            if result and result['high_risk_detected']:
                print("🚨 HIGH RISK OBJECT DETECTED!")
                for det in result['detections']:
                    if det['is_high_risk']:
                        print(f"   - {det['class']} with {det['confidence']:.2f} confidence")
            
            # Show analyzed frame
            cv2.imshow('Analysis Result', result['frame'])
            
        elif key == ord('q'):
            break
    
    cap.release()
    cv2.destroyAllWindows()