/**
 * The same picture in a larger size, from the services that offer one: the
 * gallery uses TMDB's w780, and Google and Discord photos arrive very small.
 */
export function toLargeImage(src: string): string {
  if (src.startsWith('https://image.tmdb.org/')) {
    return src.replace('/w780/', '/w1280/');
  }
  if (/^https:\/\/lh\d\.googleusercontent\.com\//.test(src)) {
    return src.replace(/=s\d+(-c)?$/, '=s512-c');
  }
  if (src.startsWith('https://cdn.discordapp.com/avatars/')) {
    return `${src.split('?')[0]}?size=512`;
  }
  return src;
}
