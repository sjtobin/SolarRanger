import { ReactNode } from "react";

// Since we have a root \`page.tsx\` and \`not-found.tsx\`, a layout file
// is required by Next.js to prevent it from auto-generating a conflicting
// <html><body> wrapper that breaks the [locale]/layout.tsx hydration.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
