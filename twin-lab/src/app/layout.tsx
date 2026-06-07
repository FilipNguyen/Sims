import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Nav } from "@/components/nav";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Retention Lab — simulate users, test notifications, win retention",
  description: "Simulate your real users as agents with full identities and daily routines, then A/B-test dynamic notifications for retention before touching a real user.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="bg-atmos" />
        <Nav />
        {children}
      </body>
    </html>
  );
}
