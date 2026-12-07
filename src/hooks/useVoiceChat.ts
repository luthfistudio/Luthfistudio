import { useCallback, useEffect, useRef, useState } from 'react';
import { RoomPlayer } from '../../shared/gameTypes';

interface UseVoiceChatParams {
  wsRef: React.MutableRefObject<WebSocket | null>;
  myUserId: string | null;
  roomId: string | null;
  players: RoomPlayer[];
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useVoiceChat({ wsRef, myUserId, roomId, players }: UseVoiceChatParams) {
  const [micEnabled, setMicEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const analyserTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const sendSignal = useCallback(
    (payload: Record<string, unknown>) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    },
    [wsRef]
  );

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    const audio = audioElsRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audioElsRef.current.delete(peerId);
    }
  }, []);

  const cleanupAllVoice = useCallback(() => {
    if (analyserTimerRef.current !== null) {
      window.clearInterval(analyserTimerRef.current);
      analyserTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    for (const peerId of Array.from(peersRef.current.keys())) {
      cleanupPeer(peerId);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setMicEnabled(false);
    setIsSpeaking(false);
  }, [cleanupPeer]);

  const ensurePeerConnection = useCallback(
    (peerId: string) => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: 'rtc:ice',
            targetId: peerId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0];
        if (!stream) return;
        let audio = audioElsRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audio.style.display = 'none';
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = stream;
        audio.muted = speakerMuted;
        audio.play().catch(() => {});
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [sendSignal, speakerMuted]
  );

  // Sync speaker mute across remote audio elements
  useEffect(() => {
    for (const audio of audioElsRef.current.values()) {
      audio.muted = speakerMuted;
    }
  }, [speakerMuted]);

  // Initiate WebRTC offers to human peers when room/players change & mic is active or listening
  useEffect(() => {
    if (!roomId || !myUserId) {
      cleanupAllVoice();
      return;
    }

    const humanPeers = players.filter((p) => !p.isBot && p.id !== myUserId);
    const activeIds = new Set(humanPeers.map((p) => p.id));

    for (const existingId of Array.from(peersRef.current.keys())) {
      if (!activeIds.has(existingId)) {
        cleanupPeer(existingId);
      }
    }

    if (micEnabled && localStreamRef.current) {
      for (const peer of humanPeers) {
        if (!peersRef.current.has(peer.id) && myUserId < peer.id) {
          const pc = ensurePeerConnection(peer.id);
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer).then(() => offer))
            .then((offer) => {
              sendSignal({ type: 'rtc:offer', targetId: peer.id, sdp: offer });
            })
            .catch(() => {});
        }
      }
    }
  }, [roomId, myUserId, players, micEnabled, ensurePeerConnection, cleanupPeer, cleanupAllVoice, sendSignal]);

  // Handle incoming WebRTC signaling messages
  const handleRtcSignal = useCallback(
    async (msg: { type: string; fromId?: string; peerId?: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
      if (msg.type === 'rtc:peer_left' && msg.peerId) {
        cleanupPeer(msg.peerId);
        return;
      }
      const fromId = msg.fromId;
      if (!fromId) return;

      if (msg.type === 'rtc:offer' && msg.sdp) {
        const pc = ensurePeerConnection(fromId);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'rtc:answer', targetId: fromId, sdp: answer });
      } else if (msg.type === 'rtc:answer' && msg.sdp) {
        const pc = peersRef.current.get(fromId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        }
      } else if (msg.type === 'rtc:ice' && msg.candidate) {
        const pc = ensurePeerConnection(fromId);
        await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
      }
    },
    [cleanupPeer, ensurePeerConnection, sendSignal]
  );

  const toggleMic = useCallback(async () => {
    setMicError(null);
    if (micEnabled) {
      if (analyserTimerRef.current !== null) {
        window.clearInterval(analyserTimerRef.current);
        analyserTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setMicEnabled(false);
      setIsSpeaking(false);
      sendSignal({ type: 'rtc:mic_state', micEnabled: false, isSpeaking: false });
      return;
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicError('Browser ini tidak mendukung akses mikrofon WebRTC.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      localStreamRef.current = stream;
      setMicEnabled(true);
      sendSignal({ type: 'rtc:mic_state', micEnabled: true, isSpeaking: false });

      // Attach audio track to all existing peer connections & renegotiate
      if (myUserId) {
        const humanPeers = players.filter((p) => !p.isBot && p.id !== myUserId);
        for (const peer of humanPeers) {
          const pc = ensurePeerConnection(peer.id);
          const senders = pc.getSenders();
          for (const track of stream.getTracks()) {
            if (!senders.some((s) => s.track === track)) {
              pc.addTrack(track, stream);
            }
          }
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignal({ type: 'rtc:offer', targetId: peer.id, sdp: offer });
        }
      }

      // Live speaking detector via Web Audio AnalyserNode
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let prevSpeaking = false;

        analyserTimerRef.current = window.setInterval(() => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const speakingNow = avg > 18;
          if (speakingNow !== prevSpeaking) {
            prevSpeaking = speakingNow;
            setIsSpeaking(speakingNow);
            sendSignal({ type: 'rtc:mic_state', micEnabled: true, isSpeaking: speakingNow });
          }
        }, 220);
      }
    } catch {
      setMicError('Izin mikrofon ditolak atau perangkat mic tidak ditemukan.');
    }
  }, [micEnabled, myUserId, players, ensurePeerConnection, sendSignal]);

  useEffect(() => {
    return () => {
      cleanupAllVoice();
    };
  }, [cleanupAllVoice]);

  return {
    micEnabled,
    speakerMuted,
    isSpeaking,
    micError,
    toggleMic,
    toggleSpeaker: () => setSpeakerMuted((m) => !m),
    handleRtcSignal,
    cleanupAllVoice,
  };
}
