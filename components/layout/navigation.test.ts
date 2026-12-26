import { describe, expect, it } from "vitest";
import { PAGES_FR_SEULEMENT } from "@/i18n/routing";
import { PAGES_LOCALES, pagesLocalesPour } from "./navigation";

describe("pages locales", () => {
  it("les montre toutes en français, sans les pages françaises en anglais", () => {
    expect(pagesLocalesPour("fr").map((p) => p.href)).toEqual(["/mariages/seine-et-marne", "/mariages/essonne", "/mariages/chateau-de-vauchelles"]);
    expect(pagesLocalesPour("en").map((p) => p.href)).toEqual(["/mariages/chateau-de-vauchelles"]);
  });

  it("suit la liste des pages publiées seulement en français", () => {
    for (const p of PAGES_LOCALES) expect(Boolean(p.frSeulement), p.href).toBe(PAGES_FR_SEULEMENT.includes(p.href));
  });
});
