const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Contextually escapes untrusted text for HTML body and quoted attribute contexts.
 */
export function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Permits only http:, https:, or root-relative URLs. Blocks javascript:, data:,
 * vbscript:, protocol-relative //, and control-character obfuscated URLs.
 */
export function safeUrl(rawUrl, fallback = '#') {
  if (rawUrl == null) return fallback;
  const cleaned = String(rawUrl).replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return fallback;
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Reject malformed URLs
  }
  return fallback;
}
