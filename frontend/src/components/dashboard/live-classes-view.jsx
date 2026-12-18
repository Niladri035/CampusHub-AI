import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Bot,
  CalendarClock,
  Captions,
  Check,
  Clock,
  Cloud,
  Copy,
  FileText,
  Globe,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PanelRightClose,
  PanelRightOpen,
  PhoneOff,
  Play,
  Plus,
  Radio,
  Send,
  Sparkles,
  Trash2,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MarkdownRenderer } from "@/components/ui/markdown-renderer"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/auth"

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
}

function formatExpiryCountdown(expiresAt) {
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Expired"
  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  if (days > 0) return `Expires in ${days}d ${remHours}h`
  return `Expires in ${Math.max(1, hours)}h`
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB"
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getWsUrl(roomId, token) {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "")
  const wsBase = apiBase.replace(/^http/i, "ws")
  return `${wsBase}/ws/live?room=${encodeURIComponent(roomId)}&token=${encodeURIComponent(token)}`
}

function RemoteVideoTile({ peer, speakerMuted = false, onAudioBlocked, onReconnect }) {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const [needsPlayClick, setNeedsPlayClick] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)

  const videoTrackCount = peer.stream?.getVideoTracks?.().length || 0
  const audioTrackCount = peer.stream?.getAudioTracks?.().length || 0
  const hasVideo = Boolean(peer.stream && videoTrackCount > 0 && (peer.camOn !== false || peer.screenOn))

  useEffect(() => {
    const stream = peer.stream || null
    if (videoRef.current) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream
      }
      if (stream && videoTrackCount > 0) {
        videoRef.current.play().catch(() => {})
      }
    }
    if (audioRef.current) {
      if (audioRef.current.srcObject !== stream) {
        audioRef.current.srcObject = stream
      }
      audioRef.current.muted = speakerMuted
      audioRef.current.volume = 1
      if (stream && audioTrackCount > 0) {
        audioRef.current
          .play()
          .then(() => setNeedsPlayClick(false))
          .catch(() => {
            setNeedsPlayClick(true)
            onAudioBlocked?.()
          })
      }
    }
  }, [peer.stream, videoTrackCount, audioTrackCount, hasVideo, speakerMuted, onAudioBlocked])

  // Real-time incoming audio level meter so user can see if voice packets are arriving
  useEffect(() => {
    if (!peer.stream || audioTrackCount === 0 || typeof AudioContext === "undefined") {
      setAudioLevel(0)
      return undefined
    }
    let ctx
    let rafId
    try {
      ctx = new AudioContext()
      if (ctx.state === "suspended") ctx.resume().catch(() => {})
      const source = ctx.createMediaStreamSource(new MediaStream(peer.stream.getAudioTracks()))
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)

      const tick = () => {
        analyser.getByteFrequencyData(data)
        let sum = 0
        for (let i = 0; i < data.length; i += 1) sum += data[i]
        setAudioLevel(Math.round(sum / data.length))
        rafId = requestAnimationFrame(tick)
      }
      tick()
    } catch {
      setAudioLevel(0)
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      if (ctx) ctx.close().catch(() => {})
    }
  }, [peer.stream, audioTrackCount])

  const unlockAudio = () => {
    if (audioRef.current) {
      audioRef.current.muted = speakerMuted
      audioRef.current.volume = 1
      audioRef.current
        .play()
        .then(() => setNeedsPlayClick(false))
        .catch(() => {})
    }
  }

  const isConnected = peer.connectionState === "connected" || peer.iceState === "connected" || peer.iceState === "completed"

  return (
    <div
      className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border bg-slate-900 transition-colors ${
        audioLevel > 6 && peer.micOn !== false ? "border-emerald-500 ring-2 ring-emerald-500/30" : "border-slate-800"
      }`}
    >
      {/* Dedicated audio element ensures remote voice plays even when camera is off */}
      <audio ref={audioRef} autoPlay playsInline />
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`h-full w-full object-cover transition-opacity ${
          hasVideo ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"
        }`}
      />
      {!hasVideo && (
        <div className="relative z-10 flex flex-col items-center gap-2 text-slate-300">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary/20 text-xl font-bold text-primary">
            {peer.initials || "U"}
          </div>
          <span className="text-xs text-slate-400">
            {isConnected
              ? audioTrackCount > 0
                ? "Audio connected · Camera off"
                : "Connected · Camera off"
              : `Connecting media (${peer.iceState || peer.connectionState || "signaling"})…`}
          </span>
        </div>
      )}
      {needsPlayClick && !speakerMuted && (
        <button
          type="button"
          onClick={unlockAudio}
          className="absolute top-2.5 right-2.5 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 shadow-md hover:bg-amber-400"
        >
          <Volume2 className="size-3.5" />
          Tap to hear audio
        </button>
      )}
      <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
        <span>{peer.name}</span>
        {peer.role === "teacher" && (
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">Host</span>
        )}
        {peer.screenOn && (
          <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] text-sky-300">Screen</span>
        )}
        {audioLevel > 6 && peer.micOn !== false && (
          <span className="inline-block size-2 animate-pulse rounded-full bg-emerald-400" title="Receiving voice" />
        )}
        {!isConnected && (
          <button
            type="button"
            onClick={() => onReconnect?.(peer.peerId)}
            className="cursor-pointer rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/30"
            title="Retry peer media connection"
          >
            {peer.iceState || peer.connectionState || "Retry"}
          </button>
        )}
        {peer.micOn === false && <MicOff className="size-3.5 text-red-400" />}
      </div>
    </div>
  )
}

function RecapModal({ session, onClose }) {
  const [videoUrl, setVideoUrl] = useState("")
  const [videoError, setVideoError] = useState("")
  const [loadingVideo, setLoadingVideo] = useState(Boolean(session?.hasRecording))
  const [activeTab, setActiveTab] = useState("summary")
  const [aiQuestion, setAiQuestion] = useState("")
  const [aiBusy, setAiBusy] = useState(false)
  const [aiMessages, setAiMessages] = useState(
    (session?.chatMessages || []).filter((m) => m.kind === "ai-question" || m.kind === "ai-answer"),
  )

  useEffect(() => {
    let active = true
    let objectUrl = null

    async function loadPlayback() {
      if (!session?.hasRecording) return
      setLoadingVideo(true)
      setVideoError("")
      try {
        const res = await api.liveSessions.getPlaybackUrl(session.id)
        if (!active) return
        if (res?.data?.mode === "s3" && res.data.url) {
          setVideoUrl(res.data.url)
        } else {
          const blob = await api.liveSessions.fetchRecordingBlob(session.id)
          if (!active) return
          objectUrl = URL.createObjectURL(blob)
          setVideoUrl(objectUrl)
        }
      } catch (err) {
        if (active) setVideoError(err instanceof Error ? err.message : "Could not load recorded video.")
      } finally {
        if (active) setLoadingVideo(false)
      }
    }

    loadPlayback()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [session])

  const askAboutRecap = async (e) => {
    e.preventDefault()
    const trimmed = aiQuestion.trim()
    if (!trimmed || aiBusy) return
    setAiBusy(true)
    setAiQuestion("")
    try {
      const res = await api.liveSessions.askAi(session.id, { question: trimmed, includeWeb: true })
      const { questionMessage, answerMessage } = res.data
      setAiMessages((prev) => [...prev, questionMessage, answerMessage])
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: "ai-answer", text: `Error: ${err.message}` },
      ])
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <Card
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold">{session.title}</h2>
              <Badge variant="secondary">{session.subject}</Badge>
              <Badge className="border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Clock className="mr-1 size-3" />
                {formatExpiryCountdown(session.expiresAt)}
              </Badge>
              {session.recording && (
                <Badge variant="outline" className="text-[11px]">
                  <Cloud className="mr-1 size-3" />
                  {session.recording.storage === "s3" ? "AWS S3 Bucket" : "Local Recap Store"}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Hosted by {session.hostName} · Retained for {session.retentionDays} days for student recap
            </p>
          </div>
          <Button size="icon" variant="ghost" aria-label="Close recap" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="grid flex-1 overflow-hidden lg:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col overflow-y-auto border-b border-border bg-slate-950 p-4 lg:border-r lg:border-b-0">
            {session.hasRecording ? (
              loadingVideo ? (
                <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-sm text-slate-300">
                  <Loader2 className="mr-2 size-5 animate-spin" />
                  Loading class recording…
                </div>
              ) : videoError ? (
                <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 p-6 text-center text-sm text-red-400">
                  {videoError}
                </div>
              ) : (
                <video src={videoUrl} controls className="aspect-video w-full rounded-xl bg-black" />
              )
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900 p-6 text-center text-slate-300">
                <Video className="size-10 text-slate-500" />
                <p className="mt-2 text-sm font-medium">No video recording was uploaded for this session</p>
                <p className="mt-1 text-xs text-slate-400">You can still review the AI recap summary, transcript, and Q&amp;A.</p>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Recording size: <strong>{formatBytes(session.recording?.sizeBytes)}</strong>
                </span>
                <span>
                  Retention window: <strong>{session.retentionDays} days</strong>
                </span>
                <span>
                  Auto-deletes: <strong>{new Date(session.expiresAt).toLocaleString()}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex min-h-[320px] flex-col overflow-hidden bg-card">
            <div className="flex border-b border-border px-3 pt-2">
              {[
                { id: "summary", label: "AI Summary" },
                { id: "transcript", label: `Transcript (${session.transcript?.length || 0})` },
                { id: "ai", label: "Ask AI" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`cursor-pointer border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                    activeTab === tab.id
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === "summary" && (
                <MarkdownRenderer
                  content={
                    session.aiSummary ||
                    `## Session Recap\n**${session.title}** (${session.subject}) hosted by **${session.hostName}**.`
                  }
                />
              )}

              {activeTab === "transcript" && (
                <div className="space-y-2.5">
                  {session.transcript?.length ? (
                    session.transcript.map((item) => (
                      <div key={item.id} className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <strong className="text-foreground">{item.speaker}</strong>
                            <Badge
                              variant="secondary"
                              className={`text-[10px] ${
                                item.role === "teacher"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                              }`}
                            >
                              {item.role === "teacher" ? "Teacher" : "Student"}
                            </Badge>
                          </div>
                          <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="mt-1 text-foreground/90">{item.text}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">No transcript lines were recorded in this session.</p>
                  )}
                </div>
              )}

              {activeTab === "ai" && (
                <div className="flex h-full flex-col justify-between gap-3">
                  <div className="space-y-3 overflow-y-auto">
                    {aiMessages.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        Ask any doubt from this recorded class — AI uses the session transcript, uploaded PDFs, and web search.
                      </p>
                    )}
                    {aiMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-3 text-xs ${
                          msg.kind === "ai-question"
                            ? "ml-6 bg-primary text-primary-foreground"
                            : "border border-border bg-muted/40"
                        }`}
                      >
                        {msg.kind === "ai-question" ? (
                          <p>{msg.text}</p>
                        ) : (
                          <MarkdownRenderer content={msg.text} />
                        )}
                      </div>
                    ))}
                  </div>
                  <form onSubmit={askAboutRecap} className="flex gap-2 border-t border-border pt-2">
                    <Input
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      placeholder="Ask a doubt from this recap…"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={!aiQuestion.trim() || aiBusy}>
                      {aiBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    </Button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}

export function LiveClassesView({ initialTopic = "", initialSubject = "", autoJoinCode = "", onAutoJoined }) {
  const { user, token } = useAuth()
  const isTeacher = user?.role === "teacher"
  const [sessions, setSessions] = useState([])
  const [storageInfo, setStorageInfo] = useState({ s3Configured: false, s3Bucket: null, defaultRetentionDays: 3 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  // Lobby form state
  const [title, setTitle] = useState(initialTopic || "")
  const [subject, setSubject] = useState(initialSubject || "DSA")
  const [retentionDays, setRetentionDays] = useState(3)
  const [roomCodeInput, setRoomCodeInput] = useState("")
  const [creating, setCreating] = useState(false)

  // Active call state
  const [activeSession, setActiveSession] = useState(null)
  const [recapSession, setRecapSession] = useState(null)
  const [copiedCode, setCopiedCode] = useState(false)

  // Media & WebRTC state
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [speakerMuted, setSpeakerMuted] = useState(false)
  const [screenOn, setScreenOn] = useState(false)
  const [captionsOn, setCaptionsOn] = useState(true)
  const [sideOpen, setSideOpen] = useState(true)
  const [sideTab, setSideTab] = useState("ai") // 'ai' | 'chat' | 'transcript'
  const [peers, setPeers] = useState([]) // [{ peerId, name, role, initials, stream, camOn, micOn }]
  const [mediaNotice, setMediaNotice] = useState("")

  // Recording state
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [uploadingRecording, setUploadingRecording] = useState(false)

  // In-room chat / AI / Transcript state
  const [chatMessages, setChatMessages] = useState([])
  const [transcript, setTranscript] = useState([])
  const [interimCaption, setInterimCaption] = useState("")
  const [sttMode, setSttMode] = useState("idle") // 'web-speech' | 'gemini-stt' | 'idle'
  const [aiInput, setAiInput] = useState("")
  const [chatInput, setChatInput] = useState("")
  const [transcriptInput, setTranscriptInput] = useState("")
  const [aiBusy, setAiBusy] = useState(false)
  const [includeWeb, setIncludeWeb] = useState(true)

  const localVideoRef = useRef(null)
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const wsRef = useRef(null)
  const peerConnectionsRef = useRef(new Map()) // peerId -> RTCPeerConnection
  const remoteStreamsRef = useRef(new Map()) // peerId -> MediaStream
  const pendingCandidatesRef = useRef(new Map()) // peerId -> RTCIceCandidateInit[]
  const recordingAudioCtxRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const recordedChunksRef = useRef([])
  const recordingTimerRef = useRef(null)
  const recordingStartRef = useRef(0)
  const speechRef = useRef(null)
  const sttLoopRef = useRef({ active: false, timer: null, recorder: null })
  const micOnRef = useRef(true)
  const sideScrollRef = useRef(null)

  const loadSessions = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await api.liveSessions.list()
      setSessions(res.data.sessions || [])
      setStorageInfo({
        s3Configured: Boolean(res.data.s3Configured),
        s3Bucket: res.data.s3Bucket || null,
        defaultRetentionDays: res.data.defaultRetentionDays || 3,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load live sessions.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSessions()
  }, [loadSessions])

  useEffect(() => {
    if (initialTopic) setTitle(initialTopic)
    if (initialSubject) setSubject(initialSubject)
  }, [initialTopic, initialSubject])

  useEffect(() => {
    sideScrollRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatMessages, transcript, aiBusy, sideTab])

  // Ensure local preview video always stays bound once <video> mounts or stream changes
  useEffect(() => {
    if (!activeSession || !localVideoRef.current) return
    const stream = screenStreamRef.current || localStreamRef.current || null
    if (localVideoRef.current.srcObject !== stream) {
      localVideoRef.current.srcObject = stream
    }
    if (stream) {
      localVideoRef.current.play().catch(() => {})
    }
  }, [activeSession, camOn, screenOn])

  const cleanupRoomMedia = useCallback(() => {
    sttLoopRef.current.active = false
    if (sttLoopRef.current.timer) {
      clearInterval(sttLoopRef.current.timer)
      sttLoopRef.current.timer = null
    }
    if (sttLoopRef.current.recorder && sttLoopRef.current.recorder.state !== "inactive") {
      try {
        sttLoopRef.current.recorder.stop()
      } catch {}
    }
    sttLoopRef.current.recorder = null
    setSttMode("idle")
    setInterimCaption("")

    if (speechRef.current) {
      try {
        speechRef.current.onend = null
        speechRef.current.stop()
      } catch {}
      speechRef.current = null
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop()
      } catch {}
    }
    mediaRecorderRef.current = null
    for (const entry of peerConnectionsRef.current.values()) {
      entry.pc.close()
    }
    peerConnectionsRef.current.clear()
    remoteStreamsRef.current.clear()
    pendingCandidatesRef.current.clear()
    if (recordingAudioCtxRef.current) {
      recordingAudioCtxRef.current.close().catch(() => {})
      recordingAudioCtxRef.current = null
    }
    setPeers([])

    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop())
      localStreamRef.current = null
    }
    setIsRecording(false)
    setRecordingSeconds(0)
    setScreenOn(false)
  }, [])

  useEffect(() => () => cleanupRoomMedia(), [cleanupRoomMedia])

  const uploadRecordingBlob = useCallback(
    async (session, blob, durationSec) => {
      if (!blob || blob.size === 0 || !session) return
      setUploadingRecording(true)
      try {
        const res = await api.liveSessions.uploadRecording(session.id, blob, {
          retentionDays: session.retentionDays || retentionDays,
          durationSec,
        })
        const updated = res.data
        setNotice(
          `Recording saved for ${updated.retentionDays} days (${
            updated.recording?.storage === "s3" ? `AWS S3: ${updated.recording.s3Bucket}` : "Local Recap Store"
          }).`,
        )
        await loadSessions()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not upload session recording.")
      } finally {
        setUploadingRecording(false)
      }
    },
    [loadSessions, retentionDays],
  )

  const startRecording = useCallback((sessionOverride = null) => {
    const baseVideoStream = screenStreamRef.current || localStreamRef.current
    if (!baseVideoStream && remoteStreamsRef.current.size === 0) {
      setMediaNotice("Browser MediaRecorder requires an active audio/video stream.")
      return
    }
    if (typeof MediaRecorder === "undefined") {
      setMediaNotice("MediaRecorder is not supported in this browser.")
      return
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") return

    // Build composite stream: video track + mixed audio from local mic & remote participants
    const composedStream = new MediaStream()
    const videoTrack = baseVideoStream?.getVideoTracks?.()[0]
    if (videoTrack) composedStream.addTrack(videoTrack)

    const audioTracks = [
      ...(localStreamRef.current?.getAudioTracks?.() || []),
      ...(screenStreamRef.current?.getAudioTracks?.() || []),
      ...[...remoteStreamsRef.current.values()].flatMap((s) => s.getAudioTracks()),
    ].filter((t) => t.readyState === "live")

    if (audioTracks.length > 0 && typeof AudioContext !== "undefined") {
      try {
        const ctx = new AudioContext()
        recordingAudioCtxRef.current = ctx
        const dest = ctx.createMediaStreamDestination()
        audioTracks.forEach((track) => {
          const src = ctx.createMediaStreamSource(new MediaStream([track]))
          src.connect(dest)
        })
        dest.stream.getAudioTracks().forEach((t) => composedStream.addTrack(t))
      } catch {
        audioTracks.slice(0, 1).forEach((t) => composedStream.addTrack(t))
      }
    }

    const stream = composedStream.getTracks().length > 0 ? composedStream : baseVideoStream
    const preferredTypes = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
    const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || ""

    recordedChunksRef.current = []
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    recordingStartRef.current = Date.now()
    setRecordingSeconds(0)

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordedChunksRef.current.push(event.data)
      }
    }

    recorder.onstop = () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
        recordingTimerRef.current = null
      }
      const durationSec = Math.round((Date.now() - recordingStartRef.current) / 1000)
      const chunks = recordedChunksRef.current
      recordedChunksRef.current = []
      setIsRecording(false)
      const targetSession = sessionOverride || activeSession
      if (chunks.length > 0 && targetSession) {
        const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" })
        uploadRecordingBlob(targetSession, blob, durationSec)
      }
    }

    recorder.start(1000)
    mediaRecorderRef.current = recorder
    setIsRecording(true)
    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds(Math.round((Date.now() - recordingStartRef.current) / 1000))
    }, 1000)
  }, [activeSession, uploadRecordingBlob])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
  }, [])

  const attachLocalTracksToPc = useCallback(async (pc) => {
    const localStream = localStreamRef.current
    const screenStream = screenStreamRef.current
    const activeVideoTrack = screenStream?.getVideoTracks?.()[0] || localStream?.getVideoTracks?.()[0] || null
    const activeAudioTrack = localStream?.getAudioTracks?.()[0] || null

    const transceivers = pc.getTransceivers()
    const audioTransceiver = transceivers.find(
      (t) => t.receiver.track?.kind === "audio" || t.sender.track?.kind === "audio",
    )
    const videoTransceiver = transceivers.find(
      (t) => t.receiver.track?.kind === "video" || t.sender.track?.kind === "video",
    )

    if (audioTransceiver) {
      if (activeAudioTrack) {
        audioTransceiver.direction = "sendrecv"
        await audioTransceiver.sender.replaceTrack(activeAudioTrack).catch(() => {})
      } else {
        audioTransceiver.direction = "recvonly"
      }
    } else if (activeAudioTrack) {
      pc.addTrack(activeAudioTrack, localStream)
    } else {
      pc.addTransceiver("audio", { direction: "recvonly" })
    }

    if (videoTransceiver) {
      if (activeVideoTrack) {
        videoTransceiver.direction = "sendrecv"
        await videoTransceiver.sender.replaceTrack(activeVideoTrack).catch(() => {})
      } else {
        videoTransceiver.direction = "recvonly"
      }
    } else if (activeVideoTrack) {
      pc.addTrack(activeVideoTrack, screenStream || localStream)
    } else {
      pc.addTransceiver("video", { direction: "recvonly" })
    }
  }, [])

  const createPeerConnection = useCallback((remotePeer, polite, isInitiator = false) => {
    if (peerConnectionsRef.current.has(remotePeer.peerId)) {
      return peerConnectionsRef.current.get(remotePeer.peerId)
    }

    const pc = new RTCPeerConnection(ICE_SERVERS)
    const entry = {
      pc,
      polite: Boolean(polite),
      makingOffer: false,
      ignoreOffer: false,
      negotiateEnabled: Boolean(isInitiator),
    }
    peerConnectionsRef.current.set(remotePeer.peerId, entry)

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === 1) {
        wsRef.current.send(
          JSON.stringify({
            type: "signal",
            targetPeerId: remotePeer.peerId,
            data: { candidate: event.candidate },
          }),
        )
      }
    }

    pc.oniceconnectionstatechange = () => {
      const iceState = pc.iceConnectionState
      setPeers((prev) =>
        prev.map((p) => (p.peerId === remotePeer.peerId ? { ...p, iceState } : p)),
      )
      if (iceState === "failed" && isInitiator) {
        pc.restartIce()
      }
    }

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState
      setPeers((prev) =>
        prev.map((p) => (p.peerId === remotePeer.peerId ? { ...p, connectionState: state } : p)),
      )
    }

    pc.ontrack = (event) => {
      let remoteStream = remoteStreamsRef.current.get(remotePeer.peerId)
      if (!remoteStream) {
        remoteStream = new MediaStream()
      }
      if (event.streams?.[0]) {
        event.streams[0].getTracks().forEach((t) => {
          if (!remoteStream.getTracks().some((existing) => existing.id === t.id)) {
            remoteStream.addTrack(t)
          }
        })
      }
      if (event.track && !remoteStream.getTracks().some((t) => t.id === event.track.id)) {
        remoteStream.addTrack(event.track)
      }
      const nextStream = new MediaStream(remoteStream.getTracks())
      remoteStreamsRef.current.set(remotePeer.peerId, nextStream)
      setPeers((prev) =>
        prev.map((p) => (p.peerId === remotePeer.peerId ? { ...p, stream: nextStream } : p)),
      )
    }

    pc.onnegotiationneeded = async () => {
      if (!entry.negotiateEnabled) return
      try {
        entry.makingOffer = true
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        if (wsRef.current?.readyState === 1 && pc.localDescription) {
          wsRef.current.send(
            JSON.stringify({
              type: "signal",
              targetPeerId: remotePeer.peerId,
              data: { sdp: pc.localDescription },
            }),
          )
        }
      } catch {
      } finally {
        entry.makingOffer = false
      }
    }

    if (isInitiator) {
      attachLocalTracksToPc(pc)
    }

    return entry
  }, [attachLocalTracksToPc])

  const enterLiveRoom = useCallback(
    async (session) => {
      setError("")
      setNotice("")
      setMediaNotice("")

      let fullSession = session
      try {
        const res = await api.liveSessions.get(session.id)
        fullSession = res.data
      } catch {}

      setActiveSession(fullSession)
      setChatMessages(fullSession.chatMessages || [])
      setTranscript(fullSession.transcript || [])

      // Request camera + mic, and gracefully fall back to audio-only mic if camera is busy/missing
      let localMicActive = false
      let localCamActive = false
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
        localStreamRef.current = stream
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream
        }
        localCamActive = stream.getVideoTracks().length > 0
        localMicActive = stream.getAudioTracks().length > 0
      } catch {
        try {
          const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          })
          localStreamRef.current = audioOnlyStream
          localCamActive = false
          localMicActive = audioOnlyStream.getAudioTracks().length > 0
          setMediaNotice("Camera busy or unavailable — joined with microphone audio enabled.")
        } catch {
          localCamActive = false
          localMicActive = false
          setMediaNotice("Camera/microphone unavailable or blocked — joined in listen-only mode.")
        }
      }
      setCamOn(localCamActive)
      setMicOn(localMicActive)
      micOnRef.current = localMicActive

      // Connect WebSocket signaling for multi-user WebRTC + chat + captions
      if (token) {
        const ws = new WebSocket(getWsUrl(fullSession.id, token))
        wsRef.current = ws

        ws.onmessage = async (event) => {
          let msg
          try {
            msg = JSON.parse(event.data)
          } catch {
            return
          }

          if (msg.type === "joined") {
            ws.send(
              JSON.stringify({
                type: "media-state",
                micOn: localMicActive,
                camOn: localCamActive,
                screenOn: false,
              }),
            )
            const initialPeers = msg.peers || []
            setPeers(initialPeers)
            for (const peer of initialPeers) {
              // Newcomer initiates a single clean Offer without collision
              createPeerConnection(peer, false, true)
            }
            return
          }

          if (msg.type === "peer-joined" && msg.peer) {
            setPeers((prev) =>
              prev.some((p) => p.peerId === msg.peer.peerId) ? prev : [...prev, msg.peer],
            )
            // Existing peer stays polite and waits for newcomer's Offer before attaching tracks
            createPeerConnection(msg.peer, true, false)
            ws.send(
              JSON.stringify({
                type: "media-state",
                micOn: localMicActive,
                camOn: localCamActive,
                screenOn: false,
              }),
            )
            return
          }

          if (msg.type === "peer-left") {
            const entry = peerConnectionsRef.current.get(msg.peerId)
            if (entry) entry.pc.close()
            peerConnectionsRef.current.delete(msg.peerId)
            remoteStreamsRef.current.delete(msg.peerId)
            pendingCandidatesRef.current.delete(msg.peerId)
            setPeers((prev) => prev.filter((p) => p.peerId !== msg.peerId))
            return
          }

          if (msg.type === "media-state") {
            setPeers((prev) =>
              prev.map((p) =>
                p.peerId === msg.peerId
                  ? { ...p, camOn: msg.camOn, micOn: msg.micOn, screenOn: msg.screenOn }
                  : p,
              ),
            )
            return
          }

          if (msg.type === "chat" && msg.message) {
            setChatMessages((prev) =>
              prev.some((m) => m.id === msg.message.id) ? prev : [...prev, msg.message],
            )
            return
          }

          if (msg.type === "transcript" && msg.entry) {
            setTranscript((prev) =>
              prev.some((t) => t.id === msg.entry.id) ? prev : [...prev, msg.entry],
            )
            return
          }

          if (msg.type === "signal" && msg.fromPeerId && msg.data) {
            let entry = peerConnectionsRef.current.get(msg.fromPeerId)
            if (!entry) {
              entry = createPeerConnection({ peerId: msg.fromPeerId, name: "Participant" }, true, false)
            }
            const { pc } = entry
            try {
              if (msg.data.sdp) {
                const description = msg.data.sdp
                const offerCollision =
                  description.type === "offer" &&
                  (entry.makingOffer || pc.signalingState !== "stable")
                entry.ignoreOffer = !entry.polite && offerCollision
                if (entry.ignoreOffer) return

                await pc.setRemoteDescription(new RTCSessionDescription(description))
                const queued = pendingCandidatesRef.current.get(msg.fromPeerId) || []
                pendingCandidatesRef.current.delete(msg.fromPeerId)
                for (const cand of queued) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {})
                }
                if (description.type === "offer") {
                  await attachLocalTracksToPc(pc)
                  const answer = await pc.createAnswer()
                  await pc.setLocalDescription(answer)
                  entry.negotiateEnabled = true
                  ws.send(
                    JSON.stringify({
                      type: "signal",
                      targetPeerId: msg.fromPeerId,
                      data: { sdp: pc.localDescription },
                    }),
                  )
                } else if (description.type === "answer") {
                  entry.negotiateEnabled = true
                }
              } else if (msg.data.candidate) {
                try {
                  if (pc.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(msg.data.candidate))
                  } else {
                    const list = pendingCandidatesRef.current.get(msg.fromPeerId) || []
                    list.push(msg.data.candidate)
                    pendingCandidatesRef.current.set(msg.fromPeerId, list)
                  }
                } catch (err) {
                  if (!entry.ignoreOffer) throw err
                }
              }
            } catch {}
          }
        }
      }

      // Continuous Two-Way Speech-to-Text (Teacher & Student)
      // Uses Web Speech API with auto-restart, and automatically falls back to Gemini Voice STT
      // on browsers that block Google Web Speech (e.g., Brave or Firefox).
      const startGeminiVoiceSttFallback = () => {
        const audioTracks = localStreamRef.current?.getAudioTracks?.() || []
        if (!audioTracks.length || typeof MediaRecorder === "undefined" || sttLoopRef.current.active) {
          return
        }
        sttLoopRef.current.active = true
        setSttMode("gemini-stt")

        const audioOnlyStream = new MediaStream(audioTracks)
        const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) =>
          MediaRecorder.isTypeSupported(t),
        )

        const captureChunk = () => {
          if (!sttLoopRef.current.active || !micOnRef.current) return
          try {
            const chunks = []
            const rec = mimeType
              ? new MediaRecorder(audioOnlyStream, { mimeType })
              : new MediaRecorder(audioOnlyStream)
            sttLoopRef.current.recorder = rec

            rec.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) chunks.push(ev.data)
            }
            rec.onstop = async () => {
              if (!sttLoopRef.current.active || chunks.length === 0) return
              const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" })
              if (blob.size < 2048) return
              try {
                const saved = await api.liveSessions.transcribeAudio(fullSession.id, blob)
                if (saved?.data) {
                  setTranscript((prev) =>
                    prev.some((t) => t.id === saved.data.id) ? prev : [...prev, saved.data],
                  )
                  wsRef.current?.send(JSON.stringify({ type: "transcript", entry: saved.data }))
                }
              } catch {}
            }

            rec.start()
            setTimeout(() => {
              if (rec.state === "recording") {
                try {
                  rec.stop()
                } catch {}
              }
            }, 5500)
          } catch {}
        }

        captureChunk()
        sttLoopRef.current.timer = setInterval(captureChunk, 6500)
      }

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (SpeechRecognition && localMicActive) {
        try {
          const recognition = new SpeechRecognition()
          recognition.continuous = true
          recognition.interimResults = true
          recognition.lang = "en-US"
          let switchedToGemini = false
          setSttMode("web-speech")

          recognition.onresult = async (ev) => {
            let interimText = ""
            let finalText = ""
            for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
              const res = ev.results[i]
              if (res.isFinal) {
                finalText += ` ${res[0]?.transcript || ""}`
              } else {
                interimText += ` ${res[0]?.transcript || ""}`
              }
            }
            setInterimCaption(interimText.trim())
            const spoken = finalText.trim()
            if (!spoken || !micOnRef.current) return
            try {
              const saved = await api.liveSessions.addTranscript(fullSession.id, spoken)
              setTranscript((prev) =>
                prev.some((t) => t.id === saved.data.id) ? prev : [...prev, saved.data],
              )
              wsRef.current?.send(JSON.stringify({ type: "transcript", entry: saved.data }))
            } catch {}
          }

          recognition.onerror = (ev) => {
            if (ev.error === "network" || ev.error === "service-not-allowed") {
              switchedToGemini = true
              try {
                recognition.onend = null
                recognition.stop()
              } catch {}
              speechRef.current = null
              startGeminiVoiceSttFallback()
            }
          }

          recognition.onend = () => {
            setInterimCaption("")
            if (!switchedToGemini && speechRef.current === recognition && micOnRef.current) {
              try {
                recognition.start()
              } catch {}
            }
          }

          recognition.start()
          speechRef.current = recognition
        } catch {
          startGeminiVoiceSttFallback()
        }
      } else if (localMicActive) {
        startGeminiVoiceSttFallback()
      }
    },
    [attachLocalTracksToPc, createPeerConnection, token],
  )

  const reconnectPeerConnection = useCallback(
    async (peerId) => {
      const entry = peerConnectionsRef.current.get(peerId)
      if (!entry) return
      entry.negotiateEnabled = true
      try {
        entry.makingOffer = true
        const offer = await entry.pc.createOffer({ iceRestart: true })
        await entry.pc.setLocalDescription(offer)
        if (wsRef.current?.readyState === 1 && entry.pc.localDescription) {
          wsRef.current.send(
            JSON.stringify({
              type: "signal",
              targetPeerId: peerId,
              data: { sdp: entry.pc.localDescription },
            }),
          )
        }
      } catch {
      } finally {
        entry.makingOffer = false
      }
    },
    [],
  )

  useEffect(() => {
    if (!autoJoinCode) return
    let active = true
    api.liveSessions
      .get(autoJoinCode)
      .then((res) => {
        if (active && res?.data) {
          onAutoJoined?.()
          enterLiveRoom(res.data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [autoJoinCode, enterLiveRoom, onAutoJoined])

  const handleCreateSession = async (e) => {
    e.preventDefault()
    if (!title.trim() || creating) return
    setCreating(true)
    setError("")
    try {
      const res = await api.liveSessions.create({
        title: title.trim(),
        subject,
        retentionDays,
      })
      const created = res.data
      setSessions((prev) => [created, ...prev])
      setTitle("")
      await enterLiveRoom(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start live session.")
    } finally {
      setCreating(false)
    }
  }

  const handleJoinByCode = async (e) => {
    e.preventDefault()
    const code = roomCodeInput.trim()
    if (!code) return
    setError("")
    try {
      const res = await api.liveSessions.get(code)
      setRoomCodeInput("")
      await enterLiveRoom(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Room code not found.")
    }
  }

  const toggleMic = () => {
    const next = !micOn
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next
    })
    setMicOn(next)
    micOnRef.current = next
    if (next && speechRef.current) {
      try {
        speechRef.current.start()
      } catch {}
    }
    wsRef.current?.send(JSON.stringify({ type: "media-state", micOn: next, camOn, screenOn }))
  }

  const pushVideoTrackToPeers = useCallback(async (newTrack, isSharingScreen) => {
    for (const entry of peerConnectionsRef.current.values()) {
      const { pc } = entry
      const transceiver = pc
        .getTransceivers()
        .find((t) => t.receiver.track?.kind === "video" || t.sender.track?.kind === "video")
      if (transceiver) {
        if (newTrack) {
          if (transceiver.direction === "recvonly") {
            transceiver.direction = "sendrecv"
          }
          await transceiver.sender.replaceTrack(newTrack).catch(() => {})
        } else {
          await transceiver.sender.replaceTrack(null).catch(() => {})
        }
      } else if (newTrack) {
        pc.addTrack(newTrack, screenStreamRef.current || localStreamRef.current || new MediaStream([newTrack]))
      }
    }
    wsRef.current?.send(
      JSON.stringify({
        type: "media-state",
        micOn,
        camOn: Boolean(localStreamRef.current?.getVideoTracks?.().length && camOn),
        screenOn: isSharingScreen,
      }),
    )
  }, [camOn, micOn])

  const toggleCam = async () => {
    const existingTracks = localStreamRef.current?.getVideoTracks?.() || []
    if (existingTracks.length === 0) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        const camTrack = camStream.getVideoTracks()[0]
        if (camTrack) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream([camTrack])
          } else {
            localStreamRef.current.addTrack(camTrack)
          }
          if (localVideoRef.current && !screenOn) {
            localVideoRef.current.srcObject = localStreamRef.current
          }
          setCamOn(true)
          await pushVideoTrackToPeers(camTrack, screenOn)
        }
      } catch {
        setMediaNotice("Camera unavailable or in use by another tab. You can still use Share Screen!")
      }
      return
    }

    const next = !camOn
    existingTracks.forEach((t) => {
      t.enabled = next
    })
    setCamOn(next)
    wsRef.current?.send(JSON.stringify({ type: "media-state", micOn, camOn: next, screenOn }))
  }

  const toggleScreenShare = async () => {
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current || null
      }
      const camTrack = localStreamRef.current?.getVideoTracks?.()[0] || null
      await pushVideoTrackToPeers(camTrack, false)
      setScreenOn(false)
      return
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      screenStreamRef.current = screenStream
      const screenTrack = screenStream.getVideoTracks()[0]
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = screenStream
      }
      setScreenOn(true)
      await pushVideoTrackToPeers(screenTrack, true)
      screenTrack.onended = () => {
        setScreenOn(false)
        screenStreamRef.current = null
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current || null
        }
        const camTrack = localStreamRef.current?.getVideoTracks?.()[0] || null
        pushVideoTrackToPeers(camTrack, false)
      }
    } catch {
      setMediaNotice("Screen sharing was cancelled.")
    }
  }

  const handleLeaveOrEndCall = async (endForAll = false) => {
    const current = activeSession
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
    cleanupRoomMedia()
    setActiveSession(null)

    if (endForAll && current) {
      try {
        await api.liveSessions.end(current.id)
      } catch {}
    }
    await loadSessions()
  }

  const handleSendRoomChat = async (e) => {
    e.preventDefault()
    const text = chatInput.trim()
    if (!text || !activeSession) return
    setChatInput("")
    try {
      const res = await api.liveSessions.sendChat(activeSession.id, text)
      setChatMessages((prev) => [...prev, res.data])
      wsRef.current?.send(JSON.stringify({ type: "chat", message: res.data }))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send chat message.")
    }
  }

  const handleAddTranscriptNote = async (e) => {
    e.preventDefault()
    const text = transcriptInput.trim()
    if (!text || !activeSession) return
    setTranscriptInput("")
    try {
      const res = await api.liveSessions.addTranscript(activeSession.id, text)
      setTranscript((prev) => [...prev, res.data])
      wsRef.current?.send(JSON.stringify({ type: "transcript", entry: res.data }))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save transcript note.")
    }
  }

  const handleAskAiInCall = async (questionOverride = null) => {
    const text = (questionOverride ?? aiInput).trim()
    if (!text || !activeSession || aiBusy) return
    if (!questionOverride) setAiInput("")
    setAiBusy(true)
    setSideTab("ai")
    try {
      const res = await api.liveSessions.askAi(activeSession.id, {
        question: text,
        includeWeb,
      })
      const { questionMessage, answerMessage } = res.data
      setChatMessages((prev) => [...prev, questionMessage, answerMessage])
      wsRef.current?.send(JSON.stringify({ type: "chat", message: questionMessage }))
      wsRef.current?.send(JSON.stringify({ type: "chat", message: answerMessage }))
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI Doubt Bot failed to respond.")
    } finally {
      setAiBusy(false)
    }
  }

  const handleDeleteSession = async (sessionId) => {
    try {
      await api.liveSessions.remove(sessionId)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete session.")
    }
  }

  const activeLiveRooms = useMemo(() => sessions.filter((s) => s.status === "live"), [sessions])
  const recapSessions = useMemo(
    () => sessions.filter((s) => s.status === "ended" || s.hasRecording),
    [sessions],
  )

  // ─── Active Video Call Room View ───────────────────────────────────────────
  if (activeSession) {
    const aiChatItems = chatMessages.filter((m) => m.kind === "ai-question" || m.kind === "ai-answer" || m.kind === "system")
    const roomChatItems = chatMessages.filter((m) => m.kind === "chat")
    const latestCaption = transcript.at(-1)

    return (
      <div className="flex h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Call Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-semibold text-red-400">
              <Radio className="size-3.5 animate-pulse" />
              LIVE
            </span>
            <h1 className="font-display text-sm font-bold text-white sm:text-base">{activeSession.title}</h1>
            <Badge variant="secondary" className="bg-slate-800 text-slate-200">{activeSession.subject}</Badge>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeSession.roomCode)
                setCopiedCode(true)
                setTimeout(() => setCopiedCode(false), 1800)
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-xs text-slate-200 hover:bg-slate-700"
              title="Copy room code"
            >
              {activeSession.roomCode}
              {copiedCode ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {isRecording && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600/25 px-2.5 py-1 font-mono font-semibold text-rose-300">
                <span className="size-2 animate-pulse rounded-full bg-rose-500" />
                REC {formatDuration(recordingSeconds)}
              </span>
            )}
            {uploadingRecording && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-2.5 py-1 text-sky-300">
                <Loader2 className="size-3 animate-spin" />
                Saving to {storageInfo.s3Configured ? "AWS S3" : "Recap"}…
              </span>
            )}
            <span className="hidden items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-slate-300 sm:inline-flex">
              <Cloud className="size-3 text-sky-400" />
              {activeSession.retentionDays}d {storageInfo.s3Configured ? "S3 Recap" : "Recap"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-slate-300">
              <Users className="size-3" />
              {1 + peers.length}
            </span>
            <button
              type="button"
              onClick={() => setSideOpen((prev) => !prev)}
              className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
              aria-label="Toggle side panel"
            >
              {sideOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
            </button>
          </div>
        </div>

        {/* Main Video Stage + AI Chatbot Panel */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="relative flex min-w-0 flex-1 flex-col justify-between p-3 sm:p-4">
            {mediaNotice && (
              <div className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
                {mediaNotice}
              </div>
            )}

            <div
              className={`grid flex-1 place-content-center gap-3 overflow-y-auto ${
                peers.length === 0
                  ? "grid-cols-1 max-w-3xl mx-auto w-full"
                  : peers.length === 1
                    ? "grid-cols-1 md:grid-cols-2"
                    : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
              }`}
            >
              {/* Local Video Tile */}
              <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${camOn || screenOn ? "block" : "hidden"}`}
                />
                {!camOn && !screenOn && (
                  <div className="flex flex-col items-center gap-2 text-slate-300">
                    <div className="flex size-16 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
                      {user?.initials || "U"}
                    </div>
                    <span className="text-xs text-slate-400">Camera off</span>
                  </div>
                )}
                <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-lg bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                  <span>{user?.name || "You"} (You)</span>
                  {screenOn && (
                    <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] text-sky-300">
                      Sharing screen
                    </span>
                  )}
                  {!micOn && <MicOff className="size-3.5 text-red-400" />}
                </div>
              </div>

              {/* Remote WebRTC Peers */}
              {peers.map((peer) => (
                <RemoteVideoTile
                  key={peer.peerId}
                  peer={peer}
                  speakerMuted={speakerMuted}
                  onReconnect={reconnectPeerConnection}
                />
              ))}
            </div>

            {captionsOn && (interimCaption || latestCaption) && (
              <div className="mx-auto mt-2 max-w-2xl rounded-xl bg-slate-900/90 px-4 py-2 text-center text-xs text-slate-100 shadow-lg">
                {interimCaption ? (
                  <span className="italic text-slate-300">
                    <span className="font-semibold text-emerald-400">{user?.name || "You"}: </span>
                    {interimCaption}
                  </span>
                ) : (
                  <>
                    <span
                      className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        latestCaption.role === "teacher"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-sky-500/20 text-sky-300"
                      }`}
                    >
                      {latestCaption.role === "teacher" ? "Teacher" : "Student"}
                    </span>
                    <span className="font-semibold text-sky-300">{latestCaption.speaker}: </span>
                    {latestCaption.text}
                  </>
                )}
              </div>
            )}

            {/* Bottom Zoom/Meet Control Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/95 px-4 py-2.5">
              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  micOn ? "bg-slate-800 text-white hover:bg-slate-700" : "bg-red-600 text-white hover:bg-red-500"
                }`}
              >
                {micOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                <span className="hidden sm:inline">{micOn ? "Mute" : "Unmute"}</span>
              </button>

              <button
                type="button"
                onClick={toggleCam}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  camOn ? "bg-slate-800 text-white hover:bg-slate-700" : "bg-red-600 text-white hover:bg-red-500"
                }`}
              >
                {camOn ? <Video className="size-4" /> : <VideoOff className="size-4" />}
                <span className="hidden sm:inline">{camOn ? "Stop Video" : "Start Video"}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeakerMuted((prev) => !prev)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  speakerMuted ? "bg-amber-600 text-white hover:bg-amber-500" : "bg-slate-800 text-white hover:bg-slate-700"
                }`}
                title={speakerMuted ? "Unmute remote audio" : "Mute remote audio"}
              >
                {speakerMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                <span className="hidden sm:inline">{speakerMuted ? "Speaker Off" : "Speaker"}</span>
              </button>

              <button
                type="button"
                onClick={toggleScreenShare}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  screenOn ? "bg-sky-600 text-white hover:bg-sky-500" : "bg-slate-800 text-white hover:bg-slate-700"
                }`}
              >
                <MonitorUp className="size-4" />
                <span className="hidden sm:inline">{screenOn ? "Stop Share" : "Share Screen"}</span>
              </button>

              {isTeacher && (
                <button
                  type="button"
                  onClick={() => (isRecording ? stopRecording() : startRecording(activeSession))}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isRecording
                      ? "bg-rose-600 text-white hover:bg-rose-500"
                      : "bg-slate-800 text-white hover:bg-slate-700"
                  }`}
                  title="Record call and store in AWS S3 for 2-3 day student recap"
                >
                  <Radio className="size-4" />
                  <span className="hidden sm:inline">{isRecording ? "Stop & Save S3" : "Record Recap"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setCaptionsOn((prev) => !prev)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  captionsOn ? "bg-primary text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <Captions className="size-4" />
                <span className="hidden md:inline">Captions</span>
              </button>

              <button
                type="button"
                onClick={() => handleLeaveOrEndCall(isTeacher && String(activeSession.hostId) === String(user?.id))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
              >
                <PhoneOff className="size-4" />
                <span>{isTeacher && String(activeSession.hostId) === String(user?.id) ? "End Class & Save" : "Leave"}</span>
              </button>
            </div>
          </div>

          {/* Integrated Right Panel: AI Doubt Bot + Room Chat + Live Transcript */}
          {sideOpen && (
            <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-card text-card-foreground lg:w-96">
              <div className="flex border-b border-border px-2 pt-2">
                {[
                  { id: "ai", label: "AI Doubt Bot", icon: Bot },
                  { id: "chat", label: `Chat (${roomChatItems.length})`, icon: MessageSquare },
                  { id: "transcript", label: `Transcript (${transcript.length})`, icon: FileText },
                ].map((tab) => {
                  const Icon = tab.icon
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSideTab(tab.id)}
                      className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs font-semibold transition-colors ${
                        sideTab === tab.id
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              {/* AI Doubt Bot Tab */}
              {sideTab === "ai" && (
                <>
                  <div className="flex-1 space-y-3 overflow-y-auto p-3">
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-2.5 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground">Live AI Context: </span>
                      Teacher + Student Transcript ({transcript.length} lines)
                      {includeWeb ? " + Web Browser Search" : " only"}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() =>
                          handleAskAiInCall(
                            `Explain the key concepts currently being covered in "${activeSession.title}" (${activeSession.subject}) with a simple example.`,
                          )
                        }
                        className="cursor-pointer rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/15"
                      >
                        Explain current topic
                      </button>
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() =>
                          handleAskAiInCall(
                            `Give me 2 quick practice questions from this live ${activeSession.subject} session.`,
                          )
                        }
                        className="cursor-pointer rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        Practice questions
                      </button>
                    </div>

                    {aiChatItems.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-3 text-xs ${
                          msg.kind === "ai-question"
                            ? "ml-6 bg-primary text-primary-foreground"
                            : "border border-border bg-muted/40"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[10px] opacity-75">
                          <span className="font-semibold">{msg.senderName}</span>
                          <span>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                        </div>
                        {msg.kind === "ai-question" ? (
                          <p>{msg.text}</p>
                        ) : (
                          <>
                            <MarkdownRenderer content={msg.text} />
                            {msg.metadata?.webSources?.length > 0 && (
                              <div className="mt-2.5 space-y-1 border-t border-border/60 pt-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Web Browser Sources
                                </p>
                                {msg.metadata.webSources.map((w, idx) => (
                                  <a
                                    key={w.id || idx}
                                    href={w.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block truncate text-[11px] font-medium text-primary hover:underline"
                                  >
                                    [W{idx + 1}] {w.title}
                                  </a>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                    {aiBusy && (
                      <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                        Solving with Teacher+Student Transcript &amp; Web Search…
                      </div>
                    )}
                    <div ref={sideScrollRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleAskAiInCall()
                    }}
                    className="border-t border-border p-3"
                  >
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={aiInput}
                        onChange={(e) => setAiInput(e.target.value)}
                        placeholder="Ask AI a doubt from this class…"
                        className="h-9 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setIncludeWeb((p) => !p)}
                        className={`flex h-9 shrink-0 cursor-pointer items-center rounded-lg border px-2 text-xs ${
                          includeWeb
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-border text-muted-foreground"
                        }`}
                        title="Toggle web search"
                      >
                        <Globe className="size-3.5" />
                      </button>
                      <Button type="submit" size="sm" disabled={!aiInput.trim() || aiBusy}>
                        <Sparkles className="size-3.5" />
                      </Button>
                    </div>
                  </form>
                </>
              )}

              {/* Room Chat Tab */}
              {sideTab === "chat" && (
                <>
                  <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                    {roomChatItems.length === 0 && (
                      <p className="text-center text-xs text-muted-foreground">
                        No messages yet. Say hello to everyone in the call!
                      </p>
                    )}
                    {roomChatItems.map((msg) => (
                      <div key={msg.id} className="rounded-xl border border-border bg-muted/30 p-2.5 text-xs">
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span className="font-semibold text-foreground">{msg.senderName}</span>
                          <span>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                        </div>
                        <p className="mt-1 text-foreground">{msg.text}</p>
                      </div>
                    ))}
                    <div ref={sideScrollRef} />
                  </div>
                  <form onSubmit={handleSendRoomChat} className="flex gap-2 border-t border-border p-3">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Message participants…"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={!chatInput.trim()}>
                      <Send className="size-3.5" />
                    </Button>
                  </form>
                </>
              )}

              {/* Transcript / Class Notes Tab */}
              {sideTab === "transcript" && (
                <>
                  <div className="flex-1 space-y-2 overflow-y-auto p-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-[11px]">
                      <span className="text-muted-foreground">Two-way live transcript (Teacher + Student)</span>
                      <Badge variant="outline" className="text-[10px]">
                        {sttMode === "gemini-stt"
                          ? "Gemini Voice STT"
                          : sttMode === "web-speech"
                            ? "Live Speech"
                            : "Manual / Mic"}
                      </Badge>
                    </div>
                    {transcript.map((entry) => (
                      <div key={entry.id} className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <strong className="text-foreground">{entry.speaker}</strong>
                            <span
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                entry.role === "teacher"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                              }`}
                            >
                              {entry.role === "teacher" ? "Teacher" : "Student"}
                            </span>
                          </div>
                          <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="mt-1">{entry.text}</p>
                      </div>
                    ))}
                    <div ref={sideScrollRef} />
                  </div>
                  <form onSubmit={handleAddTranscriptNote} className="flex gap-2 border-t border-border p-3">
                    <Input
                      value={transcriptInput}
                      onChange={(e) => setTranscriptInput(e.target.value)}
                      placeholder="Add topic / lecture point to transcript…"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={!transcriptInput.trim()}>
                      <Plus className="size-3.5" />
                    </Button>
                  </form>
                </>
              )}
            </aside>
          )}
        </div>
      </div>
    )
  }

  // ─── Lobby + 2–3 Day Student Recap View ────────────────────────────────────
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
            <Video className="size-6" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold">Live Video Classes &amp; AI Recap</h1>
            <p className="text-sm text-muted-foreground">
              Zoom/Meet-style live sessions with an integrated AI Doubt Bot and 2–3 day AWS S3 recording recaps.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1.5 px-3 py-1">
            <Cloud className="size-3.5 text-primary" />
            {storageInfo.s3Configured ? `AWS S3: ${storageInfo.s3Bucket}` : "S3-Compatible Local Store"}
          </Badge>
          <Badge variant="outline" className="gap-1.5 px-3 py-1">
            <Clock className="size-3.5" />
            2–3 Day Recap Retention
          </Badge>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Start (Teachers only) or Join a Live Video Call */}
      <div className={isTeacher ? "grid gap-5 lg:grid-cols-[1.35fr_0.65fr]" : "grid gap-5"}>
        {isTeacher && (
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold">Start a Live Video Session</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Create an instant video room with screen sharing, live AI doubt solving, and automatic 2–3 day recording storage.
            </p>
            <form onSubmit={handleCreateSession} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Session title (e.g. Dynamic Programming Doubt Clearing)"
                  required
                />
              </div>
              <select
                aria-label="Session subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {["DSA", "DBMS", "Operating Systems", "Computer Networks", "Mathematics", "General"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="S3 retention window"
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value={2}>Store Recap for 2 Days (AWS S3)</option>
                <option value={3}>Store Recap for 3 Days (AWS S3)</option>
              </select>
              <Button type="submit" disabled={!title.trim() || creating} className="gap-2 sm:col-span-2">
                {creating ? <Loader2 className="size-4 animate-spin" /> : <Video className="size-4" />}
                {creating ? "Starting room…" : "Start Live Video Call"}
              </Button>
            </form>
          </Card>
        )}

        <Card className="flex flex-col justify-between p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-semibold">Join a Teacher&apos;s Live Class</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {isTeacher
                ? <>Have a code like <span className="font-mono">CH-A1B2C3</span>? Enter it below to join another classroom.</>
                : <>Only teachers can start new live video classes. Enter a room code like <span className="font-mono">CH-A1B2C3</span> or click <strong>Join</strong> on an active class below.</>}
            </p>
          </div>
          <form onSubmit={handleJoinByCode} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Input
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter room code (e.g. CH-8X42PQ)"
              className="font-mono uppercase"
            />
            <Button type="submit" variant="outline" className="shrink-0" disabled={!roomCodeInput.trim()}>
              Join Live Room
            </Button>
          </form>
        </Card>
      </div>

      {/* Active Live Rooms */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Live Sessions Right Now</h2>
          <Badge variant="secondary">{activeLiveRooms.length} live</Badge>
        </div>

        {loading ? (
          <div className="skeleton-shimmer h-28 rounded-2xl" />
        ) : activeLiveRooms.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {activeLiveRooms.map((session) => (
              <Card key={session.id} className="interactive-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="border-0 bg-red-500/15 text-red-600 dark:text-red-400">
                        <Radio className="mr-1 size-3 animate-pulse" />
                        LIVE
                      </Badge>
                      <Badge variant="secondary">{session.subject}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">{session.roomCode}</span>
                    </div>
                    <h3 className="mt-2 font-bold">{session.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Host: {session.hostName} · {formatExpiryCountdown(session.expiresAt)}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => enterLiveRoom(session)} className="gap-1.5">
                    <Video className="size-3.5" />
                    Join
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <Video className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-2 font-semibold">No live classes running right now</p>
            <p className="mt-1 text-xs text-muted-foreground">Start a new live session above to test video, screen share, and the live AI Doubt Bot.</p>
          </Card>
        )}
      </div>

      {/* 2–3 Day Recorded Sessions (Student Recap) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">Recorded Class Recaps (2–3 Day Retention)</h2>
            <p className="text-xs text-muted-foreground">
              Recordings are stored in AWS S3 (or local fallback) and automatically expire after 2–3 days.
            </p>
          </div>
          <Badge variant="secondary">{recapSessions.length} available</Badge>
        </div>

        {recapSessions.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {recapSessions.map((session) => (
              <Card key={session.id} className="interactive-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{session.subject}</Badge>
                      <Badge className="border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        <Clock className="mr-1 size-3" />
                        {formatExpiryCountdown(session.expiresAt)}
                      </Badge>
                      {session.recording && (
                        <Badge variant="outline" className="text-[10px]">
                          {session.recording.storage === "s3" ? "AWS S3" : "Local Video"}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-2 truncate font-bold">{session.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Host: {session.hostName} · {new Date(session.startedAt).toLocaleString()}
                    </p>
                    {session.recording && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Video: {formatDuration(session.recording.durationSec)} · {formatBytes(session.recording.sizeBytes)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                  <Button size="sm" onClick={() => setRecapSession(session)} className="gap-1.5">
                    <Play className="size-3.5" />
                    Watch Recap &amp; AI Summary
                  </Button>
                  {(String(session.hostId) === String(user?.id) || user?.role === "admin") && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${session.title}`}
                      onClick={() => handleDeleteSession(session.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <CalendarClock className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-2 font-semibold">No recorded recaps yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Click <strong>Record Recap</strong> during any live call — the video and AI summary will appear here for 2–3 days.
            </p>
          </Card>
        )}
      </div>

      {recapSession && <RecapModal session={recapSession} onClose={() => setRecapSession(null)} />}
    </div>
  )
}
