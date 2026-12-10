import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { hasConsent } from '@/lib/consentLoader';
import { readQuoteAttribution } from '@/lib/quoteSharing';

export function useQuoteViewAttribution(token: string | undefined, loaded: boolean, search: string) {
  const tracked = useRef(new Set<string>());
  const sessionId = useRef(crypto.randomUUID());

  useEffect(() => {
    if (!token || !loaded) return;
    const track = () => {
      if (!hasConsent('analytics') || tracked.current.has(token)) return;
      tracked.current.add(token);
      void (async () => {
        try {
          const { error } = await supabase.from('quote_events').insert({
            event_type: 'quote_viewed',
            session_id: sessionId.current,
            metadata: readQuoteAttribution(search),
          });
          if (error) tracked.current.delete(token);
        } catch {
          tracked.current.delete(token);
        }
      })();
    };
    track();
    window.addEventListener('cookie-consent-updated', track);
    return () => window.removeEventListener('cookie-consent-updated', track);
  }, [token, loaded, search]);
}