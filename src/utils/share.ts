import { GarageSale, Event } from '../types';
import { formatDateRange, saleTimeDisplay } from './sales';
import { formatEventDateRange, eventTimeDisplay } from './events';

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

export function buildCollectionUrl(saleIds: string[]): string {
  return `${window.location.origin}/collection?ids=${saleIds.join(',')}`;
}

export async function shareCollection(saleIds: string[], count: number): Promise<boolean> {
  const url = buildCollectionUrl(saleIds);
  const text = `Check out ${count} garage sale${count !== 1 ? 's' : ''} on Tuunz!`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Garage Sale Collection – Tuunz', text, url });
      return true;
    } catch (err: any) {
      if (err?.name === 'AbortError') return false;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
  } catch {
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

export async function shareEvent(event: Event): Promise<boolean> {
  const url = `${window.location.origin}/events/${event.id}`;
  const text = `${event.title} — ${formatEventDateRange(event)}, ${eventTimeDisplay(event)}\n${event.address}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: event.title, text, url });
      return true;
    } catch (err: any) {
      if (err?.name === 'AbortError') return false;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
  } catch {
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
