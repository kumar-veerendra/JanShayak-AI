import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar/Navbar';
import Footer from '../components/layout/Footer/Footer';
import Home from '../pages/Home/Home';
import Track from '../pages/Track/Track';
import Admin from '../pages/Admin/Admin';
import About from '../pages/About/About';
import Auth from '../pages/Auth/Auth';
import NotFound from '../pages/NotFound/NotFound';
import { LanguageProvider } from '../context/LanguageContext';
import { AuthProvider } from '../context/AuthContext';
import './App.css';

function MainApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="app-wrapper">
      <Navbar />
      <main className="main-content">
        <div className={isAdmin ? 'admin-full-container' : 'container'}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/track" element={<Track />} />
            <Route path="/track/:trackingId" element={<Track />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/about" element={<About />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/register" element={<Auth />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="*" element={<NotFound onGoHome={() => navigate('/')} />} />
          </Routes>
        </div>
      </main>
      {/* Hide footer completely on Admin portal for a clean dashboard workbench */}
      {!isAdmin && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <MainApp />
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
