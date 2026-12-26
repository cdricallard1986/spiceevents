import type { Locale } from "@/i18n/routing";
import { pagesLocalesPour } from "@/components/layout/navigation";
import { Bouton } from "@/components/ui/Bouton";

/**
 * Ligne de liens vers les pages locales (liens internes utiles au référencement
 * local) : accueil, page Mariages et articles sur les mariages.
 */
export function PagesLocales({ locale, className = "" }: { locale: Locale; className?: string }) {
  return (
    <p className={`flex flex-wrap items-baseline gap-x-6 gap-y-3 text-sable ${className}`}>
      <span>{locale === "fr" ? "Nos mariages près de chez vous :" : "Where we play:"}</span>
      {pagesLocalesPour(locale).map((p) => (
        <Bouton key={p.href} href={p.href} variante="lien">{p.nom}</Bouton>
      ))}
    </p>
  );
}
