import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Room Point",
  description: "Student-focused rental discovery prototype.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
