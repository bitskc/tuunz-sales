/**
 * Escape user-provided text for safe rendering in HTML text/attribute contexts.
 * This is output encoding, not a general-purpose XSS or injection sanitizer.
 */

export function sanitizeText(input: string): string {
  const escapedHtml: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  return input
    .trim()
    .replace(/[&<>"']/g, (char) => escapedHtml[char]);
}

export function sanitizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

export function sanitizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeNumber(value: string | number): number | null {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  return isNaN(num) ? null : num;
}

export function sanitizeFormData<T extends Record<string, any>>(data: T): T {
  const sanitized = { ...data };
  for (const key in sanitized) {
    const value = sanitized[key];
    if (typeof value === 'string') {
      sanitized[key] = sanitizeText(value) as any;
    }
  }
  return sanitized;
}
