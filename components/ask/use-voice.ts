"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Asking by voice: listen, turn speech into text, and read answers aloud. The answer itself comes from
// /api/voice/respond, called by the conversation.
//
// Listening uses the browser's own speech recognition where there is one (Chrome, Edge, Safari), and otherwise records
// the clip and sends it to Sarvam (/api/voice/speech-to-text), which also reports the language spoken. Answers are
// spoken by Sarvam (/api/voice/text-to-speech), or by the browser if that fails.

export const LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "Hindi (हिन्दी)" },
  { code: "bn-IN", label: "Bengali (বাংলা)" },
  { code: "ta-IN", label: "Tamil (தமிழ்)" },
  { code: "te-IN", label: "Telugu (తెలుగు)" },
  { code: "mr-IN", label: "Marathi (मराठी)" },
  { code: "gu-IN", label: "Gujarati (ગુજરાતી)" },
  { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)" },
  { code: "ml-IN", label: "Malayalam (മലയാളം)" },
  { code: "pa-IN", label: "Punjabi (ਪੰਜਾਬੀ)" },
];

// Sarvam bulbul:v3 voices.
export const VOICES = [
  { code: "priya", label: "Priya, female" },
  { code: "ritu", label: "Ritu, female" },
  { code: "neha", label: "Neha, female" },
  { code: "kavya", label: "Kavya, female" },
  { code: "shubh", label: "Shubh, male" },
  { code: "aditya", label: "Aditya, male" },
  { code: "rahul", label: "Rahul, male" },
];

export type VoiceSettings = { language: string; speaker: string; readAloud: boolean };
const DEFAULTS: VoiceSettings = { language: "en-IN", speaker: "priya", readAloud: true };
const SETTINGS_KEY = "alephra-voice-settings";

/** listening: the microphone is on. transcribing: a recorded clip is being turned into text. speaking: an answer is being read aloud. */
export type VoiceState = "idle" | "listening" | "transcribing" | "speaking";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function browserRecognition(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function readSettings(): VoiceSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    return {
      language: LANGUAGES.some((l) => l.code === saved?.language) ? saved.language : DEFAULTS.language,
      speaker: VOICES.some((v) => v.code === saved?.speaker) ? saved.speaker : DEFAULTS.speaker,
      readAloud: typeof saved?.readAloud === "boolean" ? saved.readAloud : DEFAULTS.readAloud,
    };
  } catch {
    return DEFAULTS;
  }
}

export function useVoice({
  onHeard,
  onTranscript,
}: {
  /** The words heard so far, while listening (browser recognition only). */
  onHeard: (text: string) => void;
  /** What was said, and the language it was in, once the user stops speaking. */
  onTranscript: (text: string, language: string) => void;
}) {
  const [settings, setSettingsState] = useState<VoiceSettings>(DEFAULTS);
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState("");
  /** True when listening records a clip, which the user ends by tapping the microphone again. */
  const [recording, setRecording] = useState(false);

  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  // Each spoken answer gets a number, so an answer still loading doesn't start after the user stopped it.
  const speech = useRef(0);
  const handlers = useRef({ onHeard, onTranscript });
  handlers.current = { onHeard, onTranscript };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => setSettingsState(readSettings()), []);

  const setSettings = useCallback((change: Partial<VoiceSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...change };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    speech.current++;
    if (audio.current) {
      audio.current.pause();
      audio.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setState((s) => (s === "speaking" ? "idle" : s));
  }, []);

  const transcribe = useCallback(async (clip: Blob) => {
    setState("transcribing");
    try {
      const ext = clip.type.includes("mp4") ? "mp4" : clip.type.includes("ogg") ? "ogg" : clip.type.includes("wav") ? "wav" : "webm";
      const form = new FormData();
      form.append("audio", clip, `question.${ext}`);
      const res = await fetch("/api/voice/speech-to-text", { method: "POST", body: form });
      const result = await res.json().catch(() => null);
      if (!res.ok || !result?.success) throw new Error(result?.error?.message ?? "Couldn't make out what you said. Please try again.");
      const text = String(result.text ?? "").trim();
      setState("idle");
      if (text) handlers.current.onTranscript(text, result.language || settingsRef.current.language);
      else setError("Didn't hear anything. Tap the microphone and speak.");
    } catch (e) {
      setState("idle");
      setError(e instanceof Error ? e.message : "Couldn't make out what you said. Please try again.");
    }
  }, []);

  const record = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        setRecording(false);
        const clip = new Blob(chunks, { type: type ?? "audio/webm" });
        if (clip.size > 0) transcribe(clip);
        else {
          setState("idle");
          setError("No sound was recorded. Please try again.");
        }
      };
      recorder.current = r;
      r.start(500);
      setRecording(true);
      setState("listening");
    } catch {
      setState("idle");
      setError("Allow microphone access for this site to ask by voice.");
    }
  }, [transcribe]);

  const start = useCallback(() => {
    if (recognition.current || recorder.current) return;
    stopSpeaking();
    setError("");
    const Recognition = browserRecognition();
    if (!Recognition) {
      record();
      return;
    }
    const r = new Recognition();
    r.lang = settingsRef.current.language;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let final = "";
    let heard = "";
    let fallBack = false;
    r.onresult = (e) => {
      heard = "";
      final = "";
      for (let i = 0; i < e.results.length; i++) {
        heard += e.results[i][0].transcript;
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
      }
      handlers.current.onHeard(heard.trim());
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed") setError("Allow microphone access for this site to ask by voice.");
      else if (e.error === "no-speech") setError("Didn't hear anything. Tap the microphone and speak.");
      // The browser's speech service isn't available (offline, blocked, or the language isn't offered): record instead.
      else if (e.error !== "aborted") fallBack = true;
    };
    r.onend = () => {
      recognition.current = null;
      if (fallBack) {
        record();
        return;
      }
      setState("idle");
      // Some browsers end without marking the last words final when the user stops them.
      const said = (final || heard).trim();
      if (said) handlers.current.onTranscript(said, settingsRef.current.language);
    };
    recognition.current = r;
    setState("listening");
    r.start();
  }, [record, stopSpeaking]);

  /** Finish listening: the words heard so far are used. */
  const stop = useCallback(() => {
    recognition.current?.stop();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  /** Stop listening and throw away what was heard, e.g. when the language changes mid-question. */
  const cancel = useCallback(() => {
    if (recognition.current) {
      recognition.current.onend = null;
      recognition.current.abort();
      recognition.current = null;
    }
    if (recorder.current) {
      recorder.current.onstop = null;
      recorder.current.stream.getTracks().forEach((t) => t.stop());
      if (recorder.current.state === "recording") recorder.current.stop();
      recorder.current = null;
      setRecording(false);
    }
    setState("idle");
  }, []);

  const speakInBrowser = useCallback((text: string, language: string, id: number) => {
    if (!("speechSynthesis" in window) || id !== speech.current) {
      setState((s) => (s === "speaking" ? "idle" : s));
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = language;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === language) ?? voices.find((v) => v.lang.startsWith(language.slice(0, 2)));
    if (voice) u.voice = voice;
    u.onend = u.onerror = () => id === speech.current && setState((s) => (s === "speaking" ? "idle" : s));
    window.speechSynthesis.speak(u);
  }, []);

  /** Read an answer aloud, unless the user turned that off. */
  const speak = useCallback(
    async (text: string, language: string) => {
      stopSpeaking();
      if (!settingsRef.current.readAloud || !text) return;
      const id = ++speech.current;
      setState("speaking");
      try {
        const res = await fetch("/api/voice/text-to-speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, target_language_code: language, speaker: settingsRef.current.speaker }),
        });
        const result = await res.json().catch(() => null);
        if (id !== speech.current) return;
        if (!result?.success || !result.audio_base64) throw new Error("no audio");
        const bytes = Uint8Array.from(atob(result.audio_base64), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        const a = new Audio(url);
        audio.current = a;
        const done = () => {
          URL.revokeObjectURL(url);
          if (audio.current === a) audio.current = null;
          if (id === speech.current) setState((s) => (s === "speaking" ? "idle" : s));
        };
        a.onended = done;
        a.onerror = () => {
          done();
          speakInBrowser(text, language, id);
        };
        await a.play();
      } catch {
        if (id === speech.current) speakInBrowser(text, language, id);
      }
    },
    [speakInBrowser, stopSpeaking],
  );

  useEffect(
    () => () => {
      recognition.current?.abort();
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      audio.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );

  return { settings, setSettings, state, recording, error, setError, start, stop, cancel, speak, stopSpeaking };
}
