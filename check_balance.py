# check_balance.py
import pandas as pd
import numpy as np

print("📊 CHECKING DATA BALANCE IN ASVSPOOF 2019")
print("=" * 60)

# Load protocol file
protocol_path = "dataset/LA/LA/ASVspoof2019_LA_cm_protocols/ASVspoof2019.LA.cm.train.trn.txt"
protocol = pd.read_csv(protocol_path, sep=' ', header=None, 
                      names=['speaker', 'filename', 'system_id', 'unknown', 'label'])

print("1. DATASET STATISTICS:")
print(f"   Total samples: {len(protocol):,}")

# Count real vs spoof
real_count = protocol['label'].value_counts().get('bonafide', 0)
spoof_count = protocol['label'].value_counts().get('spoof', 0)

print(f"   Real (bonafide) voices: {real_count:,}")
print(f"   Spoof (fake) voices: {spoof_count:,}")

real_ratio = real_count / len(protocol)
spoof_ratio = spoof_count / len(protocol)

print(f"\n2. CLASS DISTRIBUTION:")
print(f"   Real voices: {real_ratio:.2%}")
print(f"   Spoof voices: {spoof_ratio:.2%}")

print(f"\n3. SPOOF TYPE BREAKDOWN:")
if spoof_count > 0:
    spoof_data = protocol[protocol['label'] == 'spoof']
    spoof_types = spoof_data['system_id'].value_counts()
    
    type_mapping = {
        'A01': 'TTS (neural)',
        'A02': 'TTS (waveform)',
        'A03': 'VC (neural)',
        'A04': 'VC (waveform)',
        'A05': 'Replay',
        'A06': 'Replay'
    }
    
    for attack_code, count in spoof_types.items():
        attack_name = type_mapping.get(attack_code, attack_code)
        percentage = (count / spoof_count) * 100
        print(f"   {attack_code} - {attack_name}: {count:,} samples ({percentage:.1f}% of spoofs)")

print(f"\n4. PROBLEM ANALYSIS:")
print(f"   If model always predicts 'spoof', accuracy would be: {spoof_ratio:.2%}")
print(f"   This means model can get {spoof_ratio:.2%} accuracy without learning anything!")

print(f"\n5. SOLUTION NEEDED:")
print(f"   ✓ Use class weights (give higher weight to real voices)")
print(f"   ✓ Use balanced sampling")
print(f"   ✓ Adjust decision threshold (not 0.5)")
print(f"   ✓ Use F1-score instead of accuracy for evaluation")

print("\n" + "=" * 60)
print("🎯 RECOMMENDATION:")
print(f"   Give real voices weight = {1/real_ratio:.2f}")
print(f"   Give spoof voices weight = {1/spoof_ratio:.2f}")
print(f"   Or use about {real_count*2} spoof samples for balanced training")