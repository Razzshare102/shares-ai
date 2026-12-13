import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shares AI — Crypto Market Agent",
  description:
    "Shares AI answers crypto market questions with live CoinGecko data on Solana. Grounded answers, no predictions, no financial advice. Built for the CoinGecko x Superteam Long Tail hackathon (AI Agents track).",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
