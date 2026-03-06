import { useCallback, useEffect, useState } from 'react';
import { useIdentity } from '../identity';
import { supabase } from '../supabase';

export function useSavedEvents() {
  const { user } = useIdentity();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setSavedIds(new Set());
      return;
    }

    supabase
      .from('saved_events')
      .select('event_id')
      .then(({ data, error }) => {
        if (error) {
          console.error('Failed to load saved events', error);
          return;
        }
        setSavedIds(new Set((data ?? []).map((r: { event_id: string }) => r.event_id)));
      });
  }, [user]);

  const toggleSave = useCallback(
    async (eventId: string) => {
      if (!user) return;
      const isSavedNow = savedIds.has(eventId);

      // Optimistic update
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (isSavedNow) next.delete(eventId);
        else next.add(eventId);
        return next;
      });

      setSaveError(null);
      if (isSavedNow) {
        const { error } = await supabase
          .from('saved_events')
          .delete()
          .eq('event_id', eventId)
          .eq('user_id', user.id);
        if (error) {
          console.error('Failed to remove saved event', error);
          setSavedIds((prev) => { const next = new Set(prev); next.add(eventId); return next; });
          setSaveError('Failed to remove saved event. Please try again.');
        }
      } else {
        const { error } = await supabase
          .from('saved_events')
          .insert({ user_id: user.id, event_id: eventId });
        if (error) {
          console.error('Failed to save event', error);
          setSavedIds((prev) => { const next = new Set(prev); next.delete(eventId); return next; });
          setSaveError('Failed to save. Please try again.');
        }
      }
    },
    [user, savedIds]
  );

  const isSaved = useCallback((eventId: string) => savedIds.has(eventId), [savedIds]);

  return { savedIds, toggleSave, isSaved, saveError };
}
