import type { Metadata, Viewport } from "next";
import "./globals.css";
import { siteConfig } from "@/config/site.config";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { StepUpProvider } from "@/lib/auth/StepUpContext";
import { ToastProvider } from "@/lib/toast/ToastContext";
import { WelcomeIdleScreen } from "@/components/layout/WelcomeIdleScreen";
import { ServiceWorkerRegistration } from "@/components/layout/ServiceWorkerRegistration";

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  appleWebApp: {
    // iOS/iPadOS have no manifest.json install prompt - this is what "Add to Home Screen"
    // relies on there instead. Harmless to include even though PC1/PC2 are the documented
    // target devices (see docs/DEPLOIEMENT.md).
    capable: true,
    statusBarStyle: "black-translucent",
    title: siteConfig.shortName,
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0b0f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=New+Rocker&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased">
        <ServiceWorkerRegistration />
        <ToastProvider>
          <AuthProvider>
            <StepUpProvider>{children}</StepUpProvider>
            <WelcomeIdleScreen />
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
