const AIRING_DAYS = 60;
/** Without the ones that have been on Japanese television for decades. */
const MAX_AGE_DAYS = 10 * 365;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Japanese animation in `/discover/tv` of TMDB, without shows for children. */
export const ANIME_FILTER = {
  with_genres: '16',
  without_genres: '10762',
  with_original_language: 'ja',
  sort_by: 'popularity.desc',
};

/** TMDB has no trending list for anime: the popular ones with new episodes. */
export function getAiringAnime(now: Date): Record<string, string> {
  const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);
  return {
    ...ANIME_FILTER,
    'vote_count.gte': '20',
    'air_date.gte': toDay(now.getTime() - AIRING_DAYS * DAY_MS),
    'air_date.lte': toDay(now.getTime()),
    'first_air_date.gte': toDay(now.getTime() - MAX_AGE_DAYS * DAY_MS),
  };
}
