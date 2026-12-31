import { apiFetch } from "./api";
import { getSupabaseBrowserClient } from "./client";
import { supabasePublishableKey, supabaseUrl } from "./config";

export type UploadTicket = { id: string; status: string; listing_version: number; revision_version: number;
  upload?: { bucket: string; path: string; url: string }; expires_at?: string };
export type UploadAttempt = { key: string; ticket?: UploadTicket; uploaded?: boolean };

function readTicket(value: unknown): UploadTicket {
  if (!value || typeof value !== "object") throw Error("Invalid upload response");
  const v = value as UploadTicket;
  if (!/^[0-9a-f-]{36}$/i.test(v.id) || typeof v.status !== "string" || !Number.isSafeInteger(v.listing_version)
    || !Number.isSafeInteger(v.revision_version)) throw Error("Invalid upload response");
  return v;
}
export function validatePhoto(file: File) {
  const extensions: Record<string, string[]> = { "image/jpeg": ["jpg", "jpeg"], "image/png": ["png"], "image/webp": ["webp"] };
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  if (!extensions[file.type]?.includes(extension) || file.size < 1 || file.size > 5242880) {
    throw Error("Choose a JPEG, PNG or WebP image no larger than 5 MiB. SVG and animated images are not accepted.");
  }
  return extension === "jpeg" ? "jpg" : extension;
}
/** The only direct browser storage write. Capability URL is origin/path checked. */
async function sendBytes(ticket: UploadTicket, file: File, progress: (percent: number) => void, signal: AbortSignal) {
  const target = new URL(ticket.upload?.url || ""), project = new URL(supabaseUrl);
  if (target.origin !== project.origin || target.search || target.hash || target.username || target.password
    || !target.pathname.startsWith("/storage/v1/object/listing-media-quarantine/") || ticket.upload?.bucket !== "listing-media-quarantine") {
    throw Error("The upload destination is invalid.");
  }
  const { data } = await getSupabaseBrowserClient().auth.getSession();
  if (!data.session) throw Error("Sign in again before uploading.");
  const token = data.session.access_token;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const finish = (error?: Error) => { signal.removeEventListener("abort", abort); if (error) reject(error); else resolve(); };
    signal.throwIfAborted(); signal.addEventListener("abort", abort, {once:true});
    xhr.open("POST", target.href); xhr.timeout = 60000; xhr.withCredentials = false;
    xhr.setRequestHeader("Authorization", `Bearer ${token}`); xhr.setRequestHeader("apikey", supabasePublishableKey);
    xhr.setRequestHeader("Content-Type", file.type); xhr.setRequestHeader("Cache-Control", "no-store"); xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress(Math.floor(event.loaded / event.total * 100)); };
    xhr.onerror = () => finish(Error("Image upload failed. Retry using the same upload ticket."));
    xhr.ontimeout = () => finish(Error("Image upload timed out. Retry to confirm the stored file."));
    xhr.onabort = () => finish(new DOMException("Upload cancelled", "AbortError"));
    xhr.onload = () => {
      // A repeated immutable ticket can encounter the previously uploaded object.
      // Finalization validates its actual bytes before any photo becomes usable.
      if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 409) finish();
      else finish(Error("Storage did not accept this upload. Check its state before retrying."));
    };
    xhr.send(file);
  });
}
export async function uploadPhoto(input: { revision: string; listingVersion: number; revisionVersion: number; slot: number;
  file: File; attempt: UploadAttempt; signal: AbortSignal; progress: (percent: number) => void }) {
  const extension = validatePhoto(input.file);
  if (!input.attempt.ticket) input.attempt.ticket = await apiFetch(`/v1/owner/revisions/${input.revision}/media-uploads`, {
    method:"POST",signal:input.signal,headers:{"idempotency-key":input.attempt.key},body:JSON.stringify({listing_version:input.listingVersion,
      revision_version:input.revisionVersion,mime_type:input.file.type,extension,byte_size:input.file.size,sort_order:input.slot}) },readTicket);
  const ticket = input.attempt.ticket;
  if (ticket.status === "ready") return ticket;
  if (!input.attempt.uploaded) { await sendBytes(ticket,input.file,input.progress,input.signal); input.attempt.uploaded = true; }
  try {
    return await apiFetch(`/v1/owner/media-uploads/${ticket.id}/finalize`,{method:"POST",signal:input.signal,
      body:JSON.stringify({listing_version:ticket.listing_version,revision_version:ticket.revision_version})},readTicket);
  } catch (error) {
    input.signal.throwIfAborted();
    // A finalize timeout is uncertain. Read authoritative status rather than reupload.
    const state = await apiFetch(`/v1/owner/media-uploads/${ticket.id}`,{signal:input.signal},readTicket);
    if (state.status === "ready") return state;
    throw error;
  }
}
