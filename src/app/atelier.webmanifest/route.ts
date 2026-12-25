// Application « Atelier » de l'équipe : installée depuis l'administration, elle s'ouvre directement dessus.
// (Sur iPhone, les notifications n'existent que pour un site ajouté à l'écran d'accueil.)
export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      id: "/admin",
      name: "KALIMA · L'atelier",
      short_name: "Atelier",
      start_url: "/admin",
      scope: "/",
      display: "standalone",
      lang: "fr",
      background_color: "#f8f8ff",
      theme_color: "#0e1236",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
