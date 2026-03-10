# test_real_voice.py
import tensorflow as tf
import librosa
import numpy as np

model = tf.keras.models.load_model('models/trained_models/final_cnn_bilstm.h5')

# Record a 3-second real voice file first, then:
audio, sr = librosa.load('test_real.wav', sr=16000, duration=3)
audio = audio / (np.max(np.abs(audio)) + 1e-8)

mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=40)
mfcc = (mfcc - np.mean(mfcc)) / (np.std(mfcc) + 1e-8)

if mfcc.shape[1] < 300:
    mfcc = np.pad(mfcc, ((0, 0), (0, 300 - mfcc.shape[1])), 'constant')
else:
    mfcc = mfcc[:, :300]

features = mfcc.T.reshape(1, 300, 40)
prob = model.predict(features, verbose=0)[0][0]
print(f"Real voice probability: {prob}")