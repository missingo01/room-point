export function authorizationWorkspace(environment = process.env) {
  const workspace = environment.ROOM_POINT_AUTH_TEST_WORKSPACE;
  if (environment.ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED === "true" && !workspace) {
    throw new Error("Full authorization acceptance requires a disposable backend workspace; tests must not be skipped.");
  }
  return workspace;
}
