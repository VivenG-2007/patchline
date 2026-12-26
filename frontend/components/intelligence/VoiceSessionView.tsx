'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import VoiceOrb from './VoiceOrb';
import { useTheme } from '@/context/ThemeContext';
import { codebaseApi, type CodebaseRepo, type SourceCitation } from '@/lib/codebaseApi';

type VoiceStatusLabel = 'Idle' | 'Connecting…' | 'Listening' | 'Thinking…' | 'Speaking' | 'Muted';

interface VoiceTranscriptItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: SourceCitation[];
  timestamp: string;
}

interface VoiceSessionViewProps {
  repo: CodebaseRepo | null;
  onInspectFile: (filePath: string, line?: number) => void;
}

type SpeechRecognitionCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; resultIndex: number }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function VoiceSessionView({ repo, onInspectFile }: VoiceSessionViewProps) {
  const { resolvedTheme } = useTheme();
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionMode, setSessionMode] = useState<'azure_webrtc' | 'browser_speech' | null>(null);
  const [muted, setMuted] = useState(false);
  const [statusLabel, setStatusLabel] = useState<VoiceStatusLabel>('Idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [history, setHistory] = useState<VoiceTranscriptItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const aiThinkingRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const spokenTextRef = useRef('');
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingInterimRef = useRef('');
  const abortRef = useRef<AbortController | null>(null);
  const convIdRef = useRef<string | null>(null);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    pendingInterimRef.current = '';
  }, []);

  const setMicTracksEnabled = useCallback((enabled: boolean) => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = enabled;
      });
    }
  }, []);

  const pauseMicForThinking = useCallback(() => {
    aiThinkingRef.current = true;
    setMicTracksEnabled(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, [setMicTracksEnabled]);

  const resumeMic = useCallback(() => {
    aiThinkingRef.current = false;
    aiSpeakingRef.current = false;
    spokenTextRef.current = '';
    if (!activeRef.current) return;
    if (mutedRef.current) {
      setStatusLabel('Muted');
      setMicTracksEnabled(false);
      return;
    }
    setMicTracksEnabled(true);
    setStatusLabel('Listening');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch {
        // already running
      }
    }
  }, [setMicTracksEnabled]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopSpeechOutput = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (dcRef.current && dcRef.current.readyState === 'open') {
      try {
        dcRef.current.send(JSON.stringify({ type: 'response.cancel' }));
      } catch {
        // ignore
      }
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const cleanupSession = useCallback(() => {
    activeRef.current = false;
    clearSilenceTimer();
    stopSpeechOutput();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (dcRef.current) {
      try {
        dcRef.current.close();
      } catch {
        // ignore
      }
      dcRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setSessionActive(false);
    setSessionMode(null);
    setStatusLabel('Idle');
    setMuted(false);
    setLiveTranscript('');
  }, [stopSpeechOutput]);

  useEffect(() => {
    return () => cleanupSession();
  }, [cleanupSession]);

  // Reset conversation when repo changes
  useEffect(() => {
    cleanupSession();
    setHistory([]);
    setConversationId(null);
    convIdRef.current = null;
    setError(null);
  }, [repo?.repository_id, cleanupSession]);

  const speakBrowserText = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resumeMic();
      return;
    }
    const cleanText = text.replace(/[#`*]/g, '').trim();
    clearSilenceTimer();
    // Hard-stop mic recognition during AI speech so speaker audio is NEVER captured into the transcript
    aiThinkingRef.current = false;
    aiSpeakingRef.current = true;
    spokenTextRef.current = cleanText;
    setMicTracksEnabled(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.rate = 1.1;
    utter.onstart = () => {
      if (activeRef.current) setStatusLabel('Speaking');
    };
    const finishAndResume = () => {
      // Short 350ms cooldown so trailing speaker reverb isn't picked up when mic turns back on
      setTimeout(() => {
        if (activeRef.current && aiSpeakingRef.current) {
          resumeMic();
        }
      }, 350);
    };
    utter.onend = finishAndResume;
    utter.onerror = finishAndResume;
    window.speechSynthesis.speak(utter);
  }, [clearSilenceTimer, resumeMic, setMicTracksEnabled]);

  const handleUserUtterance = useCallback(
    async (utterance: string) => {
      if (!repo || !utterance.trim() || !activeRef.current || aiThinkingRef.current) return;
      pauseMicForThinking();
      stopSpeechOutput();
      aiSpeakingRef.current = false;
      spokenTextRef.current = '';
      setLiveTranscript('');
      setStatusLabel('Thinking…');

      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setHistory((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: utterance.trim(), timestamp: now },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await codebaseApi.chat({
          repository_id: repo.repository_id,
          message: utterance.trim(),
          conversation_id: convIdRef.current,
          voice_mode: true,
        });
        if (controller.signal.aborted || !activeRef.current) return;
        const data = res.data;
        if (data.conversation_id) {
          convIdRef.current = data.conversation_id;
          setConversationId(data.conversation_id);
        }
        const answerText: string = data.answer || 'I could not find enough information in this repository.';
        setHistory((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: answerText,
            sources: data.sources || [],
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        speakBrowserText(answerText);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Failed to retrieve answer';
        setError(msg);
        resumeMic();
      }
    },
    [repo, pauseMicForThinking, resumeMic, speakBrowserText, stopSpeechOutput]
  );

  const startBrowserSpeechSession = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setError('This browser does not support continuous Web Speech recognition. Use Chrome/Edge or configure Azure GPT Realtime.');
      cleanupSession();
      return;
    }

    const recognition = new Rec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      if (mutedRef.current || !activeRef.current || aiThinkingRef.current || aiSpeakingRef.current) return;
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript || '';
        if (res.isFinal) finalChunk += txt;
        else interim += txt;
      }

      if (interim.trim()) {
        setLiveTranscript(interim.trim());
        setStatusLabel('Listening');
        // Fast end-of-speech trigger: submit after 750ms of silence instead of waiting 2s+ for Chrome isFinal
        pendingInterimRef.current = interim.trim();
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          const spoken = pendingInterimRef.current.trim();
          clearSilenceTimer();
          if (spoken && activeRef.current && !aiThinkingRef.current && !mutedRef.current) {
            if (/^(stop|wait|hold on|pause|cancel)\.?$/i.test(spoken)) {
              setLiveTranscript('');
              setStatusLabel('Listening');
              return;
            }
            handleUserUtterance(spoken);
          }
        }, 750);
      }
      if (finalChunk.trim()) {
        clearSilenceTimer();
        // If user only said "stop"/"wait", stay listening without querying the LLM
        if (/^(stop|wait|hold on|pause|cancel)\.?$/i.test(finalChunk.trim())) {
          setLiveTranscript('');
          setStatusLabel('Listening');
          return;
        }
        handleUserUtterance(finalChunk.trim());
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setError('Microphone permission denied. Allow microphone access and retry.');
        cleanupSession();
      }
    };

    recognition.onend = () => {
      if (activeRef.current && !aiThinkingRef.current && !aiSpeakingRef.current && !mutedRef.current) {
        try {
          recognition.start();
        } catch {
          // ignore restart race
        }
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setStatusLabel('Listening');
  }, [cleanupSession, handleUserUtterance, stopSpeechOutput]);

  const startAzureWebRtcSession = useCallback(
    async (webrtcUrl: string, clientSecret: string) => {
      if (!repo) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      const audioEl = audioRef.current || new Audio();
      audioEl.autoplay = true;
      audioRef.current = audioEl;
      pc.ontrack = (e) => {
        audioEl.srcObject = e.streams[0];
      };
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const dc = pc.createDataChannel('oai-events');
      dcRef.current = dc;
      dc.onopen = () => {
        if (activeRef.current) setStatusLabel('Listening');
      };
      dc.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'input_audio_buffer.speech_started') {
            stopSpeechOutput();
            setStatusLabel('Listening');
          } else if (msg.type === 'conversation.item.input_audio_transcription.completed' && msg.transcript) {
            setHistory((prev) => [
              ...prev,
              {
                id: `u-${Date.now()}`,
                role: 'user',
                text: msg.transcript,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
          } else if (msg.type === 'response.audio_transcript.delta' && msg.delta) {
            aiSpeakingRef.current = true;
            setStatusLabel('Speaking');
            setLiveTranscript((prev) => prev + msg.delta);
          } else if (msg.type === 'response.audio_transcript.done' && msg.transcript) {
            setLiveTranscript('');
            setHistory((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                text: msg.transcript,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
            resumeMic();
          } else if (msg.type === 'response.function_call_arguments.done') {
            pauseMicForThinking();
            setStatusLabel('Thinking…');
            const args = JSON.parse(msg.arguments || '{}');
            const toolRes = await codebaseApi.runVoiceTool({
              repository_id: repo.repository_id,
              tool_name: msg.name,
              arguments: args,
            });
            dc.send(
              JSON.stringify({
                type: 'conversation.item.create',
                item: {
                  type: 'function_call_output',
                  call_id: msg.call_id,
                  output: JSON.stringify(toolRes.data.result),
                },
              })
            );
            dc.send(JSON.stringify({ type: 'response.create' }));
          }
        } catch {
          // ignore non-JSON events
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpResp = await fetch(webrtcUrl, {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${clientSecret}`,
          'Content-Type': 'application/sdp',
        },
      });
      if (!sdpResp.ok) {
        throw new Error(`Realtime WebRTC handshake failed (${sdpResp.status})`);
      }
      const answerSdp = await sdpResp.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
    },
    [repo, stopSpeechOutput]
  );

  const handleStartSession = async () => {
    if (!repo || repo.status !== 'ready') return;
    setError(null);
    setStatusLabel('Connecting…');
    setSessionActive(true);
    activeRef.current = true;

    try {
      const res = await codebaseApi.createVoiceSession({
        repository_id: repo.repository_id,
        conversation_id: conversationId,
      });
      const session = res.data;
      setSessionMode(session.mode);

      if (session.mode === 'azure_webrtc' && session.webrtc_url && session.client_secret) {
        await startAzureWebRtcSession(session.webrtc_url, session.client_secret);
      } else {
        startBrowserSpeechSession();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to start voice session';
      setError(msg);
      cleanupSession();
    }
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      setMicTracksEnabled(!next && !aiThinkingRef.current);
      if (recognitionRef.current) {
        try {
          if (next) recognitionRef.current.stop();
          else if (!aiThinkingRef.current && activeRef.current) recognitionRef.current.start();
        } catch {
          // ignore
        }
      }
      setStatusLabel(next ? 'Muted' : aiSpeakingRef.current ? 'Speaking' : 'Listening');
      return next;
    });
  };

  const canStart = Boolean(repo && repo.status === 'ready');

  return (
    <div className="flex flex-col items-center gap-3 py-1">
      <div className="flex flex-col items-center text-center gap-1">
        <p className="font-label text-label-sm uppercase text-soft-accent">
          {sessionMode === 'azure_webrtc' ? 'AZURE GPT REALTIME · WEBRTC' : 'CONTINUOUS VOICE AGENT'}
        </p>
        <h2 className="font-headline text-title-lg sm:text-headline-lg-mobile text-on-surface">
          {repo ? `Talk to ${repo.name}` : 'Select a repository to start'}
        </h2>
        <p className="font-body text-[13px] text-on-surface-variant max-w-lg">
          Speak naturally without pressing a button between turns. Interrupt anytime to ask a follow-up.
        </p>
      </div>

      <VoiceOrb
        active={sessionActive && !muted}
        speaking={statusLabel === 'Speaking'}
        theme={resolvedTheme}
      />

      {error && (
        <div className="w-full max-w-lg rounded-DEFAULT bg-error-container border border-error/40 px-4 py-2.5 text-[13px] text-on-error-container">
          {error}
        </div>
      )}

      {!sessionActive ? (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled={!canStart}
            onClick={handleStartSession}
            className={`h-11 px-6 rounded-DEFAULT inline-flex items-center justify-center gap-2 font-body text-label-lg ${
              canStart
                ? 'dash-btn-primary'
                : 'bg-surface-container-high border border-outline text-muted-disabled cursor-not-allowed'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">mic</span>
            <span>Start voice session</span>
          </button>
          {!canStart && (
            <p className="font-body text-[12px] text-on-surface-variant">
              {repo ? `Repository is currently ${repo.status} — wait until Ready.` : 'Add or select a Ready repository first.'}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 w-full max-w-2xl">
          <p role="status" className="font-headline text-title-md text-on-surface">
            {statusLabel}
          </p>

          {liveTranscript && (
            <div className="w-full rounded-lg bg-surface-container border border-primary/40 px-4 py-2.5 text-center font-body text-[14px] text-on-surface">
              {liveTranscript}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-pressed={muted}
              className={`h-10 px-4 rounded-DEFAULT border inline-flex items-center gap-2 font-body text-label-lg ${
                muted
                  ? 'bg-surface-container-high border-primary text-on-surface'
                  : 'bg-surface-container border-outline text-on-surface hover:border-accent'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{muted ? 'mic_off' : 'mic'}</span>
              <span>{muted ? 'Unmute' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeechOutput();
                resumeMic();
              }}
              className="h-10 px-4 rounded-DEFAULT bg-surface-container border border-outline text-on-surface hover:border-accent inline-flex items-center gap-2 font-body text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]">pan_tool</span>
              <span>Interrupt</span>
            </button>

            <button
              type="button"
              onClick={cleanupSession}
              className="h-10 px-4 rounded-DEFAULT bg-error-container border border-error/40 text-on-error-container hover:border-error inline-flex items-center gap-2 font-body text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]">call_end</span>
              <span>End session</span>
            </button>
          </div>
        </div>
      )}

      {/* Live voice transcript history */}
      {history.length > 0 && (
        <div className="w-full max-w-2xl flex flex-col gap-2.5 pt-2">
          <span className="font-label text-[11px] uppercase text-on-surface-variant">
            Session transcript
          </span>
          {history.map((item) => (
            <div
              key={item.id}
              className={`rounded-lg border p-3.5 flex flex-col gap-2 ${
                item.role === 'user'
                  ? 'bg-surface-container-high border-outline self-end max-w-[85%]'
                  : 'bg-surface-container border-outline self-start w-full'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-label">
                <span className="uppercase text-soft-accent">
                  {item.role === 'user' ? 'You' : 'PatchLine Voice'}
                </span>
                <span className="text-on-surface-variant">{item.timestamp}</span>
              </div>
              <p className="font-body text-[14px] text-on-surface whitespace-pre-wrap">{item.text}</p>
              {item.sources && item.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.sources.map((src) => (
                    <button
                      key={src.label}
                      type="button"
                      onClick={() => onInspectFile(src.file_path, src.start_line ?? undefined)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-high border border-outline text-soft-accent hover:border-primary font-code text-[11px]"
                    >
                      <span>{src.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
