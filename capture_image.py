# capture_image.py
import cv2
import os

print("📸 Opening webcam...")
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("❌ Could not open webcam")
    exit()

print("✅ Webcam opened")
print("Press SPACE to capture image, ESC to quit")

while True:
    ret, frame = cap.read()
    if not ret:
        print("❌ Could not read frame")
        break
    
    cv2.imshow('Capture Test Image - Press SPACE', frame)
    
    key = cv2.waitKey(1) & 0xFF
    if key == ord(' '):  # Space bar
        # Save image
        cv2.imwrite('test_image.jpg', frame)
        print("\n✅ Image saved as test_image.jpg")
        print(f"   Size: {os.path.getsize('test_image.jpg')} bytes")
        break
    elif key == 27:  # ESC key
        print("\n❌ Cancelled")
        break

cap.release()
cv2.destroyAllWindows()