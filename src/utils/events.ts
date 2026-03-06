import { endOfDay, isBefore, isAfter, isValid, parseISO } from 'date-fns';
import { Event, EventFilters } from '../types';

export function formatEventDateRange(
  event: Event,
  options?: { weekday?: boolean; fallback?: string }
): string {
  const { weekday = false, fallback = 'TBD' } = options ?? {};
  if (!event.startDate) return fallback;
  const start = parseISO(event.startDate);
  if (!isValid(start)) return fallback;
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', {
      ...(weekday ? { weekday: 'short' } : {}),
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  if (!event.endDate || event.endDate === event.startDate) return fmt(start);
  const end = parseISO(event.endDate);
  if (!isValid(end)) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatEventTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function eventTimeDisplay(event: Event, fallback = 'Time TBD'): string {
  if (event.startTime && event.endTime)
    return `${formatEventTime(event.startTime)} – ${formatEventTime(event.endTime)}`;
  if (event.startTime) return formatEventTime(event.startTime);
  return fallback;
}

export function isEventUpcoming(event: Event, now: Date = new Date()): boolean {
  const endDate = event.endDate || event.startDate;
  const parsed = parseISO(endDate);
  return isValid(parsed) ? endOfDay(parsed) >= now : true;
}

export function eventMatchesFilters(event: Event, filters: EventFilters): boolean {
  const { search, city, zip, category, startDate, endDate } = filters;
  const haystack = [event.title, event.description, event.address].join(' ').toLowerCase();
  if (search && !haystack.includes(search.toLowerCase())) return false;
  if (city && !event.address.toLowerCase().includes(city.toLowerCase())) return false;
  if (zip && !(event.zip || event.address).toLowerCase().includes(zip.toLowerCase())) return false;
  if (category && event.category !== category) return false;
  if (startDate) {
    const es = parseISO(event.startDate);
    const fs = parseISO(startDate);
    if (isValid(es) && isValid(fs) && isBefore(es, fs)) return false;
  }
  if (endDate) {
    const ee = parseISO(event.endDate || event.startDate);
    const fe = parseISO(endDate);
    if (isValid(ee) && isValid(fe) && isAfter(ee, fe)) return false;
  }
  return true;
}
