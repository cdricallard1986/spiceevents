/**
 * Recherche par la base (fonctions `spice.chercher_…`) : logique pure partagée
 * par les listes du back office (Avis, Demandes, Journal).
 *
 * La base renvoie les identifiants trouvés, du plus proche au moins proche
 * (accents ignorés, mots dans n'importe quel ordre, fautes de frappe tolérées).
 * La liste garde ensuite ses autres filtres (statut, catégorie…).
 */

/** Interroge la base : identifiants trouvés, dans l'ordre du score. Rejette en cas d'échec. */
export type Chercheur = (recherche: string) => Promise<string[]>;

/** Identifiant → rang (0 = le plus proche). */
export type RangsRecherche = ReadonlyMap<string, number>;

/**
 * État de la recherche pour une liste :
 * - `rangs` : réponse de la base (null : pas de réponse à appliquer, la saisie
 *   ne filtre pas — champ vide, ou première réponse attendue) ;
 * - `repli` : la base n'a pas répondu (ou pas de recherche par la base) : la
 *   liste filtre elle-même, comme avant.
 */
export type EtatRecherche = { rangs: RangsRecherche | null; repli: boolean };

export const ETAT_SANS_RECHERCHE: EtatRecherche = { rangs: null, repli: false };
export const ETAT_REPLI: EtatRecherche = { rangs: null, repli: true };

/** Délai après la dernière frappe avant d'interroger la base. */
export const DELAI_RECHERCHE_MS = 250;

/** Nombre maximal de résultats demandés (plafond des fonctions SQL). */
export const LIMITE_RECHERCHE = 1000;

/** Saisie envoyée à la base (espaces retirés aux bords), ou "" s'il n'y a rien à chercher. */
export function saisieRecherche(texte: string): string {
  return texte.trim();
}

/** Rangs à partir des identifiants renvoyés (le premier gagne en cas de doublon). */
export function rangsDepuisIds(ids: readonly string[]): Map<string, number> {
  const rangs = new Map<string, number>();
  ids.forEach((id, i) => {
    if (!rangs.has(id)) rangs.set(id, i);
  });
  return rangs;
}

/** Lignes trouvées par la base, dans l'ordre du score. */
export function selonRangs<T extends { id: string }>(lignes: readonly T[], rangs: RangsRecherche): T[] {
  return lignes.filter((l) => rangs.has(l.id)).sort((a, b) => rangs.get(a.id)! - rangs.get(b.id)!);
}

/**
 * Garde les lignes que la recherche retient, sans changer leur ordre (listes
 * dont l'ordre a un sens propre, comme celui des avis sur le site).
 * `correspondLocal` sert au repli.
 */
export function retenues<T extends { id: string }>(lignes: readonly T[], etat: EtatRecherche, correspondLocal: (ligne: T) => boolean): T[] {
  if (etat.repli) return lignes.filter(correspondLocal);
  if (etat.rangs) {
    const rangs = etat.rangs;
    return lignes.filter((l) => rangs.has(l.id));
  }
  return [...lignes];
}

/**
 * Applique la recherche à une liste déjà triée et filtrée par ailleurs :
 * réponse de la base → lignes trouvées dans l'ordre du score ; repli →
 * filtrage local (ordre de la liste) ; sinon la liste telle quelle.
 */
export function appliquerRecherche<T extends { id: string }>(lignes: readonly T[], etat: EtatRecherche, correspondLocal: (ligne: T) => boolean): T[] {
  if (!etat.repli && etat.rangs) return selonRangs(lignes, etat.rangs);
  return retenues(lignes, etat, correspondLocal);
}

/** Ajoute à la liste les lignes qu'elle n'a pas encore (celles déjà présentes gardent leur version locale). */
export function ajouterManquantes<T extends { id: string }>(liste: readonly T[], lignes: readonly T[]): T[] {
  const connus = new Set(liste.map((l) => l.id));
  const nouvelles = lignes.filter((l) => {
    if (connus.has(l.id)) return false;
    connus.add(l.id);
    return true;
  });
  return nouvelles.length === 0 ? (liste as T[]) : [...liste, ...nouvelles];
}
