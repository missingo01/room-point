import { getSupabaseBrowserClient } from "./client";

export async function signInWithPassword(email: string, password: string) {
  return getSupabaseBrowserClient().auth.signInWithPassword({ email, password });
}

export async function signUpWithPassword(email: string, password: string, fullName: string, role: "student" | "owner") {
  const redirectTo = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/auth/callback`;
  return getSupabaseBrowserClient().auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { full_name: fullName, role } } });
}

export async function sendPasswordReset(email: string) {
  const redirectTo = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/reset-password`;
  return getSupabaseBrowserClient().auth.resetPasswordForEmail(email, { redirectTo });
}

export async function updatePassword(password: string) {
  return getSupabaseBrowserClient().auth.updateUser({ password });
}

export async function signInWithGoogle() {
  const redirectTo = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/auth/callback`;
  return getSupabaseBrowserClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
}

