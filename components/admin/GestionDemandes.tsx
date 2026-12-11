"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useModalAutosave } from "@/hooks/useModalAutosave";
import { useRechercheServeur } from "@/hooks/useRechercheServeur";
import { chargerDemandes, chercherDemandes } from "@/lib/recherche/navigateur";
import { ajouterManquantes, type Chercheur } from "@/lib/recherche/serveur";
import { LIBELLES_TYPE } from "@/lib/contact/constantes";
import {
  FILTRES_PAR_DEFAUT,
  FILTRES_STATUT,
  appliquerSuivi,
  compterParStatut,
  filtrerDemandes,
  filtresActifs,
  formaterDateEvenement,
  formaterInvites,
  formaterReceptionCourte,
  paginer,
  sansEmail,
  type FiltresDemandes,
  type ResultatSuivi,
  type ResultatSuppressionDemande,
} from "@/lib/demandes/admin";
import { COULEURS_STATUT, LIBELLES_FILTRE, LIBELLES_STATUT, type StatutDemande } from "@/lib/demandes/constantes";
import type { FormulaireSuivi } from "@/lib/demandes/schema";
import type { Demande, SuiviDemande } from "@/lib/demandes/types";
import { CLASSES_CHAMP, CLASSES_LIBELLE, CLASSES_ONGLET, CLASSES_ONGLET_ACTIF, CLASSES_ONGLET_INACTIF, CLASSES_PASTILLE } from "./champs";
import { CLASSES_DANGER, ConfirmDialog } from "./ConfirmDialog";
import { FicheDemande } from "./FicheDemande";
import { Modale } from "./Modale";
import { PillStatut } from "./PillStatut";
import { useToasts } from "./Toasts";

/**
 * Recherche par la base (injectée pour pouvoir tester le composant) : les
 * identifiants trouvés sur toute la table, puis la relecture des demandes
 * absentes de la page (au-delà des plus récentes chargées).
 */
export type RechercheDemandes = { chercher: Chercheur; charger: (ids: string[]) => Promise<Demande[]> };

const RECHERCHE_PAR_DEFAUT: RechercheDemandes = { chercher: chercherDemandes, charger: chargerDemandes };

/** Server Action (injectée pour pouvoir tester le composant). */
export type ActionsDemandes = {
  enregistrer: (entree: { id: string } & FormulaireSuivi) => Promise<ResultatSuivi>;
  supprimer: (id: string) => Promise<ResultatSuppressionDemande>;
};

const ERREUR_RESEAU = "Le serveur ne répond pas (connexion perdue ou session expirée). Rechargez la page puis réessayez.";
/** Colonnes de la liste sur grand écran (en dessous : une carte par demande). */
const COLONNES = "lg:grid lg:grid-cols-[7.5rem_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_5.5rem_8rem] lg:items-baseline lg:gap-x-4";
export const AVERTISSEMENT_EMAIL = "Email non reçu — à traiter à la main";

/** Pastille colorée du statut commercial d’une demande. */
export function PastilleStatutDemande({ statut }: { statut: StatutDemande }) {
  return <span className={`${CLASSES_PASTILLE} ${COULEURS_STATUT[statut]}`}>{LIBELLES_STATUT[statut]}</span>;
}

/** Nom affiché d’une demande. */
export function nomComplet(d: Pick<Demande, "prenoms" | "nom">): string {
  return `${d.prenoms} ${d.nom}`.trim();
}

/**
 * Liste des demandes de contact du back office : filtres par statut (avec
 * compteurs), recherche, pagination, avertissement si l’email de notification
 * n’est pas parti, et fiche en modale auto-enregistrée (statut, note interne).
 * La recherche passe par la base (`recherche`, null : filtrage local seul).
 */
export function GestionDemandes({
  demandesInitiales,
  actions,
  recherche: rechercheBase = RECHERCHE_PAR_DEFAUT,
}: {
  demandesInitiales: Demande[];
  actions: ActionsDemandes;
  recherche?: RechercheDemandes | null;
}) {
  const [liste, setListe] = useState<Demande[]>(demandesInitiales);
  // Identifiants présents dans la page, lus par la recherche sans la relancer.
  const presents = useRef(new Set<string>());
  presents.current = new Set(liste.map((d) => d.id));
  const [filtres, setFiltres] = useState<FiltresDemandes>(FILTRES_PAR_DEFAUT);
  const [page, setPage] = useState(1);
  const [ouverte, setOuverte] = useState<string | null>(null);

  const chercher = useCallback<Chercheur>(
    async (q) => {
      if (!rechercheBase) throw new Error("Recherche par la base indisponible.");
      const ids = await rechercheBase.chercher(q);
      const manquants = ids.filter((id) => !presents.current.has(id));
      if (manquants.length > 0) {
        const lignes = await rechercheBase.charger(manquants);
        setListe((l) => ajouterManquantes(l, lignes));
      }
      return ids;
    },
    [rechercheBase],
  );
  const recherche = useRechercheServeur(filtres.recherche, rechercheBase ? chercher : null);
  const visibles = useMemo(() => filtrerDemandes(liste, filtres, recherche), [liste, filtres, recherche]);
  const compteurs = useMemo(() => compterParStatut(liste, filtres.recherche, recherche), [liste, filtres.recherche, recherche]);
  const pagination = paginer(visibles, page);
  const nbSansEmail = sansEmail(liste).length;
  const demandeOuverte = ouverte ? liste.find((d) => d.id === ouverte) : undefined;

  function modifierFiltres(maj: Partial<FiltresDemandes>) {
    setFiltres((f) => ({ ...f, ...maj }));
    setPage(1);
  }

  return (
    <div>
      {/* Filtres */}
      <div className="flex flex-col gap-6 border border-ligne bg-nuit-2 p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="demandes-recherche" className={CLASSES_LIBELLE}>
            Rechercher (nom, prénoms, email, lieu)
          </label>
          <input
            id="demandes-recherche"
            type="search"
            value={filtres.recherche}
            onChange={(e) => modifierFiltres({ recherche: e.target.value })}
            placeholder="Martin, juliette@…, Chantilly…"
            className={CLASSES_CHAMP}
          />
        </div>
        <div>
          <p id="demandes-filtre-statut" className={`${CLASSES_LIBELLE} mb-3`}>
            Statut
          </p>
          <ul className="flex flex-wrap gap-2" aria-labelledby="demandes-filtre-statut">
            {FILTRES_STATUT.map((s) => {
              const actif = filtres.statut === s;
              return (
                <li key={s}>
                  <button
                    type="button"
                    aria-pressed={actif}
                    onClick={() => modifierFiltres({ statut: s })}
                    className={`${CLASSES_ONGLET} ${
                      actif ? CLASSES_ONGLET_ACTIF : CLASSES_ONGLET_INACTIF
                    }`}
                  >
                    {LIBELLES_FILTRE[s]}{" "}
                    <span className={`tabular-nums ${actif ? "text-nuit/70" : "text-sable/70"}`}>{compteurs[s]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <p role="status" className="text-sm text-sable">
          {filtresActifs(filtres)
            ? `${visibles.length} demande${visibles.length > 1 ? "s" : ""} affichée${visibles.length > 1 ? "s" : ""} sur ${liste.length}`
            : `${liste.length} demande${liste.length > 1 ? "s" : ""}`}
          {nbSansEmail > 0 && (
            <span className="text-erreur">
              {" "}
              · {nbSansEmail} sans email reçu
            </span>
          )}
          {filtresActifs(filtres) && (
            <button type="button" onClick={() => modifierFiltres(FILTRES_PAR_DEFAUT)} className="ml-3 text-or underline underline-offset-4 hover:text-or-clair">
              Effacer les filtres
            </button>
          )}
        </p>
      </div>

      {/* Liste */}
      {visibles.length === 0 ? (
        <p className="mt-6 border border-ligne bg-nuit-2 px-5 py-8 text-center text-sable">
          {liste.length === 0 ? "Aucune demande reçue pour l’instant." : "Aucune demande ne correspond à ces filtres."}
        </p>
      ) : (
        <div className="mt-6 lg:border lg:border-ligne lg:bg-nuit-2">
          <div aria-hidden="true" className={`hidden border-b border-ligne px-5 py-3 ${COLONNES} ${CLASSES_LIBELLE}`}>
            <span>Reçue le</span>
            <span>Client</span>
            <span>Événement</span>
            <span>Lieu</span>
            <span>Invités</span>
            <span>Statut</span>
          </div>
          <ul className="flex flex-col gap-3 lg:gap-0">
            {pagination.elements.map((d) => (
              <LigneDemande key={d.id} demande={d} onOuvrir={() => setOuverte(d.id)} />
            ))}
          </ul>
        </div>
      )}

      {pagination.pages > 1 && (
        <nav aria-label="Pages de la liste" className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPage(pagination.page - 1)}
            disabled={pagination.page === 1}
            className="text-[0.8125rem] font-semibold uppercase tracking-[0.16em] text-or hover:text-or-clair disabled:cursor-not-allowed disabled:opacity-30"
          >
            ← Plus récentes
          </button>
          <p className="text-sm text-sable">
            Page {pagination.page} sur {pagination.pages}
          </p>
          <button
            type="button"
            onClick={() => setPage(pagination.page + 1)}
            disabled={pagination.page === pagination.pages}
            className="text-[0.8125rem] font-semibold uppercase tracking-[0.16em] text-or hover:text-or-clair disabled:cursor-not-allowed disabled:opacity-30"
          >
            Plus anciennes →
          </button>
        </nav>
      )}

      {demandeOuverte && (
        <ModaleDemande
          key={demandeOuverte.id}
          demande={demandeOuverte}
          actions={actions}
          onMaj={(suivi) => setListe((l) => appliquerSuivi(l, suivi))}
          onFermer={() => setOuverte(null)}
          onSupprime={(id) => {
            setOuverte(null);
            setListe((l) => l.filter((d) => d.id !== id));
          }}
        />
      )}
    </div>
  );
}

function LigneDemande({ demande: d, onOuvrir }: { demande: Demande; onOuvrir: () => void }) {
  const nom = nomComplet(d);
  const dateEvenement = formaterDateEvenement(d.date_evenement, false);
  const invites = formaterInvites(d.invites);
  return (
    <li
      onClick={onOuvrir}
      className={`cursor-pointer border border-ligne bg-nuit-2 px-4 py-4 transition-colors hover:bg-nuit-3/60 sm:px-5 lg:border-0 lg:border-t lg:bg-transparent lg:first:border-t-0 ${COLONNES} ${
        d.statut === "nouvelle" ? "lg:bg-nuit-3/40" : ""
      }`}
    >
      <p className="text-xs text-sable/80 lg:text-sm lg:text-sable">
        <span className="lg:hidden">Reçue le </span>
        {formaterReceptionCourte(d.created_at)}
      </p>
      <div className="mt-1 min-w-0 lg:mt-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOuvrir();
            }}
            aria-label={`Ouvrir la demande de ${nom}`}
            className="min-w-0 max-w-full truncate text-left font-display text-xl leading-tight text-ivoire hover:text-or"
          >
            {nom}
          </button>
          <span className="lg:hidden">
            <PastilleStatutDemande statut={d.statut} />
          </span>
        </div>
        <p className="mt-1 text-sm text-sable">{LIBELLES_TYPE.fr[d.type_evenement]}</p>
      </div>
      <p className="mt-1 text-sm text-sable lg:mt-0">
        {dateEvenement ? (
          <>
            <span className="lg:hidden">Le </span>
            {dateEvenement}
          </>
        ) : (
          <span className="text-sable/60">Date non précisée</span>
        )}
      </p>
      <p className="mt-1 text-sm text-sable lg:mt-0">{d.lieu ? d.lieu : <span className="text-sable/60 max-lg:hidden">—</span>}</p>
      <p className="mt-1 text-sm text-sable lg:mt-0">{invites ?? <span className="text-sable/60 max-lg:hidden">—</span>}</p>
      <p className="hidden lg:block">
        <PastilleStatutDemande statut={d.statut} />
      </p>
      {!d.email_envoye && (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-erreur lg:col-span-6 lg:mt-2">
          <span aria-hidden="true">⚠</span>
          {AVERTISSEMENT_EMAIL}
        </p>
      )}
    </li>
  );
}

/** Toast d’erreur sans répétition : la même erreur, à chaque nouvel essai d’enregistrement, ne s’affiche qu’une fois. */
function useErreur() {
  const { afficher } = useToasts();
  const dernier = useRef("");
  return {
    signaler(message: string) {
      if (message !== dernier.current) afficher(message, "erreur");
      dernier.current = message;
    },
    effacer() {
      dernier.current = "";
    },
  };
}

function ModaleDemande({
  demande,
  actions,
  onMaj,
  onFermer,
  onSupprime,
}: {
  demande: Demande;
  actions: ActionsDemandes;
  onMaj: (suivi: SuiviDemande) => void;
  onFermer: () => void;
  onSupprime: (id: string) => void;
}) {
  const { signaler, effacer } = useErreur();
  const { afficher } = useToasts();
  const [confirmerFermeture, setConfirmerFermeture] = useState(false);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  // Valeur d’ouverture figée : la liste se met à jour après chaque enregistrement, la fiche ouverte non.
  const [initiale] = useState<FormulaireSuivi>(() => ({ statut: demande.statut, note_interne: demande.note_interne ?? "" }));

  // Le miroir localStorage du hook ne contient que { statut, note_interne }
  // (aucune coordonnée), et il est effacé dès que l’enregistrement réussit.
  const fiche = useModalAutosave<FormulaireSuivi>({
    mode: "edition",
    cle: `demande:${demande.id}`,
    valeurInitiale: initiale,
    enregistrer: async (valeur) => {
      let r: ResultatSuivi;
      try {
        r = await actions.enregistrer({ id: demande.id, ...valeur });
      } catch (e) {
        signaler(ERREUR_RESEAU);
        throw e;
      }
      if (!r.ok) {
        signaler(r.message);
        throw new Error(r.message);
      }
      effacer();
      onMaj(r.suivi);
      return r;
    },
  });

  async function fermer() {
    if (await fiche.fermer()) onFermer();
    else setConfirmerFermeture(true);
  }

  async function supprimer() {
    setSuppressionEnCours(true);
    try {
      const r = await actions.supprimer(demande.id);
      if (!r.ok) {
        afficher(r.message, "erreur");
        return;
      }
      fiche.oublierBrouillon();
      afficher(`Demande de ${nomComplet(demande)} supprimée définitivement.`);
      onSupprime(demande.id);
    } catch {
      afficher(ERREUR_RESEAU, "erreur");
    } finally {
      setSuppressionEnCours(false);
      setConfirmerSuppression(false);
    }
  }

  return (
    <>
      <Modale
        ouverte
        onFermer={() => void fermer()}
        titre={nomComplet(demande)}
        largeur="large"
        aside={
          <>
            <PillStatut statut={fiche.statut} onReessayer={() => void fiche.reessayer()} />
            <PastilleStatutDemande statut={fiche.valeur.statut} />
          </>
        }
        pied={
          <button type="button" onClick={() => setConfirmerSuppression(true)} className={`${CLASSES_DANGER} sm:mr-auto`}>
            Supprimer
          </button>
        }
      >
        {fiche.brouillonRestaure && (
          <p className="mb-6 border-l-2 border-or bg-nuit-3 px-4 py-3 text-sm text-ivoire">
            Une saisie non enregistrée a été retrouvée sur cet appareil : elle est reprise et enregistrée.
          </p>
        )}
        <FicheDemande demande={demande} valeur={fiche.valeur} modifier={fiche.modifier} />
      </Modale>

      <ConfirmDialog
        ouverte={confirmerSuppression}
        titre="Supprimer définitivement ?"
        message={
          <p>
            La demande de <span className="text-ivoire">{nomComplet(demande)}</span> sera supprimée du back office, avec sa note interne.{" "}
            <strong className="font-semibold text-erreur">C’est définitif : elle ne pourra pas être récupérée.</strong> Pour la garder sans la
            suivre, passez-la plutôt en « Perdue ».
          </p>
        }
        libelleConfirmer="Supprimer définitivement"
        danger
        enCours={suppressionEnCours}
        onConfirmer={() => void supprimer()}
        onAnnuler={() => setConfirmerSuppression(false)}
      />
      <ConfirmDialog
        ouverte={confirmerFermeture}
        titre="Modification non enregistrée"
        message={
          <p>
            La dernière modification n’a pas pu être enregistrée. Elle reste gardée sur cet appareil : vous la retrouverez en rouvrant cette
            demande.
          </p>
        }
        libelleConfirmer="Fermer quand même"
        libelleAnnuler="Rester"
        danger
        onConfirmer={() => {
          setConfirmerFermeture(false);
          onFermer();
        }}
        onAnnuler={() => setConfirmerFermeture(false)}
      />
    </>
  );
}
