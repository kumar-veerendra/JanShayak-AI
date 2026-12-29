import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import './LanguageSelector.css';

export default function LanguageSelector() {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="lang-selector">
      <Globe size={16} className="lang-selector__icon" />
      <div className="lang-selector__pills">
        <button
          type="button"
          className={`lang-pill ${language === 'en' ? 'lang-pill--active' : ''}`}
          onClick={() => setLanguage('en')}
          title="Switch to English"
        >
          English
        </button>
        <button
          type="button"
          className={`lang-pill ${language === 'hi' ? 'lang-pill--active' : ''}`}
          onClick={() => setLanguage('hi')}
          title="हिंदी में बदलें"
        >
          हिंदी
        </button>
        <button
          type="button"
          className={`lang-pill ${language === 'bn' ? 'lang-pill--active' : ''}`}
          onClick={() => setLanguage('bn')}
          title="বাংলায় পরিবর্তন করুন"
        >
          বাংলা
        </button>
      </div>
    </div>
  );
}
