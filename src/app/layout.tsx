import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuBrief AI — Document- & Intake-Assistent met Bronvermelding",
  description:
    "Upload briefings, offertes en klantdossiers en stel vragen met klikbare bronvermelding.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
