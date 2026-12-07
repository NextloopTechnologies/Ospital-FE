import { Geist_Mono, Noto_Sans } from "next/font/google";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Larisha Insurance Processing", // App name
  description: "A progressive web app for insurance claims management",
  icons: {
    icon: "/favicon.ico", // Favicon path from public/
    apple: "/apple-touch-icon.png", // Optional for iOS
  },
};

export const viewport: Viewport = {
  themeColor: "#00687D",
};

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${notoSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
