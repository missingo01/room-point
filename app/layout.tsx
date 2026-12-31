import type { ReactNode } from "react";
import "./globals.css";
import SiteConfigPreview from "./site-config-preview";
import { AccountSessionProvider } from "../src/features/auth/session-provider";

export const metadata = {
  title: "Roommx",
  description: "Student-focused rental discovery prototype.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body><AccountSessionProvider><SiteConfigPreview />{children}</AccountSessionProvider></body>
    </html>
  );
}
