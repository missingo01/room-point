# GitHub Actions workflows

- ci.yml validates the standard Next.js application with lint, type-check and production build. This is the default configuration for future Vercel deployment.
- deploy-pages.yml creates a separate static export with GITHUB_PAGES=true and publishes it to GitHub Pages under /room-point.

The GitHub Pages-specific static export and base path are enabled only in the Pages workflow. They are not enabled in the normal Next.js/Vercel build.
