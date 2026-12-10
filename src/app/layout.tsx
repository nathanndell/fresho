import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Fresho — use it before you lose it", template: "%s · Fresho" },
  description:
    "Fresho helps small food businesses track ingredient expiry dates: scan a barcode, confirm the date, and see what to use today.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-64.png", sizes: "64x64", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Fresho — use it before you lose it",
    description:
      "Scan ingredients, confirm the expiry date, and see what to use today. Expiry tracking for small food businesses.",
    images: [{ url: "/brand/fresho-og.png", width: 1200, height: 630, alt: "Fresho logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fresho — use it before you lose it",
    images: ["/brand/fresho-og.png"],
  },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Fresho" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#17161C",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("fresho-theme");document.documentElement.dataset.theme=t==="light"||t==="dark"?t:"dark"}catch(e){document.documentElement.dataset.theme="dark"}`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=DM+Sans:wght@400;500;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
