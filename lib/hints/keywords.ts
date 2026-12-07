/** Hand-written table of Scryfall search keywords used by Syntax Hints. */

export type ValueSource =
  | 'colors'
  | 'formats'
  | 'types'
  | 'sets'
  | 'keywords'
  | 'rarities'
  | 'is'
  | 'games'
  | 'borders'
  | 'frames'
  | 'order'
  | 'unique'
  | 'direction'
  | 'prefer'
  | 'setTypes';

export interface KeywordSpec {
  /** Canonical keyword, e.g. `ci`. */
  key: string;
  /** Other spellings Scryfall accepts. */
  aliases: string[];
  /** One-line explanation. */
  explain: string;
  /** Operators offered after the keyword. */
  ops: string[];
  values?: ValueSource;
}

const COLOR_OPS = [':', '=', '<=', '>=', '!=', '<', '>'];
const NUM_OPS = ['=', '<=', '>=', '<', '>', '!='];
const EQ = [':'];

export const KEYWORDS: KeywordSpec[] = [
  { key: 'c', aliases: ['color'], explain: 'card colors', ops: COLOR_OPS, values: 'colors' },
  { key: 'ci', aliases: ['id', 'identity'], explain: 'color identity: the colors a commander deck allows', ops: COLOR_OPS, values: 'colors' },
  { key: 't', aliases: ['type'], explain: 'card type, supertype or subtype', ops: EQ, values: 'types' },
  { key: 'o', aliases: ['oracle'], explain: 'rules text contains (use "quotes" for phrases, ~ for the card name)', ops: EQ },
  { key: 'fo', aliases: ['fulloracle'], explain: 'full rules text including reminder text', ops: EQ },
  { key: 'kw', aliases: ['keyword'], explain: 'has a keyword ability', ops: EQ, values: 'keywords' },
  { key: 'm', aliases: ['mana'], explain: 'mana cost contains symbols, e.g. m:{G}{G}', ops: [':', '=', '<', '>', '<=', '>='] },
  { key: 'mv', aliases: ['manavalue', 'cmc'], explain: 'mana value (converted mana cost)', ops: NUM_OPS },
  { key: 'pow', aliases: ['power'], explain: 'power', ops: NUM_OPS },
  { key: 'tou', aliases: ['toughness'], explain: 'toughness', ops: NUM_OPS },
  { key: 'pt', aliases: ['powtou'], explain: 'power plus toughness', ops: NUM_OPS },
  { key: 'loy', aliases: ['loyalty'], explain: 'starting loyalty', ops: NUM_OPS },
  { key: 'is', aliases: [], explain: 'card property, e.g. is:dfc, is:commander', ops: EQ, values: 'is' },
  { key: 'not', aliases: [], explain: 'lacks a card property, e.g. not:reprint', ops: EQ, values: 'is' },
  { key: 'r', aliases: ['rarity'], explain: 'rarity', ops: [':', '=', '<', '>', '<=', '>=', '!='], values: 'rarities' },
  { key: 's', aliases: ['set', 'e', 'edition'], explain: 'printed in a set (by set code)', ops: EQ, values: 'sets' },
  { key: 'st', aliases: [], explain: 'set type, e.g. st:commander', ops: EQ, values: 'setTypes' },
  { key: 'b', aliases: ['block'], explain: 'in a block (by set code)', ops: EQ, values: 'sets' },
  { key: 'in', aliases: [], explain: 'has ever been printed in a set, game or language', ops: EQ, values: 'sets' },
  { key: 'cn', aliases: ['number'], explain: 'collector number', ops: [':', '=', '<', '>', '<=', '>='] },
  { key: 'f', aliases: ['format', 'legal'], explain: 'legal in a format', ops: EQ, values: 'formats' },
  { key: 'banned', aliases: [], explain: 'banned in a format', ops: EQ, values: 'formats' },
  { key: 'restricted', aliases: [], explain: 'restricted in a format', ops: EQ, values: 'formats' },
  { key: 'usd', aliases: [], explain: 'price in US dollars', ops: NUM_OPS },
  { key: 'eur', aliases: [], explain: 'price in euros', ops: NUM_OPS },
  { key: 'tix', aliases: [], explain: 'price in MTGO tickets', ops: NUM_OPS },
  { key: 'a', aliases: ['artist'], explain: 'illustrated by', ops: EQ },
  { key: 'ft', aliases: ['flavor'], explain: 'flavor text contains', ops: EQ },
  { key: 'wm', aliases: ['watermark'], explain: 'has a watermark', ops: EQ },
  { key: 'border', aliases: [], explain: 'border color', ops: EQ, values: 'borders' },
  { key: 'frame', aliases: [], explain: 'frame style or effect', ops: EQ, values: 'frames' },
  { key: 'game', aliases: [], explain: 'available in paper, Arena or MTGO', ops: EQ, values: 'games' },
  { key: 'year', aliases: [], explain: 'year first printed', ops: NUM_OPS },
  { key: 'date', aliases: [], explain: 'release date (yyyy-mm-dd or a set code)', ops: NUM_OPS },
  { key: 'lang', aliases: ['language'], explain: 'printed in a language, e.g. lang:ja', ops: EQ },
  { key: 'produces', aliases: [], explain: 'can produce mana of these colors', ops: COLOR_OPS, values: 'colors' },
  { key: 'devotion', aliases: [], explain: 'devotion to colors, e.g. devotion:{G}{G}', ops: NUM_OPS },
  { key: 'otag', aliases: ['function', 'oracletag'], explain: 'Function Tag: what the card does, e.g. otag:ramp', ops: EQ },
  { key: 'atag', aliases: ['art', 'arttag'], explain: 'art tag: what the art shows', ops: EQ },
  { key: 'name', aliases: [], explain: 'card name contains', ops: EQ },
  { key: 'order', aliases: [], explain: 'sort results by', ops: EQ, values: 'order' },
  { key: 'direction', aliases: [], explain: 'sort direction', ops: EQ, values: 'direction' },
  { key: 'unique', aliases: [], explain: 'one result per card, printing or artwork', ops: EQ, values: 'unique' },
  { key: 'prefer', aliases: [], explain: 'which printing to show for each card', ops: EQ, values: 'prefer' },
];

export const STATIC_VALUES: Partial<Record<ValueSource, { value: string; explain: string }[]>> = {
  colors: [
    ['w', 'white'], ['u', 'blue'], ['b', 'black'], ['r', 'red'], ['g', 'green'], ['c', 'colorless'], ['m', 'multicolor'],
    ['white', 'W'], ['blue', 'U'], ['black', 'B'], ['red', 'R'], ['green', 'G'], ['colorless', 'C'], ['multicolor', '2+ colors'],
    ['azorius', 'WU'], ['dimir', 'UB'], ['rakdos', 'BR'], ['gruul', 'RG'], ['selesnya', 'GW'],
    ['orzhov', 'WB'], ['izzet', 'UR'], ['golgari', 'BG'], ['boros', 'RW'], ['simic', 'GU'],
    ['bant', 'GWU'], ['esper', 'WUB'], ['grixis', 'UBR'], ['jund', 'BRG'], ['naya', 'RGW'],
    ['abzan', 'WBG'], ['jeskai', 'URW'], ['sultai', 'BGU'], ['mardu', 'RWB'], ['temur', 'GUR'],
  ].map(([value, explain]) => ({ value: value!, explain: explain! })),
  formats: [
    'standard', 'future', 'historic', 'timeless', 'gladiator', 'pioneer', 'explorer', 'modern', 'legacy', 'pauper',
    'vintage', 'penny', 'commander', 'oathbreaker', 'standardbrawl', 'brawl', 'alchemy', 'paupercommander', 'duel',
    'oldschool', 'premodern', 'predh',
  ].map((value) => ({ value, explain: 'format' })),
  rarities: ['common', 'uncommon', 'rare', 'mythic', 'special', 'bonus'].map((value) => ({ value, explain: 'rarity' })),
  is: [
    ['commander', 'can be your commander'], ['dfc', 'double-faced'], ['mdfc', 'modal double-faced'], ['transform', 'transforms'],
    ['split', 'split card'], ['flip', 'flip card'], ['meld', 'melds'], ['adventure', 'has an adventure'],
    ['permanent', 'is a permanent'], ['spell', 'is a spell'], ['historic', 'artifact, legendary or saga'],
    ['vanilla', 'no rules text'], ['frenchvanilla', 'only keyword abilities'], ['modal', 'choose one or more'],
    ['reprint', 'has been printed before'], ['new', 'first printing'], ['reserved', 'on the Reserved List'],
    ['fullart', 'full-art printing'], ['foil', 'available in foil'], ['nonfoil', 'available nonfoil'],
    ['promo', 'promotional printing'], ['digital', 'digital printing'], ['funny', 'Un-set or acorn card'],
    ['fetchland', 'fetch land'], ['shockland', 'shock land'], ['dual', 'original dual land'], ['triland', 'tri-land'],
    ['party', 'cleric, rogue, warrior or wizard'], ['outlaw', 'assassin, mercenary, pirate, rogue or warlock'],
    ['companion', 'has companion'], ['bear', '2-mana 2/2'], ['gamechanger', 'Commander Game Changer'],
  ].map(([value, explain]) => ({ value: value!, explain: explain! })),
  games: ['paper', 'arena', 'mtgo'].map((value) => ({ value, explain: 'game' })),
  borders: ['black', 'white', 'silver', 'borderless', 'gold'].map((value) => ({ value, explain: 'border' })),
  frames: ['1993', '1997', '2003', '2015', 'future', 'legendary', 'colorshifted', 'showcase', 'extendedart', 'etched', 'inverted'].map(
    (value) => ({ value, explain: 'frame' }),
  ),
  order: ['name', 'set', 'released', 'rarity', 'color', 'usd', 'tix', 'eur', 'cmc', 'power', 'toughness', 'edhrec', 'penny', 'artist', 'review'].map(
    (value) => ({ value, explain: 'sort order' }),
  ),
  direction: ['asc', 'desc', 'auto'].map((value) => ({ value, explain: 'direction' })),
  unique: [
    { value: 'cards', explain: 'one result per Card' },
    { value: 'prints', explain: 'every Printing' },
    { value: 'art', explain: 'one per artwork' },
  ],
  prefer: ['oldest', 'newest', 'usd-low', 'usd-high', 'eur-low', 'eur-high', 'tix-low', 'tix-high', 'promo', 'default', 'atypical', 'ui'].map(
    (value) => ({ value, explain: 'printing preference' }),
  ),
  setTypes: ['core', 'expansion', 'masters', 'commander', 'draft_innovation', 'funny', 'promo', 'token', 'memorabilia', 'alchemy', 'arsenal', 'from_the_vault', 'spellbook', 'premium_deck', 'duel_deck', 'starter', 'box', 'masterpiece', 'treasure_chest', 'vanguard', 'planechase', 'archenemy', 'minigame'].map(
    (value) => ({ value, explain: 'set type' }),
  ),
};
