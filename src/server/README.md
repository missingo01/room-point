# Server application layer

Server-only services, repositories, auth context and telemetry. Keep provider secrets here; never import server-only modules into client components. Dependency direction: adapter/UI → service → repository/approved DB function → storage.