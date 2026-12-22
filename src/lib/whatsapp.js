import { WHATSAPP } from '../data/universities';

export function formatPhoneForWa(rawPhone, fallback = WHATSAPP) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 10) return fallback;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(rawPhone, message, fallback = WHATSAPP) {
  const target = formatPhoneForWa(rawPhone, fallback);
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${target}${query}`;
}
