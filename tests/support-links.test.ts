import { describe, expect, it } from 'vitest';
import { MASS_ENTRY_URL, SUPPORT_LINKS, httpsUrl, massEntryLink, tipJarLink } from '../lib/ui/support-links';

const AFFILIATE = 'https://tcgplayer.example/c/123?u=https%3A%2F%2Fwww.tcgplayer.com%2Fmassentry';

describe('support links', () => {
  it('links straight to Mass Entry, with no disclosure, until an affiliate URL is set', () => {
    expect(massEntryLink({ massEntryAffiliateUrl: '', tipJarUrl: '' })).toEqual({ href: MASS_ENTRY_URL, affiliate: false });
  });

  it('uses the affiliate URL, marked as affiliate so the view discloses it', () => {
    expect(massEntryLink({ massEntryAffiliateUrl: ` ${AFFILIATE} `, tipJarUrl: '' })).toEqual({ href: AFFILIATE, affiliate: true });
  });

  it('hides the tip jar until its URL is set', () => {
    expect(tipJarLink({ massEntryAffiliateUrl: '', tipJarUrl: '  ' })).toBeNull();
    expect(tipJarLink({ massEntryAffiliateUrl: '', tipJarUrl: 'https://ko-fi.com/someone' })).toBe('https://ko-fi.com/someone');
  });

  it('accepts only https URLs', () => {
    expect(httpsUrl('http://ko-fi.com/someone')).toBeNull();
    expect(httpsUrl('javascript:alert(1)')).toBeNull();
    expect(httpsUrl('ko-fi.com/someone')).toBeNull();
  });

  // A typo here would otherwise ship as a silently missing link.
  it('has committed links that are empty or valid https URLs', () => {
    for (const value of Object.values(SUPPORT_LINKS)) {
      if (value.trim() !== '') expect(httpsUrl(value)).not.toBeNull();
    }
  });
});
