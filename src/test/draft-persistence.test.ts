import { describe, it, expect, vi, beforeEach } from 'vitest';

// Test the draft persistence logic used in PostPage and PostEventPage
describe('Draft Persistence Logic', () => {
  const DRAFT_KEY = 'tuunz_post_draft_v1';
  const PENDING_SUBMIT_KEY = 'tuunz_post_pending_submit_v1';

  beforeEach(() => {
    localStorage.clear();
  });

  describe('saveDraft with images', () => {
    it('should convert File objects to base64 data URLs', async () => {
      // Create a mock file
      const mockBlob = new Blob(['test image content'], { type: 'image/jpeg' });
      const mockFile = new File([mockBlob], 'test.jpg', { type: 'image/jpeg' });

      // Simulate the saveDraft logic
      const saveDraft = async (
        formData: Record<string, string>,
        coords: { lat: number; lng: number } | null,
        files?: File[]
      ) => {
        const imageDataUrls: string[] = [];
        if (files && files.length > 0) {
          for (const file of files) {
            const reader = new FileReader();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            imageDataUrls.push(dataUrl);
          }
        }
        const draft = { formData, selectedCoords: coords, imageDataUrls };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      };

      const formData = { title: 'Test Sale', description: 'Test description' };
      const coords = { lat: 39.0, lng: -94.5 };

      await saveDraft(formData, coords, [mockFile]);

      const savedDraft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      
      expect(savedDraft.formData).toEqual(formData);
      expect(savedDraft.selectedCoords).toEqual(coords);
      expect(savedDraft.imageDataUrls).toHaveLength(1);
      expect(savedDraft.imageDataUrls[0]).toMatch(/^data:image\/jpeg;base64,/);
    });

    it('should handle empty files array', async () => {
      const saveDraft = async (
        formData: Record<string, string>,
        coords: { lat: number; lng: number } | null,
        files?: File[]
      ) => {
        const imageDataUrls: string[] = [];
        if (files && files.length > 0) {
          for (const file of files) {
            const reader = new FileReader();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            imageDataUrls.push(dataUrl);
          }
        }
        const draft = { formData, selectedCoords: coords, imageDataUrls };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      };

      const formData = { title: 'Test Sale' };
      await saveDraft(formData, null, []);

      const savedDraft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      expect(savedDraft.imageDataUrls).toEqual([]);
    });

    it('should handle multiple images', async () => {
      const mockBlob1 = new Blob(['image 1'], { type: 'image/jpeg' });
      const mockBlob2 = new Blob(['image 2'], { type: 'image/png' });
      const mockFile1 = new File([mockBlob1], 'test1.jpg', { type: 'image/jpeg' });
      const mockFile2 = new File([mockBlob2], 'test2.png', { type: 'image/png' });

      const saveDraft = async (
        formData: Record<string, string>,
        coords: { lat: number; lng: number } | null,
        files?: File[]
      ) => {
        const imageDataUrls: string[] = [];
        if (files && files.length > 0) {
          for (const file of files) {
            const reader = new FileReader();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            imageDataUrls.push(dataUrl);
          }
        }
        const draft = { formData, selectedCoords: coords, imageDataUrls };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      };

      await saveDraft({ title: 'Multi-image sale' }, null, [mockFile1, mockFile2]);

      const savedDraft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      expect(savedDraft.imageDataUrls).toHaveLength(2);
    });
  });

  describe('restoring images from draft', () => {
    it('should convert base64 data URLs back to File objects', async () => {
      // Create a base64 data URL (simulating what would be stored)
      const mockBlob = new Blob(['test content'], { type: 'image/jpeg' });
      const mockFile = new File([mockBlob], 'original.jpg', { type: 'image/jpeg' });
      
      // Convert to data URL
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(mockFile);
      });

      // Store in localStorage
      const draft = {
        formData: { title: 'Test' },
        selectedCoords: null,
        imageDataUrls: [dataUrl],
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

      // Simulate restoration logic
      const raw = localStorage.getItem(DRAFT_KEY);
      const parsed = JSON.parse(raw || '{}');
      const restoredFiles: File[] = [];

      if (parsed.imageDataUrls && parsed.imageDataUrls.length > 0) {
        for (let i = 0; i < parsed.imageDataUrls.length; i++) {
          const response = await fetch(parsed.imageDataUrls[i]);
          const blob = await response.blob();
          const file = new File([blob], `image-${i}.jpg`, { type: blob.type });
          restoredFiles.push(file);
        }
      }

      expect(restoredFiles).toHaveLength(1);
      expect(restoredFiles[0].name).toBe('image-0.jpg');
      expect(restoredFiles[0].type).toBe('image/jpeg');
    });
  });

  describe('pending submission flag', () => {
    it('should set pending flag when user is not logged in', () => {
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      expect(localStorage.getItem(PENDING_SUBMIT_KEY)).toBe('1');
    });

    it('should clear pending flag after successful submission', () => {
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ formData: {} }));

      // Simulate clearDraft
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(PENDING_SUBMIT_KEY);

      expect(localStorage.getItem(PENDING_SUBMIT_KEY)).toBeNull();
      expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    });

    it('should detect pending submission on auth completion', () => {
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        formData: { title: 'Pending Sale' },
        selectedCoords: { lat: 39.0, lng: -94.5 },
        imageDataUrls: ['data:image/jpeg;base64,abc123'],
      }));

      const hasPending = localStorage.getItem(PENDING_SUBMIT_KEY) === '1';
      const hasDraft = localStorage.getItem(DRAFT_KEY) !== null;

      expect(hasPending).toBe(true);
      expect(hasDraft).toBe(true);
    });
  });
});
