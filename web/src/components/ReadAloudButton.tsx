// Accessible "Read aloud" toggle button using window.speechSynthesis with honest no-voice fallback.
import { SpeakerHigh, Stop } from '@phosphor-icons/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Lang } from '../i18n';
import { READ_ALOUD_STRINGS } from '../i18n/readAloud';
import {
  findVoiceForLanguage,
  hasSpeechSynthesis,
  setActiveSpeaker,
  speechLocaleFor,
  stopActiveSpeech,
  subscribeActiveSpeaker,
} from '../readAloud';
import '../styles/read-aloud.css';
import type { CountryCode } from '../types';

interface ReadAloudButtonProps {
  text: string;
  lang: Lang;
  country?: CountryCode;
  ariaLabel: string;
  testId: string;
  className?: string;
}

export function ReadAloudButton({
  text,
  lang,
  country = 'in',
  ariaLabel,
  testId,
  className,
}: ReadAloudButtonProps) {
  const id = useId();
  const s = READ_ALOUD_STRINGS[lang];
  const localeKey = `${lang}:${country}`;
  const [speaking, setSpeaking] = useState(false);
  const [noVoiceKey, setNoVoiceKey] = useState<string | null>(null);
  const speakingRef = useRef(false);
  const supported = hasSpeechSynthesis();

  useEffect(() => {
    const unsub = subscribeActiveSpeaker((activeId) => {
      if (activeId !== id && speakingRef.current) {
        speakingRef.current = false;
        setSpeaking(false);
      }
    });
    return () => {
      unsub();
      if (speakingRef.current) stopActiveSpeech();
    };
  }, [id]);

  // Stop active speech if the user switches language or country while reading.
  useEffect(() => {
    return () => {
      if (speakingRef.current) stopActiveSpeech();
    };
  }, [localeKey]);

  if (!supported) return null;

  const noVoiceNote = noVoiceKey === localeKey ? s.noVoice(s.languageName) : null;

  const handleToggle = () => {
    if (speakingRef.current) {
      speakingRef.current = false;
      setSpeaking(false);
      stopActiveSpeech();
      return;
    }

    const synth = window.speechSynthesis;
    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    const voice = findVoiceForLanguage(voices, lang, country);
    if (!voice) {
      setNoVoiceKey(localeKey);
      return;
    }

    setNoVoiceKey(null);
    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang || speechLocaleFor(lang, country);
      const finish = () => {
        speakingRef.current = false;
        setSpeaking(false);
        setActiveSpeaker(null);
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      speakingRef.current = true;
      setActiveSpeaker(id);
      setSpeaking(true);
      synth.speak(utterance);
    } catch {
      speakingRef.current = false;
      setSpeaking(false);
      setActiveSpeaker(null);
      setNoVoiceKey(localeKey);
    }
  };

  return (
    <div className={`read-aloud-wrap${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className={`read-aloud-btn${speaking ? ' is-speaking' : ''}`}
        aria-pressed={speaking}
        aria-label={speaking ? s.stopReading : ariaLabel}
        data-testid={testId}
        onClick={handleToggle}
      >
        {speaking ? (
          <Stop size={14} weight="duotone" aria-hidden="true" />
        ) : (
          <SpeakerHigh size={15} weight="duotone" aria-hidden="true" />
        )}
        <span>{speaking ? s.stopReading : s.readAloud}</span>
      </button>
      {noVoiceNote && (
        <p className="read-aloud-note" role="status" data-testid={`${testId}-note`}>
          {noVoiceNote}
        </p>
      )}
    </div>
  );
}
