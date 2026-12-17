import { ORDER_STATUS } from '@/shared/utils/constants';

export const formatCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
};

export const formatDate = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return dateInput; // return original if string format like '29/10/2026'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const getOrderStatusInfo = (status) => {
  return (
    ORDER_STATUS[status] || {
      label: status,
      color: 'bg-gray-100 text-gray-800 border-gray-300',
    }
  );
};

// Calculate Haversine distance between two coordinates in kilometers (returns string formatted)
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`;
};

// Calculate distance in number of kilometers
export const calculateDistanceNum = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

export const truncateText = (text, maxLength = 80) => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + '...';
};

/**
 * Assign strictly unique, sequential 4-digit booking codes (SPA-0001, SPA-0002, ...),
 * ordered chronologically (oldest booking gets SPA-0001) with zero duplicates across spas.
 */
export const assignSpaBookingCodes = (bookings = []) => {
  if (!Array.isArray(bookings) || bookings.length === 0) return [];

  const sortedOldestFirst = [...bookings].sort((a, b) => {
    const tA = new Date(a?.createdAt || a?.bookingDate || 0).getTime() || 0;
    const tB = new Date(b?.createdAt || b?.bookingDate || 0).getTime() || 0;
    if (tA !== tB) return tA - tB;
    const seqA = Number(a?.spaSequence) || 0;
    const seqB = Number(b?.spaSequence) || 0;
    if (seqA && seqB && seqA !== seqB) return seqA - seqB;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });

  const codeById = new Map();
  const seqById = new Map();
  const usedSeqs = new Set();
  let nextSeq = 1;

  sortedOldestFirst.forEach((b) => {
    const explicitSeq = Number(b?.spaSequence);
    let seq;
    if (explicitSeq > 0 && !usedSeqs.has(explicitSeq)) {
      seq = explicitSeq;
    } else {
      while (usedSeqs.has(nextSeq)) nextSeq += 1;
      seq = nextSeq;
    }
    usedSeqs.add(seq);
    nextSeq = Math.max(nextSeq, seq + 1);
    const code = `SPA-${String(seq).padStart(4, '0')}`;
    codeById.set(b.id, code);
    seqById.set(b.id, seq);
  });

  return bookings.map((b) => ({
    ...b,
    spaSequence: seqById.get(b.id) ?? b.spaSequence ?? 1,
    bookingCode: codeById.get(b.id) || b.bookingCode || 'SPA-0001',
  }));
};

/**
 * Format a booking object (or booking ID) into its sequential Spa code (e.g. "SPA-0001").
 */
export const formatBookingCode = (bookingOrId, bookingsList = null) => {
  if (bookingOrId && typeof bookingOrId === 'object') {
    if (bookingOrId.bookingCode) return bookingOrId.bookingCode;
    if (Number(bookingOrId.spaSequence) > 0) {
      return `SPA-${String(bookingOrId.spaSequence).padStart(4, '0')}`;
    }
    if (Array.isArray(bookingsList) && bookingOrId.id) {
      const found = bookingsList.find((b) => String(b.id) === String(bookingOrId.id));
      if (found?.bookingCode) return found.bookingCode;
    }
    return formatBookingCode(bookingOrId.id, bookingsList);
  }

  const raw = String(bookingOrId || '').trim();
  if (!raw || raw === 'N/A') return 'SPA-0001';
  if (/^SPA-\d{4,}$/i.test(raw)) return raw.toUpperCase();

  if (Array.isArray(bookingsList) && bookingsList.length > 0) {
    const found = bookingsList.find((b) => String(b.id) === raw);
    if (found?.bookingCode) return found.bookingCode;
    if (Number(found?.spaSequence) > 0) {
      return `SPA-${String(found.spaSequence).padStart(4, '0')}`;
    }
  }

  const digits = raw.replace(/\D/g, '');
  if (digits.length > 0) {
    return `SPA-${digits.slice(-4).padStart(4, '0')}`;
  }
  return 'SPA-0001';
};

