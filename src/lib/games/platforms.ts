import {
  CONSOLES,
  getConsole,
  isOtherCase,
  type GameConsole,
} from './consoles';
import type { GameItem, GamePlatform, PlatformFamily } from '@/types/games';

/** `platform_family` on IGDB. */
const FAMILIES: Readonly<Record<number, PlatformFamily>> = {
  1: 'playstation',
  2: 'xbox',
  5: 'nintendo',
};
/** Linux, Windows, DOS, Mac, SteamOS and SteamVR, which have no maker. */
const PC_IDS = [3, 6, 13, 14, 92, 163];
/** `platform_type` on IGDB: consoles, at home and portable. */
const CONSOLE_TYPES = [1, 5];
/** Old phones, DVD and Blu-ray players, which IGDB also calls consoles. */
const NOT_CONSOLES = [55, 238, 239];
/** A game rarely reaches every shop on the same day. */
const SAME_RELEASE_SECONDS = 45 * 24 * 60 * 60;

interface IgdbPlatform {
  id: number;
  platform_family?: number | null;
  platform_type?: number | null;
}

function getFamily(platform: IgdbPlatform): PlatformFamily | null {
  if (PC_IDS.includes(platform.id)) {
    return 'pc';
  }
  return (
    FAMILIES[platform.platform_family ?? 0] ??
    (CONSOLE_TYPES.includes(platform.platform_type ?? 0) &&
    !NOT_CONSOLES.includes(platform.id)
      ? 'other'
      : null)
  );
}

/** Everywhere a game can be played, without phones, browsers and arcades. */
export function getPlatformFamilies(
  platforms: readonly IgdbPlatform[],
): PlatformFamily[] {
  return [
    ...new Set(
      platforms.map(getFamily).filter((family) => family !== null),
    ),
  ];
}

type Releases = readonly {
  date?: number | null;
  platform?: IgdbPlatform | null;
}[];

/** On the same day, the newest console comes first: Switch before Wii U. */
function getConsoleOrder(platform: IgdbPlatform): number {
  return Object.keys(CONSOLES).indexOf(getConsole(platform) ?? '');
}

/** The platforms of the first release, the earliest first. */
function getOriginalPlatforms(
  releases: Releases,
  platforms: readonly IgdbPlatform[],
): readonly IgdbPlatform[] {
  const dated = releases.flatMap(({ date, platform }) =>
    date && platform ? [{ date, platform }] : [],
  );
  const first = Math.min(...dated.map(({ date }) => date));
  return dated.length
    ? dated
        .filter(({ date }) => date <= first + SAME_RELEASE_SECONDS)
        .sort(
          (a, b) =>
            a.date - b.date || getConsoleOrder(b.platform) - getConsoleOrder(a.platform),
        )
        .map(({ platform }) => platform)
    : platforms;
}

/** Where a game first came out, or null when IGDB does not say. */
export function getFirstPlatform(
  releases: Releases,
  platforms: readonly IgdbPlatform[],
): GamePlatform | null {
  const originals = getOriginalPlatforms(releases, platforms);
  const families = getPlatformFamilies(originals);
  if (families.length > 1) {
    return 'multi';
  }
  return families[0] ?? (originals.length > 0 ? 'other' : null);
}

/**
 * The case of a game: the console it first came out on. Arcades, phones and
 * old computers only count when there was no console or PC.
 */
export function getFirstConsole(
  releases: Releases,
  platforms: readonly IgdbPlatform[],
): GameConsole | null {
  if (getFirstPlatform(releases, platforms) === 'multi') {
    return 'multi';
  }
  const found = getOriginalPlatforms(releases, platforms)
    .map(getConsole)
    .filter((console) => console !== null);
  return found.find((console) => !isOtherCase(console)) ?? found[0] ?? null;
}

/** The choices of the search, in the order they show. */
export const PLATFORM_FILTERS = [
  'all',
  'playstation',
  'xbox',
  'nintendo',
  'pc',
  'other',
  'multi',
] as const;
export type PlatformFilter = (typeof PLATFORM_FILTERS)[number];

export const PLATFORM_TAGS = [
  'playstation',
  'xbox',
  'nintendo',
  'pc',
  'other',
  'multi',
] as const satisfies readonly PlatformFilter[];
export type PlatformTag = (typeof PLATFORM_TAGS)[number];

/** Consoles of other makers, as they are called in `CONSOLES`. */
const OTHER_CONSOLES: readonly GameConsole[] = [
  'mastersystem',
  'megadrive',
  'gamegear',
  'saturn',
  'dreamcast',
  'atari',
  'neogeo',
  'pcengine',
  'vr',
];

/** The consoles on IGDB where a game with this tag can be found. */
export function getTagPlatformIds(tag: PlatformTag): number[] {
  return (Object.keys(CONSOLES) as (keyof typeof CONSOLES)[])
    .filter((name) => tag === 'multi' || tag === getConsoleMaker(name))
    .flatMap((name) => [...CONSOLES[name].igdbIds]);
}

function getConsoleMaker(name: keyof typeof CONSOLES): PlatformTag {
  if (name === 'pc') {
    return 'pc';
  }
  if (OTHER_CONSOLES.includes(name)) {
    return 'other';
  }
  if (name.startsWith('xbox')) {
    return 'xbox';
  }
  return /^(ps|vita)/.test(name) ? 'playstation' : 'nintendo';
}

/** Whether the game shows this tag, and not only that it can be played there. */
export function hasPlatformTag(
  { platform, console }: Pick<GameItem, 'platform' | 'console'>,
  tag: PlatformTag,
): boolean {
  return (
    platform === tag &&
    // Suggestions of the other consoles, without phones and arcades.
    (tag !== 'other' || Boolean(console && OTHER_CONSOLES.includes(console)))
  );
}

/** A game shows for every platform it can be played on, not only the first. */
export function matchesPlatform(
  { platform, platforms }: Pick<GameItem, 'platform' | 'platforms'>,
  filter: PlatformFilter,
): boolean {
  return (
    filter === 'all' ||
    platform === filter ||
    Boolean(platforms?.some((family) => family === filter))
  );
}

/**
 * The same as `getFirstPlatform`, by Steam app id: for games saved when the catalogue was Steam,
 * which only knows about the PC. A game that is not here shows no platform.
 */
const STEAM_IDS: Record<'playstation' | 'pc' | 'multi', readonly number[]> = {
  playstation: [
    1593500, // God of War
    2215430, // Ghost of Tsushima
    1817070, // Marvel's Spider-Man
    1659420, // Uncharted 4
    2561580, // Horizon Zero Dawn
    1259420, // Days Gone
    1190460, // Death Stranding
    1687950, // Persona 5 Royal
    524220, // NieR: Automata
    1462040, // Final Fantasy VII Remake
    2322010, // God of War Ragnarök
    1888930, // The Last of Us Part I
    2531310, // The Last of Us Part II
    1817190, // Marvel's Spider-Man: Miles Morales
    2651280, // Marvel's Spider-Man 2
    2420110, // Horizon Forbidden West
    1649240, // Returnal
    1895880, // Ratchet & Clank: Rift Apart
  ],
  pc: [
    730, // Counter-Strike 2
    570, // Dota 2
    4000, // Garry's Mod
    578080, // PUBG: Battlegrounds
    238960, // Path of Exile
    2694490, // Path of Exile 2
    1422450, // Deadlock
    2868840, // Slay the Spire 2
    236390, // War Thunder
    413150, // Stardew Valley
    381210, // Dead by Daylight
    105600, // Terraria
    252490, // Rust
    230410, // Warframe
    367520, // Hollow Knight
    227300, // Euro Truck Simulator 2
    250900, // The Binding of Isaac: Rebirth
    438100, // VRChat
    3241660, // R.E.P.O.
    284160, // BeamNG.drive
    108600, // Project Zomboid
    1086940, // Baldur's Gate 3
    394360, // Hearts of Iron IV
    1222670, // The Sims 4
    3527290, // PEAK
    289070, // Civilization VI
    261550, // Mount & Blade II: Bannerlord
    3932890, // Escape from Tarkov
    1326470, // Sons Of The Forest
    221100, // DayZ
    892970, // Valheim
    739630, // Phasmophobia
    1142710, // Total War: Warhammer III
    294100, // RimWorld
    813780, // Age of Empires II
    251570, // 7 Days to Die
    3164500, // Schedule I
    1203620, // Enshrouded
    648800, // Raft
  ],
  multi: [
    1174180, // Red Dead Redemption 2
    292030, // The Witcher 3
    374320, // Dark Souls III
    814380, // Sekiro
    271590, // Grand Theft Auto V
    883710, // Resident Evil 2
    601150, // Devil May Cry 5
    582010, // Monster Hunter: World
    870780, // Control
    268910, // Cuphead
    1172470, // Apex Legends
    359550, // Rainbow Six Siege
    2767030, // Marvel Rivals
    1938090, // Call of Duty
    550, // Left 4 Dead 2
    1973530, // Limbus Company
    2357570, // Overwatch
    553850, // Helldivers 2
    1091500, // Cyberpunk 2077
    440, // Team Fortress 2
    2807960, // Battlefield 6
    4080220, // EA Sports FC 27
    3405690, // EA Sports FC 26
    1030300, // Hollow Knight: Silksong
    1623730, // Palworld
    1245620, // Elden Ring
    2622380, // Elden Ring Nightreign
    1808500, // ARC Raiders
    252950, // Rocket League
    489830, // Skyrim Special Edition
    1426210, // It Takes Two
    2246340, // Monster Hunter Wilds
    1364780, // Street Fighter 6
    990080, // Hogwarts Legacy
    2183900, // Space Marine 2
    534380, // Dying Light 2
  ],
};

const STEAM_PLATFORMS = new Map(
  (Object.keys(STEAM_IDS) as (keyof typeof STEAM_IDS)[]).flatMap((platform) =>
    STEAM_IDS[platform].map((id) => [String(id), platform] as const),
  ),
);

export function getSteamGamePlatform(id: string): GamePlatform | null {
  return STEAM_PLATFORMS.get(id) ?? null;
}

/** Steam does not tell the consoles apart. */
export function getSteamGameConsole(id: string): GameConsole | null {
  const platform = getSteamGamePlatform(id);
  return platform === 'playstation'
    ? 'ps4'
    : platform === 'pc' || platform === 'multi'
      ? platform
      : null;
}
