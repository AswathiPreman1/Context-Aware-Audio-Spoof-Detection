# test_detection.py
import requests
import json

url = 'http://localhost:5000/detect-objects'

# Use the captured image
files = {'image': open('test_image.jpg', 'rb')}

print("📤 Sending image for object detection...")
response = requests.post(url, files=files)

print(f"Status code: {response.status_code}")

if response.status_code == 200:
    result = response.json()
    print("\n📊 Detection Results:")
    print(json.dumps(result, indent=2))
    
    if result.get('success'):
        print(f"\n✅ Detection successful!")
        print(f"   Objects found: {result.get('count', 0)}")
        print(f"   High risk detected: {result.get('high_risk_detected', False)}")
        
        if result.get('detections'):
            print("\n📋 Detected objects:")
            for obj in result['detections']:
                risk = "⚠️ HIGH RISK" if obj.get('is_high_risk') else "✅ Normal"
                print(f"   - {obj['class']}: {obj['confidence']:.2f} {risk}")
    else:
        print(f"❌ Detection failed: {result.get('error', 'Unknown error')}")
else:
    print(f"❌ Error: {response.status_code} - {response.text}")