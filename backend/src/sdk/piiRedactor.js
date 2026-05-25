/**
 * PII Redactor
 * Strips sensitive data from text before storing inference previews.
 * Patterns: emails, phone numbers, credit cards, API keys, JWTs, SSNs.
 */

const PII_PATTERNS = [
  // Email addresses
  {
    name: 'email',
    pattern: /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
    replacement: '[REDACTED_EMAIL]',
  },
  // Indian, US, and international phone-like numbers.
  {
    name: 'phone',
    pattern: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\b\d{5}[\s.-]?\d{5}\b|\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  // Credit card numbers (major formats)
  {
    name: 'credit_card',
    pattern: /\b(?:\d[ -]?){13,16}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  // SSN
  {
    name: 'ssn',
    pattern: /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  // API keys / tokens (long alphanumeric strings)
  {
    name: 'api_key',
    pattern: /\b(sk[-_]|pk[-_]|ak[-_]|api[-_]?key[-_:]?\s*)[a-zA-Z0-9_\-]{4,}/gi,
    replacement: '[REDACTED_SECRET]',
  },
  // JWT tokens
  {
    name: 'jwt',
    pattern: /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g,
    replacement: '[REDACTED_TOKEN]',
  },
  // Bearer tokens
  {
    name: 'bearer',
    pattern: /bearer\s+[a-zA-Z0-9_\-\.]{20,}/gi,
    replacement: 'Bearer [REDACTED_TOKEN]',
  },
  // Long hex strings (potential secrets)
  {
    name: 'hex_secret',
    pattern: /\b[a-f0-9]{32,}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
];

/**
 * Redacts PII from a string.
 * @param {string} text - Input text
 * @param {number} maxLength - Maximum preview length (default 500)
 * @returns {string} Redacted text
 */
function redactPII(text, maxLength = 500) {
  if (!text || typeof text !== 'string') return '';

  let redacted = text;
  for (const { pattern, replacement } of PII_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }

  // Truncate to maxLength for preview storage
  if (redacted.length > maxLength) {
    redacted = redacted.substring(0, maxLength) + '... [truncated]';
  }

  return redacted;
}

/**
 * Builds a safe input preview from messages array.
 * Takes last user message for preview.
 */
function buildInputPreview(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return '';
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUserMsg) return '';
  return redactPII(
    typeof lastUserMsg.content === 'string'
      ? lastUserMsg.content
      : JSON.stringify(lastUserMsg.content)
  );
}

/**
 * Builds a safe output preview from assistant response.
 */
function buildOutputPreview(text) {
  return redactPII(text);
}

module.exports = { redactPII, buildInputPreview, buildOutputPreview };
