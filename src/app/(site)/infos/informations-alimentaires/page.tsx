import type { Metadata } from "next";
import Link from "next/link";
import { Callout, InfoPage } from "@/components/info-page";
import { WhatsappIcon } from "@/components/icons";
import { LEGAL_UPDATED_LABEL, legalContact } from "@/lib/legal";
import { listPublishedProducts } from "@/lib/server/catalog";
import { getSettings } from "@/lib/server/settings";
import { whatsappUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Informations alimentaires",
  description: "Allergènes et informations alimentaires des produits KALIMA : ce qu'ils peuvent contenir et comment poser une question avant de commander.",
};

const SECTIONS = [
  { id: "allergenes", label: "Ce que nos produits peuvent contenir" },
  { id: "traces", label: "Un espace de préparation partagé" },
  { id: "composition", label: "Pourquoi la composition varie" },
  { id: "allergie", label: "Allergie sévère : écrivez-nous d'abord" },
  { id: "produits", label: "Question sur un produit" },
  { id: "conseils", label: "Bien consommer vos produits" },
];

export default async function FoodInfoPage() {
  const [settings, products] = await Promise.all([getSettings(), listPublishedProducts().catch(() => [])]);
  const contact = legalContact(settings);
  const general = whatsappUrl(contact.whatsappNumber, "Bonjour KALIMA, j'ai une question sur les allergènes avant de commander :");

  return (
    <InfoPage
      eyebrow="Infos"
      title="Informations alimentaires"
      intro="Ce que contiennent nos produits, et comment poser vos questions avant de commander."
      updated={LEGAL_UPDATED_LABEL}
      toc={SECTIONS.filter((item) => item.id !== "produits" || products.length > 0)}
    >
      <section>
        <h2 id="allergenes">1. Ce que nos produits peuvent contenir</h2>
        <p>Les produits KALIMA contiennent ou peuvent contenir :</p>
        <ul>
          <li>du <strong>gluten</strong> ;</li>
          <li>des <strong>œufs</strong> ;</li>
          <li>du <strong>lait</strong> ;</li>
          <li>du <strong>soja</strong>.</li>
        </ul>
        <p>
          Certains toppings et suppléments peuvent aussi contenir des <strong>arachides</strong> ou des <strong>fruits à coque</strong>.
        </p>
      </section>

      <section>
        <h2 id="traces">2. Un espace de préparation partagé</h2>
        <p>
          Nos produits sont préparés dans un environnement partagé, avec d&apos;autres ingrédients allergènes. Des traces croisées sont donc possibles. KALIMA ne peut pas garantir l&apos;absence totale de traces d&apos;un allergène dans un produit.
        </p>
      </section>

      <section>
        <h2 id="composition">3. Pourquoi la composition varie</h2>
        <p>
          La composition exacte dépend du produit, mais aussi des sauces, des toppings et des suppléments que vous choisissez. Quand la gérante a renseigné les allergènes propres à un produit, ils apparaissent sur sa fiche, dans votre panier et dans le récapitulatif de votre commande.
        </p>
      </section>

      <section>
        <h2 id="allergie">4. Allergie sévère : écrivez-nous d&apos;abord</h2>
        <Callout title="Avant de commander, contactez KALIMA">
          <p>
            Si vous souffrez d&apos;une allergie sévère, contactez KALIMA <strong>avant</strong> de passer commande. Nous vous disons ce que nous pouvons vous dire sur la composition, et si le produit vous convient ou non.
          </p>
          {general ? (
            <p>
              <a href={general} target="_blank" rel="noopener noreferrer" className="btn-whatsapp">
                <WhatsappIcon /> Poser ma question sur WhatsApp
              </a>
            </p>
          ) : null}
        </Callout>
      </section>

      {products.length ? (
        <section>
          <h2 id="produits">5. Question sur un produit</h2>
          <p>Choisissez le produit concerné : le message WhatsApp est déjà prêt.</p>
          <ul className="!ml-0 !space-y-3">
            {products.map((product) => {
              const link = whatsappUrl(contact.whatsappNumber, `Bonjour KALIMA, j'ai une question sur les allergènes du produit « ${product.name} » :`);
              return (
                <li key={product.id} className="!ml-0 !list-none rounded-2xl border border-line/80 bg-white px-4 py-3">
                  <p className="display text-lg">
                    <Link href={`/gourmandises/${product.slug}`}>{product.name}</Link>
                  </p>
                  <p className="text-[0.95rem] text-night/75">
                    {product.allergens ? `Allergènes renseignés : ${product.allergens}.` : "Pas de liste propre à ce produit : voir les informations générales ci-dessus."}
                  </p>
                  {link ? (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="btn-whatsapp btn-sm mt-2">
                      <WhatsappIcon /> Poser une question sur ce produit
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 id="conseils">{products.length ? "6" : "5"}. Bien consommer vos produits</h2>
        <ul>
          <li>Consommez les produits rapidement, pour profiter de leur qualité.</li>
          <li>Conservez-les dans un endroit propre et adapté.</li>
          <li>Suivez toute consigne particulière que KALIMA vous communique avec votre commande.</li>
        </ul>
      </section>
    </InfoPage>
  );
}
