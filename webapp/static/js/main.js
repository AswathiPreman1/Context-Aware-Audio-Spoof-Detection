// webapp/static/js/main.js
document.addEventListener('DOMContentLoaded', function() {
    // ============ STATE MANAGEMENT ============
    let appState = {
        currentPage: 1,
        audioResult: null,
        capturedImage: null,
        faceResult: null,
        objectResult: null,
        audioFile: null,
        recordedBlob: null
    };

    // ============ DOM ELEMENTS ============
    // Page elements
    const pages = {
        1: document.getElementById('page1'),
        2: document.getElementById('page2'),
        3: document.getElementById('page3')
    };
    
    const steps = {
        1: document.getElementById('step1'),
        2: document.getElementById('step2'),
        3: document.getElementById('step3')
    };

    // Audio elements
    const audioUploadTab = document.getElementById('audioUploadTab');
    const audioRecordTab = document.getElementById('audioRecordTab');
    const uploadSection = document.getElementById('audioUploadSection');
    const recordSection = document.getElementById('audioRecordSection');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const filePreview = document.getElementById('filePreview');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const analyzeAudioBtn = document.getElementById('analyzeAudioBtn');
    const analyzeRecordBtn = document.getElementById('analyzeRecordBtn');

    // Recording elements
    const startRecordBtn = document.getElementById('startRecordBtn');
    const stopRecordBtn = document.getElementById('stopRecordBtn');
    const liveWaveform = document.getElementById('liveWaveform');
    const recordStatusDot = document.getElementById('recordStatusDot');
    const recordStatusText = document.getElementById('recordStatusText');
    const recordPreview = document.getElementById('recordPreview');
    const recordDuration = document.getElementById('recordDuration');

    // Camera elements
    const openCameraBtn = document.getElementById('openCameraBtn');
    const captureBtn = document.getElementById('captureBtn');
    const cameraFeed = document.getElementById('cameraFeed');
    const cameraContainer = document.getElementById('cameraContainer');
    const imagePreview = document.getElementById('imagePreview');
    const capturedImage = document.getElementById('capturedImage');
    const analysisOptions = document.getElementById('analysisOptions');
    const analyzeImageBtn = document.getElementById('analyzeImageBtn');
    const checkFace = document.getElementById('checkFace');
    const checkObjects = document.getElementById('checkObjects');

    // Authorized persons elements
    const authVideo = document.getElementById('authVideo');
    const authCanvas = document.getElementById('authCanvas');
    const authCameraPreview = document.getElementById('authCameraPreview');
    const openAuthCameraBtn = document.getElementById('openAuthCameraBtn');
    const captureAuthBtn = document.getElementById('captureAuthBtn');
    const personName = document.getElementById('personName');
    const personEmail = document.getElementById('personEmail');
    const personsList = document.getElementById('personsList');
    
    const verifyVideo = document.getElementById('verifyVideo');
    const verifyCanvas = document.getElementById('verifyCanvas');
    const verifyCameraPreview = document.getElementById('verifyCameraPreview');
    const openVerifyCameraBtn = document.getElementById('openVerifyCameraBtn');
    const captureVerifyBtn = document.getElementById('captureVerifyBtn');
    const verificationResult = document.getElementById('verificationResult');

    // Results elements
    const voiceResult = document.getElementById('voiceResult');
    const voiceConfidence = document.getElementById('voiceConfidence');
    const attackBadge = document.getElementById('attackBadge');
    const faceResult = document.getElementById('faceResult');
    const faceDetails = document.getElementById('faceDetails');
    const objectResult = document.getElementById('objectResult');
    const objectList = document.getElementById('objectList');
    const highRiskAlert = document.getElementById('highRiskAlert');
    const resultImage = document.getElementById('resultImage');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
    const authenticateCheck = document.getElementById('authenticateCheck');
    const authenticateBtn = document.getElementById('authenticateBtn');
    const decisionCard = document.getElementById('decisionCard');
    const decisionIcon = document.getElementById('decisionIcon');
    const decisionTitle = document.getElementById('decisionTitle');
    const decisionMessage = document.getElementById('decisionMessage');

    // Loading overlays
    const audioLoading = document.getElementById('audioLoading');
    const imageLoading = document.getElementById('imageLoading');

    // Audio variables
    let mediaRecorder = null;
    let audioChunks = [];
    let recordingInterval = null;
    let recordingStartTime = null;
    let audioContext = null;
    let analyser = null;
    let source = null;
    let stream = null;
    let animationFrame = null;
    let currentAudioUrl = null;
    let audioPlayer = null;

    // Camera variables
    let cameraStream = null;

    // ============ AUTHORIZED PERSONS VARIABLES ============
    let authVideoStream = null;
    let verifyVideoStream = null;

    // ============ PAGE NAVIGATION ============
    function goToPage(pageNum) {
        // Hide all pages
        Object.values(pages).forEach(p => p.classList.remove('active'));
        Object.values(steps).forEach(s => s.classList.remove('active'));
        
        // Show selected page
        pages[pageNum].classList.add('active');
        steps[pageNum].classList.add('active');
        appState.currentPage = pageNum;

        // Auto-stop camera when leaving page 2
        if (pageNum !== 2 && cameraStream) {
            stopCamera();
        }
    }

    // ============ AUDIO FUNCTIONS ============
    // Tab switching
    if (audioUploadTab) {
        audioUploadTab.addEventListener('click', () => {
            audioUploadTab.classList.add('active');
            audioRecordTab.classList.remove('active');
            uploadSection.classList.add('active');
            recordSection.classList.remove('active');
        });
    }

    if (audioRecordTab) {
        audioRecordTab.addEventListener('click', () => {
            audioRecordTab.classList.add('active');
            audioUploadTab.classList.remove('active');
            recordSection.classList.add('active');
            uploadSection.classList.remove('active');
        });
    }

    // Upload area
    if (uploadArea) {
        uploadArea.addEventListener('click', () => fileInput.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#4361ee';
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = 'rgba(255,255,255,0.2)';
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = 'rgba(255,255,255,0.2)';
            const file = e.dataTransfer.files[0];
            if (file) handleAudioFile(file);
        });
    }

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length) handleAudioFile(e.target.files[0]);
        });
    }

    function handleAudioFile(file) {
        const allowedExt = ['wav', 'flac', 'mp3', 'm4a'];
        const ext = file.name.split('.').pop().toLowerCase();
        
        if (!allowedExt.includes(ext)) {
            alert('Unsupported file format');
            return;
        }

        if (file.size > 16 * 1024 * 1024) {
            alert('File too large (max 16MB)');
            return;
        }

        appState.audioFile = file;
        fileName.textContent = file.name;
        fileSize.textContent = `Size: ${(file.size / 1024 / 1024).toFixed(2)} MB`;
        filePreview.style.display = 'block';
        analyzeAudioBtn.disabled = false;
    }

    // ============ UPDATED RECORDING FUNCTIONS ============
    window.startRecording = async function() {
        try {
            console.log("🎤 Start Recording button clicked");
            
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            console.log("✅ Microphone access granted");
            
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            await audioContext.resume();
            
            analyser = audioContext.createAnalyser();
            source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            analyser.fftSize = 256;
            
            visualize();
            
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];
            
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                    console.log(`📦 Received chunk: ${event.data.size} bytes`);
                }
            };
            
            mediaRecorder.onstop = async () => {
                console.log("⏹️ Recording stopped");
                
                const webmBlob = new Blob(audioChunks, { type: 'audio/webm' });
                console.log(`📊 WebM size: ${webmBlob.size} bytes`);
                
                if (webmBlob.size < 1000) {
                    alert("Recording too short. Please record at least 1 second.");
                    return;
                }
                
                appState.recordedBlob = webmBlob;
                
                const duration = Math.floor((Date.now() - recordingStartTime) / 1000);
                recordDuration.textContent = duration;
                recordPreview.style.display = 'block';
                analyzeRecordBtn.disabled = false;
                
                if (animationFrame) cancelAnimationFrame(animationFrame);
                if (source) source.disconnect();
                if (audioContext) await audioContext.close();
                if (stream) stream.getTracks().forEach(track => track.stop());
                
                console.log("✅ Recording processed");
            };
            
            mediaRecorder.start();
            recordingStartTime = Date.now();
            console.log("🔴 Recording started");
            
            startRecordBtn.disabled = true;
            stopRecordBtn.disabled = false;
            recordStatusDot.classList.add('recording');
            recordStatusText.textContent = 'Recording...';
            
            recordingInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - recordingStartTime) / 1000);
                recordDuration.textContent = elapsed;
            }, 1000);
            
        } catch (err) {
            console.error("❌ Recording error:", err);
            alert('Error accessing microphone: ' + err.message);
        }
    };

    window.stopRecording = function() {
        console.log("⏹️ Stop Recording button clicked");
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            clearInterval(recordingInterval);
            
            startRecordBtn.disabled = false;
            stopRecordBtn.disabled = true;
            recordStatusDot.classList.remove('recording');
            recordStatusText.textContent = 'Recording stopped';
        }
    };

    window.playRecording = function() {
        if (appState.recordedBlob) {
            console.log(`🔊 Playing recording: ${appState.recordedBlob.size} bytes`);
            const url = URL.createObjectURL(appState.recordedBlob);
            if (audioPlayer) audioPlayer.pause();
            audioPlayer = new Audio(url);
            audioPlayer.onended = () => URL.revokeObjectURL(url);
            audioPlayer.play().catch(e => console.error("Playback error:", e));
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
            
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(0, 0, width, height);
            
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#4361ee';
            ctx.beginPath();
            
            const sliceWidth = width / bufferLength;
            let x = 0;
            
            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = (v * height) / 2;
                
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
                
                x += sliceWidth;
            }
            
            ctx.lineTo(width, height / 2);
            ctx.stroke();
        }
        
        draw();
    }

    // Audio analysis
    if (analyzeAudioBtn) {
        analyzeAudioBtn.addEventListener('click', () => analyzeAudio(appState.audioFile));
    }
    
    if (analyzeRecordBtn) {
        analyzeRecordBtn.addEventListener('click', analyzeRecording);
    }

    async function analyzeAudio(file) {
        if (!file) return;
        
        audioLoading.style.display = 'flex';
        
        const formData = new FormData();
        formData.append('audio', file);

        try {
            console.log("📤 Uploading audio for analysis...");
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            console.log("📥 Response:", data);
            
            if (data.success) {
                appState.audioResult = data;
                currentAudioUrl = `/uploads/${data.filename}`;
                
                if (data.result === 'REAL') {
                    goToPage(2);
                } else {
                    displayAudioResult(data);
                    goToPage(3);
                    if (authenticateCheck) authenticateCheck.disabled = true;
                }
            } else {
                alert('Analysis failed: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('❌ Upload error:', error);
            alert('Error analyzing audio');
        } finally {
            audioLoading.style.display = 'none';
        }
    }

    // ============ FIXED ANALYZE RECORDING FUNCTION ============
    async function analyzeRecording() {
        if (!appState.recordedBlob) {
            alert('No recording available');
            return;
        }
        
        console.log("📤 Analyzing recording...");
        audioLoading.style.display = 'flex';
        
        try {
            // Convert WebM to WAV
            const arrayBuffer = await appState.recordedBlob.arrayBuffer();
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            const wavBlob = audioBufferToWav(audioBuffer);
            
            console.log(`✅ Converted to WAV: ${wavBlob.size} bytes`);
            
            const formData = new FormData();
            formData.append('audio', wavBlob, 'recording.wav');
            
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            console.log("📥 Response:", data);
            
            if (data.success) {
                appState.audioResult = data;
                currentAudioUrl = `/uploads/${data.filename}`;
                
                if (data.result === 'REAL') {
                    goToPage(2);
                } else {
                    displayAudioResult(data);
                    goToPage(3);
                    if (authenticateCheck) authenticateCheck.disabled = true;
                }
            } else {
                alert('Analysis failed: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('❌ Conversion error:', error);
            alert('Error processing recording: ' + error.message);
        } finally {
            audioLoading.style.display = 'none';
        }
    }

    // Helper function to convert AudioBuffer to WAV
    function audioBufferToWav(buffer) {
        const numChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const format = 1;
        const bitDepth = 16;
        
        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;
        const length = buffer.length;
        const wavData = new Int16Array(length * numChannels);
        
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
        
        function writeString(offset, string) {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        }
        
        writeString(0, 'RIFF');
        view.setUint32(4, totalSize - 8, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        writeString(36, 'data');
        view.setUint32(40, dataSize, true);
        
        for (let i = 0; i < wavData.length; i++) {
            view.setInt16(44 + i * 2, wavData[i], true);
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    // ============ CAMERA FUNCTIONS ============
    if (openCameraBtn) {
        openCameraBtn.addEventListener('click', openCamera);
    }
    
    if (captureBtn) {
        captureBtn.addEventListener('click', captureImage);
    }
    
    if (analyzeImageBtn) {
        analyzeImageBtn.addEventListener('click', analyzeImage);
    }

    async function openCamera() {
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
            cameraFeed.srcObject = cameraStream;
            cameraContainer.style.display = 'block';
            imagePreview.style.display = 'none';
            openCameraBtn.disabled = true;
            captureBtn.disabled = false;
        } catch (err) {
            alert('Camera error: ' + err.message);
        }
    }

    function stopCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }
        if (cameraContainer) cameraContainer.style.display = 'none';
        if (openCameraBtn) openCameraBtn.disabled = false;
        if (captureBtn) captureBtn.disabled = true;
    }

    function captureImage() {
        const canvas = document.createElement('canvas');
        canvas.width = cameraFeed.videoWidth;
        canvas.height = cameraFeed.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(cameraFeed, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(function(blob) {
            appState.capturedImage = blob;
            const url = URL.createObjectURL(blob);
            capturedImage.src = url;
            imagePreview.style.display = 'block';
            cameraContainer.style.display = 'none';
            analysisOptions.style.display = 'block';
            stopCamera();
        }, 'image/jpeg', 0.95);
    }

    window.resetCapture = function() {
        appState.capturedImage = null;
        imagePreview.style.display = 'none';
        analysisOptions.style.display = 'none';
        openCamera();
    };

    async function analyzeImage() {
        if (!appState.capturedImage) return;
        
        imageLoading.style.display = 'flex';
        
        const formData = new FormData();
        formData.append('image', appState.capturedImage, 'capture.jpg');

        try {
            if (checkFace && checkFace.checked) {
                console.log("🔍 Running face verification...");
                const faceResponse = await fetch('/verify-face', {
                    method: 'POST',
                    body: formData
                });
                appState.faceResult = await faceResponse.json();
                console.log("Face result:", appState.faceResult);
            }

            if (checkObjects && checkObjects.checked) {
                console.log("🔍 Running object detection...");
                const objectResponse = await fetch('/detect-objects', {
                    method: 'POST',
                    body: formData
                });
                appState.objectResult = await objectResponse.json();
                console.log("Object result:", appState.objectResult);
            }

            displayAllResults();
            goToPage(3);

        } catch (error) {
            console.error("❌ Analysis error:", error);
            alert('Error analyzing image: ' + error.message);
        } finally {
            imageLoading.style.display = 'none';
        }
    }

    // ============ AUTHORIZED PERSONS FUNCTIONS ============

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
        if (!personsList) return;
        
        if (persons.length === 0) {
            personsList.innerHTML = '<p style="color: #666;">No authorized persons added yet</p>';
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
        
        personsList.innerHTML = html;
    }

    window.openAuthCamera = async function() {
        try {
            authVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (authVideo) {
                authVideo.srcObject = authVideoStream;
                authCameraPreview.style.display = 'block';
                openAuthCameraBtn.disabled = true;
                captureAuthBtn.disabled = false;
            }
        } catch (err) {
            alert('Error accessing camera: ' + err.message);
        }
    };

    window.captureAuthFace = function() {
        if (!authVideo) return;
        
        const canvas = authCanvas;
        const context = canvas.getContext('2d');
        
        canvas.width = authVideo.videoWidth;
        canvas.height = authVideo.videoHeight;
        context.drawImage(authVideo, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(function(blob) {
            addAuthorizedPerson(blob);
        }, 'image/jpeg', 0.95);
        
        if (authVideoStream) {
            authVideoStream.getTracks().forEach(track => track.stop());
            authCameraPreview.style.display = 'none';
            openAuthCameraBtn.disabled = false;
            captureAuthBtn.disabled = true;
        }
    };

    async function addAuthorizedPerson(blob) {
        const name = personName?.value;
        const email = personEmail?.value;
        
        if (!name) {
            alert('Please enter a name');
            return;
        }
        
        const formData = new FormData();
        formData.append('image', blob, 'face.jpg');
        formData.append('name', name);
        formData.append('email', email || '');
        
        try {
            const response = await fetch('/auth/persons', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(`✅ ${data.message}`);
                if (personName) personName.value = '';
                if (personEmail) personEmail.value = '';
                loadAuthorizedPersons();
            } else {
                alert('Error: ' + (data.error || 'Unknown error'));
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
            if (verifyVideo) {
                verifyVideo.srcObject = verifyVideoStream;
                verifyCameraPreview.style.display = 'block';
                openVerifyCameraBtn.disabled = true;
                captureVerifyBtn.disabled = false;
            }
        } catch (err) {
            alert('Error accessing camera: ' + err.message);
        }
    };

    window.captureVerifyFace = function() {
        if (!verifyVideo) return;
        
        const canvas = verifyCanvas;
        const context = canvas.getContext('2d');
        
        canvas.width = verifyVideo.videoWidth;
        canvas.height = verifyVideo.videoHeight;
        context.drawImage(verifyVideo, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(function(blob) {
            verifyFaceAgainstDatabase(blob);
        }, 'image/jpeg', 0.95);
        
        if (verifyVideoStream) {
            verifyVideoStream.getTracks().forEach(track => track.stop());
            verifyCameraPreview.style.display = 'none';
            openVerifyCameraBtn.disabled = false;
            captureVerifyBtn.disabled = true;
        }
    };

    async function verifyFaceAgainstDatabase(blob) {
        const formData = new FormData();
        formData.append('image', blob, 'verify.jpg');
        
        if (!verificationResult) return;
        
        verificationResult.style.display = 'block';
        verificationResult.innerHTML = '<p style="color: #666;">Verifying...</p>';
        
        try {
            const response = await fetch('/auth/verify-authorized', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (data.verified) {
                verificationResult.innerHTML = `
                    <div style="background: #d4edda; color: #155724; padding: 10px; border-radius: 5px;">
                        <strong>✅ Verified!</strong><br>
                        Welcome, ${data.person_name}!<br>
                        Confidence: ${data.confidence.toFixed(1)}%
                    </div>
                `;
                
                // Update face result on page 3 if exists
                if (faceResult) {
                    faceResult.textContent = `✅ Authorized: ${data.person_name}`;
                    faceResult.style.color = '#4cc9f0';
                }
            } else if (data.face_detected) {
                if (data.confidence) {
                    verificationResult.innerHTML = `
                        <div style="background: #fff3cd; color: #856404; padding: 10px; border-radius: 5px;">
                            <strong>⚠️ Not Authorized</strong><br>
                            Face detected but confidence too low (${data.confidence.toFixed(1)}%)<br>
                            ${data.message || 'Please try again with better lighting.'}
                        </div>
                    `;
                } else {
                    verificationResult.innerHTML = `
                        <div style="background: #fff3cd; color: #856404; padding: 10px; border-radius: 5px;">
                            <strong>⚠️ Not Authorized</strong><br>
                            Face detected but not in authorized list.
                        </div>
                    `;
                }
                if (faceResult) {
                    faceResult.textContent = '❌ Unauthorized Face';
                    faceResult.style.color = '#f94144';
                }
            } else {
                verificationResult.innerHTML = `
                    <div style="background: #f8d7da; color: #721c24; padding: 10px; border-radius: 5px;">
                        <strong>❌ No Face Detected</strong><br>
                        Please position your face clearly.
                    </div>
                `;
                if (faceResult) {
                    faceResult.textContent = '❌ No Face Detected';
                    faceResult.style.color = '#f94144';
                }
            }
        } catch (error) {
            verificationResult.innerHTML = `<p style="color: #dc3545;">Error during verification</p>`;
        }
    }

    // ============ RESULT DISPLAY FUNCTIONS ============
    function displayAudioResult(data) {
        if (voiceResult) {
            voiceResult.textContent = data.result;
            voiceResult.style.color = data.result === 'REAL' ? '#4cc9f0' : '#f94144';
        }
        
        if (voiceConfidence && data.confidence) {
            voiceConfidence.textContent = `Confidence: ${(data.confidence * 100).toFixed(1)}%`;
        }
        
        if (data.result === 'SPOOFED' && data.attack_description && attackBadge) {
            attackBadge.style.display = 'inline-block';
            attackBadge.textContent = data.attack_description;
        }

        appState.audioResult = data;
    }

    function displayAllResults() {
        if (appState.audioResult) {
            displayAudioResult(appState.audioResult);
        }

        if (appState.faceResult && faceResult) {
            if (appState.faceResult.face_detected) {
                faceResult.textContent = `✅ Face Detected (${appState.faceResult.num_faces})`;
                faceResult.style.color = '#4cc9f0';
                if (appState.faceResult.faces && appState.faceResult.faces.length > 0 && faceDetails) {
                    const face = appState.faceResult.faces[0];
                    faceDetails.textContent = `Position: (${face.x}, ${face.y}) Size: ${face.width}x${face.height}`;
                }
            } else {
                faceResult.textContent = '❌ No Face Detected';
                faceResult.style.color = '#f94144';
            }
        }

        if (appState.objectResult && objectResult) {
            if (appState.objectResult.detections && appState.objectResult.detections.length) {
                objectResult.textContent = `⚠️ ${appState.objectResult.count} Objects Detected`;
                objectResult.style.color = appState.objectResult.high_risk_detected ? '#f94144' : '#4cc9f0';
                
                let list = '';
                appState.objectResult.detections.forEach(det => {
                    const risk = det.is_high_risk ? '⚠️' : '✅';
                    list += `<div>${risk} ${det.class} (${(det.confidence*100).toFixed(1)}%)</div>`;
                });
                if (objectList) objectList.innerHTML = list;
                
                if (appState.objectResult.high_risk_detected && highRiskAlert) {
                    highRiskAlert.style.display = 'block';
                    highRiskAlert.textContent = '⚠️ HIGH-RISK OBJECT DETECTED!';
                }
            } else {
                objectResult.textContent = '✅ No Objects Detected';
                objectResult.style.color = '#4cc9f0';
            }
        }

        if (appState.capturedImage && resultImage && imagePreviewContainer) {
            const url = URL.createObjectURL(appState.capturedImage);
            resultImage.src = url;
            imagePreviewContainer.style.display = 'block';
        }

        const allChecksPass = 
            appState.audioResult?.result === 'REAL' &&
            (!checkFace || !checkFace.checked || appState.faceResult?.face_detected) &&
            (!checkObjects || !checkObjects.checked || !appState.objectResult?.high_risk_detected);

        if (authenticateCheck) authenticateCheck.disabled = !allChecksPass;
    }

    // ============ AUTHENTICATION ============
    if (authenticateCheck) {
        authenticateCheck.addEventListener('change', function() {
            if (authenticateBtn) authenticateBtn.disabled = !this.checked;
        });
    }

    if (authenticateBtn) {
        authenticateBtn.addEventListener('click', function() {
            const allChecksPass = 
                appState.audioResult?.result === 'REAL' &&
                (!checkFace || !checkFace.checked || appState.faceResult?.face_detected) &&
                (!checkObjects || !checkObjects.checked || !appState.objectResult?.high_risk_detected);

            if (allChecksPass && authenticateCheck && authenticateCheck.checked) {
                if (decisionCard) {
                    decisionCard.style.display = 'flex';
                    decisionCard.className = 'decision-card granted';
                }
                if (decisionIcon) decisionIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
                if (decisionTitle) decisionTitle.textContent = 'ACCESS GRANTED';
                if (decisionMessage) decisionMessage.textContent = 'Authentication successful - All checks passed';
                
                console.log('✅ Authentication granted at', new Date().toISOString());
            } else {
                if (decisionCard) {
                    decisionCard.style.display = 'flex';
                    decisionCard.className = 'decision-card denied';
                }
                if (decisionIcon) decisionIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
                if (decisionTitle) decisionTitle.textContent = 'ACCESS DENIED';
                if (decisionMessage) decisionMessage.textContent = 'Authentication failed - Conditions not met';
            }
        });
    }

    // ============ UTILITY FUNCTIONS ============
    window.restartProcess = function() {
        appState = {
            currentPage: 1,
            audioResult: null,
            capturedImage: null,
            faceResult: null,
            objectResult: null,
            audioFile: null,
            recordedBlob: null
        };

        goToPage(1);
        if (filePreview) filePreview.style.display = 'none';
        if (recordPreview) recordPreview.style.display = 'none';
        if (analyzeAudioBtn) analyzeAudioBtn.disabled = true;
        if (analyzeRecordBtn) analyzeRecordBtn.disabled = true;
        if (imagePreview) imagePreview.style.display = 'none';
        if (analysisOptions) analysisOptions.style.display = 'none';
        if (decisionCard) decisionCard.style.display = 'none';
        if (authenticateCheck) {
            authenticateCheck.checked = false;
            authenticateCheck.disabled = true;
        }
        if (authenticateBtn) authenticateBtn.disabled = true;

        if (checkFace) checkFace.checked = true;
        if (checkObjects) checkObjects.checked = true;

        if (cameraStream) stopCamera();

        console.log('🔄 Process restarted');
    };

    window.playCurrentAudio = function() {
        if (currentAudioUrl) {
            if (audioPlayer) audioPlayer.pause();
            audioPlayer = new Audio(currentAudioUrl);
            audioPlayer.play().catch(e => console.error("Playback error:", e));
        }
    };

    // ============ DEBUG ============
    console.log("✅ Recording functions available:", {
        startRecording: typeof window.startRecording === 'function',
        stopRecording: typeof window.stopRecording === 'function',
        playRecording: typeof window.playRecording === 'function'
    });

    // ============ LOAD AUTHORIZED PERSONS ============
    loadAuthorizedPersons();

    // ============ INITIALIZE ============
    console.log('🎧 VoiceSecure initialized');
    goToPage(1);
});