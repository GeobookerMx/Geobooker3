import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Approved DeliApp bowl symbol (#D51B4B + #5052B3).
 */
export function DeliBowlMark({ size = 40, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#D51B4B"
        d="M31 2c6 6 2 11-9 15C11 21 8 27 13 30c-2-5 7-7 14-10 12-5 16-13 4-18Z"
      />
      <path
        fill="#5052B3"
        d="M35 13c4 5-2 9-10 12-7 3-9 6-5 9 0-4 7-5 13-8 8-4 10-10 2-13ZM4 32c12 4 28 4 40 0-2 7-7 12-14 13v2H18v-2C11 44 6 39 4 32Z"
      />
    </svg>
  );
}

/**
 * Approved dual brand lockup: DeliApp (#D51B4B / #5052B3) endorsed "by Geobooker".
 */
export function DeliBrandLockup({ linked = true, statusBadge = null, to = '/deliapp' }) {
  const inner = (
    <div className="dl-brand-lockup">
      <DeliBowlMark size={42} />
      <span className="dl-brand-lines">
        <svg className="dl-brand-name" viewBox="0 0 111 38" aria-hidden="true" focusable="false">
          <text x="0" y="34" fontSize="42" textLength="110" lengthAdjust="spacingAndGlyphs">
            <tspan fill="#D51B4B">Deli</tspan>
            <tspan fill="#5052B3">App</tspan>
          </text>
        </svg>
        <span className="dl-brand-endorsement">
          <span>by</span>
          <img
            src="/images/geobooker-logo.png"
            alt="Geobooker"
            width="81"
            height="22"
          />
        </span>
      </span>
      {statusBadge && <span className="dl-brand-status">{statusBadge}</span>}
    </div>
  );

  if (!linked) {
    return (
      <div className="dl-brand-header">
        <span role="img" aria-label="DeliApp by Geobooker">
          {inner}
        </span>
      </div>
    );
  }

  return (
    <div className="dl-brand-header">
      <Link to={to} aria-label="DeliApp by Geobooker, inicio" className="dl-brand-link">
        {inner}
      </Link>
    </div>
  );
}
