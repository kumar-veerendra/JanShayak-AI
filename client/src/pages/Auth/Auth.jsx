import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import Button from '../../components/common/Button/Button';
import './Auth.css';

export default function Auth() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { login, register, loginWithGoogle, isAuthenticated, user } = useAuth();
  const { t } = useLanguage();

  // Determine mode from route: /register -> 'register', otherwise 'login'
  const [mode, setMode] = useState(() => (pathname.includes('register') ? 'register' : 'login'));

  useEffect(() => {
    setMode(pathname.includes('register') ? 'register' : 'login');
  }, [pathname]);

  // If already logged in, redirect
  useEffect(() => {
    if (isAuthenticated) {
      if (user?.role === 'admin' || user?.email === 'admin@janshayak.gov.in') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleModeSwitch = (newMode) => {
    setMode(newMode);
    setError(null);
    setSuccessMsg(null);
    navigate(newMode === 'register' ? '/register' : '/login', { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === 'register') {
      if (!name.trim()) {
        setError(t('errorEnterName') || 'Please enter your full name');
        return;
      }
      if (password.length < 6) {
        setError(t('passwordMinLengthError') || 'Password must be at least 6 characters');
        return;
      }
      if (password !== confirmPassword) {
        setError(t('passwordMismatchError') || 'Passwords do not match');
        return;
      }

      setLoading(true);
      try {
        const registeredUser = await register(name.trim(), email.trim(), password);
        setSuccessMsg(t('registerSuccess') || 'Account created successfully! Redirecting...');
        setTimeout(() => {
          if (registeredUser?.role === 'admin' || registeredUser?.email === 'admin@janshayak.gov.in') {
            navigate('/admin');
          } else {
            navigate('/');
          }
        }, 600);
      } catch (err) {
        setError(err.message || 'Registration failed. Please try again.');
      } finally {
        setLoading(false);
      }
    } else {
      // Sign In mode
      if (!email || !password) return;
      setLoading(true);
      try {
        const loggedUser = await login(email.trim(), password);
        if (loggedUser?.role === 'admin' || loggedUser?.email === 'admin@janshayak.gov.in') {
          navigate('/admin');
        } else {
          navigate('/');
        }
      } catch (err) {
        setError(err.message || 'Login failed. Please verify your credentials.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      const loggedUser = await loginWithGoogle({
        email: email || (mode === 'register' ? 'citizen.google@janshayak.org' : 'officer.google@janshayak.gov.in'),
        name: name || 'Google Verified Citizen',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
      });
      if (loggedUser?.role === 'admin' || loggedUser?.email === 'admin@janshayak.gov.in') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Google authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-card__header">
          <div className="auth-brand-badge">
            <ShieldCheck size={28} color="#FFFFFF" />
          </div>
          <h1 className="auth-card__title">
            {mode === 'register' ? t('registerTitle') : t('loginTitle')}
          </h1>
          <p className="auth-card__subtitle">
            {mode === 'register' ? t('registerSubtitle') : t('loginSubtitle')}
          </p>
        </div>

        {/* Mode Tab Switcher */}
        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'login' ? 'auth-tab-btn--active' : ''}`}
            onClick={() => handleModeSwitch('login')}
          >
            {t('loginBtn')}
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'register' ? 'auth-tab-btn--active' : ''}`}
            onClick={() => handleModeSwitch('register')}
          >
            {t('registerBtn')}
          </button>
        </div>

        {/* Feedback Banners */}
        {error && (
          <div className="auth-banner auth-banner--error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-banner auth-banner--success">
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {mode === 'register' && (
            <div className="login-input-group">
              <label htmlFor="reg-name">{t('fullName')}</label>
              <div className="login-input-wrap">
                <User size={18} className="login-field-icon" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  placeholder={t('fullNamePlaceholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="login-input-group">
            <label htmlFor="auth-email">{t('emailAddress')}</label>
            <div className="login-input-wrap">
              <Mail size={18} className="login-field-icon" />
              <input
                id="auth-email"
                type="email"
                required
                placeholder={t('emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="login-input-group">
            <label htmlFor="auth-password">{t('password')}</label>
            <div className="login-input-wrap">
              <Lock size={18} className="login-field-icon" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder={t('passwordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div className="login-input-group">
              <label htmlFor="reg-confirm-password">{t('confirmPassword')}</label>
              <div className="login-input-wrap">
                <Lock size={18} className="login-field-icon" />
                <input
                  id="reg-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={t('confirmPasswordPlaceholder')}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            <Lock size={16} />
            <span>
              {loading
                ? mode === 'register'
                  ? t('registering')
                  : t('loggingIn')
                : mode === 'register'
                ? t('registerBtn')
                : t('loginBtn')}
            </span>
          </Button>
        </form>

        <div className="login-divider">
          <span>{t('orDivider')}</span>
        </div>

        {/* Google OAuth Button */}
        <button
          type="button"
          className="google-signin-btn"
          onClick={handleGoogleAuth}
          disabled={loading}
        >
          <svg className="google-icon" viewBox="0 0 24 24" width="20" height="20">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>{t('continueWithGoogle')}</span>
        </button>

        {/* Footer switch prompt */}
        <div className="auth-card__footer">
          {mode === 'login' ? (
            <p>
              {t('noAccountPrompt')}{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => handleModeSwitch('register')}
              >
                {t('signUpLink')} <ArrowRight size={14} />
              </button>
            </p>
          ) : (
            <p>
              {t('haveAccountPrompt')}{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => handleModeSwitch('login')}
              >
                {t('signInLink')} <ArrowRight size={14} />
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
