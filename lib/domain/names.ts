/** Longest Shopping List name kept; longer names are cut short. */
export const MAX_NAME_LENGTH = 100;

/** Collapse whitespace, trim, and cut very long names short. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH).trim();
}

/** Key used to compare Shopping List names: case and spacing ignored. */
export function nameKey(raw: string): string {
  return cleanName(raw).toLocaleLowerCase();
}

/**
 * Careful Title Case: capitalise the first letter of each word typed entirely in
 * lowercase; leave any word containing a capital exactly as typed.
 * `golgari deck` → `Golgari Deck`, `MH3 upgrades` → `MH3 Upgrades`, `cEDH` stays.
 */
export function carefulTitleCase(raw: string): string {
  return cleanName(raw)
    .split(' ')
    .map((word) => {
      if (word !== word.toLocaleLowerCase()) return word;
      const first = word.match(/\p{L}/u);
      if (!first || first.index === undefined) return word;
      const i = first.index;
      return word.slice(0, i) + word.charAt(i).toLocaleUpperCase() + word.slice(i + 1);
    })
    .join(' ');
}

/** Suggest a free name like `Cube Upgrades (2)` when `name` is taken. */
export function suggestFreeName(name: string, taken: Iterable<string>): string {
  const keys = new Set([...taken].map(nameKey));
  const base = cleanName(name).replace(/\s*\(\d+\)$/, '');
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    // Shorten the base so the suffix survives the length limit.
    const candidate = `${base.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (!keys.has(nameKey(candidate))) return candidate;
  }
}
