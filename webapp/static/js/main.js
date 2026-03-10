// webapp/static/js/main.js
document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const analyzeRecordBtn = document.getElementById('analyzeRecordBtn');
    const loading = document.getElementById('loading');
    const resultSection = document.getElementById('resultSection');
    const startRecordBtn = document.getElementById('startRecordBtn');
    const stopRecordBtn = document.getElementById('stopRecordBtn');
    const statusText = document.getElementById('statusText');
    const statusIndicator = document.getElementById('statusIndicator');
    const recordedFileInfo = document.getElementById('recordedFileInfo');
    const recordDuration = document.getElementById('recordDuration');
    const liveWaveform = document.getElementById('liveWaveform');
    const attackTypeContainer = document.getElementById('attackTypeContainer');
    const attackValue = document.getElementById('attackValue');
    const attackDescription = document.getElementById('attackDescription');
    
    // Camera elements
    const openCameraBtn = document.getElementById('openCameraBtn');
    const captureImageBtn = document.getElementById('captureImageBtn');
    const cameraPreview = document.getElementById('cameraPreview');
    const video = document.getElementById('video');
    const canvas = document.getElementById('canvas');
    const detectionResult = document.getElementById('detectionResult');
    const detectionList = document.getElementById('detectionList');
    const highRiskAlert = document.getElementById('highRiskAlert');
    
    // Face verification elements
    const openFaceCameraBtn = document.getElementById('openFaceCameraBtn');
    const captureFaceBtn = document.getElementById('captureFaceBtn');
    const facePreview = document.getElementById('facePreview');
    const faceVideo = document.getElementById('faceVideo');
    const faceCanvas = document.getElementById('faceCanvas');
    const faceResult = document.getElementById('faceResult');
    const faceStatus = document.getElementById('faceStatus');
    const faceDetails = document.getElementById('faceDetails');
    
    // Auth elements
    const authVideo = document.getElementById('authVideo');
    const authCanvas = document.getElementById('authCanvas');
    const authCameraPreview = document.getElementById('authCameraPreview');
    const openAuthCameraBtn = document.getElementById('openAuthCameraBtn');
    const captureAuthBtn = document.getElementById('captureAuthBtn');
    
    const verifyVideo = document.getElementById('verifyVideo');
    const verifyCanvas = document.getElementById('verifyCanvas');
    const verifyCameraPreview = document.getElementById('verifyCameraPreview');
    const openVerifyCameraBtn = document.getElementById('openVerifyCameraBtn');
    const captureVerifyBtn = document.getElementById('captureVerifyBtn');
    const verificationResult = document.getElementById('verificationResult');
    
    let selectedFile = null;
    let mediaRecorder = null;
    let audioChunks = [];
    let recordedBlob = null;
    let recordingInterval = null;
    let recordingStartTime = null;
    let animationFrame = null;
    let audioContext = null;
    let analyser = null;
    let source = null;
    let stream = null;
    let currentAudioUrl = null;
    let audioPlayer = null;
    
    // Camera variables
    let videoStream = null;
    
    // Face verification variables
    let faceVideoStream = null;
    
    // Auth variables
    let authVideoStream = null;
    let verifyVideoStream = null;

    // Tab switching
    window.switchTab = function(tab) {
        document.getElementById('uploadTab').classList.remove('active');
        document.getElementById('recordTab').classList.remove('active');
        document.getElementById('uploadSection').classList.remove('active');
        document.getElementById('recordSection').classList.remove('active');
        
        if (tab === 'upload') {
            document.getElementById('uploadTab').classList.add('active');
            document.getElementById('uploadSection').classList.add('active');
        } else {
            document.getElementById('recordTab').classList.add('active');
            document.getElementById('recordSection').classList.add('active');
        }
    };

    // Upload area click handler
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    // Drag and drop handlers
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0]);
        }
    });

    // File input change handler
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
        }
    });

    // Handle file selection
    function handleFileSelect(file) {
        const fileExt = file.name.split('.').pop().toLowerCase();
        const allowedExt = ['wav', 'flac', 'mp3', 'm4a'];
        
        if (!allowedExt.includes(fileExt)) {
            alert('Please upload a valid audio file (WAV, FLAC, MP3, M4A)');
            return;
        }

        if (file.size > 16 * 1024 * 1024) {
            alert('File size must be less than 16MB');
            return;
        }

        selectedFile = file;
        fileName.textContent = `File: ${file.name}`;
        fileSize.textContent = `Size: ${(file.size / 1024 / 1024).toFixed(2)} MB`;
        fileInfo.style.display = 'flex';
        analyzeBtn.disabled = false;
    }

    // Helper function to write string to DataView
    function writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    // Convert AudioBuffer to WAV blob
    function audioBufferToWav(buffer) {
        const numChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const format = 1; // PCM
        const bitDepth = 16;
        
        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;
        
        const length = buffer.length;
        const wavData = new Int16Array(length * numChannels);
        
        // Convert float32 to int16
        for (let channel = 0; channel < numChannels; channel++) {
            const channelData = buffer.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                const sample = Math.max(-1, Math.min(1, channelData[i]));
                wavData[i * numChannels + channel] = sample * 0x7FFF;
            }
        }
        
        const dataSize = wavData.length * bytesPerSample;
        const headerSize = 44;
        const totalSize = headerSize + dataSize;
        
        const arrayBuffer = new ArrayBuffer(totalSize);
        const view = new DataView(arrayBuffer);
        
        // RIFF header
        writeString(view, 0, 'RIFF');
        view.setUint32(4, totalSize - 8, true);
        writeString(view, 8, 'WAVE');
        
        // fmt subchunk
        writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true); // fmt chunk size
        view.setUint16(20, format, true); // audio format
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true); // byte rate
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        
        // data subchunk
        writeString(view, 36, 'data');
        view.setUint32(40, dataSize, true);
        
        // Write audio data
        for (let i = 0; i < wavData.length; i++) {
            view.setInt16(44 + i * 2, wavData[i], true);
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    // Recording functions
    window.startRecording = async function() {
        try {
            console.log("🎤 Requesting microphone access...");
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            console.log("✅ Microphone access granted");
            
            // Setup audio context for visualization
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            analyser.fftSize = 256;
            
            // Start visualization
            visualize();
            
            // Setup media recorder
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];
            
            mediaRecorder.ondataavailable = event => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                }
            };
            
            mediaRecorder.onstop = () => {
                console.log("⏹️ Recording stopped");
                
                // Create blob from chunks
                recordedBlob = new Blob(audioChunks, { type: 'audio/webm' });
                console.log("📊 Raw blob size:", recordedBlob.size, "bytes");
                
                if (recordedBlob.size < 1000) {
                    alert("Recording too short. Please record at least 1 second.");
                    return;
                }
                
                const duration = Math.floor((Date.now() - recordingStartTime) / 1000);
                recordDuration.textContent = duration;
                recordedFileInfo.style.display = 'block';
                analyzeRecordBtn.disabled = false;
                
                // Clean up
                if (animationFrame) {
                    cancelAnimationFrame(animationFrame);
                }
                if (source) {
                    source.disconnect();
                }
                if (audioContext) {
                    audioContext.close();
                }
                stream.getTracks().forEach(track => track.stop());
            };
            
            // Start recording
            mediaRecorder.start();
            recordingStartTime = Date.now();
            console.log("🔴 Recording started");
            
            // Update UI
            startRecordBtn.disabled = true;
            stopRecordBtn.disabled = false;
            statusIndicator.className = 'status-indicator recording';
            statusText.textContent = 'Recording...';
            
            // Update duration
            recordingInterval = setInterval(() => {
                const duration = Math.floor((Date.now() - recordingStartTime) / 1000);
                recordDuration.textContent = duration;
            }, 1000);
            
        } catch (err) {
            console.error("❌ Microphone error:", err);
            alert('Error accessing microphone: ' + err.message);
        }
    };

    function visualize() {
        if (!analyser) return;
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const canvas = liveWaveform;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        function draw() {
            animationFrame = requestAnimationFrame(draw);
            
            analyser.getByteFrequencyData(dataArray);
            
            ctx.fillStyle = '#f8f9ff';
            ctx.fillRect(0, 0, width, height);
            
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#667eea';
            ctx.beginPath();
            
            const sliceWidth = width / bufferLength;
            let x = 0;
            
            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = (v * height) / 2;
                
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
                
                x += sliceWidth;
            }
            
            ctx.lineTo(width, height / 2);
            ctx.stroke();
        }
        
        draw();
    }

    window.stopRecording = function() {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            console.log("⏹️ Stopping recording...");
            mediaRecorder.stop();
            clearInterval(recordingInterval);
            
            startRecordBtn.disabled = false;
            stopRecordBtn.disabled = true;
            statusIndicator.className = 'status-indicator';
            statusText.textContent = 'Recording stopped';
        }
    };

    window.analyzeRecording = function() {
        if (!recordedBlob) {
            alert('No recording available');
            return;
        }
        
        console.log("📤 Converting recording to WAV...");
        
        // Create file reader to read the blob
        const fileReader = new FileReader();
        fileReader.onload = function() {
            const arrayBuffer = this.result;
            
            // Create a new audio context for decoding
            const tempAudioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Decode audio data
            tempAudioContext.decodeAudioData(arrayBuffer, function(buffer) {
                console.log("✅ Audio decoded:", buffer.duration, "seconds");
                
                // Convert to WAV
                const wavBlob = audioBufferToWav(buffer);
                console.log("📊 WAV blob size:", wavBlob.size, "bytes");
                
                // Create file from WAV blob
                const file = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
                selectedFile = file;
                
                // Show file info
                fileName.textContent = `File: recording.wav`;
                fileSize.textContent = `Size: ${(file.size / 1024).toFixed(2)} KB`;
                fileInfo.style.display = 'flex';
                
                // Upload the file
                uploadFile(file);
                
                // Close the temporary audio context
                tempAudioContext.close();
            }, function(error) {
                console.error("❌ Audio decoding error:", error);
                alert("Error processing recording. Please try again.");
            });
        };
        fileReader.readAsArrayBuffer(recordedBlob);
    };

    // Analyze button click handler
    analyzeBtn.addEventListener('click', () => {
        if (!selectedFile) {
            alert('Please select a file first');
            return;
        }
        uploadFile(selectedFile);
    });

    // Upload file to server
    async function uploadFile(file) {
        loading.style.display = 'block';
        resultSection.style.display = 'none';
        analyzeBtn.disabled = true;
        if (analyzeRecordBtn) analyzeRecordBtn.disabled = true;

        const formData = new FormData();
        formData.append('audio', file);

        try {
            console.log("📤 Uploading file:", file.name, "size:", file.size);
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            console.log("📥 Response:", data);
            loading.style.display = 'none';

            if (data.success) {
                displayResults(data);
            } else {
                alert('Error: ' + (data.error || 'Unknown error occurred'));
                analyzeBtn.disabled = false;
                if (analyzeRecordBtn) analyzeRecordBtn.disabled = false;
            }
        } catch (error) {
            console.error('❌ Upload error:', error);
            loading.style.display = 'none';
            alert('Error uploading file. Please try again.');
            analyzeBtn.disabled = false;
            if (analyzeRecordBtn) analyzeRecordBtn.disabled = false;
        }
    }

    // Play audio functions
    window.playCurrentAudio = function() {
        if (currentAudioUrl) {
            if (audioPlayer) {
                audioPlayer.pause();
            }
            audioPlayer = new Audio(currentAudioUrl);
            audioPlayer.play();
        }
    };

    window.playRecording = function() {
        if (recordedBlob) {
            const url = URL.createObjectURL(recordedBlob);
            if (audioPlayer) {
                audioPlayer.pause();
            }
            audioPlayer = new Audio(url);
            audioPlayer.play();
        }
    };

    // Display results
    function displayResults(data) {
        console.log("Displaying results:", data);
        
        // Store audio URL for playback
        currentAudioUrl = `/uploads/${data.filename}`;
        
        // Set result value
        document.getElementById('resultValue').textContent = data.result;
        
        if (data.result === 'REAL') {
            document.getElementById('resultValue').style.backgroundColor = 'rgba(40, 167, 69, 0.3)';
            attackTypeContainer.style.display = 'none';
        } else if (data.result === 'SPOOFED') {
            document.getElementById('resultValue').style.backgroundColor = 'rgba(220, 53, 69, 0.3)';
            attackTypeContainer.style.display = 'block';
            
            // Set attack type based on data
            if (data.attack_type === 1) {
                attackValue.textContent = '🔄 REPLAY ATTACK';
                attackDescription.textContent = data.attack_description || 'Recorded and replayed voice';
            } else if (data.attack_type === 2) {
                attackValue.textContent = '🤖 TTS ATTACK';
                attackDescription.textContent = data.attack_description || 'AI-generated synthetic voice';
            } else if (data.attack_type === 3) {
                attackValue.textContent = '🎭 VC ATTACK';
                attackDescription.textContent = data.attack_description || 'Voice conversion attack';
            } else {
                attackValue.textContent = '⚠️ UNKNOWN ATTACK';
                attackDescription.textContent = data.attack_description || 'Spoofed voice detected';
            }
        } else {
            // ERROR case
            document.getElementById('resultValue').style.backgroundColor = 'rgba(108, 117, 125, 0.3)';
            attackTypeContainer.style.display = 'block';
            attackValue.textContent = '⚠️ ERROR';
            attackDescription.textContent = data.attack_description || 'Analysis failed';
        }
        
        // Set confidence
        document.getElementById('confidenceValue').textContent = `${data.confidence_percent}%`;
        document.getElementById('confidenceFill').style.width = `${data.confidence_percent}%`;
        
        // Set details
        document.getElementById('detailFilename').textContent = data.filename;
        document.getElementById('detailTimestamp').textContent = data.timestamp;
        document.getElementById('detailStatus').textContent = 
            data.result === 'REAL' ? '✅ Safe' : 
            data.result === 'SPOOFED' ? '⚠️ Spoof Detected' : '❌ Error';
        
        // Draw waveform
        drawWaveform(data.waveform);
        
        // Display environmental sound result
        if (data.environment) {
            let oldEnvDiv = document.getElementById('environmentalResult');
            if (oldEnvDiv) {
                oldEnvDiv.remove();
            }
            
            const envDiv = document.createElement('div');
            envDiv.id = 'environmentalResult';
            
            const bgColor = data.environment.is_emergency ? '#dc3545' : '#28a745';
            envDiv.innerHTML = `
                <div style="margin-top: 20px; padding: 15px; background: ${bgColor}20; border-radius: 10px; border-left: 4px solid ${bgColor};">
                    <h4 style="margin-bottom: 10px; color: #333;">🌍 Environmental Sound</h4>
                    <div style="font-size: 1.2em; font-weight: 500; color: ${bgColor};">${data.environment.class_name || 'Unknown'}</div>
                    <div style="color: #666; margin-top: 5px;">${data.environment.description || ''}</div>
                </div>
            `;
            
            const detailsGrid = document.querySelector('.details-grid');
            if (detailsGrid) {
                detailsGrid.parentNode.insertBefore(envDiv, detailsGrid.nextSibling);
            }
        }
        
        // Show results
        resultSection.style.display = 'block';
    }

    // Draw waveform on canvas
    function drawWaveform(waveformData) {
        const canvas = document.getElementById('waveform');
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        ctx.clearRect(0, 0, width, height);
        
        if (!waveformData || waveformData.length === 0) return;
        
        ctx.beginPath();
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 2;
        
        const step = width / waveformData.length;
        
        for (let i = 0; i < waveformData.length; i++) {
            const x = i * step;
            const y = height / 2 + (waveformData[i] * height / 2);
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        
        ctx.stroke();
        
        ctx.lineTo(width, height / 2);
        ctx.lineTo(0, height / 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(102, 126, 234, 0.1)';
        ctx.fill();
    }

    // Reset upload
    window.resetUpload = function() {
        selectedFile = null;
        fileInput.value = '';
        fileInfo.style.display = 'none';
        resultSection.style.display = 'none';
        analyzeBtn.disabled = true;
        recordedFileInfo.style.display = 'none';
        recordedBlob = null;
        if (analyzeRecordBtn) analyzeRecordBtn.disabled = true;
        switchTab('upload');
    };

    // Download report
    window.downloadReport = function() {
        const result = document.getElementById('resultValue').textContent;
        const confidence = document.getElementById('confidenceValue').textContent;
        const filename = document.getElementById('detailFilename').textContent;
        const timestamp = document.getElementById('detailTimestamp').textContent;
        const attackText = document.getElementById('attackValue').textContent;
        const attackDesc = document.getElementById('attackDescription').textContent;
        
        const report = `
AUDIO SPOOF DETECTION REPORT
================================
File: ${filename}
Timestamp: ${timestamp}
Result: ${result}
Confidence: ${confidence}
${result !== 'REAL' ? `Attack Type: ${attackText}
Description: ${attackDesc}` : 'Status: Genuine voice detected'}

This audio file was analyzed using our CNN-BiLSTM deep learning model.
${result === 'REAL' ? 
    '✅ The voice appears to be BONAFIDE (real).' : 
    `⚠️ SPOOFED voice detected! ${attackDesc}`}
        `;
        
        const blob = new Blob([report], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audio_report_${Date.now()}.txt`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    // Check server health
    async function checkHealth() {
        try {
            const response = await fetch('/health');
            const data = await response.json();
            console.log('Server status:', data);
        } catch (error) {
            console.error('Server not responding:', error);
        }
    }

    // ============ Camera and Object Detection Functions ============
    window.openCamera = async function() {
        try {
            console.log("📸 Requesting camera access...");
            videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            const video = document.getElementById('video');
            video.srcObject = videoStream;
            document.getElementById('cameraPreview').style.display = 'block';
            document.getElementById('openCameraBtn').disabled = true;
            document.getElementById('captureImageBtn').disabled = false;
            console.log("✅ Camera opened");
        } catch (err) {
            console.error("❌ Camera error:", err);
            alert('Error accessing camera: ' + err.message + '\n\nPlease check:\n1. Camera is connected\n2. Browser has permission to use camera');
        }
    };

    window.captureImage = function() {
        const video = document.getElementById('video');
        const canvas = document.getElementById('canvas');
        const context = canvas.getContext('2d');
        
        // Set canvas size to video dimensions
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // Draw video frame to canvas
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convert canvas to blob and upload
        canvas.toBlob(function(blob) {
            uploadImageForDetection(blob);
        }, 'image/jpeg', 0.95);
    };

    async function uploadImageForDetection(blob) {
        const formData = new FormData();
        formData.append('image', blob, 'capture.jpg');
        
        // Show loading
        document.getElementById('detectionResult').style.display = 'block';
        document.getElementById('detectionList').innerHTML = '<p style="color: #666;">Analyzing image...</p>';
        document.getElementById('highRiskAlert').innerHTML = '';
        
        try {
            console.log("📤 Uploading image for object detection...");
            const response = await fetch('/detect-objects', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            console.log("Detection result:", data);
            
            if (data.success) {
                displayDetectionResults(data);
            } else {
                document.getElementById('detectionList').innerHTML = '<p style="color: #dc3545;">Detection failed: ' + (data.error || 'Unknown error') + '</p>';
            }
        } catch (error) {
            console.error('❌ Detection error:', error);
            document.getElementById('detectionList').innerHTML = '<p style="color: #dc3545;">Error during detection</p>';
        }
        
        // Close camera
        if (videoStream) {
            videoStream.getTracks().forEach(track => track.stop());
            document.getElementById('cameraPreview').style.display = 'none';
            document.getElementById('openCameraBtn').disabled = false;
            document.getElementById('captureImageBtn').disabled = true;
        }
    }

    function displayDetectionResults(data) {
        const detectionList = document.getElementById('detectionList');
        const alertDiv = document.getElementById('highRiskAlert');
        
        if (!data.detections || data.detections.length === 0) {
            detectionList.innerHTML = '<p style="color: #666;">No objects detected</p>';
            alertDiv.innerHTML = '✅ No objects found';
            alertDiv.style.backgroundColor = '#d4edda';
            alertDiv.style.color = '#155724';
            return;
        }
        
        let html = '<ul style="list-style: none; padding: 0; margin: 0;">';
        
        data.detections.forEach(det => {
            const riskIcon = det.is_high_risk ? '⚠️' : '✅';
            const riskColor = det.is_high_risk ? '#dc3545' : '#28a745';
            const bgColor = det.is_high_risk ? '#f8d7da' : '#d4edda';
            
            html += `<li style="margin: 8px 0; padding: 10px; background: ${bgColor}; border-radius: 5px; border-left: 4px solid ${riskColor};">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 1.2em;">${riskIcon}</span>
                    <div>
                        <strong style="color: ${riskColor};">${det.class}</strong><br>
                        <span style="color: #666; font-size: 0.9em;">Confidence: ${(det.confidence * 100).toFixed(1)}%</span>
                    </div>
                </div>
            </li>`;
        });
        
        html += '</ul>';
        detectionList.innerHTML = html;
        
        if (data.high_risk_detected) {
            alertDiv.innerHTML = '⚠️ HIGH RISK OBJECT DETECTED!';
            alertDiv.style.backgroundColor = '#f8d7da';
            alertDiv.style.color = '#721c24';
            alertDiv.style.padding = '10px';
            alertDiv.style.borderRadius = '5px';
        } else {
            alertDiv.innerHTML = '✅ No high-risk objects detected';
            alertDiv.style.backgroundColor = '#d4edda';
            alertDiv.style.color = '#155724';
            alertDiv.style.padding = '10px';
            alertDiv.style.borderRadius = '5px';
        }
    }

    // ============ Face Verification Functions ============
    window.openFaceCamera = async function() {
        try {
            console.log("📸 Requesting camera for face verification...");
            faceVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            const video = document.getElementById('faceVideo');
            video.srcObject = faceVideoStream;
            document.getElementById('facePreview').style.display = 'block';
            document.getElementById('openFaceCameraBtn').disabled = true;
            document.getElementById('captureFaceBtn').disabled = false;
            console.log("✅ Face camera opened");
        } catch (err) {
            console.error("❌ Camera error:", err);
            alert('Error accessing camera: ' + err.message);
        }
    };

    window.captureFace = function() {
        const video = document.getElementById('faceVideo');
        const canvas = document.getElementById('faceCanvas');
        const context = canvas.getContext('2d');
        
        // Set canvas size to video dimensions
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // Draw video frame to canvas
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convert canvas to blob and upload
        canvas.toBlob(function(blob) {
            uploadFaceForVerification(blob);
        }, 'image/jpeg', 0.95);
        
        // Close camera
        if (faceVideoStream) {
            faceVideoStream.getTracks().forEach(track => track.stop());
            document.getElementById('facePreview').style.display = 'none';
            document.getElementById('openFaceCameraBtn').disabled = false;
            document.getElementById('captureFaceBtn').disabled = true;
        }
    };

    async function uploadFaceForVerification(blob) {
        const formData = new FormData();
        formData.append('image', blob, 'face.jpg');
        
        // Show loading
        document.getElementById('faceResult').style.display = 'block';
        document.getElementById('faceStatus').innerHTML = '<p style="color: #666;">Verifying face...</p>';
        document.getElementById('faceDetails').innerHTML = '';
        
        try {
            console.log("📤 Uploading face for verification...");
            const response = await fetch('/verify-face', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            console.log("Face verification result:", data);
            
            if (data.success) {
                displayFaceResult(data);
            } else {
                document.getElementById('faceStatus').innerHTML = '<p style="color: #dc3545;">Verification failed</p>';
            }
        } catch (error) {
            console.error('❌ Face verification error:', error);
            document.getElementById('faceStatus').innerHTML = '<p style="color: #dc3545;">Error during verification</p>';
        }
    }

    function displayFaceResult(data) {
        const faceStatus = document.getElementById('faceStatus');
        const faceDetails = document.getElementById('faceDetails');
        
        if (data.face_detected) {
            faceStatus.innerHTML = `<span style="color: #28a745; font-size: 1.3em;">✅ Face Detected!</span>`;
            
            let details = `<p><strong>Number of faces:</strong> ${data.num_faces}</p>`;
            
            if (data.faces && data.faces.length > 0) {
                details += '<p><strong>Face location:</strong> ';
                const face = data.faces[0];
                details += `at (${face.x}, ${face.y}) with size ${face.width}x${face.height}</p>`;
            }
            
            if (data.image_path) {
                details += `<p><img src="${data.image_path}" style="max-width: 100%; border-radius: 5px; margin-top: 10px;"></p>`;
            }
            
            faceDetails.innerHTML = details;
        } else {
            faceStatus.innerHTML = `<span style="color: #dc3545; font-size: 1.3em;">❌ No Face Detected</span>`;
            faceDetails.innerHTML = '<p>Please position your face clearly in the frame and try again.</p>';
        }
    }

    // ============ Authorized Persons Functions ============
    // Load authorized persons list
    async function loadAuthorizedPersons() {
        try {
            const response = await fetch('/auth/persons');
            const data = await response.json();
            
            if (data.success) {
                displayPersonsList(data.persons);
            }
        } catch (error) {
            console.error('Error loading persons:', error);
        }
    }

    function displayPersonsList(persons) {
        const listDiv = document.getElementById('personsList');
        
        if (persons.length === 0) {
            listDiv.innerHTML = '<p style="color: #666;">No authorized persons added yet</p>';
            return;
        }
        
        let html = '';
        persons.forEach(person => {
            html += `
                <div class="person-item">
                    <div>
                        <strong>${person.name}</strong><br>
                        <small>Added: ${person.added_date}</small>
                    </div>
                    <button onclick="removePerson('${person.id}')">
                        <i class="fas fa-trash"></i> Remove
                    </button>
                </div>
            `;
        });
        
        listDiv.innerHTML = html;
    }

    window.openAuthCamera = async function() {
        try {
            authVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            const video = document.getElementById('authVideo');
            video.srcObject = authVideoStream;
            document.getElementById('authCameraPreview').style.display = 'block';
            document.getElementById('openAuthCameraBtn').disabled = true;
            document.getElementById('captureAuthBtn').disabled = false;
        } catch (err) {
            alert('Error accessing camera: ' + err.message);
        }
    };

    window.captureAuthFace = function() {
        const video = document.getElementById('authVideo');
        const canvas = document.getElementById('authCanvas');
        const context = canvas.getContext('2d');
        
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(function(blob) {
            addAuthorizedPerson(blob);
        }, 'image/jpeg', 0.95);
        
        if (authVideoStream) {
            authVideoStream.getTracks().forEach(track => track.stop());
            document.getElementById('authCameraPreview').style.display = 'none';
            document.getElementById('openAuthCameraBtn').disabled = false;
            document.getElementById('captureAuthBtn').disabled = true;
        }
    };

    async function addAuthorizedPerson(blob) {
        const name = document.getElementById('personName').value;
        const email = document.getElementById('personEmail').value;
        
        if (!name) {
            alert('Please enter a name');
            return;
        }
        
        const formData = new FormData();
        formData.append('image', blob, 'face.jpg');
        formData.append('name', name);
        formData.append('email', email);
        
        try {
            const response = await fetch('/auth/persons', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(`✅ ${data.message}`);
                document.getElementById('personName').value = '';
                document.getElementById('personEmail').value = '';
                loadAuthorizedPersons();
            } else {
                alert('Error: ' + data.error);
            }
        } catch (error) {
            alert('Error adding person');
        }
    }

    window.removePerson = async function(personId) {
        if (!confirm('Are you sure you want to remove this person?')) return;
        
        try {
            const response = await fetch(`/auth/persons/${personId}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert('Person removed successfully');
                loadAuthorizedPersons();
            }
        } catch (error) {
            alert('Error removing person');
        }
    };

    window.openVerifyCamera = async function() {
        try {
            verifyVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            const video = document.getElementById('verifyVideo');
            video.srcObject = verifyVideoStream;
            document.getElementById('verifyCameraPreview').style.display = 'block';
            document.getElementById('openVerifyCameraBtn').disabled = true;
            document.getElementById('captureVerifyBtn').disabled = false;
        } catch (err) {
            alert('Error accessing camera: ' + err.message);
        }
    };

    window.captureVerifyFace = function() {
        const video = document.getElementById('verifyVideo');
        const canvas = document.getElementById('verifyCanvas');
        const context = canvas.getContext('2d');
        
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(function(blob) {
            verifyFace(blob);
        }, 'image/jpeg', 0.95);
        
        if (verifyVideoStream) {
            verifyVideoStream.getTracks().forEach(track => track.stop());
            document.getElementById('verifyCameraPreview').style.display = 'none';
            document.getElementById('openVerifyCameraBtn').disabled = false;
            document.getElementById('captureVerifyBtn').disabled = true;
        }
    };

    async function verifyFace(blob) {
        const formData = new FormData();
        formData.append('image', blob, 'verify.jpg');
        
        const resultDiv = document.getElementById('verificationResult');
        resultDiv.style.display = 'block';
        resultDiv.innerHTML = '<p style="color: #666;">Verifying...</p>';
        
        try {
            const response = await fetch('/auth/verify-authorized', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (data.verified) {
                resultDiv.innerHTML = `
                    <div style="background: #d4edda; color: #155724; padding: 10px; border-radius: 5px;">
                        <strong>✅ Verified!</strong><br>
                        Welcome, ${data.person_name}!<br>
                        Confidence: ${data.confidence.toFixed(1)}%
                    </div>
                `;
            } else if (data.face_detected) {
                if (data.confidence) {
                    resultDiv.innerHTML = `
                        <div style="background: #fff3cd; color: #856404; padding: 10px; border-radius: 5px;">
                            <strong>⚠️ Not Authorized</strong><br>
                            Face detected but confidence too low (${data.confidence.toFixed(1)}%)<br>
                            ${data.message || 'Please try again with better lighting.'}
                        </div>
                    `;
                } else {
                    resultDiv.innerHTML = `
                        <div style="background: #fff3cd; color: #856404; padding: 10px; border-radius: 5px;">
                            <strong>⚠️ Not Authorized</strong><br>
                            Face detected but not in authorized list.
                        </div>
                    `;
                }
            } else {
                resultDiv.innerHTML = `
                    <div style="background: #f8d7da; color: #721c24; padding: 10px; border-radius: 5px;">
                        <strong>❌ No Face Detected</strong><br>
                        Please position your face clearly.
                    </div>
                `;
            }
        } catch (error) {
            resultDiv.innerHTML = `<p style="color: #dc3545;">Error during verification</p>`;
        }
    }

    // Load persons list when page loads
    loadAuthorizedPersons();

    // Check health
    checkHealth();
});