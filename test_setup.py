print("🎉 Testing Python Setup...")

import sys
print(f"Python version: {sys.version}")

try:
    import numpy
    print("✅ numpy installed")
except:
    print("❌ numpy NOT installed")

try:
    import pandas
    print("✅ pandas installed")
except:
    print("❌ pandas NOT installed")

print("\n🎯 If you see checkmarks, you're ready!")
print("Next: Run 'python test_setup.py'")