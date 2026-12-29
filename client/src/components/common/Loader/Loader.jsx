import React from 'react';
import './Loader.css';

export default function Loader({ text = 'Loading...', size = 'md' }) {
  return (
    <div className={`loader-container loader-container--${size}`}>
      <div className="loader-spinner" />
      {text && <p className="loader-text">{text}</p>}
    </div>
  );
}
