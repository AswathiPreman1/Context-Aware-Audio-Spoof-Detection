# test_yolo.py
from ultralytics import YOLO
import cv2
import os

# Check if model exists
model_path = "models/trained_models/yolo_object.pt"
if not os.path.exists(model_path):
    print(f"❌ Model not found at {model_path}")
    print("Please copy the model to correct location")
    exit()

# Load model
print(f"✅ Loading model from {model_path}")
model = YOLO(model_path)
print("✅ Model loaded successfully!")

# Test with webcam
print("\n🎥 Starting webcam detection...")
print("Controls:")
print("  - Press 'q' to quit")
print("  - Press 's' to save snapshot")
print("  - Press 'h' to show/hide detections")

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("❌ Could not open webcam")
    exit()

show_detections = True

while True:
    ret, frame = cap.read()
    if not ret:
        break
    
    if show_detections:
        # Run detection
        results = model(frame)
        
        # Draw results
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    # Get box coordinates
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    conf = float(box.conf[0])
                    cls = int(box.cls[0])
                    class_name = result.names[cls]
                    
                    # Draw box
                    color = (0, 255, 0)  # Green
                    cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
                    
                    # Add label
                    label = f"{class_name}: {conf:.2f}"
                    cv2.putText(frame, label, (int(x1), int(y1)-10), 
                               cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
    
    # Show frame
    cv2.imshow('YOLO Object Detection', frame)
    
    # Handle keys
    key = cv2.waitKey(1) & 0xFF
    if key == ord('q'):
        break
    elif key == ord('s'):
        cv2.imwrite('yolo_snapshot.jpg', frame)
        print("📸 Snapshot saved as yolo_snapshot.jpg")
    elif key == ord('h'):
        show_detections = not show_detections
        print(f"Detections {'hidden' if not show_detections else 'shown'}")

cap.release()
cv2.destroyAllWindows()
print("\n✅ Test complete!")