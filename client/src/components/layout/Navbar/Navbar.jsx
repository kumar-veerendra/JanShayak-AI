import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, PlusCircle, Search, Info, Lock } from 'lucide-react';
import LanguageSelector from '../../common/LanguageSelector/LanguageSelector';
import AdminAvatarDropdown from '../AdminAvatarDropdown/AdminAvatarDropdown';
import AdminLoginModal from '../../common/AdminLoginModal/AdminLoginModal';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const isAdmin = location.pathname.startsWith('/admin');

  const handleLoginSuccess = () => {
    navigate('/admin');
  };

  return (
    <>
      <header className="navbar">
        <div className="navbar__inner">
          <Link to="/" className="navbar__brand">
            <div className="navbar__logo-icon">
              <ShieldCheck size={24} color="#FFFFFF" />
            </div>
            <div className="navbar__titles">
              <span className="navbar__title">{t('brandName')}</span>
              <span className="navbar__subtitle">{t('tagline')}</span>
            </div>
          </Link>

          <div className="navbar__center-nav">
            <nav className="navbar__nav">
              <Link
                to="/"
                className={`navbar__link ${location.pathname === '/' ? 'navbar__link--active' : ''}`}
              >
                <PlusCircle size={16} />
                <span>{t('navReport')}</span>
              </Link>

              <Link
                to="/track"
                className={`navbar__link ${location.pathname.startsWith('/track') ? 'navbar__link--active' : ''}`}
              >
                <Search size={16} />
                <span>{t('navTrack')}</span>
              </Link>

              <Link
                to="/about"
                className={`navbar__link ${location.pathname === '/about' ? 'navbar__link--active' : ''}`}
              >
                <Info size={16} />
                <span>{t('navAbout')}</span>
              </Link>
            </nav>
          </div>

          <div className="navbar__right-section">
            <LanguageSelector />

            {isAuthenticated ? (
              <AdminAvatarDropdown />
            ) : (
              <Link
                to="/login"
                className={`admin-login-nav-btn ${location.pathname === '/login' || location.pathname === '/register' ? 'admin-login-nav-btn--active' : ''}`}
              >
                <Lock size={14} />
                <span>{t('adminLogin')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <AdminLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </>
  );
}
