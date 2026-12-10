import type { MetadataRoute } from "next";
import { getConfiguracion } from "@/lib/configuracion";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { negocioNombre } = await getConfiguracion();

  return {
    name: negocioNombre,
    short_name: negocioNombre,
    description: `Ventas, pedidos y cobros para ${negocioNombre}`,
    start_url: "/",
    display: "standalone",
    background_color: "#f2f5fb",
    theme_color: "#f2f5fb",
    icons: [
      {
        src: "/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable"
      },
      {
        src: "/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      }
    ]
  };
}
