import { endOfDay, format, isAfter, isBefore, isValid, parse, parseISO } from 'date-fns';
import { GarageSale, SaleFilters } from '../types';

const TIME_FORMATS = ['HH:mm', 'H:mm', 'h:mm a', 'hh:mm a'];

function safeParseISO(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseTimeOnDate(dateStr: string, timeStr?: string): Date | null {
  const baseDate = safeParseISO(dateStr);
  if (!baseDate) return null;
  if (!timeStr) return null;

  const normalized = timeStr.trim().toUpperCase();
  for (const timeFormat of TIME_FORMATS) {
    const dt = parse(`${dateStr} ${normalized}`, `yyyy-MM-dd ${timeFormat}`, new Date());
    if (isValid(dt)) return dt;
  }
  return null;
}

export function isSaleActive(sale: GarageSale, now: Date = new Date()) {
  const endDate = sale.endDate || sale.startDate;
  const parsed = safeParseISO(endDate);
  if (!parsed) return true;
  return endOfDay(parsed) >= now;
}

function matchesText(haystack: string, needle: string) {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

export function extractZip(address: string): string {
  const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : '';
}

export function saleMatchesFilters(sale: GarageSale, filters: SaleFilters) {
  const { search, city, zip, startDate, endDate } = filters;

  if (search && !matchesText(sale.title + sale.description + sale.address, search)) return false;
  if (city && !matchesText(sale.address, city)) return false;
  if (zip && !matchesText(sale.zip || sale.address, zip)) return false;

  if (startDate) {
    const saleStart = safeParseISO(sale.startDate);
    const filterStart = safeParseISO(startDate);
    if (saleStart && filterStart && isBefore(saleStart, filterStart)) return false;
  }
  if (endDate) {
    const saleEnd = safeParseISO(sale.endDate || sale.startDate);
    const filterEnd = safeParseISO(endDate);
    if (saleEnd && filterEnd && isAfter(saleEnd, filterEnd)) return false;
  }

  return true;
}

function formatSaleTime(time: string) {
  const normalized = time.trim().toUpperCase();
  for (const timeFormat of TIME_FORMATS) {
    const parsed = parse(normalized, timeFormat, new Date());
    if (isValid(parsed)) return format(parsed, 'h:mm a');
  }
  return time;
}

export function saleTimeDisplay(sale: GarageSale) {
  if (sale.startTime && sale.endTime) return `${formatSaleTime(sale.startTime)} - ${formatSaleTime(sale.endTime)}`;
  if (sale.startTime) return formatSaleTime(sale.startTime);
  return 'Time not specified';
}

export function formatDateRange(sale: GarageSale, fmt = 'EEEE, MMM d, yyyy'): string {
  const start = safeParseISO(sale.startDate);
  if (!start) return 'Date TBD';
  const startStr = format(start, fmt);
  if (!sale.endDate || sale.endDate === sale.startDate) return startStr;
  const end = safeParseISO(sale.endDate);
  if (!end) return startStr;
  return `${startStr} – ${format(end, fmt)}`;
}
