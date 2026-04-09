export type LiveStatus = 'opening-soon' | 'open' | 'busy' | 'winding-down' | 'closed';

export interface GarageSale {
  id: string;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  images?: string[];
  userId?: string;
  email?: string;
  zip?: string;
  liveStatus?: LiveStatus;
  approved?: string;
  approvalNotes?: string;
}

export interface SaleFilters {
  search: string;
  city: string;
  zip: string;
  startDate?: string;
  endDate?: string;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  category?: string;
  websiteUrl?: string;
  cost?: string;
  createdAt: string;
  images?: string[];
  userId?: string;
  email?: string;
  zip?: string;
  approved?: string;
  approvalNotes?: string;
}

export const EVENT_CATEGORIES = [
  'Music',
  'Food & Drink',
  'Market',
  'Festival',
  'Sports',
  'Community',
  'Arts & Culture',
  'Other',
] as const;

export interface EventFilters {
  search: string;
  city: string;
  zip: string;
  category: string;
  startDate?: string;
  endDate?: string;
}
