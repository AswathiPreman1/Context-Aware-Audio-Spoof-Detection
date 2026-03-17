document.addEventListener('DOMContentLoaded', function() {
    // ============ STATE MANAGEMENT ============
    let appState = {
        currentPage: 1,
        audioResult: null,
        capturedImage: null,
        faceResult: null,
        objectResult: null,
        identityResult: null,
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

    // Camera elements (Page 2)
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
    const checkIdentity = document.getElementById('checkIdentity');

    // Progress elements
    const analysisProgress = document.getElementById('analysisProgress');
    const previewResults = document.getElementById('previewResults');
    const progressFace = document.getElementById('progressFace');
    const progressObjects = document.getElementById('progressObjects');
    const progressIdentity = document.getElementById('progressIdentity');
    const previewFaceBadge = document.getElementById('previewFaceBadge');
    const previewObjectsBadge = document.getElementById('previewObjectsBadge');
    const previewIdentityBadge = document.getElementById('previewIdentityBadge');
    const proceedBtn = document.getElementById('proceedToStep3Btn');

    // Authorized persons elements (Admin section)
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

    // Results elements (Page 3)
    const voiceResult = document.getElementById('voiceResult');
    const voiceConfidence = document.getElementById('voiceConfidence');
    const attackBadge = document.getElementById('attackBadge');
    const faceResult = document.getElementById('faceResult');
    const faceDetails = document.getElementById('faceDetails');
    const objectResult = document.getElementById('objectResult');
    const objectList = document.getElementById('objectList');
    const highRiskAlert = document.getElementById('highRiskAlert');
    const identityResult = document.getElementById('identityResult');
    const identityConfidence = document.getElementById('identityConfidence');
    const resultImage = document.getElementById('resultImage');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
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

    // Admin camera variables
    let authVideoStream = null;
    let verifyVideoStream = null;

    // ============ AUTHENTICATION LOGS ============
    let authLogs = [];

    // Function to add authentication log
    function addAuthenticationLog(result, decision, isAutomatic = false) {
        // Determine user name from various sources
        let userName = 'Unknown';
        if (result.identityResult?.person_name) {
            userName = result.identityResult.person_name;
        } else if (result.audioResult?.result === 'SPOOFED') {
            userName = 'SPOOFED_ATTEMPT';
        } else if (result.faceResult?.face_detected) {
            userName = 'Unknown User';
        }
        
        // Format voice confidence
        let voiceConfidence = 'N/A';
        if (result.audioResult?.confidence) {
            voiceConfidence = (result.audioResult.confidence * 100).toFixed(1) + '%';
        }
        
        // Format identity confidence
        let identityConfidence = 'N/A';
        if (result.identityResult?.confidence) {
            identityConfidence = result.identityResult.confidence.toFixed(1) + '%';
        }
        
        // Determine statuses based on voice spoofed state
        const isVoiceSpoofed = result.audioResult?.result === 'SPOOFED';
        
        let faceStatus = 'Not Detected';
        if (isVoiceSpoofed) {
            faceStatus = 'Skipped';
        } else if (result.faceResult?.face_detected) {
            faceStatus = 'Detected';
        }
        
        let objectsStatus = 'Safe';
        if (isVoiceSpoofed) {
            objectsStatus = 'Skipped';
        } else if (result.objectResult?.high_risk_detected) {
            objectsStatus = 'Risky';
        }
        
        let identityStatus = 'Failed';
        if (isVoiceSpoofed) {
            identityStatus = 'Skipped';
        } else if (result.identityResult?.verified) {
            identityStatus = 'Verified';
        }
        
        const log = {
            timestamp: new Date().toLocaleString(),
            user: userName,
            voiceStatus: result.audioResult?.result || 'N/A',
            voiceConfidence: voiceConfidence,
            attackType: result.audioResult?.attack_description || 'None',
            faceStatus: faceStatus,
            objectsStatus: objectsStatus,
            objectsCount: result.objectResult?.count || 0,
            identityStatus: identityStatus,
            identityConfidence: identityConfidence,
            finalDecision: decision,
            isAutomatic: isAutomatic
        };
        
        authLogs.unshift(log);
        if (authLogs.length > 50) authLogs.pop();
        
        // Always update logs if dashboard is open
        if (document.getElementById('adminDashboard') && 
            document.getElementById('adminDashboard').style.display === 'block') {
            displayAuthLogs();
        }
        
        console.log('📝 Authentication log added:', log);
        
        // Show alert to admin if it's a spoofed attempt
        if (result.audioResult?.result === 'SPOOFED' && 
            document.getElementById('adminDashboard').style.display === 'block') {
            showAdminAlert('⚠️ SPOOFED VOICE DETECTED!', 
                          `Attack Type: ${result.audioResult.attack_description || 'Unknown'}`);
        }
    }

    // Function to show admin alert
    function showAdminAlert(title, message) {
        const alertDiv = document.createElement('div');
        alertDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(220, 53, 69, 0.95);
            color: white;
            padding: 20px;
            border-radius: 10px;
            border-left: 5px solid #ffc107;
            box-shadow: 0 5px 15px rgba(0,0,0,0.3);
            z-index: 9999;
            max-width: 350px;
            animation: slideIn 0.3s ease;
        `;
        alertDiv.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                <i class="fas fa-exclamation-triangle" style="color: #ffc107; font-size: 24px;"></i>
                <strong style="font-size: 16px;">${title}</strong>
            </div>
            <p style="margin: 5px 0; font-size: 14px;">${message}</p>
            <p style="margin: 5px 0; font-size: 12px; color: #ffc107;">Time: ${new Date().toLocaleString()}</p>
            <button onclick="this.parentElement.remove()" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 5px 10px; border-radius: 5px; margin-top: 10px; cursor: pointer;">Dismiss</button>
        `;
        document.body.appendChild(alertDiv);
        
        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (alertDiv.parentElement) alertDiv.remove();
        }, 10000);
    }

    // Function to display authentication logs
    function displayAuthLogs() {
        const tbody = document.getElementById('logsBody');
        if (!tbody) return;
        
        if (authLogs.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; color: #adb5bd; padding: 40px;">
                        <i class="fas fa-info-circle"></i> No authentication logs yet
                    </td>
                </tr>
            `;
            return;
        }
        
        let html = '';
        authLogs.forEach(log => {
            const decisionClass = log.finalDecision === 'GRANTED' ? 'granted-badge' : 'denied-badge';
            const voiceClass = log.voiceStatus === 'REAL' ? 'text-success' : 'text-danger';
            
            // Add threat indicator for spoofed attempts
            const threatIcon = (log.attackType !== 'None' && log.attackType !== 'GENUINE HUMAN VOICE') ? 
                '<i class="fas fa-exclamation-triangle" style="color: #ffc107; margin-left: 5px;" title="Threat Detected"></i>' : '';
            
            // Format attack type display
            let attackDisplay = '';
            if (log.attackType !== 'None' && log.attackType !== 'GENUINE HUMAN VOICE') {
                attackDisplay = `<br><small style="color: #f72585; font-weight: bold;">${log.attackType}</small>`;
            }
            
            // Add auto-logged indicator
            const autoLogged = log.isAutomatic ? 
                '<br><small style="color: #ffc107;">(Auto-logged)</small>' : '';
            
            html += `
                <tr>
                    <td>${log.timestamp}</td>
                    <td>
                        <strong>${log.user}</strong>
                        ${autoLogged}
                    </td>
                    <td>
                        <span class="${voiceClass}">${log.voiceStatus}</span> ${threatIcon}
                        ${attackDisplay}
                        <br><small>${log.voiceConfidence}</small>
                    </td>
                    <td>${log.faceStatus}</td>
                    <td>
                        ${log.objectsStatus}
                        ${log.objectsCount > 0 ? `<br><small>${log.objectsCount} objects</small>` : ''}
                    </td>
                    <td>
                        ${log.identityStatus}
                        ${log.identityConfidence !== 'N/A' ? `<br><small>${log.identityConfidence}</small>` : ''}
                    </td>
                    <td><span class="${decisionClass}">${log.finalDecision}</span></td>
                </tr>
            `;
        });
        
        tbody.innerHTML = html;
    }

    // ============ PAGE NAVIGATION ============
    function goToPage(pageNum) {
        Object.values(pages).forEach(p => p.classList.remove('active'));
        Object.values(steps).forEach(s => s.classList.remove('active'));
        
        pages[pageNum].classList.add('active');
        steps[pageNum].classList.add('active');
        appState.currentPage = pageNum;

        if (pageNum !== 2 && cameraStream) {
            stopCamera();
        }
    }

    // ============ AUDIO FUNCTIONS ============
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

    // ============ RECORDING FUNCTIONS ============
    window.startRecording = async function() {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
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
                }
            };
            
            mediaRecorder.onstop = async () => {
                const webmBlob = new Blob(audioChunks, { type: 'audio/webm' });
                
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
            };
            
            mediaRecorder.start();
            recordingStartTime = Date.now();
            
            startRecordBtn.disabled = true;
            stopRecordBtn.disabled = false;
            recordStatusDot.classList.add('recording');
            recordStatusText.textContent = 'Recording...';
            
            recordingInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - recordingStartTime) / 1000);
                recordDuration.textContent = elapsed;
            }, 1000);
            
        } catch (err) {
            alert('Error accessing microphone: ' + err.message);
        }
    };

    window.stopRecording = function() {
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
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            
            if (data.success) {
                appState.audioResult = data;
                currentAudioUrl = `/uploads/${data.filename}`;
                
                if (data.result === 'SPOOFED') {
                    // Clear any previous image results
                    appState.capturedImage = null;
                    appState.faceResult = null;
                    appState.objectResult = null;
                    appState.identityResult = null;
                    
                    // Update UI to show spoofed result
                    displayAudioResult(data);
                    
                    // Set other results to show SKIPPED
                    if (faceResult) {
                        faceResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        faceResult.style.color = '#adb5bd';
                    }
                    if (objectResult) {
                        objectResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        objectResult.style.color = '#adb5bd';
                    }
                    if (identityResult) {
                        identityResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        identityResult.style.color = '#adb5bd';
                    }
                    if (faceDetails) faceDetails.textContent = '';
                    if (objectList) objectList.innerHTML = '';
                    if (identityConfidence) identityConfidence.textContent = '';
                    if (highRiskAlert) highRiskAlert.style.display = 'none';
                    if (imagePreviewContainer) imagePreviewContainer.style.display = 'none';
                    
                    // Add to logs automatically for spoofed attempt
                    addAuthenticationLog(appState, 'DENIED (SPOOFED)', true);
                    
                    goToPage(3);
                    
                } else {
                    // Voice is REAL, proceed to image capture
                    goToPage(2);
                }
            } else {
                alert('Analysis failed: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            alert('Error analyzing audio');
        } finally {
            audioLoading.style.display = 'none';
        }
    }

    async function analyzeRecording() {
        if (!appState.recordedBlob) {
            alert('No recording available');
            return;
        }
        
        audioLoading.style.display = 'flex';
        
        try {
            const arrayBuffer = await appState.recordedBlob.arrayBuffer();
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            const wavBlob = audioBufferToWav(audioBuffer);
            
            const formData = new FormData();
            formData.append('audio', wavBlob, 'recording.wav');
            
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            
            if (data.success) {
                appState.audioResult = data;
                currentAudioUrl = `/uploads/${data.filename}`;
                
                if (data.result === 'REAL') {
                    goToPage(2);
                } else {
                    // Clear any previous image results
                    appState.capturedImage = null;
                    appState.faceResult = null;
                    appState.objectResult = null;
                    appState.identityResult = null;
                    
                    displayAudioResult(data);
                    
                    // Set other results to show SKIPPED
                    if (faceResult) {
                        faceResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        faceResult.style.color = '#adb5bd';
                    }
                    if (objectResult) {
                        objectResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        objectResult.style.color = '#adb5bd';
                    }
                    if (identityResult) {
                        identityResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                        identityResult.style.color = '#adb5bd';
                    }
                    if (faceDetails) faceDetails.textContent = '';
                    if (objectList) objectList.innerHTML = '';
                    if (identityConfidence) identityConfidence.textContent = '';
                    if (highRiskAlert) highRiskAlert.style.display = 'none';
                    if (imagePreviewContainer) imagePreviewContainer.style.display = 'none';
                    
                    // Add to logs automatically for spoofed attempt
                    addAuthenticationLog(appState, 'DENIED (SPOOFED)', true);
                    
                    goToPage(3);
                }
            } else {
                alert('Analysis failed: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            alert('Error processing recording: ' + error.message);
        } finally {
            audioLoading.style.display = 'none';
        }
    }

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

    // ============ COMBINED ANALYZE IMAGE FUNCTION ============
    async function analyzeImage() {
        if (!appState.capturedImage) {
            alert('No image captured');
            return;
        }
        
        imageLoading.style.display = 'flex';
        analysisProgress.style.display = 'block';
        previewResults.style.display = 'flex';
        
        // Reset previous results
        appState.faceResult = null;
        appState.objectResult = null;
        appState.identityResult = null;
        
        // Reset progress indicators
        progressFace.className = 'progress-step';
        progressObjects.className = 'progress-step';
        progressIdentity.className = 'progress-step';
        
        // Update preview badges
        previewFaceBadge.innerHTML = '⏳ Face: Processing...';
        previewObjectsBadge.innerHTML = '⏳ Objects: Processing...';
        previewIdentityBadge.innerHTML = '⏳ Identity: Processing...';
        
        try {
            const promises = [];
            
            // Run face verification if checked
            if (checkFace && checkFace.checked) {
                progressFace.classList.add('active');
                
                const faceFormData = new FormData();
                faceFormData.append('image', appState.capturedImage, 'face_capture.jpg');
                
                promises.push(
                    fetch('/verify-face', { method: 'POST', body: faceFormData })
                    .then(res => res.json())
                    .then(data => {
                        appState.faceResult = data;
                        progressFace.classList.remove('active');
                        progressFace.classList.add('completed');
                        if (data.face_detected) {
                            previewFaceBadge.innerHTML = '✅ Face: Detected';
                        } else {
                            previewFaceBadge.innerHTML = '❌ Face: Not Detected';
                        }
                    })
                    .catch(err => {
                        appState.faceResult = { error: err.message, face_detected: false };
                        previewFaceBadge.innerHTML = '❌ Face: Error';
                    })
                );
            }

            // Run object detection if checked
            if (checkObjects && checkObjects.checked) {
                progressObjects.classList.add('active');
                
                const objectFormData = new FormData();
                objectFormData.append('image', appState.capturedImage, 'object_capture.jpg');
                
                promises.push(
                    fetch('/detect-objects', { method: 'POST', body: objectFormData })
                    .then(res => res.json())
                    .then(data => {
                        appState.objectResult = data;
                        progressObjects.classList.remove('active');
                        progressObjects.classList.add('completed');
                        if (data.detections?.length > 0) {
                            previewObjectsBadge.innerHTML = `⚠️ Objects: ${data.count} found`;
                        } else {
                            previewObjectsBadge.innerHTML = '✅ Objects: None';
                        }
                    })
                    .catch(err => {
                        appState.objectResult = { error: err.message, detections: [] };
                        previewObjectsBadge.innerHTML = '❌ Objects: Error';
                    })
                );
            }

            // Run identity verification if checked
            if (checkIdentity && checkIdentity.checked) {
                progressIdentity.classList.add('active');
                
                const identityFormData = new FormData();
                identityFormData.append('image', appState.capturedImage, 'identity_capture.jpg');
                
                promises.push(
                    fetch('/auth/verify-authorized', { method: 'POST', body: identityFormData })
                    .then(res => res.json())
                    .then(data => {
                        appState.identityResult = data;
                        progressIdentity.classList.remove('active');
                        progressIdentity.classList.add('completed');
                        if (data.verified) {
                            previewIdentityBadge.innerHTML = `✅ Identity: ${data.person_name}`;
                        } else if (data.face_detected) {
                            previewIdentityBadge.innerHTML = '❌ Identity: Not Authorized';
                        } else {
                            previewIdentityBadge.innerHTML = '❌ Identity: No Face';
                        }
                    })
                    .catch(err => {
                        appState.identityResult = { verified: false, face_detected: false };
                        previewIdentityBadge.innerHTML = '❌ Identity: Error';
                    })
                );
            }

            // Wait for all selected analyses
            if (promises.length > 0) {
                await Promise.all(promises);
            }

            // Hide progress, show proceed button
            analysisProgress.style.display = 'none';
            imageLoading.style.display = 'none';
            proceedBtn.style.display = 'flex';
            
        } catch (error) {
            alert('Error analyzing image: ' + error.message);
            imageLoading.style.display = 'none';
            analysisProgress.style.display = 'none';
        }
    }

    // ============ PROCEED TO STEP 3 ============
    window.proceedToStep3 = function() {
        displayAllResults();
        goToPage(3);
    }

    // ============ AUTHORIZED PERSONS FUNCTIONS ============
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
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: rgba(255,255,255,0.05); border-radius: 8px; margin-bottom: 8px;">
                    <div>
                        <strong style="color: white;">${person.name}</strong><br>
                        <small style="color: #adb5bd;">Added: ${person.added_date}</small>
                    </div>
                    <button onclick="removePerson('${person.id}')" style="background: rgba(249, 65, 68, 0.2); border: 1px solid #f94144; color: #f94144; padding: 5px 10px; border-radius: 5px; cursor: pointer;">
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
            } else {
                verificationResult.innerHTML = `
                    <div style="background: #f8d7da; color: #721c24; padding: 10px; border-radius: 5px;">
                        <strong>❌ No Face Detected</strong><br>
                        Please position your face clearly.
                    </div>
                `;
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
        const isVoiceSpoofed = appState.audioResult?.result === 'SPOOFED';
        
        // Display audio results
        if (appState.audioResult) {
            displayAudioResult(appState.audioResult);
        } else {
            if (voiceResult) {
                voiceResult.textContent = 'Pending';
                voiceResult.style.color = '#adb5bd';
            }
            if (voiceConfidence) voiceConfidence.textContent = '';
            if (attackBadge) attackBadge.style.display = 'none';
        }

        // If voice is SPOOFED, show appropriate messages and decision card
        if (isVoiceSpoofed) {
            if (faceResult) {
                faceResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                faceResult.style.color = '#adb5bd';
            }
            if (objectResult) {
                objectResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                objectResult.style.color = '#adb5bd';
            }
            if (identityResult) {
                identityResult.textContent = '⏭️ SKIPPED (Voice Spoofed)';
                identityResult.style.color = '#adb5bd';
            }
            if (faceDetails) faceDetails.textContent = '';
            if (objectList) objectList.innerHTML = '';
            if (identityConfidence) identityConfidence.textContent = '';
            if (highRiskAlert) highRiskAlert.style.display = 'none';
            if (imagePreviewContainer) imagePreviewContainer.style.display = 'none';
            
            // Show decision card automatically for spoofed
            if (decisionCard) {
                decisionCard.style.display = 'flex';
                decisionCard.className = 'decision-card denied';
                if (decisionIcon) decisionIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
                if (decisionTitle) decisionTitle.textContent = 'ACCESS DENIED';
                if (decisionMessage) decisionMessage.textContent = 'Authentication failed - Voice spoofing detected!';
            }
            return;
        }

        // Display face results
        if (appState.faceResult && faceResult) {
            if (appState.faceResult.face_detected) {
                faceResult.textContent = `✅ Face Detected (${appState.faceResult.num_faces || 1})`;
                faceResult.style.color = '#4cc9f0';
                if (appState.faceResult.faces?.length > 0 && faceDetails) {
                    const face = appState.faceResult.faces[0];
                    faceDetails.textContent = `Position: (${face.x}, ${face.y}) Size: ${face.width}x${face.height}`;
                }
            } else {
                faceResult.textContent = '❌ No Face Detected';
                faceResult.style.color = '#f94144';
            }
        } else if (faceResult) {
            faceResult.textContent = 'Pending';
            faceResult.style.color = '#adb5bd';
            if (faceDetails) faceDetails.textContent = '';
        }

        // Display object results
        if (appState.objectResult && objectResult) {
            if (appState.objectResult.detections?.length > 0) {
                objectResult.textContent = `⚠️ ${appState.objectResult.count} Objects Detected`;
                objectResult.style.color = appState.objectResult.high_risk_detected ? '#f94144' : '#4cc9f0';
                
                let list = '';
                appState.objectResult.detections.forEach(det => {
                    list += `<div>${det.is_high_risk ? '⚠️' : '✅'} ${det.class} (${(det.confidence*100).toFixed(1)}%)</div>`;
                });
                if (objectList) objectList.innerHTML = list;
                
                if (appState.objectResult.high_risk_detected && highRiskAlert) {
                    highRiskAlert.style.display = 'block';
                    highRiskAlert.textContent = '⚠️ HIGH-RISK OBJECT DETECTED!';
                }
            } else {
                objectResult.textContent = '✅ No Objects Detected';
                objectResult.style.color = '#4cc9f0';
                if (objectList) objectList.innerHTML = '';
                if (highRiskAlert) highRiskAlert.style.display = 'none';
            }
        } else if (objectResult) {
            objectResult.textContent = 'Pending';
            objectResult.style.color = '#adb5bd';
            if (objectList) objectList.innerHTML = '';
            if (highRiskAlert) highRiskAlert.style.display = 'none';
        }

        // Display identity results
        if (appState.identityResult && identityResult) {
            if (appState.identityResult.verified) {
                identityResult.textContent = `✅ Verified: ${appState.identityResult.person_name}`;
                identityResult.style.color = '#4cc9f0';
                if (identityConfidence) {
                    identityConfidence.textContent = `Confidence: ${appState.identityResult.confidence.toFixed(1)}%`;
                }
            } else if (appState.identityResult.face_detected) {
                identityResult.textContent = '❌ Not Authorized';
                identityResult.style.color = '#f94144';
                if (appState.identityResult.confidence) {
                    identityConfidence.textContent = `Confidence: ${appState.identityResult.confidence.toFixed(1)}%`;
                }
            } else {
                identityResult.textContent = '❌ No Face Detected';
                identityResult.style.color = '#f94144';
                if (identityConfidence) identityConfidence.textContent = '';
            }
        } else if (identityResult) {
            identityResult.textContent = 'Pending';
            identityResult.style.color = '#adb5bd';
            if (identityConfidence) identityConfidence.textContent = '';
        }

        // Display captured image only if exists
        if (appState.capturedImage && resultImage && imagePreviewContainer) {
            const url = URL.createObjectURL(appState.capturedImage);
            resultImage.src = url;
            imagePreviewContainer.style.display = 'block';
        } else if (imagePreviewContainer) {
            imagePreviewContainer.style.display = 'none';
        }
    }

    // ============ AUTHENTICATION ============
    if (authenticateBtn) {
        authenticateBtn.addEventListener('click', function() {
            const audioPass = !appState.audioResult || appState.audioResult?.result === 'REAL';
            const facePass = !checkFace || !checkFace.checked || appState.faceResult?.face_detected;
            const objectPass = !checkObjects || !checkObjects.checked || !appState.objectResult?.high_risk_detected;
            const identityPass = !checkIdentity || !checkIdentity.checked || appState.identityResult?.verified;
            
            const allChecksPass = audioPass && facePass && objectPass && identityPass;
            const isVoiceSpoofed = appState.audioResult?.result === 'SPOOFED';

            if (allChecksPass) {
                if (decisionCard) {
                    decisionCard.style.display = 'flex';
                    decisionCard.className = 'decision-card granted';
                }
                if (decisionIcon) decisionIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
                if (decisionTitle) decisionTitle.textContent = 'ACCESS GRANTED';
                if (decisionMessage) decisionMessage.textContent = 'Authentication successful - All checks passed';
                
                // Log the GRANTED attempt
                addAuthenticationLog(appState, 'GRANTED');
                
            } else {
                if (decisionCard) {
                    decisionCard.style.display = 'flex';
                    decisionCard.className = 'decision-card denied';
                }
                if (decisionIcon) decisionIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
                if (decisionTitle) decisionTitle.textContent = 'ACCESS DENIED';
                
                // Determine the reason for denial
                if (isVoiceSpoofed) {
                    decisionMessage.textContent = 'Authentication failed - Voice spoofing detected!';
                } else if (!audioPass) {
                    decisionMessage.textContent = 'Authentication failed - Voice authentication failed';
                } else if (!facePass) {
                    decisionMessage.textContent = 'Authentication failed - Face not detected';
                } else if (!objectPass) {
                    decisionMessage.textContent = 'Authentication failed - High-risk objects detected';
                } else if (!identityPass) {
                    decisionMessage.textContent = 'Authentication failed - Identity verification failed';
                } else {
                    decisionMessage.textContent = 'Authentication failed - Conditions not met';
                }
                
                // Log the DENIED attempt
                addAuthenticationLog(appState, 'DENIED');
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
            identityResult: null,
            audioFile: null,
            recordedBlob: null
        };

        goToPage(1);
        
        // Reset all UI elements
        if (filePreview) filePreview.style.display = 'none';
        if (recordPreview) recordPreview.style.display = 'none';
        if (analyzeAudioBtn) analyzeAudioBtn.disabled = true;
        if (analyzeRecordBtn) analyzeRecordBtn.disabled = true;
        if (imagePreview) imagePreview.style.display = 'none';
        if (analysisOptions) analysisOptions.style.display = 'none';
        if (decisionCard) decisionCard.style.display = 'none';
        
        // Reset result displays
        if (voiceResult) {
            voiceResult.textContent = 'Pending';
            voiceResult.style.color = '#adb5bd';
        }
        if (voiceConfidence) voiceConfidence.textContent = '';
        if (attackBadge) attackBadge.style.display = 'none';
        
        if (faceResult) {
            faceResult.textContent = 'Pending';
            faceResult.style.color = '#adb5bd';
        }
        if (faceDetails) faceDetails.textContent = '';
        
        if (objectResult) {
            objectResult.textContent = 'Pending';
            objectResult.style.color = '#adb5bd';
        }
        if (objectList) objectList.innerHTML = '';
        if (highRiskAlert) highRiskAlert.style.display = 'none';
        
        if (identityResult) {
            identityResult.textContent = 'Pending';
            identityResult.style.color = '#adb5bd';
        }
        if (identityConfidence) identityConfidence.textContent = '';
        
        if (analysisProgress) analysisProgress.style.display = 'none';
        if (previewResults) previewResults.style.display = 'none';
        if (proceedBtn) proceedBtn.style.display = 'none';

        if (checkFace) checkFace.checked = true;
        if (checkObjects) checkObjects.checked = true;
        if (checkIdentity) checkIdentity.checked = true;

        if (cameraStream) stopCamera();
        if (fileInput) fileInput.value = '';
        
        console.log('🔄 Process restarted - All state cleared');
    };

    window.playCurrentAudio = function() {
        if (currentAudioUrl) {
            if (audioPlayer) audioPlayer.pause();
            audioPlayer = new Audio(currentAudioUrl);
            audioPlayer.play().catch(e => console.error("Playback error:", e));
        }
    };

    // ============ ADMIN LOGIN FUNCTIONS ============
    window.adminLogin = function() {
        const username = document.getElementById('adminUsername').value;
        const password = document.getElementById('adminPassword').value;
        const errorDiv = document.getElementById('adminLoginError');
        
        if (username === 'admin' && password === 'admin123') {
            document.getElementById('adminLoginSection').style.display = 'none';
            document.getElementById('adminDashboard').style.display = 'block';
            if (errorDiv) errorDiv.style.display = 'none';
            displayAuthLogs();
        } else {
            if (errorDiv) errorDiv.style.display = 'block';
        }
    };

    window.adminLogout = function() {
        document.getElementById('adminLoginSection').style.display = 'block';
        document.getElementById('adminDashboard').style.display = 'none';
        
        const usernameField = document.getElementById('adminUsername');
        const passwordField = document.getElementById('adminPassword');
        if (usernameField) usernameField.value = '';
        if (passwordField) passwordField.value = '';
    };

    window.switchAdminTab = function(tab) {
        document.querySelectorAll('.admin-tab').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.admin-tab-content').forEach(content => content.classList.remove('active'));
        
        if (tab === 'persons') {
            document.querySelectorAll('.admin-tab')[0].classList.add('active');
            document.getElementById('tabPersons').classList.add('active');
        } else {
            document.querySelectorAll('.admin-tab')[1].classList.add('active');
            document.getElementById('tabLogs').classList.add('active');
            displayAuthLogs();
        }
    };

    window.exportLogs = function() {
        let csv = 'Timestamp,User,Voice Status,Attack Type,Face Status,Objects Status,Objects Count,Identity Status,Identity Confidence,Final Decision\n';
        
        authLogs.forEach(log => {
            csv += `"${log.timestamp}","${log.user}","${log.voiceStatus}","${log.attackType}","${log.faceStatus}","${log.objectsStatus}",${log.objectsCount},"${log.identityStatus}","${log.identityConfidence}","${log.finalDecision}"\n`;
        });
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `auth-logs-${new Date().toISOString().slice(0,10)}.csv`;
        a.click();
    };

    // ============ LOAD AUTHORIZED PERSONS ============
    loadAuthorizedPersons();

    // ============ INITIALIZE ============
    console.log('🎧 VoiceSecure initialized with single-camera for all analyses');
    goToPage(1);
});