import type { CheminStatique } from "@/i18n/routing";

export type EntreeNav = { href: CheminStatique; cle: string; frSeulement?: boolean };

/**
 * Menu principal (l’ordre est celui de l’affichage), le même sur ordinateur et
 * sur téléphone : les trois portes d’entrée, puis « À propos ». Avis, galerie et
 * journal n’y figurent pas (choix de Cédric) : on les rejoint par les liens
 * placés sous les avis, les photos et les derniers articles, et par le pied de page.
 */
export const MENU: EntreeNav[] = [
  { href: "/mariages", cle: "mariages" },
  { href: "/animations", cle: "animations" },
  { href: "/evenementiel", cle: "evenementiel" },
  { href: "/a-propos", cle: "aPropos" },
];

/** Pied de page : le menu, plus les pages qui n’y sont pas (utile aussi à Google). */
export const LIENS_PIED: EntreeNav[] = [
  ...MENU,
  { href: "/son-et-lumiere", cle: "sonLumiere" },
  { href: "/nos-dj", cle: "nosDj" },
  { href: "/avis", cle: "avis" },
  { href: "/galerie", cle: "galerie" },
  { href: "/journal", cle: "journal", frSeulement: true },
];

/** Pages locales des mariages (noms propres, identiques dans les deux langues) ; les départements n’existent qu’en français. */
export const PAGES_LOCALES: { href: CheminStatique; nom: string; frSeulement?: boolean }[] = [
  { href: "/mariages/seine-et-marne", nom: "Seine-et-Marne", frSeulement: true },
  { href: "/mariages/essonne", nom: "Essonne", frSeulement: true },
  { href: "/mariages/chateau-de-vauchelles", nom: "Château de Vauchelles" },
];

function pourLangue<T extends { frSeulement?: boolean }>(liste: T[], locale: string): T[] {
  return liste.filter((e) => locale === "fr" || !e.frSeulement);
}

export function menuPour(locale: string): EntreeNav[] {
  return pourLangue(MENU, locale);
}

export function liensPiedPour(locale: string): EntreeNav[] {
  return pourLangue(LIENS_PIED, locale);
}

export function pagesLocalesPour(locale: string) {
  return pourLangue(PAGES_LOCALES, locale);
}
