# find_emergency_sounds.py
import pandas as pd

# Load metadata
df = pd.read_csv('dataset/ESC-50-master/meta/esc50.csv')

# Define emergency sounds we want
emergency_sounds = ['siren', 'screaming', 'gunshot', 'glass_breaking']

print("🔍 SEARCHING FOR EMERGENCY SOUNDS")
print("=" * 50)

for sound in emergency_sounds:
    print(f"\n📢 {sound.upper()} files:")
    print("-" * 30)
    
    # Find matching files
    matches = df[df['category'] == sound]
    
    if len(matches) > 0:
        for idx, row in matches.iterrows():
            print(f"   📁 {row['filename']} (target: {row['target']})")
    else:
        print(f"   ❌ No {sound} files found in dataset")
        
print("\n" + "=" * 50)
print("✅ Run this to see what's actually in your dataset")