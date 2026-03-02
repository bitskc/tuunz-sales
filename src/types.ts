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
}

export interface SaleFilters {
  search: string;
  city: string;
  zip: string;
  startDate?: string;
  endDate?: string;
}
