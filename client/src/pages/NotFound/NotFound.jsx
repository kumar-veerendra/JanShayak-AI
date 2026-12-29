import React from 'react';
import Button from '../../components/common/Button/Button';
import './NotFound.css';

export default function NotFound({ onGoHome }) {
  return (
    <div className="not-found-container">
      <h1 className="not-found-code">404</h1>
      <h2 className="not-found-title">Page Not Found</h2>
      <p className="not-found-desc">
        The page you are looking for does not exist or has been moved.
      </p>
      <Button variant="primary" onClick={onGoHome}>
        Back to Home
      </Button>
    </div>
  );
}
