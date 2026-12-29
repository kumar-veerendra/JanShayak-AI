import React from 'react';
import './Input.css';

export default function Input({
  label,
  id,
  error,
  helperText,
  optional = false,
  className = '',
  ...props
}) {
  return (
    <div className={`input-group ${error ? 'input-group--error' : ''} ${className}`}>
      {label && (
        <label htmlFor={id} className="input-group__label">
          {label} {optional && <span className="input-group__optional">(Optional)</span>}
        </label>
      )}
      <input id={id} className="input-group__field" {...props} />
      {error ? (
        <span className="input-group__error-msg">{error}</span>
      ) : helperText ? (
        <span className="input-group__helper-msg">{helperText}</span>
      ) : null}
    </div>
  );
}
