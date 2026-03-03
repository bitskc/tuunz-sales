import { endOfDay, format, isAfter, isBefore, isValid, parse, parseISO } from 'date-fns';
import { GarageSale, SaleFilters } from '../types';

const TIME_FORMATS = ['HH:mm', 'H:mm', 'h:mm a', 'hh:mm a'];

function parseTimeOnDate(dateStr: string, timeStr?: string): Date | null {
  const baseDate = parseISO(dateStr);
  if (!isValid(baseDate)) return null;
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
  const parsed = parseISO(endDate);
  if (!isValid(parsed)) return true;
  return endOfDay(parsed) >= now;
}

function matchesText(haystack: string, needle: string) {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

export function saleMatchesFilters(sale: GarageSale, filters: SaleFilters) {
  const { search, city, zip, startDate, endDate } = filters;

  if (search && !matchesText(sale.title + sale.description + sale.address, search)) return false;
  if (city && !matchesText(sale.address, city)) return false;
  if (zip && !matchesText(sale.address, zip)) return false;

  if (startDate) {
    const saleStart = parseISO(sale.startDate);
    const filterStart = parseISO(startDate);
    if (isValid(saleStart) && isValid(filterStart) && isBefore(saleStart, filterStart)) return false;
  }
  if (endDate) {
    const saleEnd = parseISO(sale.endDate || sale.startDate);
    const filterEnd = parseISO(endDate);
    if (isValid(saleEnd) && isValid(filterEnd) && isAfter(saleEnd, filterEnd)) return false;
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
  if (!sale.startDate) return 'Date TBD';
  const start = parseISO(sale.startDate);
  if (!isValid(start)) return 'Date TBD';
  const startStr = format(start, fmt);
  if (!sale.endDate || sale.endDate === sale.startDate) return startStr;
  const end = parseISO(sale.endDate);
  if (!isValid(end)) return startStr;
  return `${startStr} – ${format(end, fmt)}`;
}
