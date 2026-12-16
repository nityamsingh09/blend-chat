// WebRTC Video Chat Handler for Bliend Chat

class WebRTCManager {
    constructor(localVideo, remoteVideo, userId, remoteUserId) {
        this.localVideo = localVideo;
        this.remoteVideo = remoteVideo;
        this.userId = userId;
        this.remoteUserId = remoteUserId;
        
        this.peerConnection = null;
        this.localStream = null;
        this.signalingChannel = null;
        
        this.isInitiator = false;
        this.iceCandidateQueue = [];
        
        this.onConnectionStateChange = null;
        this.onRemoteStreamReceived = null;
    }
    
    // Initialize WebRTC connection
    async initialize(isInitiator = false) {
        try {
            this.isInitiator = isInitiator;
            
            // Get user media
            this.localStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            
            // Display local video
            this.localVideo.srcObject = this.localStream;
            console.log('[WebRTC] ✓ Local video stream assigned');
            
            // Explicitly play local video
            await this.localVideo.play().catch(err => {
                console.warn('[WebRTC] Local video autoplay warning (non-critical):', err.message);
            });
            
            // Create peer connection
            this.peerConnection = new RTCPeerConnection(ICE_SERVERS);
            
            // Add local tracks to peer connection
            this.localStream.getTracks().forEach(track => {
                this.peerConnection.addTrack(track, this.localStream);
            });
            
            // Handle ICE candidates
            this.peerConnection.onicecandidate = async (event) => {
                if (event.candidate) {
                    console.log('[WebRTC] ━━━ Local ICE candidate generated');
                    console.log('[WebRTC] Candidate type:', event.candidate.type);
                    console.log('[WebRTC] Candidate protocol:', event.candidate.protocol);
                    
                    const result = await this.sendSignal('ice_candidate', {
                        candidate: event.candidate.toJSON()
                    });
                    
                    if (!result.success) {
                        console.error('[WebRTC] ❌ Failed to send ICE candidate:', result.error);
                        // Don't throw - ICE candidates can be retried
                    }
                } else {
                    console.log('[WebRTC] ━━━ ICE gathering complete (null candidate received)');
                }
            };
            
            // Handle remote stream
            this.peerConnection.ontrack = (event) => {
                console.log('[WebRTC] ━━━ Remote track received:', event.track.kind);
                console.log('[WebRTC] Track ID:', event.track.id);
                console.log('[WebRTC] Stream ID:', event.streams[0]?.id);
                
                if (this.remoteVideo.srcObject !== event.streams[0]) {
                    this.remoteVideo.srcObject = event.streams[0];
                    console.log('[WebRTC] ✓ Remote stream assigned to video element');
                    
                    // Explicitly play the remote video (required by some browsers)
                    this.remoteVideo.play()
                        .then(() => {
                            console.log('[WebRTC] ✓ Remote video playing');
                            if (this.onRemoteStreamReceived) {
                                this.onRemoteStreamReceived();
                            }
                        })
                        .catch(error => {
                            console.error('[WebRTC] Remote video play error:', error);
                            // Try muted autoplay as fallback
                            this.remoteVideo.muted = true;
                            this.remoteVideo.play()
                                .then(() => {
                                    console.log('[WebRTC] ✓ Remote video playing (muted)');
                                    if (this.onRemoteStreamReceived) {
                                        this.onRemoteStreamReceived();
                                    }
                                })
                                .catch(err => console.error('[WebRTC] Muted play also failed:', err));
                        });
                }
            };
            
            // Handle connection state changes
            this.peerConnection.onconnectionstatechange = () => {
                const state = this.peerConnection.connectionState;
                console.log('[WebRTC] ━━━ Connection state:', state);
                
                if (this.onConnectionStateChange) {
                    this.onConnectionStateChange(state);
                }
                
                if (state === 'connected') {
                    console.log('[WebRTC] ✅ PEER CONNECTION ESTABLISHED');
                } else if (state === 'failed' || state === 'disconnected') {
                    console.log('[WebRTC] ❌ Connection', state);
                    if (state === 'failed') {
                        this.handleConnectionFailure();
                    }
                }
            };
            
            // Handle ICE connection state
            this.peerConnection.oniceconnectionstatechange = () => {
                const iceState = this.peerConnection.iceConnectionState;
                console.log('[WebRTC] ━━━ ICE state:', iceState);
                
                if (iceState === 'connected' || iceState === 'completed') {
                    console.log('[WebRTC] ✅ ICE CONNECTION READY');
                } else if (iceState === 'failed') {
                    console.log('[WebRTC] ❌ ICE connection failed - may need TURN servers');
                }
            };
            
            // Handle signaling state changes
            this.peerConnection.onsignalingstatechange = () => {
                const signalingState = this.peerConnection.signalingState;
                console.log('[WebRTC] ━━━ Signaling state:', signalingState);
            };
            
            // Handle ICE gathering state changes
            this.peerConnection.onicegatheringstatechange = () => {
                const gatheringState = this.peerConnection.iceGatheringState;
                console.log('[WebRTC] ━━━ ICE gathering state:', gatheringState);
                
                if (gatheringState === 'complete') {
                    console.log('[WebRTC] ✓ All local ICE candidates have been gathered');
                }
            };
            
            console.log('[WebRTC] ✓ Peer connection created and configured');
            console.log('[WebRTC] Local tracks added:', this.localStream.getTracks().length);
            
            // Subscribe to signaling channel
            // Note: If initiator, offer will be created after subscription is ready
            await this.subscribeToSignaling();
            
            return { success: true };
        } catch (error) {
            console.error('WebRTC initialization error:', error);
            return { success: false, message: error.message };
        }
    }
    
    // Create and send offer
    async createOffer() {
        try {
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('[WebRTC] INITIATOR: Creating offer...');
            console.log('[WebRTC] Local user:', this.userId);
            console.log('[WebRTC] Remote user:', this.remoteUserId);
            
            const offer = await this.peerConnection.createOffer({
                offerToReceiveVideo: true,
                offerToReceiveAudio: true
            });
            
            await this.peerConnection.setLocalDescription(offer);
            console.log('[WebRTC] ✓ Local description (offer) set');
            console.log('[WebRTC] SDP type:', offer.type);
            
            const result = await this.sendSignal('offer', {
                sdp: offer.sdp,
                type: offer.type
            });
            
            if (!result.success) {
                console.error('[WebRTC] ❌ Failed to send offer:', result.error);
                throw new Error('Failed to send offer: ' + (result.error?.message || 'Unknown error'));
            }
            
            console.log('[WebRTC] ✓ Offer sent to', this.remoteUserId);
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        } catch (error) {
            console.error('[WebRTC] ❌ Create offer error:', error);
            throw error;
        }
    }
    
    // Handle received offer
    async handleOffer(offerData) {
        try {
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('[WebRTC] RESPONDER: Received offer');
            console.log('[WebRTC] Local user:', this.userId);
            console.log('[WebRTC] Remote user:', this.remoteUserId);
            console.log('[WebRTC] SDP type:', offerData.type);
            
            const offer = new RTCSessionDescription({
                sdp: offerData.sdp,
                type: offerData.type
            });
            
            await this.peerConnection.setRemoteDescription(offer);
            console.log('[WebRTC] ✓ Remote description (offer) set');
            
            // Create and send answer
            const answer = await this.peerConnection.createAnswer();
            await this.peerConnection.setLocalDescription(answer);
            console.log('[WebRTC] ✓ Local description (answer) set');
            
            const result = await this.sendSignal('answer', {
                sdp: answer.sdp,
                type: answer.type
            });
            
            if (!result.success) {
                console.error('[WebRTC] ❌ Failed to send answer:', result.error);
                throw new Error('Failed to send answer: ' + (result.error?.message || 'Unknown error'));
            }
            
            console.log('[WebRTC] ✓ Answer sent to', this.remoteUserId);
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            
            // Process queued ICE candidates
            this.processIceCandidateQueue();
        } catch (error) {
            console.error('[WebRTC] ❌ Handle offer error:', error);
            throw error;
        }
    }
    
    // Handle received answer
    async handleAnswer(answerData) {
        try {
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('[WebRTC] INITIATOR: Received answer');
            console.log('[WebRTC] SDP type:', answerData.type);
            
            const answer = new RTCSessionDescription({
                sdp: answerData.sdp,
                type: answerData.type
            });
            
            await this.peerConnection.setRemoteDescription(answer);
            console.log('[WebRTC] ✓ Remote description (answer) set');
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            
            // Process queued ICE candidates
            this.processIceCandidateQueue();
        } catch (error) {
            console.error('[WebRTC] ❌ Handle answer error:', error);
        }
    }
    
    // Handle ICE candidate
    async handleIceCandidate(candidateData) {
        try {
            console.log('[WebRTC] ━━━ Processing remote ICE candidate');
            console.log('[WebRTC] Candidate data:', candidateData.candidate);
            
            const candidate = new RTCIceCandidate(candidateData.candidate);
            
            // If remote description is set, add candidate immediately
            if (this.peerConnection.remoteDescription) {
                await this.peerConnection.addIceCandidate(candidate);
                console.log('[WebRTC] ✓ ICE candidate added immediately');
            } else {
                // Queue candidate for later
                this.iceCandidateQueue.push(candidate);
                console.log('[WebRTC] ⏳ ICE candidate queued (remote description not ready yet)');
                console.log('[WebRTC] Queue size:', this.iceCandidateQueue.length);
            }
        } catch (error) {
            console.error('[WebRTC] ❌ Handle ICE candidate error:', error);
            console.error('[WebRTC] Problematic candidate:', candidateData);
        }
    }
    
    // Process queued ICE candidates
    async processIceCandidateQueue() {
        console.log(`[WebRTC] Processing ${this.iceCandidateQueue.length} queued ICE candidates`);
        
        while (this.iceCandidateQueue.length > 0) {
            const candidate = this.iceCandidateQueue.shift();
            try {
                await this.peerConnection.addIceCandidate(candidate);
                console.log('[WebRTC] ✓ Queued ICE candidate added');
            } catch (error) {
                console.error('[WebRTC] Error adding queued candidate:', error);
            }
        }
    }
    
    // Send signaling message via Supabase
    async sendSignal(type, data) {
        try {
            const client = window.supabaseClient;
            if (!client) {
                console.error('[WebRTC] ❌ Supabase client not initialized');
                return { success: false, error: 'Supabase client not initialized' };
            }
            
            // CRITICAL FIX: Always get the AUTHENTICATED user's ID directly
            // Do NOT trust this.userId - always verify against auth.getUser()
            const { data: { user }, error: authError } = await client.auth.getUser();
            
            if (authError) {
                console.error('[WebRTC] ❌ Auth error:', authError);
                return { success: false, error: authError };
            }
            
            if (!user || !user.id) {
                console.error('[WebRTC] ❌ Not authenticated - cannot send signal');
                return { success: false, error: 'User not authenticated' };
            }
            
            // ALWAYS use the authenticated user's ID as sender_id
            const authenticatedUserId = user.id;
            
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log(`[WebRTC] 📤 Preparing to send signal: ${type}`);
            console.log('[WebRTC] Authenticated user ID (auth.uid()):', authenticatedUserId);
            console.log('[WebRTC] this.userId (from constructor):', this.userId);
            console.log('[WebRTC] this.remoteUserId (partner):', this.remoteUserId);
            console.log('[WebRTC] Using as sender_id:', authenticatedUserId);
            console.log('[WebRTC] Using as receiver_id:', this.remoteUserId);
            
            // Verify receiver_id is not the same as sender_id
            if (authenticatedUserId === this.remoteUserId) {
                console.error('[WebRTC] ❌ CRITICAL: sender_id equals receiver_id!');
                console.error('[WebRTC] Cannot send signal to yourself');
                return { success: false, error: 'sender_id equals receiver_id' };
            }
            
            // Build signaling payload with AUTHENTICATED user as sender
            const signalPayload = {
                sender_id: authenticatedUserId,  // ALWAYS authenticated user
                receiver_id: this.remoteUserId,  // Partner's ID
                signal_type: type,
                signal_data: data
            };
            
            console.log('[WebRTC] Signal payload:');
            console.log('[WebRTC]   sender_id:', signalPayload.sender_id);
            console.log('[WebRTC]   receiver_id:', signalPayload.receiver_id);
            console.log('[WebRTC]   signal_type:', signalPayload.signal_type);
            
            const { data: insertedData, error } = await client
                .from('signaling')
                .insert(signalPayload)
                .select()
                .single();
            
            if (error) {
                console.error('[WebRTC] ❌ Send signal FAILED');
                console.error('[WebRTC] Error code:', error.code);
                console.error('[WebRTC] Error message:', error.message);
                console.error('[WebRTC] Error details:', error.details);
                console.error('[WebRTC] Error hint:', error.hint);
                console.error('[WebRTC] Payload that failed:', JSON.stringify(signalPayload, null, 2));
                
                if (error.code === '42501') {
                    console.error('[WebRTC] ━━━ RLS POLICY VIOLATION ━━━');
                    console.error('[WebRTC] The signaling table RLS policy rejected this insert');
                    console.error('[WebRTC] Policy requires: auth.uid() = sender_id AND sender_id <> receiver_id');
                    console.error('[WebRTC] auth.uid():', authenticatedUserId);
                    console.error('[WebRTC] sender_id:', signalPayload.sender_id);
                    console.error('[WebRTC] receiver_id:', signalPayload.receiver_id);
                    console.error('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                }
                console.error('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                
                // Return error so caller can handle it
                return { success: false, error: error };
            }
            
            console.log(`[WebRTC] ✅ Signal sent successfully: ${type}`);
            console.log('[WebRTC] Signal ID:', insertedData?.id);
            console.log('[WebRTC] Created at:', insertedData?.created_at);
            console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            
            return { success: true, data: insertedData };
            
        } catch (error) {
            console.error('[WebRTC] ❌ Send signal exception:', error);
            console.error('[WebRTC] Exception details:', error.stack);
            return { success: false, error: error };
        }
    }
    
    // Subscribe to signaling messages
    async subscribeToSignaling() {
        const client = window.supabaseClient;
        if (!client) {
            console.error('[WebRTC] ❌ Cannot subscribe: Supabase client not initialized');
            return;
        }
        
        // CRITICAL: Verify this.userId matches authenticated user
        const { data: { user }, error: authError } = await client.auth.getUser();
        
        if (authError || !user) {
            console.error('[WebRTC] ❌ Cannot subscribe: Not authenticated');
            return;
        }
        
        const authenticatedUserId = user.id;
        
        console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('[WebRTC] Setting up signaling subscription');
        console.log('[WebRTC] Authenticated user ID:', authenticatedUserId);
        console.log('[WebRTC] this.userId (from constructor):', this.userId);
        console.log('[WebRTC] this.remoteUserId (partner):', this.remoteUserId);
        console.log('[WebRTC] Role:', this.isInitiator ? 'INITIATOR' : 'RESPONDER');
        
        // ALWAYS use authenticated user ID for subscription filter
        const myUserId = authenticatedUserId;
        
        console.log('[WebRTC] Subscribing to signals where receiver_id =', myUserId);
        console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        
        this.signalingChannel = client
            .channel('signaling-' + myUserId)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'signaling',
                    filter: `receiver_id=eq.${myUserId}`  // Use authenticated user ID
                },
                async (payload) => {
                    const signal = payload.new;
                    
                    console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                    console.log(`[WebRTC] 📥 Signal received: ${signal.signal_type}`);
                    console.log('[WebRTC] Signal ID:', signal.id);
                    console.log('[WebRTC] From (sender_id):', signal.sender_id);
                    console.log('[WebRTC] To (receiver_id):', signal.receiver_id);
                    console.log('[WebRTC] My ID:', myUserId);
                    console.log('[WebRTC] Expected sender (partner):', this.remoteUserId);
                    console.log('[WebRTC] Created at:', signal.created_at);
                    
                    // Verify signal is for me
                    if (signal.receiver_id !== myUserId) {
                        console.error('[WebRTC] ⚠️  Signal not for me! receiver_id:', signal.receiver_id, 'my ID:', myUserId);
                        console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        return;
                    }
                    
                    // Only process signals from current remote peer
                    if (signal.sender_id !== this.remoteUserId) {
                        console.log(`[WebRTC] ⚠️  IGNORING signal from ${signal.sender_id} (expected ${this.remoteUserId})`);
                        console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        return;
                    }
                    
                    console.log('[WebRTC] ✓ Signal is for me and from correct peer, processing...');
                    
                    // Handle different signal types
                    switch (signal.signal_type) {
                        case 'offer':
                            console.log('[WebRTC] Processing OFFER');
                            await this.handleOffer(signal.signal_data);
                            break;
                        case 'answer':
                            console.log('[WebRTC] Processing ANSWER');
                            await this.handleAnswer(signal.signal_data);
                            break;
                        case 'ice_candidate':
                            console.log('[WebRTC] Processing ICE_CANDIDATE');
                            await this.handleIceCandidate(signal.signal_data);
                            break;
                        default:
                            console.log('[WebRTC] ⚠️  Unknown signal type:', signal.signal_type);
                    }
                    
                    console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                    
                    // Mark signal as read
                    const markReadResult = await client
                        .from('signaling')
                        .update({ is_read: true })
                        .eq('id', signal.id);
                    
                    if (markReadResult.error) {
                        console.warn('[WebRTC] Could not mark signal as read:', markReadResult.error.message);
                    }
                }
            )
            .subscribe((status) => {
                console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                console.log('[WebRTC] Signaling subscription status:', status);
                console.log('[WebRTC] Channel:', 'signaling-' + this.userId);
                console.log('[WebRTC] Listening for signals to:', this.userId);
                console.log('[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                
                // If initiator and subscription is ready, create offer
                if (status === 'SUBSCRIBED' && this.isInitiator) {
                    console.log('[WebRTC] ✓ Subscription ready');
                    console.log('[WebRTC] ⏰ Creating offer in 1 second (allowing responder to subscribe)...');
                    // Small delay to ensure other peer is also subscribed
                    setTimeout(() => {
                        console.log('[WebRTC] ⏰ Delay complete, creating offer now...');
                        this.createOffer();
                    }, 1000);
                } else if (status === 'SUBSCRIBED' && !this.isInitiator) {
                    console.log('[WebRTC] ✓ Responder subscription ready, waiting for offer...');
                } else if (status === 'CHANNEL_ERROR') {
                    console.error('[WebRTC] ❌ Signaling subscription error');
                } else if (status === 'TIMED_OUT') {
                    console.error('[WebRTC] ❌ Signaling subscription timed out');
                } else if (status === 'CLOSED') {
                    console.log('[WebRTC] Signaling subscription closed');
                }
            });
    }
    
    // Handle connection failure
    handleConnectionFailure() {
        console.error('WebRTC connection failed');
        
        // Note: This likely means TURN servers are needed
        // Connection failures are common without TURN in restrictive networks
        
        if (this.onConnectionStateChange) {
            this.onConnectionStateChange('failed');
        }
    }
    
    // Toggle microphone
    toggleMicrophone() {
        if (this.localStream) {
            const audioTrack = this.localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                return audioTrack.enabled;
            }
        }
        return false;
    }
    
    // Toggle camera
    toggleCamera() {
        if (this.localStream) {
            const videoTrack = this.localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                return videoTrack.enabled;
            }
        }
        return false;
    }
    
    // Check if microphone is enabled
    isMicrophoneEnabled() {
        if (this.localStream) {
            const audioTrack = this.localStream.getAudioTracks()[0];
            return audioTrack ? audioTrack.enabled : false;
        }
        return false;
    }
    
    // Check if camera is enabled
    isCameraEnabled() {
        if (this.localStream) {
            const videoTrack = this.localStream.getVideoTracks()[0];
            return videoTrack ? videoTrack.enabled : false;
        }
        return false;
    }
    
    // Close connection and cleanup
    async close() {
        try {
            console.log('[WebRTC] Closing connection...');
            
            // Stop local stream
            if (this.localStream) {
                this.localStream.getTracks().forEach(track => track.stop());
                this.localStream = null;
            }
            
            // Close peer connection
            if (this.peerConnection) {
                this.peerConnection.close();
                this.peerConnection = null;
            }
            
            // Unsubscribe from signaling
            if (this.signalingChannel) {
                const client = window.supabaseClient;
                if (client) {
                    await client.removeChannel(this.signalingChannel);
                }
                this.signalingChannel = null;
            }
            
            // Clear video elements
            if (this.localVideo) {
                this.localVideo.srcObject = null;
            }
            if (this.remoteVideo) {
                this.remoteVideo.srcObject = null;
            }
            
            // Clean up signaling messages
            const client = window.supabaseClient;
            if (client) {
                await client
                    .from('signaling')
                    .delete()
                    .or(`sender_id.eq.${this.userId},receiver_id.eq.${this.userId}`);
            }
            
            console.log('[WebRTC] ✓ Connection closed');
        } catch (error) {
            console.error('[WebRTC] Close connection error:', error);
        }
    }
}

// Export WebRTCManager
window.WebRTCManager = WebRTCManager;
