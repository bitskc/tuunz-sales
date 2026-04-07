import React, { useState } from 'react';

export function usePersistedFilters<T extends Record<string, any>>(
  key: string,
  defaultFilters: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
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

  const setFilters: React.Dispatch<React.SetStateAction<T>> = (value) => {
    setFiltersState((prev) => {
      const newFilters = typeof value === 'function' ? (value as (prev: T) => T)(prev) : value;
      try {
        localStorage.setItem(key, JSON.stringify(newFilters));
      } catch (e) {
        console.error('Failed to persist filters:', e);
      }
      return newFilters;
    });
  };

  return [filters, setFilters];
}
