import React from 'react';

export const BrandLogo = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <circle cx="6.5" cy="9.5" r="2.2" />
    <circle cx="10.2" cy="6.2" r="2.2" />
    <circle cx="14.8" cy="6.2" r="2.2" />
    <circle cx="18.2" cy="9.5" r="2.2" />
    <path d="M12.5 11.2c-2.9 0-5.4 2.3-5.4 5.1 0 1.8 1.3 3.2 3.1 3.2 1 0 1.6-.4 2.3-.4s1.3.4 2.3.4c1.8 0 3.1-1.4 3.1-3.2 0-2.8-2.5-5.1-5.4-5.1z" />
  </svg>
);

export default BrandLogo;
