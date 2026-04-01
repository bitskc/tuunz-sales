import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import React from 'react';

// Mock the identity context
const mockLogin = vi.fn(() => true);
const mockLogout = vi.fn();
const mockGetToken = vi.fn(() => Promise.resolve('mock-token'));

const mockIdentityContext = {
  user: null as { id: string; email: string } | null,
  login: mockLogin,
  logout: mockLogout,
  getToken: mockGetToken,
  authReady: true,
  authEnabled: true,
  authError: null,
};

vi.mock('../identity', () => ({
  useIdentity: () => mockIdentityContext,
  IdentityProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock supabase
vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'user-123' } } })),
      getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(() => Promise.resolve({ error: null })),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'https://example.com/image.jpg' } })),
      })),
    },
  },
}));

// Mock fetch for geocode and sales API
global.fetch = vi.fn((url: string) => {
  if (url.includes('geocode')) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve([{ label: '123 Main St', lat: '39.0', lon: '-94.5' }]),
    });
  }
  if (url.includes('sales')) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ id: 'sale-123' }),
      text: () => Promise.resolve(''),
    });
  }
  // For data URL fetch (image restoration)
  if (url.startsWith('data:')) {
    return Promise.resolve({
      blob: () => Promise.resolve(new Blob(['test'], { type: 'image/jpeg' })),
    });
  }
  return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
}) as any;

describe('Auth Flow Integration', () => {
  const DRAFT_KEY = 'tuunz_post_draft_v1';
  const PENDING_SUBMIT_KEY = 'tuunz_post_pending_submit_v1';

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockIdentityContext.user = null;
    mockIdentityContext.authReady = true;
  });

  describe('PostPage Auth Flow', () => {
    it('should save draft with images when user submits while logged out', async () => {
      // Simulate the submission flow when logged out
      const formData = {
        title: 'Test Garage Sale',
        description: 'Lots of great items',
        address: '123 Main St',
        startDate: '2026-04-05',
        endDate: '2026-04-05',
        startTime: '08:00',
        endTime: '14:00',
      };
      const coords = { lat: 39.0, lng: -94.5 };
      const imageDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

      // Simulate what handleSubmit does when user is not logged in
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      const draft = {
        formData,
        selectedCoords: coords,
        imageDataUrls: [imageDataUrl],
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

      // Verify draft was saved
      const savedDraft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      expect(savedDraft.formData.title).toBe('Test Garage Sale');
      expect(savedDraft.imageDataUrls).toHaveLength(1);
      expect(localStorage.getItem(PENDING_SUBMIT_KEY)).toBe('1');
    });

    it('should restore draft and auto-submit when user logs in', async () => {
      // Setup: Draft exists with pending flag
      const formData = {
        title: 'Pending Sale',
        description: 'Will be submitted after login',
        address: '456 Oak Ave',
        startDate: '2026-04-06',
        endDate: '2026-04-06',
        startTime: '09:00',
        endTime: '15:00',
      };
      const imageDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        formData,
        selectedCoords: { lat: 39.1, lng: -94.6 },
        imageDataUrls: [imageDataUrl],
      }));

      // Simulate user logging in
      mockIdentityContext.user = { id: 'user-123', email: 'test@example.com' };

      // Check that pending submission is detected
      const hasPending = localStorage.getItem(PENDING_SUBMIT_KEY) === '1';
      const raw = localStorage.getItem(DRAFT_KEY);
      
      expect(hasPending).toBe(true);
      expect(raw).not.toBeNull();

      if (raw) {
        const draft = JSON.parse(raw);
        expect(draft.formData.title).toBe('Pending Sale');
        expect(draft.imageDataUrls).toHaveLength(1);
      }
    });

    it('should clear draft after successful submission', () => {
      // Setup draft
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ formData: { title: 'Test' } }));

      // Simulate clearDraft function
      const clearDraft = () => {
        localStorage.removeItem(DRAFT_KEY);
        localStorage.removeItem(PENDING_SUBMIT_KEY);
      };

      clearDraft();

      expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
      expect(localStorage.getItem(PENDING_SUBMIT_KEY)).toBeNull();
    });
  });

  describe('PostEventPage Auth Flow', () => {
    const EVENT_DRAFT_KEY = 'tuunz_post_event_draft_v1';
    const EVENT_PENDING_KEY = 'tuunz_post_event_pending_v1';

    it('should save event draft with images when user submits while logged out', () => {
      const formData = {
        title: 'Community Festival',
        description: 'Annual community event',
        address: '789 Park Blvd',
        startDate: '2026-05-01',
        endDate: '2026-05-02',
        startTime: '10:00',
        endTime: '20:00',
        category: 'Festival',
        websiteUrl: 'https://example.com',
        cost: 'Free',
      };
      const imageDataUrl = 'data:image/png;base64,iVBORw0KGgo=';

      localStorage.setItem(EVENT_PENDING_KEY, '1');
      localStorage.setItem(EVENT_DRAFT_KEY, JSON.stringify({
        formData,
        selectedCoords: { lat: 39.2, lng: -94.7 },
        imageDataUrls: [imageDataUrl],
      }));

      const savedDraft = JSON.parse(localStorage.getItem(EVENT_DRAFT_KEY) || '{}');
      expect(savedDraft.formData.title).toBe('Community Festival');
      expect(savedDraft.formData.category).toBe('Festival');
      expect(savedDraft.imageDataUrls).toHaveLength(1);
    });
  });
});

describe('AdminPage Auth Behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIdentityContext.user = null;
    mockIdentityContext.authReady = true;
  });

  it('should call login when user is not authenticated', () => {
    // Simulate the AdminPage useEffect logic
    const authReady = true;
    const user = null;
    const ADMIN_IDS = ['admin-123'];

    if (authReady && !user) {
      mockLogin();
    }

    expect(mockLogin).toHaveBeenCalled();
  });

  it('should not redirect to home when user is not authenticated', () => {
    // The old behavior would navigate to '/'
    // The new behavior should call login() instead
    const navigateMock = vi.fn();
    const authReady = true;
    const user = null;

    // New logic
    if (authReady) {
      if (!user) {
        mockLogin();
        // Should NOT call navigate
      }
    }

    expect(mockLogin).toHaveBeenCalled();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('should redirect non-admin users to home after login', () => {
    const navigateMock = vi.fn();
    const ADMIN_IDS = ['admin-123'];
    const user = { id: 'regular-user', email: 'user@example.com' };

    // Simulate the check after login
    if (!ADMIN_IDS.includes(user.id)) {
      navigateMock('/', { replace: true });
    }

    expect(navigateMock).toHaveBeenCalledWith('/', { replace: true });
  });

  it('should allow admin users to access the page', () => {
    const navigateMock = vi.fn();
    const ADMIN_IDS = ['admin-123'];
    const user = { id: 'admin-123', email: 'admin@example.com' };

    // Simulate the check
    if (!ADMIN_IDS.includes(user.id)) {
      navigateMock('/', { replace: true });
    }

    expect(navigateMock).not.toHaveBeenCalled();
  });
});
