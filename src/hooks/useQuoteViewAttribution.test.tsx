import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useQuoteViewAttribution } from './useQuoteViewAttribution';

const { insert, consent } = vi.hoisted(() => ({ insert: vi.fn(), consent: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert }) } }));
vi.mock('@/lib/consentLoader', () => ({ hasConsent: consent }));

describe('public quote attribution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insert.mockResolvedValue({ error: null });
    consent.mockReturnValue(false);
  });

  it('does not send analytics without consent, then records one view when consent is granted', async () => {
    const { unmount } = renderHook(() => useQuoteViewAttribution('private-token', true,
      '?utm_source=whatsapp&utm_medium=social_share&utm_campaign=quote_delivery'));
    expect(insert).not.toHaveBeenCalled();
    consent.mockReturnValue(true);
    act(() => window.dispatchEvent(new Event('cookie-consent-updated')));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0][0]).toEqual({
      event_type: 'quote_viewed', session_id: expect.any(String),
      metadata: { utm_source: 'whatsapp', utm_medium: 'social_share', utm_campaign: 'quote_delivery' },
    });
    act(() => window.dispatchEvent(new Event('cookie-consent-updated')));
    expect(insert).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('does not record nonexistent or still-loading quotes', () => {
    consent.mockReturnValue(true);
    const { unmount } = renderHook(() => useQuoteViewAttribution('missing-token', false, ''));
    expect(insert).not.toHaveBeenCalled();
    unmount();
  });

  it('allows a later consent event to retry a failed insert without interrupting the quote', async () => {
    consent.mockReturnValue(true);
    insert.mockRejectedValueOnce(new Error('offline'));
    const { unmount } = renderHook(() => useQuoteViewAttribution('private-token', true, ''));
    await act(async () => {});
    act(() => window.dispatchEvent(new Event('cookie-consent-updated')));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
    unmount();
  });
});