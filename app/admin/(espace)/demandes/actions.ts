"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { compterNouvellesDemandes } from "@/lib/admin/compteurs";
import { exigerAdmin } from "@/lib/admin/garde";
import type { ResultatSuivi, ResultatSuppressionDemande } from "@/lib/demandes/admin";
import { validerSuivi } from "@/lib/demandes/schema";
import { COLONNES_SUIVI, type SuiviDemande } from "@/lib/demandes/types";

// ⚠️ Fichier « use server » : chaque export est un point d’entrée HTTP public,
// appelable par n’importe qui avec n’importe quels arguments. Ici une seule
// action d’écriture et un comptage : `exigerAdmin()` en tête, puis Zod (lib/demandes/schema.ts), écriture
// avec le client de SESSION (RLS : est_admin(), droit `update` limité aux
// colonnes statut et note_interne) — jamais la clé service_role.
// Suppression : `supprimerDemande`, droit `delete` réservé à l’administrateur (RLS).

/** Enregistrement automatique de la fiche d’une demande : statut et/ou note interne. */
export async function enregistrerSuiviDemande(entree: unknown): Promise<ResultatSuivi> {
  const { supabase } = await exigerAdmin();
  const v = validerSuivi(entree);
  if (!v.ok) return { ok: false, message: v.message };

  const { data, error } = await supabase.from("demandes_contact").update(v.champs).eq("id", v.id).select(COLONNES_SUIVI).maybeSingle();
  if (error) {
    // Le code seulement : aucune donnée de la demande dans les journaux.
    console.warn(`[admin] Demandes — enregistrement du suivi : ${error.code ?? ""} ${error.message}`);
    if (error.code === "42501") return { ok: false, message: "Droits refusés par la base : reconnectez-vous puis réessayez." };
    if (error.code === "23514") return { ok: false, message: "La base a refusé le suivi : la note dépasse 5 000 caractères ou le statut est inconnu." };
    return { ok: false, message: "Enregistrement impossible : la base ne répond pas. Réessayez dans un instant." };
  }
  if (!data) return { ok: false, message: "Demande introuvable : rechargez la page." };
  revalidatePath("/admin/demandes");
  return { ok: true, suivi: data as SuiviDemande };
}

/**
 * Suppression définitive d’une demande (démarchage, test, doublon), confirmée
 * dans le back office. Aucune copie gardée : c’est aussi le droit à
 * l’effacement (RGPD) d’un client qui le demande.
 */
export async function supprimerDemande(id: unknown): Promise<ResultatSuppressionDemande> {
  const { supabase } = await exigerAdmin();
  const v = z.uuid().safeParse(id);
  if (!v.success) return { ok: false, message: "Demande introuvable : rechargez la page." };

  const { data, error } = await supabase.from("demandes_contact").delete().eq("id", v.data).select("id");
  if (error) {
    console.warn(`[admin] Demandes — suppression : ${error.code ?? ""} ${error.message}`);
    if (error.code === "42501") return { ok: false, message: "Droits refusés par la base : reconnectez-vous puis réessayez." };
    return { ok: false, message: "Suppression impossible : la base ne répond pas. Réessayez dans un instant." };
  }
  if (!data || data.length === 0) return { ok: false, message: "Demande introuvable : rechargez la page." };
  revalidatePath("/admin/demandes");
  return { ok: true, id: v.data };
}

/** Pastille du menu : nombre de nouvelles demandes (relu à chaque page et quand la fenêtre revient au premier plan). */
export async function nombreNouvellesDemandes(): Promise<number | null> {
  const { supabase } = await exigerAdmin();
  return compterNouvellesDemandes(supabase);
}
