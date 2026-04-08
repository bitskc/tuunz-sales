/**
 * Simple analytics tracking utility
 * Can be extended to integrate with Google Analytics, Plausible, or other services
 */

interface AnalyticsEvent {
  category: string;
  action: string;
  label?: string;
  value?: number;
}

class Analytics {
  private enabled: boolean;

  constructor() {
    this.enabled = import.meta.env.PROD;
  }

  track(event: AnalyticsEvent) {
    try {
      // Log to console in development
      if (import.meta.env.DEV) {
        console.log('[Analytics]', event);
      }

      if (!this.enabled) {
        return;
      }

      // Send to analytics service (placeholder for future integration)
      // Example: gtag('event', event.action, { ... })
      // Example: plausible(event.action, { props: { ... } })
    } catch (error) {
      // Silently fail - analytics errors should never break the app
      console.error('[Analytics] Tracking failed:', error);
    }
  }

  // Convenience methods for common events
  pageView(path: string) {
    this.track({ category: 'Navigation', action: 'page_view', label: path });
  }

  salePosted(saleId: string) {
    this.track({ category: 'Sale', action: 'posted', label: saleId });
  }

  eventPosted(eventId: string) {
    this.track({ category: 'Event', action: 'posted', label: eventId });
  }

  saleSaved(saleId: string) {
    this.track({ category: 'Sale', action: 'saved', label: saleId });
  }

  eventSaved(eventId: string) {
    this.track({ category: 'Event', action: 'saved', label: eventId });
  }

  directionsClicked(type: 'sale' | 'event', id: string) {
    this.track({ category: type === 'sale' ? 'Sale' : 'Event', action: 'directions_clicked', label: id });
  }

  shareClicked(type: 'sale' | 'event', id: string, method: string) {
    this.track({ category: type === 'sale' ? 'Sale' : 'Event', action: 'share_clicked', label: `${id}_${method}` });
  }

  searchPerformed(query: string) {
    this.track({ category: 'Search', action: 'performed', label: query });
  }

  filterApplied(filterType: string, value: string) {
    this.track({ category: 'Filter', action: 'applied', label: `${filterType}_${value}` });
  }

  userSignedIn() {
    this.track({ category: 'Auth', action: 'signed_in' });
  }

  userSignedOut() {
    this.track({ category: 'Auth', action: 'signed_out' });
  }
}

export const analytics = new Analytics();
