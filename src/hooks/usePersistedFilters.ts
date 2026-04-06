import { useState, useEffect } from 'react';

export function usePersistedFilters<T extends Record<string, any>>(
  key: string,
  defaultFilters: T
): [T, (filters: T) => void] {
  const [filters, setFiltersState] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        return { ...defaultFilters, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.error('Failed to load persisted filters:', e);
    }
    return defaultFilters;
  });

  const setFilters = (newFilters: T) => {
    setFiltersState(newFilters);
    try {
      localStorage.setItem(key, JSON.stringify(newFilters));
    } catch (e) {
      console.error('Failed to persist filters:', e);
    }
  };

  return [filters, setFilters];
}
