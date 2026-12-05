import { en, type Messages } from "./en";
import { nl } from "./nl";

export const catalogs = { en, nl } satisfies Record<string, Messages>;

export type Language = keyof typeof catalogs;

/** @param languages the system's languages in order of preference, such as navigator.languages */
export function catalogFor(languages: readonly string[]): Messages {
  for (const language of languages) {
    const catalog = (catalogs as Record<string, Messages>)[language.split("-")[0].toLowerCase()];
    if (catalog) return catalog;
  }
  return en;
}
