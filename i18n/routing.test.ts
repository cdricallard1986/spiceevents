import { describe, expect, it } from "vitest";
import { estAdresseFrSeulement } from "./routing";

describe("estAdresseFrSeulement", () => {
  it("reconnaît les pages sans version anglaise", () => {
    for (const a of ["/journal", "/journal/se-marier-en-hiver", "/recrutement", "/mariages/seine-et-marne", "/mariages/essonne"])
      expect(estAdresseFrSeulement(a), a).toBe(true);
  });

  it("laisse les autres pages suivre la langue du visiteur", () => {
    for (const a of ["/", "/mariages", "/mariages/chateau-de-vauchelles", "/en/journal", "/journal/a/b", "/journaliste"])
      expect(estAdresseFrSeulement(a), a).toBe(false);
  });
});
