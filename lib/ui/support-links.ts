/**
 * Links that help fund the extension (ADR 0003). Both are optional: while a value
 * is empty, the Mass Entry link goes straight to TCGplayer and the tip jar is hidden.
 *
 * The Chrome Web Store requires an affiliate link to be disclosed in the store
 * listing and in the extension, and to be used only when the user clicks it. The
 * lists view shows its disclosure whenever an affiliate URL is set here, and
 * docs/store-listing.md carries the listing's.
 */
export interface SupportLinks {
  /** The TCGplayer affiliate link to Mass Entry, from TCGplayer's affiliate program. */
  massEntryAffiliateUrl: string;
  /** The tip jar page, such as Ko-fi or GitHub Sponsors. */
  tipJarUrl: string;
}

export const SUPPORT_LINKS: SupportLinks = {
  massEntryAffiliateUrl: '',
  tipJarUrl: 'https://ko-fi.com/sgtdonnydona',
};

export const MASS_ENTRY_URL = 'https://www.tcgplayer.com/massentry';

/** Where the Mass Entry link goes, and whether it is an affiliate link. */
export function massEntryLink(links: SupportLinks = SUPPORT_LINKS): { href: string; affiliate: boolean } {
  const url = httpsUrl(links.massEntryAffiliateUrl);
  return url ? { href: url, affiliate: true } : { href: MASS_ENTRY_URL, affiliate: false };
}

/** The tip jar's address, or null while there is none. */
export function tipJarLink(links: SupportLinks = SUPPORT_LINKS): string | null {
  return httpsUrl(links.tipJarUrl);
}

/** The value as an https URL, or null if it is empty or anything else. */
export function httpsUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  try {
    return new URL(v).protocol === 'https:' ? v : null;
  } catch {
    return null;
  }
}
