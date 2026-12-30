"use client";
import { useEffect } from "react";
import { backendMode } from "../src/lib/backend/config";

export default function SiteConfigPreview() {
  useEffect(() => {
    if (backendMode !== "mock") return;
    const apply = () => {
      try {
        const raw = localStorage.getItem("roommx-admin-config-v1");
        if (!raw) return;
        const config = JSON.parse(raw) as {
          siteName?: string;
          tagline?: string;
          logoUrl?: string;
          accent?: string;
        };
        const name = config.siteName?.trim() || "Roommx";
        document.title = name + " · Rental discovery";
        if (config.accent) {
          document.documentElement.style.setProperty("--brand-accent", config.accent);
        }

        document.querySelectorAll<HTMLElement>("[data-site-name]").forEach((node) => {
          node.textContent = name;
        });

        document.querySelectorAll<HTMLElement>("[data-site-logo]").forEach((node) => {
          if (config.logoUrl?.startsWith("https://")) {
            const img = document.createElement("img");
            img.src = config.logoUrl;
            img.alt = name + " logo";
            img.style.maxWidth = "42px";
            img.style.maxHeight = "36px";
            img.style.objectFit = "contain";
            node.replaceChildren(img);
            node.style.display = "";
          } else {
            // The website name is the complete wordmark unless an actual logo is supplied.
            node.replaceChildren();
            node.style.display = "none";
          }
        });

        document.querySelectorAll<HTMLElement>("[data-site-tagline]").forEach((node) => {
          node.textContent = config.tagline || "Find your place. Make it yours.";
        });
      } catch {
        // Ignore malformed browser-local preview settings.
      }
    };

    apply();
    window.addEventListener("roommx-config-updated", apply);
    return () => window.removeEventListener("roommx-config-updated", apply);
  }, []);

  return null;
}
