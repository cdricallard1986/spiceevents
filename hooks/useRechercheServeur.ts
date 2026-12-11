"use client";

import { useEffect, useRef, useState } from "react";
import { DELAI_RECHERCHE_MS, ETAT_REPLI, ETAT_SANS_RECHERCHE, rangsDepuisIds, saisieRecherche, type Chercheur, type EtatRecherche } from "@/lib/recherche/serveur";

/**
 * Recherche d'une liste par la base, 250 ms après la dernière frappe.
 *
 * - Pas de clignotement : pendant une nouvelle recherche, la réponse
 *   précédente reste appliquée ; une réponse arrivée après une saisie plus
 *   récente est ignorée.
 * - Repli : si la base ne répond pas (réseau, fonction absente) ou si
 *   `chercher` est null, `repli` passe à vrai et la liste filtre elle-même.
 * - Champ vide : aucun filtre, tout de suite.
 */
export function useRechercheServeur(texte: string, chercher: Chercheur | null): EtatRecherche {
  const saisie = saisieRecherche(texte);
  const [etat, setEtat] = useState<EtatRecherche>(ETAT_SANS_RECHERCHE);
  // Dernière fonction reçue : la recherche ne repart pas à chaque rendu du parent.
  const chercherRef = useRef(chercher);
  chercherRef.current = chercher;
  const numero = useRef(0);
  const actif = chercher !== null;

  useEffect(() => {
    const appel = ++numero.current;
    if (saisie === "") {
      // Champ vidé : la prochaine recherche ne repart pas d'une ancienne réponse.
      setEtat(ETAT_SANS_RECHERCHE);
      return;
    }
    if (!actif) return;
    const minuterie = setTimeout(() => {
      const fonction = chercherRef.current;
      if (!fonction) return;
      fonction(saisie).then(
        (ids) => {
          if (appel === numero.current) setEtat({ rangs: rangsDepuisIds(ids), repli: false });
        },
        () => {
          if (appel === numero.current) setEtat(ETAT_REPLI);
        },
      );
    }, DELAI_RECHERCHE_MS);
    return () => clearTimeout(minuterie);
  }, [saisie, actif]);

  if (saisie === "") return ETAT_SANS_RECHERCHE;
  if (!actif) return ETAT_REPLI;
  return etat;
}
