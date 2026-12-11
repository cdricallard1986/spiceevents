import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELAI_RECHERCHE_MS } from "@/lib/recherche/serveur";
import { useRechercheServeur } from "./useRechercheServeur";

/** Promesse résolue à la main, pour régler l'ordre des réponses. */
function differee<T>() {
  let resoudre!: (v: T) => void;
  let rejeter!: (e: unknown) => void;
  const promesse = new Promise<T>((ok, ko) => {
    resoudre = ok;
    rejeter = ko;
  });
  return { promesse, resoudre, rejeter };
}

const ids = (etat: { rangs: ReadonlyMap<string, number> | null }) => (etat.rangs ? [...etat.rangs.keys()] : null);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useRechercheServeur", () => {
  it("attend 250 ms après la dernière frappe, puis applique la réponse", async () => {
    const chercher = vi.fn(async (q: string) => (q === "jerme" ? ["j1", "j2"] : []));
    const { result, rerender } = renderHook(({ t }) => useRechercheServeur(t, chercher), { initialProps: { t: "jer" } });
    rerender({ t: "jerme" });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS - 1));
    expect(chercher).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1));
    expect(chercher).toHaveBeenCalledTimes(1);
    expect(chercher).toHaveBeenCalledWith("jerme");
    expect(ids(result.current)).toEqual(["j1", "j2"]);
    expect(result.current.repli).toBe(false);
  });

  it("garde la réponse précédente pendant la recherche suivante, et ignore une réponse périmée", async () => {
    const reponses = new Map<string, ReturnType<typeof differee<string[]>>>();
    const chercher = vi.fn((q: string) => {
      const d = differee<string[]>();
      reponses.set(q, d);
      return d.promesse;
    });
    const { result, rerender } = renderHook(({ t }) => useRechercheServeur(t, chercher), { initialProps: { t: "mar" } });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    await act(async () => reponses.get("mar")!.resoudre(["m1", "m2", "m3"]));
    expect(ids(result.current)).toEqual(["m1", "m2", "m3"]);

    // Deux recherches lancées ; la plus ancienne répond en dernier.
    rerender({ t: "mart" });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    rerender({ t: "martin" });
    expect(ids(result.current)).toEqual(["m1", "m2", "m3"]);
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    await act(async () => reponses.get("martin")!.resoudre(["m2"]));
    expect(ids(result.current)).toEqual(["m2"]);
    await act(async () => reponses.get("mart")!.resoudre(["m1", "m2"]));
    expect(ids(result.current)).toEqual(["m2"]);
  });

  it("repli si la base ne répond pas ; la réponse suivante le lève", async () => {
    const chercher = vi.fn(async (q: string) => {
      if (q === "panne") throw new Error("réseau");
      return ["x"];
    });
    const { result, rerender } = renderHook(({ t }) => useRechercheServeur(t, chercher), { initialProps: { t: "panne" } });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    expect(result.current).toEqual({ rangs: null, repli: true });
    rerender({ t: "retour" });
    expect(result.current.repli).toBe(true);
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    expect(result.current.repli).toBe(false);
    expect(ids(result.current)).toEqual(["x"]);
  });

  it("champ vide : aucun filtre tout de suite, et la recherche suivante ne repart pas de l'ancienne réponse", async () => {
    const chercher = vi.fn(async (q: string) => [q]);
    const { result, rerender } = renderHook(({ t }) => useRechercheServeur(t, chercher), { initialProps: { t: "abc" } });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    expect(ids(result.current)).toEqual(["abc"]);
    rerender({ t: "  " });
    expect(result.current).toEqual({ rangs: null, repli: false });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    expect(chercher).toHaveBeenCalledTimes(1);
    rerender({ t: "xyz" });
    expect(result.current).toEqual({ rangs: null, repli: false });
  });

  it("sans recherche par la base (null) : repli local immédiat, aucun appel", () => {
    const { result } = renderHook(() => useRechercheServeur("martin", null));
    expect(result.current).toEqual({ rangs: null, repli: true });
  });

  it("une nouvelle fonction à chaque rendu ne relance pas la recherche", async () => {
    let appels = 0;
    const { rerender } = renderHook(({ t }) => useRechercheServeur(t, async () => { appels += 1; return []; }), { initialProps: { t: "abc" } });
    rerender({ t: "abc" });
    rerender({ t: "abc" });
    await act(async () => vi.advanceTimersByTime(DELAI_RECHERCHE_MS));
    expect(appels).toBe(1);
  });
});
