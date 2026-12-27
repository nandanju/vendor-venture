"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  Shield,
  Video,
  VideoOff,
  X,
  XCircle,
} from "lucide-react";

interface VideoModalProps {
  open: boolean;
  onClose: () => void;
  role: "ADMIN" | "USER";
  business: {
    id: string;
    name: string;
    categoryLabel: string;
    address: string;
    lat: number;
    lng: number;
    meetingRoomId?: string | null;
  } | null;
  onDecision?: (decision: "VERIFY" | "REJECT", note: string) => Promise<void>;
}

export function VideoVerificationModal({
  open,
  onClose,
  role,
  business,
  onDecision,
}: VideoModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const iceQueueRef = useRef<RTCIceCandidateInit[]>([]);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [callStatus, setCallStatus] = useState("Initializing secure WebRTC room...");
  const [decisionNote, setDecisionNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !business) return;
    const roomId = business.meetingRoomId ?? `vv-room-${business.id.slice(-8)}`;
    const sessionStartIso = new Date(Date.now() - 2000).toISOString();
    let cancelled = false;
    let eventSource: EventSource | null = null;
    iceQueueRef.current = [];
    setRemoteConnected(false);
    setMediaError("");
    setDecisionError("");

    const sendSignal = async (signalType: string, payload: unknown) => {
      await fetch("/api/webrtc/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          signalType,
          payload: typeof payload === "string" ? payload : JSON.stringify(payload),
        }),
      }).catch(() => {});
    };

    const flushIceQueue = async (pc: RTCPeerConnection) => {
      while (iceQueueRef.current.length > 0) {
        const candidate = iceQueueRef.current.shift();
        if (candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
      }
    };

    const start = async () => {
      try {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });
        pcRef.current = pc;

        pc.ontrack = (event) => {
          if (remoteVideoRef.current && event.streams[0]) {
            remoteVideoRef.current.srcObject = event.streams[0];
            setRemoteConnected(true);
            setCallStatus("Connected — live peer video active");
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
            setRemoteConnected(false);
            setCallStatus("Peer disconnected — waiting to reconnect...");
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendSignal("ice", event.candidate);
          }
        };

        if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: true,
            });
            if (cancelled) {
              stream.getTracks().forEach((t) => t.stop());
              return;
            }
            streamRef.current = stream;
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = stream;
            }
            stream.getTracks().forEach((track) => pc.addTrack(track, stream));
            setCallStatus("Camera ready — waiting for peer in room...");
          } catch {
            setMediaError(
              "Camera/microphone permission denied or unavailable. You can still inspect the submission and complete verification."
            );
            setCallStatus("Signaling active (no local camera detected)");
          }
        } else {
          setMediaError("Browser mediaDevices API unavailable in this environment.");
        }

        await sendSignal("join", { role, at: Date.now() });

        eventSource = new EventSource(
          `/api/webrtc/signal?roomId=${encodeURIComponent(roomId)}&mode=sse&after=${encodeURIComponent(sessionStartIso)}`
        );
        eventSource.onmessage = async (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (!msg.signalType || msg.senderRole === role) return;

            if (msg.signalType === "join" && role === "ADMIN") {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendSignal("offer", offer);
            } else if (msg.signalType === "offer" && role === "USER") {
              await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(msg.payload)));
              await flushIceQueue(pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendSignal("answer", answer);
            } else if (msg.signalType === "answer" && role === "ADMIN") {
              await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(msg.payload)));
              await flushIceQueue(pc);
            } else if (msg.signalType === "ice") {
              const candidate = JSON.parse(msg.payload) as RTCIceCandidateInit;
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
              } else {
                iceQueueRef.current.push(candidate);
              }
            } else if (msg.signalType === "leave") {
              setRemoteConnected(false);
              setCallStatus("Peer left the verification call.");
            }
          } catch {
            // ignore malformed signaling packet
          }
        };
      } catch {
        setCallStatus("WebRTC room initialized (fallback audit mode)");
      }
    };

    start();

    return () => {
      cancelled = true;
      sendSignal("leave", { role, at: Date.now() });
      eventSource?.close();
      pcRef.current?.close();
      pcRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, business, role]);

  if (!open || !business) return null;

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
  };

  const handleDecisionClick = async (decision: "VERIFY" | "REJECT") => {
    if (!onDecision) return;
    setDecisionError("");
    if (decision === "REJECT" && !decisionNote.trim()) {
      setDecisionError("Please enter a required rejection reason note before rejecting.");
      return;
    }
    setSubmitting(true);
    try {
      await onDecision(decision, decisionNote.trim());
      setDecisionNote("");
      onClose();
    } catch {
      setDecisionError("Failed to record audit decision. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Live Video Verification for ${business.name}`}
    >
      <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-700 bg-[#0B1220] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
              <h2 className="text-base font-bold">
                Live Video Verification — {business.name}
              </h2>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">
                {role}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {business.categoryLabel} · {business.lat.toFixed(5)}, {business.lng.toFixed(5)} ·{" "}
              {callStatus}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close video verification modal"
            className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-2">
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-[11px] font-semibold">
              You ({role})
            </span>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
            {!remoteConnected && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-black/60 px-3 py-1.5 text-xs text-slate-200">
                  Waiting for {role === "ADMIN" ? "Shop Owner" : "Admin Reviewer"} video...
                </span>
              </div>
            )}
            <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-[11px] font-semibold">
              Remote Feed
            </span>
          </div>
        </div>

        {mediaError && (
          <div className="mx-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            {mediaError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 px-5 pb-4 pt-2">
          <button
            onClick={toggleMic}
            aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
              micOn ? "bg-slate-700 hover:bg-slate-600" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
          <button
            onClick={toggleCam}
            aria-label={camOn ? "Turn camera off" : "Turn camera on"}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
              camOn ? "bg-slate-700 hover:bg-slate-600" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>
          <button
            onClick={onClose}
            className="flex h-11 items-center gap-2 rounded-full bg-red-600 px-5 text-xs font-bold hover:bg-red-700"
          >
            <PhoneOff className="h-4 w-4" /> Leave Call
          </button>
        </div>

        {role === "ADMIN" && onDecision && (
          <div className="space-y-3 border-t border-white/10 bg-white/5 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-orange-300">
              <Shield className="h-4 w-4" /> Admin Audit Decision (Atomically promotes verified
              shop to live dataset)
            </div>
            <input
              type="text"
              value={decisionNote}
              onChange={(e) => {
                setDecisionNote(e.target.value);
                if (decisionError) setDecisionError("");
              }}
              placeholder="Verification note (REQUIRED when rejecting, optional when approving)..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-400"
            />
            {decisionError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs text-red-200" role="alert">
                {decisionError}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                disabled={submitting}
                onClick={() => handleDecisionClick("REJECT")}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-xs font-bold hover:bg-red-700 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" /> Reject Verification
              </button>
              <button
                disabled={submitting}
                onClick={() => handleDecisionClick("VERIFY")}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#0B8F5A] py-2.5 text-xs font-bold hover:bg-[#087449] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" /> Confirm Verification (+20 Pts)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
