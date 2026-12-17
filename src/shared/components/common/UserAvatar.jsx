import React, { useState } from 'react';

// Clean neutral silhouette avatar (inline SVG data URI — never fails offline or on broken external URLs)
export const DEFAULT_USER_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Crect width='128' height='128' fill='%23D8DCE2'/%3E%3Ccircle cx='64' cy='46' r='24' fill='%237A828E'/%3E%3Cpath d='M20 128c0-25 19.7-42 44-42s44 17 44 42z' fill='%237A828E'/%3E%3C/svg%3E";

export const extractGoogleAvatar = (authUser) => {
  if (!authUser) return '';
  const meta = authUser.user_metadata || {};
  const identity = Array.isArray(authUser.identities)
    ? authUser.identities.find((i) => i.provider === 'google')?.identity_data ||
      authUser.identities[0]?.identity_data ||
      {}
    : {};
  const raw = meta.avatar_url || meta.picture || identity.avatar_url || identity.picture || '';
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
};

export const UserAvatar = ({ src, alt = 'Ảnh đại diện', className = '', ...props }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const cleanSrc = typeof src === 'string' && src.trim() ? src.trim() : '';
  const resolvedSrc = !cleanSrc || failedSrc === cleanSrc ? DEFAULT_USER_AVATAR : cleanSrc;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (resolvedSrc !== DEFAULT_USER_AVATAR) {
          setFailedSrc(cleanSrc);
        }
      }}
      className={`object-cover bg-slate-200 dark:bg-slate-700 ${className}`}
      {...props}
    />
  );
};

export default UserAvatar;
