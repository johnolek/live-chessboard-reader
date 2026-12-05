import { en, type Messages } from "./en";
import { nl } from "./nl";

const catalogs: Record<string, Messages> = { en, nl };

/** @param languages the system's languages in order of preference, such as navigator.languages */
export function catalogFor(languages: readonly string[]): Messages {
  for (const language of languages) {
    const catalog = catalogs[language.split("-")[0].toLowerCase()];
    if (catalog) return catalog;
  }
  return en;
}

export const t = catalogFor(navigator.languages);
