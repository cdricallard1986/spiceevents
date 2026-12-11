"use client";

import { clientNavigateur } from "@/lib/supabase/client";
import { COLONNES_DEMANDE, type Demande } from "@/lib/demandes/types";
import { LIMITE_RECHERCHE, type Chercheur } from "./serveur";

/**
 * Appels de recherche depuis le navigateur, avec la session de l'administrateur
 * (fonctions SECURITY INVOKER du schéma spice : la RLS s'applique). Toute
 * erreur rejette la promesse : la liste se replie alors sur son filtrage local.
 */
function chercheur(fonction: "chercher_avis" | "chercher_demandes" | "chercher_articles"): Chercheur {
  return async (recherche) => {
    const { data, error } = await clientNavigateur().rpc(fonction, { p_recherche: recherche, p_limite: LIMITE_RECHERCHE });
    if (error) throw new Error(`${fonction} : ${error.code ?? ""} ${error.message}`);
    return ((data ?? []) as { id: string }[]).map((r) => r.id);
  };
}

export const chercherAvis = chercheur("chercher_avis");
export const chercherDemandes = chercheur("chercher_demandes");
export const chercherArticles = chercheur("chercher_articles");

/** Par paquets : les identifiants passent dans l'adresse de la requête. */
const PAQUET_IDS = 100;

/**
 * Demandes trouvées par la base mais absentes de la page (au-delà des 2 000
 * plus récentes chargées) : relues pour pouvoir les afficher et les ouvrir.
 */
export async function chargerDemandes(ids: readonly string[]): Promise<Demande[]> {
  const lignes: Demande[] = [];
  for (let i = 0; i < ids.length; i += PAQUET_IDS) {
    const { data, error } = await clientNavigateur()
      .from("demandes_contact")
      .select(COLONNES_DEMANDE)
      .in("id", ids.slice(i, i + PAQUET_IDS));
    if (error) throw new Error(`demandes_contact : ${error.code ?? ""} ${error.message}`);
    lignes.push(...((data ?? []) as Demande[]));
  }
  return lignes;
}
