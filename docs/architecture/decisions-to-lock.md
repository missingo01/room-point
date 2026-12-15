# Decisions to lock before implementation

The blueprint requires these decisions before feature work:

1. Select one demo campus/locality and the synthetic fixture set.
2. Select the authentication method for each environment.
3. Choose approved demo hosting and estimate media/provider quotas.
4. Name the moderator accountable for final preview sign-off.

Additional kickoff conventions to record:

- Pin the supported Node LTS release.
- Select one package manager and commit its lockfile.
- Pin dependency versions and use the same runtime in local development, CI and Vercel.
- Confirm provider capabilities/limits before depending on them.

Do not invent these decisions in code. Record the selected values here before implementation begins.