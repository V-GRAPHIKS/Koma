import { dictionaries } from './dictionaries';
import type { Dictionary, Locale } from './types';

type PageTitleKey = keyof Dictionary['pageTitles'];

/** Titles that are not in the dictionaries, such as a person's name, stay. */
export function translatePageTitle(title: string, locale: Locale): string {
  const key = (
    Object.keys(dictionaries.pt.pageTitles) as PageTitleKey[]
  ).find((candidate) =>
    Object.values(dictionaries).some(
      ({ pageTitles }) => pageTitles[candidate] === title,
    ),
  );
  return key ? dictionaries[locale].pageTitles[key] : title;
}
