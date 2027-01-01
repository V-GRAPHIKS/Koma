/** What is drawn on the case, next to the name. */
export type ConsoleSymbolName =
  | 'pad'
  | 'retro'
  | 'handheld'
  | 'stick'
  | 'headset'
  | 'computer'
  | 'phone'
  | 'globe'
  | 'layers';

interface ConsoleCase {
  /** As the console is known everywhere. Its logo is never shown. */
  name: string;
  symbol: ConsoleSymbolName;
  /** On IGDB, with the add-ons and the versions of other countries. */
  igdbIds: readonly number[];
}

/**
 * Every console with a case of its own, from the oldest to the newest of each
 * maker. The colours are in `consoles.css`.
 */
export const CONSOLES = {
  ps1: { name: 'PlayStation', symbol: 'pad', igdbIds: [7, 441] },
  ps2: { name: 'PlayStation 2', symbol: 'pad', igdbIds: [8] },
  ps3: { name: 'PlayStation 3', symbol: 'pad', igdbIds: [9] },
  ps4: { name: 'PlayStation 4', symbol: 'pad', igdbIds: [48, 165] },
  ps5: { name: 'PlayStation 5', symbol: 'pad', igdbIds: [167, 390] },
  psp: { name: 'PSP', symbol: 'handheld', igdbIds: [38] },
  vita: { name: 'PS Vita', symbol: 'handheld', igdbIds: [46] },
  xbox: { name: 'Xbox', symbol: 'pad', igdbIds: [11] },
  xbox360: { name: 'Xbox 360', symbol: 'pad', igdbIds: [12] },
  xboxone: { name: 'Xbox One', symbol: 'pad', igdbIds: [49] },
  xboxseries: { name: 'Xbox Series X|S', symbol: 'pad', igdbIds: [169] },
  nes: { name: 'NES', symbol: 'retro', igdbIds: [18, 99, 51] },
  snes: { name: 'Super Nintendo', symbol: 'retro', igdbIds: [19, 58, 131, 306] },
  n64: { name: 'Nintendo 64', symbol: 'pad', igdbIds: [4, 416] },
  gamecube: { name: 'GameCube', symbol: 'pad', igdbIds: [21] },
  wii: { name: 'Wii', symbol: 'pad', igdbIds: [5] },
  wiiu: { name: 'Wii U', symbol: 'pad', igdbIds: [41] },
  switch: { name: 'Nintendo Switch', symbol: 'handheld', igdbIds: [130] },
  switch2: { name: 'Nintendo Switch 2', symbol: 'handheld', igdbIds: [508] },
  gameboy: { name: 'Game Boy', symbol: 'handheld', igdbIds: [33] },
  gbc: { name: 'Game Boy Color', symbol: 'handheld', igdbIds: [22] },
  gba: { name: 'Game Boy Advance', symbol: 'handheld', igdbIds: [24, 510] },
  ds: { name: 'Nintendo DS', symbol: 'handheld', igdbIds: [20, 159] },
  n3ds: { name: 'Nintendo 3DS', symbol: 'handheld', igdbIds: [37, 137] },
  virtualboy: { name: 'Virtual Boy', symbol: 'headset', igdbIds: [87] },
  mastersystem: { name: 'Master System', symbol: 'retro', igdbIds: [64, 84] },
  megadrive: { name: 'Mega Drive', symbol: 'retro', igdbIds: [29, 78, 30, 482] },
  gamegear: { name: 'Game Gear', symbol: 'handheld', igdbIds: [35] },
  saturn: { name: 'Sega Saturn', symbol: 'pad', igdbIds: [32] },
  dreamcast: { name: 'Dreamcast', symbol: 'pad', igdbIds: [23] },
  atari: { name: 'Atari', symbol: 'stick', igdbIds: [59, 66, 60, 62, 410, 61] },
  neogeo: { name: 'Neo Geo', symbol: 'stick', igdbIds: [80, 79, 136, 119, 120, 135] },
  pcengine: { name: 'PC Engine', symbol: 'retro', igdbIds: [86, 150, 128] },
  vr: { name: 'Meta Quest', symbol: 'headset', igdbIds: [384, 385, 386, 387, 388, 471] },
  pc: { name: 'PC', symbol: 'computer', igdbIds: [3, 6, 13, 14, 92, 163] },
} as const satisfies Record<string, ConsoleCase>;

/** The rest, by what kind of machine they are. The names are translated. */
export const OTHER_CASES = {
  arcade: 'stick',
  computer: 'computer',
  mobile: 'phone',
  web: 'globe',
  other: 'pad',
  multi: 'layers',
} as const satisfies Record<string, ConsoleSymbolName>;

export type OtherCase = keyof typeof OTHER_CASES;
/** What the case of a game looks like. */
export type GameConsole = keyof typeof CONSOLES | OtherCase;

/** `platform_type` on IGDB, for machines without a case of their own. */
const CASE_BY_TYPE: Readonly<Record<number, OtherCase>> = {
  1: 'other',
  2: 'arcade',
  5: 'other',
  6: 'computer',
};
/** Old phones, iOS, Android, Windows Phone, BlackBerry and Palm. */
const MOBILE_IDS = [55, 34, 39, 73, 74, 405, 417];
const WEB_ID = 82;

const CONSOLE_BY_ID = new Map<number, GameConsole>(
  (Object.keys(CONSOLES) as (keyof typeof CONSOLES)[]).flatMap((key) =>
    CONSOLES[key].igdbIds.map((id) => [id, key] as const),
  ),
);

export function isOtherCase(value: GameConsole): value is OtherCase {
  return value in OTHER_CASES;
}

export function getConsole(platform: {
  id: number;
  platform_type?: number | null;
}): GameConsole | null {
  if (MOBILE_IDS.includes(platform.id)) {
    return 'mobile';
  }
  if (platform.id === WEB_ID) {
    return 'web';
  }
  return (
    CONSOLE_BY_ID.get(platform.id) ??
    CASE_BY_TYPE[platform.platform_type ?? 0] ??
    null
  );
}
