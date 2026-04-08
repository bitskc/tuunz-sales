import { useCallback, useEffect, useState } from 'react';
import { useIdentity } from '../identity';
import { supabase } from '../supabase';

export interface SavedAddress {
  label: string;
  lat: number;
  lng: number;
}

const MAX_ADDRESSES = 10;
const LOCAL_KEY_BASE = 'tuunz_saved_addresses';

function localKey(userId?: string | null): string {
  return userId ? `${LOCAL_KEY_BASE}_${userId}` : `${LOCAL_KEY_BASE}_v1`;
}

/**
 * Manages saved addresses for the current user.
 * Uses Supabase when logged in, with localStorage as a fallback cache.
 */
export function useSavedAddresses() {
  const { user } = useIdentity();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loaded, setLoaded] = useState(false);

  // ── Load addresses ──────────────────────────────────────────────
  useEffect(() => {
    setLoaded(false);

    if (!user) {
      // Not logged in — use localStorage only
      try {
        const raw = localStorage.getItem(localKey(null));
        setAddresses(raw ? (JSON.parse(raw) as SavedAddress[]) : []);
      } catch {
        setAddresses([]);
      }
      setLoaded(true);
      return;
    }

    // Logged in — load from Supabase
    supabase
      .from('saved_addresses')
      .select('label, lat, lng')
      .order('created_at', { ascending: false })
      .limit(MAX_ADDRESSES)
      .then(({ data, error }) => {
        if (error) {
          console.error('Failed to load saved addresses', error);
          // Fall back to localStorage
          try {
            const raw = localStorage.getItem(localKey(user.id));
            setAddresses(raw ? (JSON.parse(raw) as SavedAddress[]) : []);
          } catch {
            setAddresses([]);
          }
        } else if (data && data.length > 0) {
          const loaded = data.map((r) => ({ label: r.label, lat: r.lat, lng: r.lng }));
          setAddresses(loaded);
          // Sync to localStorage as a cache
          localStorage.setItem(localKey(user.id), JSON.stringify(loaded));
        } else {
          // No rows in Supabase — migrate from localStorage if any exist
          migrateLocalToSupabase(user.id).then((migrated) => {
            setAddresses(migrated);
          });
        }
        setLoaded(true);
      });
  }, [user?.id]);

  // Migrate any localStorage addresses to Supabase (one-time)
  async function migrateLocalToSupabase(userId: string): Promise<SavedAddress[]> {
    const keys = [localKey(userId), localKey(null)];
    let found: SavedAddress[] = [];
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          found = JSON.parse(raw) as SavedAddress[];
          break;
        }
      } catch { /* ignore */ }
    }
    if (found.length === 0) return [];

    // Insert into Supabase
    const rows = found.map((a) => ({
      user_id: userId,
      label: a.label,
      lat: a.lat,
      lng: a.lng,
    }));
    const { error } = await supabase.from('saved_addresses').upsert(rows, {
      onConflict: 'user_id,label',
      ignoreDuplicates: true,
    });
    if (error) {
      console.error('Migration to Supabase failed', error);
    }
    return found;
  }

  // ── Save a new address ──────────────────────────────────────────
  const saveAddress = useCallback(
    async (label: string, lat: number, lng: number) => {
      // Use functional update to avoid stale closure
      setAddresses((prevAddresses) => {
        const existing = prevAddresses.filter((a) => a.label !== label);
        const updated = [{ label, lat, lng }, ...existing].slice(0, MAX_ADDRESSES);
        localStorage.setItem(localKey(user?.id), JSON.stringify(updated));
        return updated;
      });

      if (user) {
        const { error } = await supabase.from('saved_addresses').upsert(
          { user_id: user.id, label, lat, lng },
          { onConflict: 'user_id,label' }
        );
        if (error) {
          console.error('Failed to save address', error);
        }
      }
    },
    [user]
  );

  // ── Delete an address ───────────────────────────────────────────
  const deleteAddress = useCallback(
    async (label: string) => {
      // Use functional update to avoid stale closure
      setAddresses((prevAddresses) => {
        const updated = prevAddresses.filter((a) => a.label !== label);
        localStorage.setItem(localKey(user?.id), JSON.stringify(updated));
        return updated;
      });

      if (user) {
        const { error } = await supabase
          .from('saved_addresses')
          .delete()
          .eq('user_id', user.id)
          .eq('label', label);
        if (error) {
          console.error('Failed to delete address', error);
        }
      }
    },
    [user]
  );

  // ── Check if an address is saved ────────────────────────────────
  const isAddressSaved = useCallback(
    (label: string) => addresses.some((a) => a.label === label),
    [addresses]
  );

  return { addresses, saveAddress, deleteAddress, isAddressSaved, loaded };
}
