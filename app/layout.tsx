import type { ReactNode } from "react";
import "./globals.css";
import SiteConfigPreview from "./site-config-preview";

export const metadata = {
  title: "Roommx",
  description: "Student-focused rental discovery prototype.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body><SiteConfigPreview />{children}</body>
    </html>
  );
}
