import { describe, expect, it } from 'vitest';
import { buildQuoteShareUrl, readQuoteAttribution } from './quoteSharing';

describe('quote share attribution', () => {
  it.each([
    ['whatsapp', 'social_share'],
    ['email', 'direct_mail'],
    ['copy_link', 'manual_share'],
  ] as const)('tags %s links without changing the public quote path', (channel, medium) => {
    const url = new URL(buildQuoteShareUrl('https://obreiro.pt', 'quote-token', channel));
    expect(url.origin).toBe('https://obreiro.pt');
    expect(url.pathname).toBe('/q/quote-token');
    expect(readQuoteAttribution(url.search)).toEqual({
      utm_source: channel, utm_medium: medium, utm_campaign: 'quote_delivery',
    });
  });
  it('leaves untagged quote visits unattributed rather than inventing a source', () => {
    expect(readQuoteAttribution('').utm_source).toBe('unattributed');
  });
  it('never collects arbitrary query values or private quote data', () => {
    expect(readQuoteAttribution('?utm_source=client@example.com&utm_medium=private&utm_campaign=secret&token=secret'))
      .toEqual({ utm_source: 'unknown', utm_medium: 'unknown', utm_campaign: 'unknown' });
    expect(readQuoteAttribution('?utm_source=whatsapp&utm_medium=client@example.com&utm_campaign=secret'))
      .toEqual({ utm_source: 'whatsapp', utm_medium: 'unknown', utm_campaign: 'unknown' });
  });
});