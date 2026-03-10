# find_tts_files.py
import pandas as pd
import os

# Load protocol
protocol = pd.read_csv('dataset/LA/LA/ASVspoof2019_LA_cm_protocols/ASVspoof2019.LA.cm.train.trn.txt', 
                       sep=' ', header=None, 
                       names=['speaker', 'filename', 'system_id', 'unknown', 'label'])

# TTS system IDs
tts_ids = ['A01', 'A02', 'A07', 'A08', 'A09', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16']

# Find TTS files
tts_files = protocol[protocol['system_id'].isin(tts_ids)]

print(f"Total TTS files: {len(tts_files)}")
print("\nSample TTS files:")
for _, row in tts_files.head(10).iterrows():
    file_path = f"dataset/LA/LA/ASVspoof2019_LA_train/flac/{row['filename']}.flac"
    if os.path.exists(file_path):
        print(f"   {row['filename']}.flac (system: {row['system_id']})")
        