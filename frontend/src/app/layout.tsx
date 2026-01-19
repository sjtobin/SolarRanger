import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "SolarScout - Renewable Energy Site Assessment",
  description:
    "Analyze solar and wind potential with advanced 3D mapping technology for renewable energy site assessment in Germany.",
  icons: {
    icon: "/leaf-logo.svg?v=2",
    shortcut: "/leaf-logo.svg?v=2",
    apple: "/leaf-logo.svg?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} font-sans antialiased bg-background-dark text-white min-h-screen`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
