import type { Metadata } from "next";
import { Inter, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./kit.css";
import "./globals.css";
import "./flashpoint.css";

// Same families as flashpoint.ai: Newsreader for headlines, Inter for text, Plus Jakarta Sans for buttons.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-newsreader", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: "Spike Explainer: charts show the what, people tell you why",
  description: "Watch Hacker News, news coverage, Wikipedia and your own GitHub stars for spikes, then ask real people why through the Flashpoint MCP.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${newsreader.variable} ${jakarta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
