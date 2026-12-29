import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import './Footer.css';

export default function Footer() {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p className="footer__text">
          &copy; {currentYear} <strong>{t('brandName')}</strong> &mdash; {t('footerCopyright')}
        </p>
        <p className="footer__subtext">
          {t('footerSubtext')}
        </p>
      </div>
    </footer>
  );
}
