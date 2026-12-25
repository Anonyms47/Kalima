import Link from "next/link";

/**
 * Case d'acceptation des conditions de vente et de la politique de confidentialité.
 * Jamais cochée au départ ; le navigateur bloque l'envoi tant qu'elle ne l'est pas, et le serveur le vérifie aussi.
 */
export function TermsConsent({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-2xl border-2 border-kraft/50 bg-paper p-4 ${className}`}>
      <label htmlFor="acceptTerms" className="flex cursor-pointer items-start gap-3">
        <input id="acceptTerms" name="acceptTerms" type="checkbox" required className="mt-0.5 size-5 shrink-0 accent-[var(--color-violet)]" />
        <span className="text-sm leading-relaxed">
          J&apos;ai lu et j&apos;accepte les{" "}
          <Link href="/infos/conditions-de-vente" target="_blank" className="font-semibold text-violet underline decoration-lilac decoration-2 underline-offset-4">
            conditions de vente
          </Link>{" "}
          et la{" "}
          <Link href="/infos/confidentialite" target="_blank" className="font-semibold text-violet underline decoration-lilac decoration-2 underline-offset-4">
            politique de confidentialité
          </Link>
          .
        </span>
      </label>
    </div>
  );
}
