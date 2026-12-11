import { describe, expect, it } from "vitest";
import { ETAT_REPLI, ETAT_SANS_RECHERCHE, ajouterManquantes, appliquerRecherche, rangsDepuisIds, retenues, saisieRecherche, selonRangs } from "./serveur";

const LIGNES = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
const commenceParA = (l: { id: string }) => l.id === "a" || l.id === "c";

describe("recherche par la base — logique pure", () => {
  it("saisie : espaces des bords retirés", () => {
    expect(saisieRecherche("  jerome michel ")).toBe("jerome michel");
    expect(saisieRecherche("   ")).toBe("");
  });

  it("rangs : ordre de la réponse, premier doublon gagnant", () => {
    expect([...rangsDepuisIds(["c", "a", "c"])]).toEqual([
      ["c", 0],
      ["a", 1],
    ]);
  });

  it("réponse de la base : lignes trouvées seulement, dans l'ordre du score", () => {
    const etat = { rangs: rangsDepuisIds(["d", "b", "inconnue"]), repli: false };
    expect(appliquerRecherche(LIGNES, etat, () => false).map((l) => l.id)).toEqual(["d", "b"]);
    expect(selonRangs(LIGNES, rangsDepuisIds([])).map((l) => l.id)).toEqual([]);
  });

  it("les autres filtres restent appliqués : une ligne trouvée mais filtrée n'apparaît pas", () => {
    const filtrees = LIGNES.filter((l) => l.id !== "d");
    const etat = { rangs: rangsDepuisIds(["d", "b"]), repli: false };
    expect(appliquerRecherche(filtrees, etat, () => true).map((l) => l.id)).toEqual(["b"]);
  });

  it("repli : filtrage local, dans l'ordre de la liste", () => {
    expect(appliquerRecherche(LIGNES, ETAT_REPLI, commenceParA).map((l) => l.id)).toEqual(["a", "c"]);
    // Même si une ancienne réponse traîne, le repli l'emporte.
    expect(appliquerRecherche(LIGNES, { rangs: rangsDepuisIds(["d"]), repli: true }, commenceParA).map((l) => l.id)).toEqual(["a", "c"]);
  });

  it("pas de réponse à appliquer : la liste telle quelle", () => {
    expect(appliquerRecherche(LIGNES, ETAT_SANS_RECHERCHE, () => false).map((l) => l.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("retenues : filtre sans réordonner (ordre propre de la liste)", () => {
    const etat = { rangs: rangsDepuisIds(["d", "a"]), repli: false };
    expect(retenues(LIGNES, etat, () => false).map((l) => l.id)).toEqual(["a", "d"]);
    expect(retenues(LIGNES, ETAT_REPLI, commenceParA).map((l) => l.id)).toEqual(["a", "c"]);
  });

  it("ajouterManquantes : les lignes déjà présentes gardent leur version locale", () => {
    const liste = [{ id: "a", v: 1 }];
    expect(ajouterManquantes(liste, [{ id: "a", v: 2 }, { id: "e", v: 1 }, { id: "e", v: 3 }])).toEqual([
      { id: "a", v: 1 },
      { id: "e", v: 1 },
    ]);
    expect(ajouterManquantes(liste, [{ id: "a", v: 2 }])).toBe(liste);
  });
});
