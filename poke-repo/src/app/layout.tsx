import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lyra Quest — Les Terres d'Éclat",
  description: "Un jeu d'aventure 3D de capture et de combat de créatures, rendu cel-shading en temps réel dans votre navigateur.",
};

export const viewport: Viewport = {
  themeColor: "#0b1030",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
