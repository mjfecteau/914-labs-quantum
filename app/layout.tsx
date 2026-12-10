import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "914 Labs Quantum — Understand, assess, prepare",
  description: "Post-quantum cryptography explained. Discover cryptographic dependencies, build a C-BOM, evaluate readiness and track remediation. Developed by 914 Labs.",
  metadataBase: new URL('https://914labsquantum.com'),
  openGraph: {title:'914 Labs Quantum',description:'Understand the risk. Prepare with evidence.',url:'https://914labsquantum.com',type:'website'},
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
