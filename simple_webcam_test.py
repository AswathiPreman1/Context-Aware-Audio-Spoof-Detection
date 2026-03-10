# webcam_test_loop.py
import cv2
import time

print("Opening webcam...")
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("❌ Could not open webcam")
    exit()

print("✅ Webcam opened successfully")
print("Press 'q' to quit - window will stay open until you press 'q'")

while True:
    ret, frame = cap.read()
    if not ret:
        print("❌ Could not read frame")
        break
    
    cv2.imshow('Webcam Test - Press q to quit', frame)
    
    # Wait for 1ms and check for 'q' key
    if cv2.waitKey(1) & 0xFF == ord('q'):
        print("Quitting...")
        break

cap.release()
cv2.destroyAllWindows()
print("Done")