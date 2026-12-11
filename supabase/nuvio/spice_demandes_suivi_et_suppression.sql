-- Appliquée le 11/12/2026 au projet Supabase Nuvio (zqhgkchviwvwaqvwxgmy) sous le nom
-- « spice_demandes_suivi_et_suppression », après la migration 0192_schema_spice.
-- À reporter aussi dans le dépôt Nuvio (dossier des migrations), où vit désormais
-- le schéma spice du site Spice Events.

-- 1. Rétablit le droit oublié à la copie (0192_schema_spice) : l'administrateur
--    modifie le statut et la note interne d'une demande (droit par colonne, comme
--    dans l'ancien projet ; la règle demandes_contact_suivi_admin filtre déjà).
grant update (statut, note_interne) on spice.demandes_contact to authenticated;

-- 2. Suppression d'une demande depuis le back office (démarchage, tests) :
--    réservée à l'administrateur du site.
grant delete on spice.demandes_contact to authenticated;
create policy demandes_contact_suppression_admin on spice.demandes_contact
  for delete to authenticated
  using ((select spice.est_admin()));
