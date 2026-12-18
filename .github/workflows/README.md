# GitHub Actions workflows

The repository CI workflow validates the Next.js application. Vercel is the web deployment platform and should be connected directly to the GitHub repository.

- `ci.yml`: Node.js 24 / npm 11.6.0 install, lint, type-check and production build on pull requests and pushes to `main`.
- Future `deploy-preview.yml`: only after trusted CI, isolated preview configuration, and hosted smoke tests are implemented.
- Future `release.yml`: only after protected environments, migration controls, smoke tests and rollback procedures are implemented.

GitHub Actions must not deploy the website to GitHub Pages. Do not add database migrations, Supabase secrets, or production release jobs until the corresponding blueprint gates and environment protections are in place.
