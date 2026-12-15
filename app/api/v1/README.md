# Versioned API

JSON endpoints live under `/api/v1`. Mutations require schema validation, authorization, CSRF/origin protection where applicable, request limits and safe error envelopes. Never mutate state through GET.