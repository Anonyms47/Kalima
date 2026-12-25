// Parcours complets dans un vrai navigateur (préproduction, e-mails en mode « log »).
// Usage : BASE_URL=http://localhost:3200 tsx scripts/e2e.mts
// Prérequis : base réinitialisée (npm run db:reset), serveur lancé avec EMAIL_PROVIDER=log,
// et un accès équipe créé : npm run staff:add -- gerante.test@kalima.test "Gérante test" owner
import assert from "node:assert/strict";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const SHOTS = process.env.SHOT_DIR ?? "screenshots/e2e";
const OUTBOX = path.join(process.cwd(), ".outbox");
const CHROME = process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const stamp = Date.now();
const customer = `client.test.${stamp}@kalima.test`;
const intruder = `autre.test.${stamp}@kalima.test`;
const staffEmail = process.env.STAFF_EMAIL ?? "gerante.test@kalima.test";
const managerEmail = `gerant.test.${stamp}@kalima.test`;

await mkdir(SHOTS, { recursive: true });
const results: string[] = [];
const ok = (label: string) => {
  results.push(`✔ ${label}`);
  console.log(`✔ ${label}`);
};

async function outbox() {
  const files = (await readdir(OUTBOX).catch(() => [])).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(OUTBOX, f), "utf8")) as { to: string; subject: string; text: string }));
}

async function latestCode(email: string) {
  for (let i = 0; i < 20; i++) {
    const mails = (await outbox()).filter((m) => m.to === email && m.subject.includes("code de connexion"));
    const last = mails.at(-1);
    if (last) return last.subject.match(/(\d{6})/)![1];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Aucun code reçu pour ${email}`);
}

async function login(page: Page, email: string, next = "/compte") {
  await page.goto(`${BASE}/connexion?suite=${encodeURIComponent(next)}`);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await page.getByLabel("Entrez le code reçu").waitFor();
  // Le formulaire se valide seul au 6e chiffre.
  await page.getByLabel("Entrez le code reçu").fill(await latestCode(email));
  await page.waitForURL((url) => url.pathname === next);
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

const consoleErrors: string[] = [];
function watch(page: Page, label: string) {
  page.on("pageerror", (error) => consoleErrors.push(`${label} · erreur de page : ${error.message.slice(0, 200)}`));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(`${label} · console : ${message.text().slice(0, 200)}`);
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "fr-FR", hasTouch: true, isMobile: true };

try {
  // 1. Brouillon inaccessible -------------------------------------------------
  {
    const response = await fetch(`${BASE}/gourmandises/brownies`);
    assert.equal(response.status, 404);
    const catalogue = await (await fetch(`${BASE}/gourmandises`)).text();
    // Aucune fiche de brouillon au catalogue (les noms peuvent apparaître ailleurs, ex. l'encart box famille).
    assert.ok(["brownies", "cinnamon-rolls", "box-famille"].every((slug) => !catalogue.includes(`/gourmandises/${slug}"`)));
    ok("Les brouillons n'apparaissent pas au catalogue et leur page répond 404");
  }

  // 2. Parcours client sur téléphone -------------------------------------------
  const clientContext = await browser.newContext(mobile);
  const page = await clientContext.newPage();
  watch(page, "client");
  let reference = "";
  {
    await page.goto(`${BASE}/gourmandises/gaufres`);
    await page.getByRole("button", { name: "Augmenter : gaufres par boîte" }).click();
    await page.getByRole("button", { name: /Chantilly/ }).click();
    await page.getByRole("button", { name: "Augmenter : Nombre de boîtes" }).click();
    // 3 gaufres × 500 + chantilly 500 = 2 000 par boîte, × 2 boîtes = 4 000.
    await assert.doesNotReject(page.getByText("4 000 FCFA").first().waitFor());
    await shot(page, "01-fiche-gaufres-configuree");
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await page.getByRole("status").getByText("Ajouté au panier").waitFor();
    ok("Fiche produit : format, suppléments et nombre de boîtes calculés (4 000 FCFA)");

    await page.goto(`${BASE}/gourmandises/mini-pancakes`);
    await page.getByText("Boîte de 20").click();
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await page.goto(`${BASE}/panier`);
    await page.getByText("7 000 FCFA").first().waitFor();
    await page.getByText("Livraison non comprise. Les modalités seront convenues sur WhatsApp après votre commande.").waitFor();
    await shot(page, "02-panier");
    ok("Panier : total recalculé par le serveur (4 000 + 3 000 = 7 000 FCFA) et mention livraison");

    await page.getByRole("link", { name: "Passer commande" }).click();
    await page.waitForURL(`${BASE}/commande`);
    await page.getByRole("link", { name: "J'ai déjà un compte" }).click();
    await page.getByLabel("Adresse e-mail").fill(customer);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await page.getByLabel("Entrez le code reçu").fill("000000");
    await page.getByText("Code incorrect.").waitFor();
    ok("Connexion : un code erroné est refusé");
    await page.getByLabel("Entrez le code reçu").fill(await latestCode(customer));
    await page.waitForURL(`${BASE}/commande`);
    await page.getByRole("heading", { name: "Vos informations" }).waitFor();

    await page.getByLabel("Nom", { exact: true }).fill("Awa Test");
    await page.getByLabel("Numéro WhatsApp").fill("77 000 11 22");
    await page.getByText("Retrait", { exact: true }).click();
    await page.getByText("J'écris mon message").click();
    await page.getByLabel("Votre petit mot").fill("Joyeux anniversaire Fatou !");
    await page.getByText("7 000 FCFA").first().waitFor();
    await shot(page, "03-commande");
    // Sans lien de paiement : message clair, bouton honnête, et case d'acceptation obligatoire.
    await page.getByText("Le paiement en ligne est momentanément indisponible").first().waitFor();
    await page.getByText("ne sera ni payée ni confirmée").waitFor();
    const submitButton = page.getByRole("button", { name: "Envoyer ma demande de commande" });
    const consent = page.getByLabel(/J'ai lu et j'accepte/);
    assert.equal(await consent.isChecked(), false, "la case d'acceptation ne doit pas être précochée");
    await submitButton.click();
    await page.waitForTimeout(600);
    assert.ok(page.url().endsWith("/commande"), "la commande ne doit pas partir sans acceptation");
    assert.equal(await consent.evaluate((el) => (el as HTMLInputElement).validity.valueMissing), true);
    ok("Commande : paiement indisponible annoncé, case d'acceptation non précochée et obligatoire");
    await consent.check();
    await submitButton.click();
    await page.waitForURL(/\/compte\/commandes\/KA-\d{2}-\d{4}/);
    reference = page.url().match(/(KA-\d{2}-\d{4})/)![1];
    await page.getByText("Paiement en attente").first().waitFor();
    await page.getByText("n'est ni payée, ni confirmée").first().waitFor();
    assert.equal(await page.getByRole("button", { name: "J'ai effectué le paiement" }).count(), 0, "aucun bouton de paiement sans lien");
    await page.getByText(/conditions acceptées/i).first().waitFor();
    await page.getByText(/version 20\d\d-\d\d-\d\d/).waitFor();
    await shot(page, "04-suivi-paiement-en-attente");
    ok(`Commande ${reference} enregistrée sans lien de paiement : ni payée ni confirmée, conditions acceptées et versionnées`);

    await page.goto(`${BASE}/panier`);
    await page.getByText("Votre panier est vide").waitFor();
    ok("Le panier est vidé après la commande");
  }

  // 3. Isolation des comptes -----------------------------------------------------
  {
    const other = await browser.newContext(mobile);
    const otherPage = await other.newPage();
    await login(otherPage, intruder);
    const response = await otherPage.goto(`${BASE}/compte/commandes/${reference}`);
    assert.equal(response?.status(), 404);
    await otherPage.goto(`${BASE}/admin`);
    await otherPage.waitForURL(/\/compte\?acces=refuse/);
    ok("Un autre client ne voit pas la commande (404) et n'accède pas à l'administration");
    await other.close();
  }

  // 4. Administration ------------------------------------------------------------
  const staffContext = await browser.newContext(mobile);
  const admin = await staffContext.newPage();
  watch(admin, "équipe");
  {
    await login(admin, staffEmail, "/admin");
    await admin.getByRole("heading", { name: /Bonjour/ }).waitFor();
    await shot(admin, "05-admin-accueil");
    // La propriétaire enregistre le lien de paiement : le parcours normal apparaît sans changement de code.
    await admin.goto(`${BASE}/admin/parametres`);
    await admin.getByLabel("Lien de paiement").fill("https://paiement.exemple.test/kalima");
    await admin.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await admin.getByText("Paramètres enregistrés.").waitFor();
    await page.goto(`${BASE}/compte/commandes/${reference}`);
    await page.getByRole("link", { name: /Payer 7 000 FCFA/ }).waitFor();
    await page.getByRole("button", { name: "J'ai effectué le paiement" }).click();
    await page.getByText("Vous nous avez signalé votre paiement").waitFor();
    assert.equal(await page.getByText("Confirmée", { exact: true }).count(), 0, "un paiement signalé n'est jamais affiché comme confirmé");
    ok("Lien enregistré : le client peut payer et signaler son paiement ; la commande reste à vérifier");

    // Un gérant (non propriétaire) voit le lien de paiement mais ne peut pas le modifier.
    await admin.goto(`${BASE}/admin/equipe`);
    await admin.getByLabel("Prénom").fill("Gérant");
    await admin.getByLabel("E-mail").fill(managerEmail);
    await admin.getByRole("button", { name: "Donner l'accès" }).click();
    await admin.getByText(/Accès créé/).waitFor();
    const managerContext = await browser.newContext(mobile);
    const manager = await managerContext.newPage();
    await login(manager, managerEmail, "/admin/parametres");
    await manager.getByLabel("Lien de paiement").waitFor();
    assert.equal(await manager.getByLabel("Lien de paiement").isDisabled(), true);
    assert.equal(await manager.getByLabel("Nom civil du responsable").isDisabled(), true);
    assert.equal(await manager.getByLabel("Lien de paiement").inputValue(), "https://paiement.exemple.test/kalima");
    await manager.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await manager.getByText("Paramètres enregistrés.").waitFor();
    await manager.reload();
    assert.equal(await manager.getByLabel("Lien de paiement").inputValue(), "https://paiement.exemple.test/kalima", "le gérant n'a pas pu effacer le lien");
    await managerContext.close();
    ok("Gérant : lien de paiement et identité du responsable en lecture seule, valeurs conservées à l'enregistrement");

    await admin.goto(`${BASE}/admin/commandes?q=${reference}`);
    await admin.getByRole("link", { name: new RegExp(reference) }).click();
    await admin.getByRole("heading", { name: reference }).waitFor();
    await admin.getByText("Joyeux anniversaire Fatou !").waitFor();
    await shot(admin, "06-admin-commande");

    await admin.getByLabel("Montant reçu (FCFA)").fill("6500");
    await admin.getByRole("checkbox").check();
    await admin.getByRole("button", { name: "Confirmer le paiement" }).click();
    await admin.getByText("Le montant reçu diffère du total").waitFor();
    ok("Un montant différent du total exige une explication");

    // Après envoi, React réinitialise le formulaire : la case de vérification est à recocher.
    await admin.getByLabel("Montant reçu (FCFA)").fill("7000");
    await admin.getByRole("checkbox").check();
    await admin.getByRole("button", { name: "Confirmer le paiement" }).click();
    await admin.getByText("e-mail accepté par le service d'envoi").waitFor();
    await admin.reload();
    for (const [button, label] of [
      ["La confection commence", "Confection commencée"],
      ["Prête à être retirée", "Prête au retrait"],
      ["Remise au client", "Remise"],
    ] as const) {
      await admin.getByRole("button", { name: button }).click();
      await admin.getByText(/e-mail accepté|Étape enregistrée/).first().waitFor();
      await admin.reload();
      void label;
    }
    await admin.getByText("Enregistrer un remboursement…").waitFor();
    await shot(admin, "07-admin-commande-terminee");

    const mails = (await outbox()).filter((m) => m.to === customer && !m.subject.includes("code"));
    const subjects = mails.map((m) => m.subject);
    assert.equal(mails.length, 4, `4 e-mails attendus, reçus : ${subjects.join(" | ")}`);
    assert.ok(subjects[0].startsWith("Paiement reçu, commande confirmée"));
    assert.ok(mails[0].text.includes("Montant payé : 7 000 FCFA"));
    assert.ok(subjects[1].startsWith("On prépare votre commande"));
    assert.ok(subjects[2].startsWith("Votre commande est prête à être retirée"));
    assert.ok(subjects[3].startsWith("Merci pour votre visite"));
    ok("Retrait : 4 e-mails dans l'ordre (paiement, confection, prête, remise) avec le montant payé");

    await page.goto(`${BASE}/compte/commandes/${reference}`);
    await page.getByText("Retirée", { exact: true }).first().waitFor();
    await shot(page, "08-suivi-client-termine");
    ok("Le client voit sa commande retirée dans son suivi");
  }

  // 5. Stock et rupture depuis l'administration --------------------------------
  {
    await admin.goto(`${BASE}/admin/produits`);
    await admin.getByRole("link", { name: "Mini pancakes" }).first().click();
    await admin.getByLabel("Quantité en stock (en boîtes)").fill("0");
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    await page.goto(`${BASE}/gourmandises/mini-pancakes`);
    await page.getByText("Épuisé pour le moment.").first().waitFor();
    assert.ok(await page.getByRole("button", { name: "Ajouter au panier" }).isDisabled());
    await admin.getByLabel("Quantité en stock (en boîtes)").fill("");
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    await page.reload();
    assert.ok(await page.getByRole("button", { name: "Ajouter au panier" }).isEnabled());
    ok("Stock 0 = épuisé (commande bloquée) ; champ vide = sans limite, de nouveau disponible");
  }

  // 6. Brouillon : publication refusée tant que c'est incomplet ------------------
  {
    await admin.goto(`${BASE}/admin/produits`);
    await admin.getByRole("link", { name: "Brownies" }).first().click();
    await admin.getByText("Avant de publier").waitFor();
    assert.ok(await admin.getByRole("button", { name: "Publier" }).isDisabled());
    await shot(admin, "09-admin-brouillon");
    ok("Un brouillon incomplet ne peut pas être publié");
  }

  // 7. Événement -----------------------------------------------------------------
  {
    await page.goto(`${BASE}/evenements`);
    await page.getByRole("button", { name: "Demander une réservation" }).click();
    await page.getByText("Quelques informations manquent").waitFor();
    await page.getByLabel("Occasion").selectOption("Anniversaire");
    const future = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    await page.getByLabel("Date").fill(future);
    await page.getByLabel("Lieu").fill("Dakar (test)");
    await page.getByLabel("Personnes").fill("40");
    await page.getByLabel("Produits et quantités souhaités").fill("60 gaufres, 50 mini pancakes (test)");
    await page.getByRole("button", { name: "Demander une réservation" }).click();
    await page.getByText("Ce n'est pas encore une réservation").waitFor();
    await shot(page, "10-evenement-envoye");
    await admin.goto(`${BASE}/admin/evenements`);
    await admin.getByText("Anniversaire · Awa Test").first().waitFor();
    ok("Demande d'événement : validation des champs, envoi, visible dans l'administration");
  }

  // 7 bis. Box famille : composée par le client, prix fixé dans l'administration -----
  {
    await page.goto(`${BASE}/box-famille`);
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Augmenter : Quantité : Gaufres" }).click();
    await page.getByRole("button", { name: "Augmenter : Quantité : Nems" }).click();
    await page.getByRole("textbox", { name: "WhatsApp" }).fill("77 000 11 22");
    await page.getByRole("button", { name: "Envoyer ma demande" }).last().click();
    await page.getByText("DEMANDE REÇUE").waitFor();
    const ref = (await page.locator('[role="status"] .tabular').first().textContent())!.trim();
    assert.match(ref, /^KAL-\d{2}-BF\d{3,}$/);
    await admin.goto(`${BASE}/admin/box-famille`);
    await admin.getByRole("link", { name: new RegExp(ref) }).click();
    await admin.getByText("3 ×").first().waitFor();
    await admin.getByLabel("Prix de la box (FCFA)").fill("9000");
    await admin.getByLabel("Statut").selectOption("quoted");
    await admin.getByRole("button", { name: "Enregistrer" }).click();
    await admin.getByText("Box famille mise à jour.").waitFor();
    await admin.reload();
    await admin.getByText("9 000 FCFA").first().waitFor();
    ok(`Box famille ${ref} : composition reçue dans l'administration, prix de 9 000 FCFA enregistré`);
  }

  // 8. Ambassadeur ----------------------------------------------------------------
  {
    await page.goto(`${BASE}/compte/ambassadeur`);
    await page.getByRole("button", { name: "Obtenir mon code" }).click();
    await page.getByText("Mon code personnel").waitFor();
    const code = (await page.locator("p.display.tabular").first().textContent())!.trim();
    assert.match(code, /^KALI[A-Z]{2,6}\d{0,2}$/);
    await shot(page, "11-espace-ambassadeur");
    ok(`Espace ambassadeur : code ${code} attribué, progression affichée`);
  }

  // 9. Duplication, photo, publication puis archivage ---------------------------
  {
    await admin.goto(`${BASE}/admin/produits`);
    await admin.getByRole("link", { name: "Gaufres" }).first().click();
    await admin.getByRole("button", { name: "Dupliquer en brouillon" }).click();
    await admin.getByRole("heading", { name: "Gaufres (copie)" }).waitFor();
    const slug = await admin.getByLabel("Adresse de la page").inputValue();
    assert.equal((await fetch(`${BASE}/gourmandises/${slug}`)).status, 404);
    await admin.getByLabel("Ajouter des photos").setInputFiles(path.join(process.cwd(), "public/photos/gaufre-chocolat.jpg"));
    await admin.getByRole("button", { name: "Téléverser" }).click();
    await admin.getByText("Photo ajoutée.").waitFor();
    const uploaded = await admin.locator('img[src*="media"], img[src*="%2Fmedia%2F"]').count();
    assert.ok(uploaded >= 1, "la photo téléversée doit s'afficher");
    await admin.getByRole("button", { name: "Publier" }).click();
    await admin.getByText("Produit publié").waitFor();
    assert.equal((await fetch(`${BASE}/gourmandises/${slug}`)).status, 200);
    await admin.getByRole("button", { name: "Archiver" }).click();
    await admin.getByText("Produit archivé").waitFor();
    assert.equal((await fetch(`${BASE}/gourmandises/${slug}`)).status, 404);
    ok("Duplication en brouillon, photo optimisée, publication puis archivage (page retirée)");
  }

  // 10. Pages légales, liens externes et identité du responsable --------------------
  {
    const text = async (route: string) => {
      const html = await (await fetch(`${BASE}${route}`)).text();
      return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
    };
    const terms = await text("/infos/conditions-de-vente");
    for (const part of ["Dalifort", "Yango", "45 %", "20 000", "500 FCFA par boîte", "paiement intégral", "payée ou confirmée", "Dernière mise à jour"]) {
      assert.ok(terms.toLowerCase().includes(part.toLowerCase()), `conditions de vente : « ${part} » manquant`);
    }
    assert.ok(!terms.includes("en cours de rédaction"), "le texte provisoire a disparu");

    const food = await text("/infos/informations-alimentaires");
    for (const part of ["gluten", "œufs", "lait", "soja", "arachides", "fruits à coque", "environnement partagé", "allergie sévère", "avant de commander"]) {
      assert.ok(food.toLowerCase().includes(part.toLowerCase()), `informations alimentaires : « ${part} » manquant`);
    }
    assert.ok(!food.includes("en cours de validation"));
    const foodHtml = await (await fetch(`${BASE}/infos/informations-alimentaires`)).text();
    assert.ok(/href="https:\/\/wa\.me\/\d+\?text=[^"]*Gaufres/.test(foodHtml), "bouton WhatsApp prérempli avec le produit");

    const privacy = await text("/infos/confidentialite");
    for (const part of ["2008-12", "Vercel", "Supabase", "Brevo", "Yango", "contact@kalimasn.com", "Dalifort", "30 jours", "Commission de Protection des Données Personnelles", "dix ans", "trois ans", "aucun cookie publicitaire"]) {
      assert.ok(privacy.toLowerCase().includes(part.toLowerCase()), `confidentialité : « ${part} » manquant`);
    }

    const notice = await text("/infos/mentions-legales");
    for (const part of ["Drifty", "Vercel", "Supabase", "Brevo", "kalimasn.com", "Dalifort", "Propriété intellectuelle", "services tiers", "boutique ouverte au public"]) {
      assert.ok(notice.toLowerCase().includes(part.toLowerCase()), `mentions légales : « ${part} » manquant`);
    }
    for (const invented of ["RCCM", "NINEA"]) assert.ok(!notice.includes(invented), `${invented} ne doit pas être affiché`);
    assert.ok(notice.includes("Responsable de publication KALIMA"), "sans identité saisie, seul « KALIMA » est affiché");

    // La propriétaire renseigne l'identité du responsable : elle apparaît, puis disparaît quand le champ est vidé.
    await admin.goto(`${BASE}/admin/parametres`);
    await admin.getByLabel("Nom civil du responsable").fill("Responsable Test");
    await admin.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await admin.getByText("Paramètres enregistrés.").waitFor();
    assert.ok((await text("/infos/mentions-legales")).includes("Responsable Test (KALIMA)"));
    assert.ok((await text("/infos/confidentialite")).includes("Responsable : Responsable Test"));
    await admin.getByLabel("Nom civil du responsable").fill("");
    await admin.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await admin.getByText("Paramètres enregistrés.").waitFor();
    assert.ok(!(await text("/infos/mentions-legales")).includes("Responsable Test"));
    await page.goto(`${BASE}/`);
    await page.getByRole("contentinfo").getByRole("link", { name: "Mentions légales" }).waitFor();
    ok("Pages légales complètes (conditions, allergènes, confidentialité, mentions) ; identité du responsable réservée à la propriétaire, rien d'inventé");
  }

  // 11. Liens externes : WhatsApp, Instagram, Snapchat, Google Maps -----------------
  {
    await admin.goto(`${BASE}/admin/parametres`);
    await admin.getByLabel("Lien WhatsApp professionnel").fill("javascript:alert(1)");
    await admin.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await admin.getByText("Le lien WhatsApp doit commencer par https://").waitFor();
    await admin.getByLabel("Lien WhatsApp professionnel").fill("");
    await admin.getByLabel("Numéro WhatsApp (avec indicatif)").fill("221709262207");
    await admin.getByLabel("Instagram", { exact: true }).fill("@kalimaaa_0");
    await admin.getByLabel("Snapchat", { exact: true }).fill("kalimaaa_00");
    await admin.getByLabel("Lien Google Maps du lieu de retrait").fill("https://maps.app.goo.gl/CbVN74ajfhPzbBQf6");
    await admin.getByRole("button", { name: "Enregistrer les paramètres" }).click();
    await admin.getByText("Paramètres enregistrés.").waitFor();
    const html = await (await fetch(`${BASE}/contact`)).text();
    for (const pattern of [/href="https:\/\/wa\.me\/221709262207/, /href="https:\/\/instagram\.com\/kalimaaa_0"/, /href="https:\/\/www\.snapchat\.com\/add\/kalimaaa_00"/, /href="https:\/\/maps\.app\.goo\.gl\/CbVN74ajfhPzbBQf6"/]) {
      assert.ok(pattern.test(html), `lien attendu absent de /contact : ${pattern}`);
    }
    assert.ok(!html.includes("javascript:"), "aucun lien javascript:");
    ok("Liens WhatsApp, Instagram, Snapchat et Google Maps corrects ; un lien javascript: est refusé");
  }

  // 11 bis. Commande sans compte : enregistrée en administration, puis WhatsApp ------------
  {
    const guestContext = await browser.newContext(mobile);
    const opened: string[] = [];
    await guestContext.route("https://wa.me/**", (route) => {
      opened.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "<p>WhatsApp</p>" });
    });
    const guest = await guestContext.newPage();
    watch(guest, "sans compte");
    await guest.goto(`${BASE}/gourmandises/mini-pancakes`);
    await guest.getByText("Boîte de 20").click();
    await guest.getByRole("button", { name: "Ajouter au panier" }).click();
    await guest.goto(`${BASE}/panier`);
    await guest.getByRole("link", { name: "Passer commande" }).click();
    await guest.getByLabel("Nom", { exact: true }).fill("Moussa Sans Compte");
    await guest.getByLabel("Numéro WhatsApp").fill("77 000 33 44");
    await guest.getByLabel(/Quartier ou zone/).fill("Médina");
    await guest.getByText("3 000 FCFA").first().waitFor();
    await shot(guest, "20-commande-sans-compte");
    const send = guest.getByRole("button", { name: "Commander sur WhatsApp" });
    await send.click();
    await guest.waitForTimeout(500);
    assert.equal(await guest.getByText("Plus qu'un message à envoyer").count(), 0, "les conditions restent obligatoires");
    await guest.getByLabel(/J'ai lu et j'accepte/).check();
    await send.click();
    await guest.waitForURL(/^https:\/\/wa\.me\//);
    // Retour de WhatsApp vers le site : la confirmation est toujours affichée.
    await guest.goBack();
    await guest.getByRole("heading", { name: "Plus qu'un message à envoyer" }).waitFor();
    await shot(guest, "21-commande-sans-compte-envoyee");
    assert.equal(opened.length, 1, "WhatsApp s'ouvre tout seul, une fois");
    const url = new URL(opened[0]);
    const text = (url.searchParams.get("text") ?? "").replace(/\s/g, " ");
    const guestRef = text.match(/KA-\d{2}-\d{4}/)![0];
    assert.match(url.pathname, /^\/\d{9,}$/);
    assert.ok(text.includes("Total : 3 000 FCFA") && text.includes("Médina") && text.includes("Moussa Sans Compte"), text);
    assert.equal(await guest.getByRole("link", { name: "Envoyer sur WhatsApp" }).getAttribute("href"), opened[0]);
    // Le numéro de commande seul ne donne accès à rien.
    assert.ok((await fetch(`${BASE}/compte/commandes/${guestRef}`, { redirect: "manual" })).status >= 300);
    assert.equal((await page.request.get(`${BASE}/compte/commandes/${guestRef}`)).status(), 404);
    await guest.goto(`${BASE}/panier`);
    await guest.getByText("Votre panier est vide").waitFor();
    ok("Commande sans compte : enregistrée, WhatsApp ouvert avec le récapitulatif, invisible pour les autres clients");

    await admin.goto(`${BASE}/admin/commandes`);
    await admin.getByRole("link", { name: new RegExp(guestRef) }).getByText("à régler sur WhatsApp").waitFor();
    await shot(admin, "22-admin-liste-sans-compte");
    await admin.getByRole("link", { name: new RegExp(guestRef) }).click();
    await admin.getByRole("heading", { name: guestRef }).waitFor();
    await admin.getByText("Aucun (commande sans compte)").waitFor();
    await shot(admin, "23-admin-commande-sans-compte");
    await admin.getByRole("checkbox").check();
    await admin.getByRole("button", { name: "Confirmer le paiement" }).click();
    await admin.getByText("Étape enregistrée.").waitFor();
    await admin.reload();
    for (const button of ["La confection commence", "Remise au livreur", "Livraison confirmée"]) {
      await admin.getByRole("button", { name: button }).click();
      await admin.getByText("Étape enregistrée.").waitFor();
      await admin.reload();
    }
    const team = new Set([staffEmail, managerEmail]);
    const guestMails = (await outbox()).filter((m) => m.subject.includes(guestRef) || m.text.includes(guestRef));
    assert.ok(guestMails.every((m) => team.has(m.to)), "aucun e-mail de suivi pour une commande sans compte");
    assert.deepEqual(guestMails.map((m) => m.to).sort(), [...team].sort(), "chaque membre de l'équipe est prévenu une fois");
    ok("Administration : la commande sans compte se confirme et se livre normalement, sans e-mail");
    await guestContext.close();
  }

  // 11 ter. Alertes de l'équipe : e-mails pour chaque type, notification sur l'appareil ---------
  {
    const subjects = (await outbox()).filter((m) => m.to === staffEmail).map((m) => m.subject);
    for (const expected of [`Nouvelle commande ${reference}`, `Paiement signalé ${reference}`, "Demande d'événement KAL-", "Box famille KAL-"]) {
      assert.equal(subjects.filter((s) => s.startsWith(expected)).length, 1, `alerte attendue une seule fois : ${expected}`);
    }
    ok("Alertes de l'équipe par e-mail : commande, paiement signalé, événement et box famille");

    // Le service de Google est simulé ; le script de notification, lui, est le vrai.
    const origin = new URL(BASE).origin;
    await staffContext.grantPermissions(["notifications"], { origin });
    const phone = await staffContext.newPage();
    watch(phone, "alertes");
    // En texte : compilé par tsx, le code ferait appel à une fonction absente du navigateur.
    await phone.addInitScript(`
      const endpoint = "https://fcm.googleapis.com/fcm/send/essai";
      const fake = { endpoint, options: {}, toJSON: () => ({ endpoint, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }), unsubscribe: async () => (localStorage.removeItem("push"), true) };
      PushManager.prototype.subscribe = async () => (localStorage.setItem("push", "1"), fake);
      PushManager.prototype.getSubscription = async () => (localStorage.getItem("push") ? fake : null);
      Notification.requestPermission = async () => "granted";
      Object.defineProperty(Notification, "permission", { get: () => "granted" });
    `);
    const cdp = await staffContext.newCDPSession(phone);
    const registrations: string[] = [];
    cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => registrations.push(...e.registrations.map((r) => r.registrationId)));
    await cdp.send("ServiceWorker.enable");
    await phone.goto(`${BASE}/admin/alertes`);
    assert.equal(await phone.locator('link[rel="manifest"]').getAttribute("href"), "/atelier.webmanifest");
    await phone.getByRole("button", { name: "Activer les notifications" }).click();
    await phone.getByText("Les notifications sont actives sur cet appareil.").waitFor({ timeout: 8000 }).catch(async () => {
      throw new Error(`activation impossible : ${await phone.locator("main").innerText()}`);
    });
    await shot(phone, "24-admin-alertes");
    await phone.reload();
    await phone.getByRole("button", { name: "Envoyer une notification de test" }).waitFor();
    await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId: registrations[0], data: JSON.stringify({ title: "Nouvelle commande KA-TEST", body: "7 000 FCFA", url: "/admin/commandes", tag: "t" }) });
    await phone.waitForFunction(async () => (await (await navigator.serviceWorker.ready).getNotifications()).some((n) => n.title === "Nouvelle commande KA-TEST" && n.body === "7 000 FCFA" && n.silent === false));
    await phone.getByRole("button", { name: "Désactiver sur cet appareil" }).click();
    await phone.getByRole("button", { name: "Activer les notifications" }).waitFor();
    await phone.close();
    ok("Alertes sur téléphone : activation, notification affichée, désactivation");
  }

  // 12. Allergènes par produit : administration, fiche, panier, page d'information -----
  {
    await admin.goto(`${BASE}/admin/produits`);
    await admin.getByRole("link", { name: "Gaufres" }).first().click();
    await admin.getByLabel(/Allergènes de ce produit/).fill("gluten, œufs, lait");
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    await page.goto(`${BASE}/gourmandises/gaufres`);
    await page.getByText("Pour ce produit : gluten, œufs, lait.").waitFor();
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await page.getByRole("status").getByText("Ajouté au panier").waitFor();
    await page.goto(`${BASE}/panier`);
    await page.getByText("Allergènes : gluten, œufs, lait").first().waitFor();
    await page.goto(`${BASE}/infos/informations-alimentaires`);
    await page.getByText("Allergènes renseignés : gluten, œufs, lait.").waitFor();
    await admin.getByLabel(/Allergènes de ce produit/).fill("");
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    ok("Allergènes d'un produit : saisis en administration, affichés sur la fiche, dans le panier et sur la page d'information");
  }

  // 12 bis. Rupture manuelle : bloque la commande sans toucher au stock suivi --------------
  {
    await admin.goto(`${BASE}/admin/produits`);
    await admin.getByRole("link", { name: "Gaufres" }).first().click();
    await admin.getByLabel("En rupture de stock").check();
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    await page.goto(`${BASE}/gourmandises/gaufres`);
    await page.getByText(/rupture de stock/i).first().waitFor();
    assert.ok(await page.getByRole("button", { name: "Ajouter au panier" }).isDisabled(), "ajout au panier bloqué en rupture manuelle");
    await admin.getByLabel("En rupture de stock").uncheck();
    await admin.getByRole("button", { name: "Enregistrer les informations" }).click();
    await admin.getByText("Produit enregistré.").waitFor();
    await page.goto(`${BASE}/gourmandises/gaufres`);
    assert.ok(await page.getByRole("button", { name: "Ajouter au panier" }).isEnabled(), "le produit redevient commandable");
    ok("Rupture manuelle : commande bloquée, puis rétablie ; le stock vide reste « non suivi »");
  }

  // 12 ter. Sécurité : essais de codes limités, scripts injectés bloqués, accès protégés --------
  {
    const attacker = await browser.newContext(mobile);
    const probe = await attacker.newPage();
    await probe.goto(`${BASE}/connexion`);
    await probe.getByLabel("Adresse e-mail").fill(`victime.${stamp}@kalima.test`);
    await probe.getByRole("button", { name: "Recevoir mon code" }).click();
    const input = probe.getByLabel("Entrez le code reçu");
    await input.waitFor();
    let limited = false;
    for (let i = 1; i <= 14 && !limited; i++) {
      await input.fill(String(100000 + i));
      await probe.waitForTimeout(600);
      limited = (await probe.getByRole("alert").first().innerText().catch(() => "")).includes("Patientez un peu avant de réessayer");
    }
    assert.ok(limited, "les essais de codes doivent être limités");

    // Un script injecté dans la page (attribut, lien javascript:) ne s'exécute pas : politique à code unique.
    await probe.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const executed = await probe.evaluate(async () => {
      (window as unknown as { __pwned: boolean }).__pwned = false;
      const box = document.createElement("div");
      box.innerHTML = '<img src="x" onerror="window.__pwned=true"><a id="evil" href="javascript:window.__pwned=true">x</a>';
      document.body.appendChild(box);
      (document.getElementById("evil") as HTMLAnchorElement).click();
      await new Promise((r) => setTimeout(r, 600));
      return (window as unknown as { __pwned: boolean }).__pwned;
    });
    assert.equal(executed, false, "un script injecté ne doit pas s'exécuter");
    await attacker.close();

    const csp = (await fetch(`${BASE}/`)).headers.get("content-security-policy") ?? "";
    assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    assert.ok(!csp.includes("unsafe-inline") || !/script-src[^;]*unsafe-inline/.test(csp), "pas de 'unsafe-inline' pour les scripts");
    for (const route of ["/admin", "/compte"]) {
      const response = await fetch(`${BASE}${route}`, { redirect: "manual" });
      assert.ok([301, 302, 303, 307, 308].includes(response.status), `${route} sans session doit rediriger`);
    }
    assert.equal((await fetch(`${BASE}/api/cron`)).status, 401);
    ok("Sécurité : essais de codes limités, scripts injectés bloqués, administration, compte et tâche planifiée protégés");
  }

  // 13. Aucune erreur de console ni de page sur les parcours essentiels ---------------
  {
    assert.deepEqual(consoleErrors, [], `erreurs de console : ${consoleErrors.join(" | ")}`);
    ok("Aucune erreur de console ni de page sur les parcours client et équipe");
  }

  await clientContext.close();
  await staffContext.close();
} finally {
  await browser.close();
}

console.log(`\n${results.length} vérifications réussies.`);
