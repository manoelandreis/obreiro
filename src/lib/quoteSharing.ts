export type QuoteShareChannel = 'whatsapp' | 'email' | 'copy_link';

const channels = {
  whatsapp: { utm_source: 'whatsapp', utm_medium: 'social_share' },
  email: { utm_source: 'email', utm_medium: 'direct_mail' },
  copy_link: { utm_source: 'copy_link', utm_medium: 'manual_share' },
} as const;

export function buildQuoteShareUrl(origin: string, token: string, channel: QuoteShareChannel): string {
  const url = new URL(`/q/${encodeURIComponent(token)}`, origin);
  Object.entries(channels[channel]).forEach(([key, value]) => url.searchParams.set(key, value));
  url.searchParams.set('utm_campaign', 'quote_delivery');
  return url.toString();
}

// Only known attribution values are collected, never raw URLs or quote/client data.
export function readQuoteAttribution(search: string) {
  const params = new URLSearchParams(search);
  const source = params.get('utm_source');
  if (source === 'whatsapp' || source === 'email' || source === 'copy_link') {
    const expected = channels[source];
    return {
      utm_source: source,
      utm_medium: params.get('utm_medium') === expected.utm_medium ? expected.utm_medium : 'unknown',
      utm_campaign: params.get('utm_campaign') === 'quote_delivery' ? 'quote_delivery' : 'unknown',
    };
  }
  return { utm_source: source ? 'unknown' : 'unattributed', utm_medium: 'unknown', utm_campaign: 'unknown' };
}