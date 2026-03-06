import { useCallback, useEffect, useState } from 'react';
import { useIdentity } from '../identity';
import { supabase } from '../supabase';

export function useSavedSales() {
  const { user } = useIdentity();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setSavedIds(new Set());
      return;
    }

    supabase
      .from('saved_sales')
      .select('sale_id')
      .then(({ data, error }) => {
        if (error) {
          console.error('Failed to load saved sales', error);
          return;
        }
        setSavedIds(new Set((data ?? []).map((r: { sale_id: string }) => r.sale_id)));
      });
  }, [user]);

  const toggleSave = useCallback(
    async (saleId: string) => {
      if (!user) return;
      const isSavedNow = savedIds.has(saleId);

      // Optimistic update
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (isSavedNow) next.delete(saleId);
        else next.add(saleId);
        return next;
      });

      setSaveError(null);
      if (isSavedNow) {
        const { error } = await supabase
          .from('saved_sales')
          .delete()
          .eq('sale_id', saleId)
          .eq('user_id', user.id);
        if (error) {
          console.error('Failed to remove saved sale', error);
          setSavedIds((prev) => { const next = new Set(prev); next.add(saleId); return next; });
          setSaveError('Failed to remove saved sale. Please try again.');
        }
      } else {
        const { error } = await supabase
          .from('saved_sales')
          .insert({ user_id: user.id, sale_id: saleId });
        if (error) {
          console.error('Failed to save sale', error);
          setSavedIds((prev) => { const next = new Set(prev); next.delete(saleId); return next; });
          setSaveError('Failed to save. Please try again.');
        }
      }
    },
    [user, savedIds]
  );

  const isSaved = useCallback((saleId: string) => savedIds.has(saleId), [savedIds]);

  return { savedIds, toggleSave, isSaved, saveError };
}
