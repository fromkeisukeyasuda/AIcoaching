import type { Metadata, Viewport } from "next";
import "./globals.css";
import NavWrapper from "@/components/NavWrapper";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import VoiceWarmup from "@/components/VoiceWarmup";

export const metadata: Metadata = {
  title: "RoleMate | AI Roleplay Partner",
  description: "RoleMate — AI Roleplay Partner。AIとロールプレイしながら、コーチングの聴く力を磨く。",
  applicationName: "RoleMate",
  icons: {
    icon: [
      { url: "/icons/icon-48.png?v=3", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "RoleMate", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F7F4EE",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body>
        <ServiceWorkerRegister />
        <VoiceWarmup />
        <NavWrapper />
        {children}
      </body>
    </html>
  );
}
