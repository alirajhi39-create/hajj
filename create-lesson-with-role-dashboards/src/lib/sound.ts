"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SETTINGS, type SoundSettings } from "./settings";

type ToneNote = {
  freq: number;
  at: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
};

const EMPTY_MAP: Record<string, string> = {};

export type LessonSoundController = {
  muted: boolean;
  ttsEnabled: boolean;
  effectsEnabled: boolean;
  canListen: (slotKey?: string) => boolean;
  toggleMute: () => void;
  playCorrect: () => void;
  playWrong: () => void;
  playComplete: () => void;
  playClick: () => void;
  speak: (text: string, slotKey?: string) => void;
  stopSpeaking: () => void;
};

export function useLessonSound(
  soundSettings?: SoundSettings,
  customUrls?: Record<string, string>
): LessonSoundController {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const settingsRef = useRef<SoundSettings>(soundSettings ?? DEFAULT_SETTINGS.sound);
  const customRef = useRef<Record<string, string>>(customUrls ?? EMPTY_MAP);
  const cacheRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    settingsRef.current = soundSettings ?? DEFAULT_SETTINGS.sound;
  }, [soundSettings]);

  useEffect(() => {
    customRef.current = customUrls ?? EMPTY_MAP;
  }, [customUrls]);

  const getCtx = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playCustomFile = useCallback((slotKey: string): boolean => {
    const url = customRef.current[slotKey];
    if (!url) return false;
    const cfg = settingsRef.current;
    if (mutedRef.current || cfg.volume <= 0) return true;
    try {
      let audio = cacheRef.current.get(url);
      if (!audio) {
        audio = new Audio(url);
        audio.preload = "auto";
        cacheRef.current.set(url, audio);
      }
      audio.volume = Math.max(0, Math.min(1, cfg.volume));
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch {
      // ignore autoplay blocks
    }
    return true;
  }, []);

  const pauseAllCustom = useCallback(() => {
    cacheRef.current.forEach((audio) => {
      try {
        audio.pause();
      } catch {
        // ignore
      }
    });
  }, []);

  const playToneSequence = useCallback(
    (notes: ToneNote[]) => {
      const cfg = settingsRef.current;
      if (cfg.volume <= 0) return;
      try {
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        for (const note of notes) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = note.type ?? "triangle";
          osc.frequency.value = note.freq;
          const start = now + note.at;
          const peak = Math.max(0.0005, (note.gain ?? 0.16) * cfg.volume);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + note.dur + 0.05);
        }
      } catch {
        // ignore audio context errors
      }
    },
    [getCtx]
  );

  const triggerEffect = useCallback(
    (slotKey: string, fallbackNotes: ToneNote[]) => {
      if (mutedRef.current || !settingsRef.current.effects) return;
      if (!playCustomFile(slotKey)) {
        playToneSequence(fallbackNotes);
      }
    },
    [playCustomFile, playToneSequence]
  );

  const playCorrect = useCallback(() => {
    triggerEffect("fx-correct", [
      { freq: 523.25, at: 0, dur: 0.18 },
      { freq: 659.25, at: 0.12, dur: 0.18 },
      { freq: 783.99, at: 0.24, dur: 0.32 },
    ]);
  }, [triggerEffect]);

  const playWrong = useCallback(() => {
    triggerEffect("fx-wrong", [
      { freq: 220, at: 0, dur: 0.2, type: "square", gain: 0.07 },
      { freq: 174.6, at: 0.18, dur: 0.3, type: "square", gain: 0.07 },
    ]);
  }, [triggerEffect]);

  const playComplete = useCallback(() => {
    triggerEffect("fx-complete", [
      { freq: 523.25, at: 0, dur: 0.15 },
      { freq: 659.25, at: 0.12, dur: 0.15 },
      { freq: 783.99, at: 0.24, dur: 0.15 },
      { freq: 1046.5, at: 0.36, dur: 0.4 },
      { freq: 783.99, at: 0.62, dur: 0.12 },
      { freq: 1046.5, at: 0.74, dur: 0.6 },
    ]);
  }, [triggerEffect]);

  const playClick = useCallback(() => {
    if (!mutedRef.current && settingsRef.current.effects) {
      playToneSequence([{ freq: 880, at: 0, dur: 0.06, type: "sine", gain: 0.07 }]);
    }
  }, [playToneSequence]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    pauseAllCustom();
  }, [pauseAllCustom]);

  const speak = useCallback(
    (text: string, slotKey?: string) => {
      if (mutedRef.current) return;
      stopSpeaking();
      if (slotKey && playCustomFile(slotKey)) return;
      const cfg = settingsRef.current;
      if (cfg.tts && typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = "ar-SA";
          utter.rate = cfg.rate;
          utter.volume = Math.max(0, Math.min(1, cfg.volume));
          const arVoice = window.speechSynthesis
            .getVoices()
            .find((v) => v.lang.toLowerCase().startsWith("ar"));
          if (arVoice) utter.voice = arVoice;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore
        }
      }
    },
    [playCustomFile, stopSpeaking]
  );

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) stopSpeaking();
  }, [stopSpeaking]);

  const ttsEnabled = (soundSettings?.tts ?? true) && !muted;
  const effectsEnabled = (soundSettings?.effects ?? true) && !muted;

  const canListen = useCallback(
    (slotKey?: string) => {
      if (muted) return false;
      if (slotKey && customUrls && customUrls[slotKey]) return true;
      return soundSettings?.tts ?? true;
    },
    [muted, customUrls, soundSettings]
  );

  return useMemo(
    () => ({
      muted,
      ttsEnabled,
      effectsEnabled,
      canListen,
      toggleMute,
      playCorrect,
      playWrong,
      playComplete,
      playClick,
      speak,
      stopSpeaking,
    }),
    [
      muted,
      ttsEnabled,
      effectsEnabled,
      canListen,
      toggleMute,
      playCorrect,
      playWrong,
      playComplete,
      playClick,
      speak,
      stopSpeaking,
    ]
  );
}
