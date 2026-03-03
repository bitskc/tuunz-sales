import { GarageSale } from '../types';
import { formatDateRange, saleTimeDisplay } from './sales';

/**
 * Share a sale using the native Web Share API (mobile) or clipboard fallback (desktop).
 * Returns true if shared via native sheet, false if copied to clipboard.
 */
export async function shareSale(sale: GarageSale): Promise<boolean> {
  const url = `${window.location.origin}/sale/${sale.id}`;
  const text = `${sale.title} — ${formatDateRange(sale)}, ${saleTimeDisplay(sale)}\n${sale.address}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: sale.title, text, url });
      return true;
    } catch (err: any) {
      // User cancelled or share failed — fall through to clipboard
      if (err?.name === 'AbortError') return false;
    }
  }

  // Fallback: copy link to clipboard
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // Last resort: hidden textarea
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  return false;
}
