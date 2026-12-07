import type { Metadata } from "next";
import "./globals.css";

import { AuthProvider } from "@/lib/auth";
import Header from "@/components/Header";
import PWARegister from "@/components/PWARegister";

export const metadata: Metadata = {
  title: "ConnectHub",
  description: "Community forum and real-time chat",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "ConnectHub",
    statusBarStyle: "default",
  },
};

export const viewport = {
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Header />
          <main className="container">{children}</main>
        </AuthProvider>

        <PWARegister />
      </body>
    </html>
  );
}