"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Voice input uses the browser's own speech recognition (Chrome, Edge and Safari expose it; Firefox does not).
// Chrome and Edge send the audio to the browser vendor's speech service, so it needs an internet connection.

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function getSpeechRecognitionCtor(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Plain-language message for a SpeechRecognition error code. */
export function speechErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow the microphone in your browser settings, or type the details instead.";
    case "no-speech":
      return "I did not hear anything. Tap the mic and try again, or type the details.";
    case "audio-capture":
      return "No microphone was found. Connect one, or type the details instead.";
    case "network":
      return "Voice input needs an internet connection. Type the details instead.";
    case "language-not-supported":
      return "This browser cannot recognise the selected language by voice. Pick another language or type the details.";
    default:
      return "Voice input stopped unexpectedly. Tap the mic to try again, or type the details.";
  }
}

export const UNSUPPORTED_SPEECH_MESSAGE =
  "Voice input is not supported in this browser. Use Chrome, Edge or Safari, or type the details instead.";

type Options = {
  /** BCP 47 language such as "en-IN" */
  lang: string;
  /** Called with everything recognised in the current recording (final and interim text) */
  onTranscript: (transcript: string) => void;
};

export function useSpeechRecognition({ lang, onTranscript }: Options) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const heardRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  // checked after mount so server and client render the same markup
  useEffect(() => setSupported(!!getSpeechRecognitionCtor()), []);

  const release = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      // already stopped
    }
    recognitionRef.current = null;
  }, []);

  // stop the microphone when the component goes away
  useEffect(() => release, [release]);

  const stop = useCallback(() => {
    // stop() lets the last words finish; onend then clears the listening state
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(UNSUPPORTED_SPEECH_MESSAGE);
      return;
    }
    release();
    setError("");
    heardRef.current = false;

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      transcript = transcript.trim();
      if (!transcript) return;
      heardRef.current = true;
      onTranscriptRef.current(transcript);
    };
    recognition.onerror = (event: any) => {
      // "aborted" is what we cause ourselves when restarting or leaving the page
      if (event?.error && event.error !== "aborted") setError(speechErrorMessage(event.error));
      heardRef.current = true; // the error message already explains why nothing was captured
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      if (!heardRef.current) setError(speechErrorMessage("no-speech"));
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError(speechErrorMessage("other"));
    }
  }, [lang, release]);

  const toggle = useCallback(() => (recognitionRef.current ? stop() : start()), [start, stop]);

  return { supported, listening, error, clearError: () => setError(""), start, stop, toggle };
}
