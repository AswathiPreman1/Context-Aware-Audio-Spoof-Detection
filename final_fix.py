# final_fix.py - ONE TIME FIX
import os

print("🔧 FIXING train_final_model.py...")

# Read the file
with open('train_final_model.py', 'r', encoding='utf-8') as f:
    content = f.read()

# Add missing imports at the top
if 'import pandas as pd' not in content:
    content = content.replace(
        'from datetime import datetime',
        'from datetime import datetime\nimport pandas as pd\nfrom tqdm import tqdm\nimport librosa'
    )
    print("✅ Added missing imports")

# Fix the load_balanced_data method
old_method = '''    def load_balanced_data(self, split='train', samples_per_class=1000):
        print(f"\\n📦 Loading balanced data from {split}...")
        protocol = self.load_protocol(split)'''

new_method = '''    def load_balanced_data(self, split='train', samples_per_class=1000):
        print(f"\\n📦 Loading balanced data from {split}...")
        import pandas as pd
        protocol = self.load_protocol(split)'''

content = content.replace(old_method, new_method)
print("✅ Fixed load_balanced_data method")

# Write back
with open('train_final_model.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("\n🎉 FIX COMPLETE! Now run:")
print("python train_final_model.py")