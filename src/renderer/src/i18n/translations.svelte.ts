import { catalogFor, catalogs, type Language } from "./catalogs";
import type { Messages } from "./en";

export type LanguageChoice = Language | "system";

const LANGUAGE_KEY = "language";

/** The language the panel shows, switched live from Settings and remembered between runs */
class Translations {
  choice = $state<LanguageChoice>(storedChoice());

  get t(): Messages {
    if (this.choice === "system") return catalogFor(navigator.languages);

    return catalogs[this.choice];
  }

  choose(choice: LanguageChoice): void {
    this.choice = choice;
    localStorage.setItem(LANGUAGE_KEY, choice);
  }
}

function storedChoice(): LanguageChoice {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  if (stored && stored in catalogs) return stored as Language;

  return "system";
}

export const translations = new Translations();
