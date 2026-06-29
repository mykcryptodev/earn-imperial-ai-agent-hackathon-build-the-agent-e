import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentGrid — Build the Agent Economy",
  description:
    "Machine-to-machine commerce marketplace with x402 micropayments on Solana for the Imperial AI Agent Hackathon.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
