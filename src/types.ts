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
