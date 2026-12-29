import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Trash2 } from 'lucide-react';
import { useLanguage } from '../../../../context/LanguageContext';
import './VoiceInput.css';

const SPEECH_LOCALE_MAP = {
  en: { code: 'en-IN', badge: 'EN' },
  hi: { code: 'hi-IN', badge: 'हिंदी' },
  bn: { code: 'bn-IN', badge: 'বাংলা' }
};

export default function VoiceInput({ id = 'issue-description', value, onChange, maxLength = 1000 }) {
  const { language, t } = useLanguage();
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);

  const activeSpeech = SPEECH_LOCALE_MAP[language] || SPEECH_LOCALE_MAP.en;

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Stop active mic if user switches navbar language so next tap uses the new language
  useEffect(() => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
    }
  }, [language]);

  const toggleListening = () => {
    if (!SpeechRecognition) {
      setError('Voice dictation works in Chrome, Edge, and Android browsers. You can still type below.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setError(null);
    const recognition = new SpeechRecognition();
    recognition.lang = activeSpeech.code;
    recognition.continuous = true;
    recognition.interimResults = true;

    const baseText = value ? value.trim() : '';

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const next = [baseText, transcript.trim()].filter(Boolean).join(' ');
      onChange(next.slice(0, maxLength));
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied. Please allow mic access or type below.');
      } else if (event.error === 'no-speech') {
        setError('No speech detected. Tap Speak to try again or type below.');
      } else if (event.error !== 'aborted') {
        setError(`Voice input paused (${event.error}). You can continue typing below.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleTextChange = (e) => {
    if (error) setError(null);
    onChange(e.target.value);
  };

  const handleClear = () => {
    if (error) setError(null);
    onChange('');
  };

  return (
    <div className="input-group unified-desc-group">
      <div className="unified-desc-header">
        <label htmlFor={id} className="input-group__label">
          {t('issueDescription')} <span className="input-group__optional">({t('optional')})</span>
        </label>

        <div className="unified-desc-actions">
          {value && (
            <button
              type="button"
              className="voice-clear-btn"
              onClick={handleClear}
              title="Clear text"
              aria-label="Clear description"
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            type="button"
            className={`voice-mic-btn ${isListening ? 'voice-mic-btn--active' : ''}`}
            onClick={toggleListening}
            title={`Dictate in ${activeSpeech.badge} (matches top language selector)`}
          >
            {isListening ? <MicOff size={14} /> : <Mic size={14} />}
            <span>{isListening ? 'Stop Mic' : `Speak (${activeSpeech.badge})`}</span>
          </button>
        </div>
      </div>

      <textarea
        id={id}
        rows={3}
        className={`report-form__textarea unified-desc-textarea ${isListening ? 'unified-desc-textarea--listening' : ''}`}
        placeholder={isListening ? `Listening in ${activeSpeech.badge}... speak now or type here` : t('issueDescPlaceholder')}
        value={value}
        onChange={handleTextChange}
        maxLength={maxLength}
      />

      {error && <div className="voice-error-msg">{error}</div>}
    </div>
  );
}
