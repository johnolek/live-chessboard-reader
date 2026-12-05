import { describe, expect, it } from "vitest";
import { en } from "../src/renderer/src/i18n/en";
import { catalogFor } from "../src/renderer/src/i18n/catalogs";
import { nl } from "../src/renderer/src/i18n/nl";

describe("catalogFor", () => {
  it("picks Dutch for a Dutch system", () => {
    expect(catalogFor(["nl-NL", "en-US"])).toBe(nl);
  });

  it("picks the first language it has", () => {
    expect(catalogFor(["fr-FR", "nl-BE"])).toBe(nl);
  });

  it("falls back to English", () => {
    expect(catalogFor(["fr-FR", "de-DE"])).toBe(en);
  });
});
