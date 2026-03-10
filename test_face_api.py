# test_face_api.py
import requests
import cv2
import os
import json

print("🔍 Testing Face Verification API")
print("=" * 50)

# Step 1: Capture an image from webcam
print("\n📸 Capturing image from webcam...")
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("❌ Could not open webcam")
    exit()

ret, frame = cap.read()
if ret:
    cv2.imwrite('test_face.jpg', frame)
    print("✅ Image captured and saved as test_face.jpg")
else:
    print("❌ Failed to capture image")
    exit()

cap.release()
cv2.destroyAllWindows()

# Step 2: Send to face verification API
print("\n📤 Sending image to face verification API...")

url = 'http://localhost:5000/verify-face'
files = {'image': open('test_face.jpg', 'rb')}

try:
    response = requests.post(url, files=files)
    
    print(f"Status code: {response.status_code}")
    
    if response.status_code == 200:
        result = response.json()
        print("\n📊 Face Verification Result:")
        print(json.dumps(result, indent=2))
        
        if result.get('face_detected'):
            print(f"\n✅ Face detected! Found {result.get('num_faces', 0)} face(s)")
        else:
            print("\n❌ No face detected")
    else:
        print(f"❌ Error: {response.text}")
        
except Exception as e:
    print(f"❌ Error: {e}")

print("\n" + "=" * 50)
print("✅ Test complete!")