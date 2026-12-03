"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { appendWithinLimits } from "./word-limits";

type SpeechResult = { isFinal: boolean; [index: number]: { transcript: string } };
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
type SpeechError = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechError) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
type VoiceState = "idle" | "listening" | "processing" | "completed" | "error";

let activeSession: { id: symbol; cancel: () => void } | null = null;

export function VoiceInput({ field, value, onChange, maxWords, maxLength }: {
  field: string; value: string; onChange: (value: string) => void; maxWords: number; maxLength: number;
}) {
  const [language, setLanguage] = useState("en-US");
  const [state, setState] = useState<VoiceState>("idle");
  const [message, setMessage] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const sessionId = useRef(Symbol("voice-input"));
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const received = useRef(false);
  const failed = useRef(false);
  const resultMessage = useRef("");
  useEffect(() => { valueRef.current = value; onChangeRef.current = onChange; }, [value, onChange]);

  const cancelSession = useCallback((notify = true) => {
    const session = recognition.current;
    if (session) {
      session.onresult = null;
      session.onerror = null;
      session.onend = null;
      try { session.abort(); } catch { /* The browser may already have closed the session. */ }
      recognition.current = null;
    }
    if (activeSession?.id === sessionId.current) activeSession = null;
    if (notify && session) { setState("idle"); setMessage("Voice input stopped because another field started."); }
  }, []);

  useEffect(() => () => cancelSession(false), [cancelSession]);

  function stopSession() {
    if (recognition.current) {
      setState("processing");
      setMessage("Processing speech…");
      try { recognition.current.stop(); }
      catch { cancelSession(false); setState("error"); setMessage("Voice recognition stopped unexpectedly. Try again or type instead."); }
    }
  }

  function toggle() {
    if (recognition.current) { stopSession(); return; }
    const browser = window as RecognitionWindow;
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Constructor) {
      setState("error");
      setMessage("Voice input is unavailable in this browser. You can type instead.");
      return;
    }
    activeSession?.cancel();
    const session = new Constructor();
    const handled = new Set<number>();
    recognition.current = session;
    activeSession = { id: sessionId.current, cancel: cancelSession };
    received.current = false;
    failed.current = false;
    resultMessage.current = "";
    session.lang = language;
    session.continuous = false;
    session.interimResults = false;
    session.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result?.isFinal || handled.has(index)) continue;
        handled.add(index);
        const transcript = result[0]?.transcript ?? "";
        if (!transcript.trim()) continue;
        received.current = true;
        const next = appendWithinLimits(valueRef.current, transcript, maxWords, maxLength);
        if (next === null) {
          resultMessage.current = `No text was added. ${field} is limited to ${maxWords} words and ${maxLength} characters.`;
        } else {
          valueRef.current = next;
          onChangeRef.current(next);
          resultMessage.current = "Recognized text added.";
        }
        setMessage(resultMessage.current);
      }
    };
    session.onerror = ({ error }) => {
      failed.current = true;
      session.onresult = null;
      session.onerror = null;
      session.onend = null;
      recognition.current = null;
      if (activeSession?.id === sessionId.current) activeSession = null;
      try { session.abort(); } catch { /* The browser may already have closed the session. */ }
      setState("error");
      setMessage(error === "not-allowed" || error === "service-not-allowed" ? "Microphone access was denied. Check browser permissions."
        : error === "no-speech" ? "No speech was detected. Try again or type instead."
          : "Voice recognition stopped. Try again or type instead.");
    };
    session.onend = () => {
      if (recognition.current !== session) return;
      session.onresult = null;
      session.onerror = null;
      session.onend = null;
      recognition.current = null;
      if (activeSession?.id === sessionId.current) activeSession = null;
      setState((previous) => previous === "error" ? previous : received.current ? "completed" : "idle");
      if (received.current && !failed.current) setMessage(resultMessage.current);
      if (!received.current && !failed.current) setMessage("No speech was detected. Try again or type instead.");
    };
    try {
      session.start();
      setMessage("Speak now. Click the microphone again to stop.");
      setState("listening");
    } catch {
      session.onresult = null;
      session.onerror = null;
      session.onend = null;
      recognition.current = null;
      if (activeSession?.id === sessionId.current) activeSession = null;
      setState("error");
      setMessage("Voice recognition could not start. Check microphone permissions.");
    }
  }

  return <div className="voice-input" data-state={state}>
    <select aria-label={`${field} voice language`} value={language} disabled={state === "listening" || state === "processing"} onChange={(event) => setLanguage(event.target.value)}>
      <option value="en-US">English</option><option value="si-LK">සිංහල</option>
    </select>
    <button type="button" className={`voice-button${state === "listening" ? " listening" : ""}`} aria-label={`${state === "listening" || state === "processing" ? "Stop" : "Start"} voice input for ${field}`} aria-pressed={state === "listening"} disabled={state === "processing"} onClick={toggle}>
      {state === "listening" ? <Square size={13} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
      <span>{state === "listening" ? "Listening" : state === "processing" ? "Processing" : "Voice"}</span>
    </button>
    <span className="voice-status" role="status" aria-live="polite">{state === "completed" ? "Completed. " : state === "error" ? "Error. " : ""}{message || (state === "idle" ? "Ready to dictate." : "")}</span>
  </div>;
}
