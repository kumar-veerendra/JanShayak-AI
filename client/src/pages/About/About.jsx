import React from 'react';
import { Shield, Sparkles, MapPin, Zap } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import './About.css';

export default function About() {
  const { t } = useLanguage();

  return (
    <div className="about-container">
      <header className="about-header">
        <h1 className="about-title">{t('aboutTitle')}</h1>
        <p className="about-subtitle">{t('aboutSubtitle')}</p>
      </header>

      <div className="about-grid">
        <div className="about-card">
          <div className="about-card__icon"><Shield size={24} color="#2563EB" /></div>
          <h3>{t('cardZeroFrictionTitle')}</h3>
          <p>{t('cardZeroFrictionDesc')}</p>
        </div>

        <div className="about-card">
          <div className="about-card__icon"><MapPin size={24} color="#2563EB" /></div>
          <h3>{t('cardGpsTitle')}</h3>
          <p>{t('cardGpsDesc')}</p>
        </div>

        <div className="about-card">
          <div className="about-card__icon"><Zap size={24} color="#2563EB" /></div>
          <h3>{t('cardInstantTrackingTitle')}</h3>
          <p>{t('cardInstantTrackingDesc')}</p>
        </div>

        <div className="about-card">
          <div className="about-card__icon"><Sparkles size={24} color="#2563EB" /></div>
          <h3>{t('cardFutureAiTitle')}</h3>
          <p>{t('cardFutureAiDesc')}</p>
        </div>
      </div>
    </div>
  );
}
