import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { AppToast } from "@/components/AppToast";
import { BottomNavigation } from "@/components/BottomNavigation";
import { RegisterPushSW } from "@/components/RegisterPushSW";
import { RouteMotion } from "@/components/RouteMotion";
import { getConfiguracion } from "@/lib/configuracion";
import { isValidSessionToken, SESSION_COOKIE } from "@/lib/session";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { negocioNombre } = await getConfiguracion();

  return {
    title: negocioNombre,
    description: `Ventas, pedidos y cobros para ${negocioNombre}`,
    applicationName: negocioNombre,
    manifest: "/manifest.webmanifest",
    icons: {
      apple: "/apple-touch-icon.png",
      icon: [
        { url: "/app-icon.svg", type: "image/svg+xml" },
        { url: "/app-icon-192.png", sizes: "192x192", type: "image/png" }
      ],
      shortcut: "/app-icon.svg"
    },
    appleWebApp: {
      capable: true,
      title: negocioNombre
    }
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#101827" }
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const [cookieStore, config] = await Promise.all([cookies(), getConfiguracion()]);
  const hasSession = await isValidSessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  const tema = ["system", "light", "dark"].includes(config.tema) ? config.tema : "system";

  return (
    <html lang="es" data-theme={tema} suppressHydrationWarning>
      <body>
        <RouteMotion>{children}</RouteMotion>
        <Suspense fallback={null}>
          <AppToast />
        </Suspense>
        <RegisterPushSW />
        {hasSession ? <BottomNavigation /> : null}
      </body>
    </html>
  );
}
