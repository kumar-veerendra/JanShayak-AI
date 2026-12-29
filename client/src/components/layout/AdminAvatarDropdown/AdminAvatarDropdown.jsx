import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, LayoutGrid, LogOut } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import './AdminAvatarDropdown.css';

export default function AdminAvatarDropdown() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAdmin = user?.role === 'admin' || user?.email === 'admin@janshayak.gov.in';
  // Compute first letter of user name or email
  const initial = (user?.name || user?.email || 'A').trim().charAt(0).toUpperCase();

  const handleAdminPanelClick = () => {
    setIsOpen(false);
    navigate('/admin');
  };

  const handleTrackGrievancesClick = () => {
    setIsOpen(false);
    navigate('/track');
  };

  const handleFileNewClick = () => {
    setIsOpen(false);
    navigate('/');
  };

  const handleSignOutClick = () => {
    setIsOpen(false);
    logout();
    navigate('/');
  };

  return (
    <div className="admin-avatar-container" ref={dropdownRef}>
      <button
        type="button"
        className="admin-avatar-btn"
        onClick={() => setIsOpen(!isOpen)}
        title={user?.name || user?.email || 'User Profile'}
        aria-expanded={isOpen}
      >
        <span className="admin-avatar-letter">{initial}</span>
      </button>

      {isOpen && (
        <div className="admin-dropdown-menu">
          <div className="admin-dropdown-header">
            <span className="admin-dropdown-role">
              {isAdmin ? 'PLATFORM OWNER / ADMIN' : 'VERIFIED CITIZEN'}
            </span>
            <span className="admin-dropdown-name">{user?.name || (isAdmin ? 'Administrator' : 'Citizen')}</span>
            <span className="admin-dropdown-email">{user?.email}</span>
          </div>

          <div className="admin-dropdown-divider" />

          {isAdmin ? (
            <button
              type="button"
              className="admin-dropdown-item"
              onClick={handleAdminPanelClick}
            >
              <LayoutGrid size={16} />
              <span>Admin Operations Hub</span>
            </button>
          ) : null}

          <button
            type="button"
            className="admin-dropdown-item"
            onClick={handleTrackGrievancesClick}
          >
            <User size={16} />
            <span>Track Grievances</span>
          </button>

          <button
            type="button"
            className="admin-dropdown-item"
            onClick={handleFileNewClick}
          >
            <LayoutGrid size={16} />
            <span>Report New Issue</span>
          </button>

          <div className="admin-dropdown-divider" />

          <button
            type="button"
            className="admin-dropdown-item admin-dropdown-item--signout"
            onClick={handleSignOutClick}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
}
