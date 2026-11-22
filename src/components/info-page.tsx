import Link from "next/link";
import type { ReactNode } from "react";
import { Bang } from "./brand";

type TocItem = { id: string; label: string };

/**
 * Page d'information dans l'esprit du carnet : titre manuscrit, tampon de mise à jour, sommaire cliquable.
 * `updated` affiche la date de dernière mise à jour des textes légaux.
 */
export function InfoPage({
  eyebrow,
  title,
  intro,
  updated,
  toc,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  updated?: string;
  toc?: TocItem[];
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-10 pb-20 sm:px-6 md:pt-16">
      <p className="eyebrow"><Bang className="h-4 w-2.5 text-lilac" /> {eyebrow}</p>
      <h1 className="display mt-3 text-5xl">{title}</h1>
      {intro ? <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p> : null}
      {updated ? (
        <p className="mt-5 inline-block -rotate-1 rounded-lg border-[3px] border-violet/60 px-3 py-1 text-xs font-bold tracking-[0.14em] text-violet uppercase">
          Dernière mise à jour : {updated}
        </p>
      ) : null}
      {toc?.length ? (
        <nav aria-label="Sommaire" className="note-card mt-8 !pt-7">
          <p className="hand text-2xl text-violet">sommaire</p>
          <ol className="mt-1 columns-1 gap-8 text-[0.97rem] sm:columns-2">
            {toc.map((item, index) => (
              <li key={item.id} className="break-inside-avoid py-0.5">
                <a href={`#${item.id}`} className="hover:text-violet hover:underline">
                  <span className="tabular mr-1.5 font-semibold text-violet">{index + 1}.</span>
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="mt-10 space-y-9 text-[1.02rem] leading-relaxed [&_h2]:display [&_h2]:scroll-mt-24 [&_h2]:text-2xl [&_h2]:text-night [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:space-y-1.5 [&_ol]:mt-3 [&_ol]:space-y-1.5 [&_a:not([class*=btn])]:font-semibold [&_a:not([class*=btn])]:text-violet [&_a:not([class*=btn])]:underline [&_a:not([class*=btn])]:decoration-lilac [&_a:not([class*=btn])]:decoration-2 [&_a:not([class*=btn])]:underline-offset-4">
        {children}
      </div>
      <p className="mt-14 border-t-2 border-dotted border-kraft/50 pt-5 text-sm text-muted">
        <Link href="/infos/conditions-de-vente">Conditions de vente</Link> · <Link href="/infos/confidentialite">Confidentialité</Link> ·{" "}
        <Link href="/infos/mentions-legales">Mentions légales</Link> · <Link href="/infos/informations-alimentaires">Informations alimentaires</Link>
      </p>
    </div>
  );
}

export function PendingContent({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line bg-white px-5 py-4 text-muted">{children}</p>;
}

/** Encadré d'alerte dans une page d'information (ex. allergie sévère). */
export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-[1.3rem] border-2 border-violet bg-lilac-soft/50 px-5 py-4">
      <p className="display text-xl text-violet-deep">{title}</p>
      <div className="mt-1.5 space-y-2 text-night/85">{children}</div>
    </aside>
  );
}
