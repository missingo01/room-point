export type Snapshot = {
  title: string; description: string; kind: "residential" | "shop"; category: "pg" | "private_room" | "whole_apartment" | "shop";
  city_id: string; locality_id: string; monthly_rent: number; security_deposit: number; occupancy: string | null;
  bedrooms: string | null; meals: string | null; furnishing: string | null; amenities: string[]; house_rules: string[];
  availability: "available_now" | "available_from" | "unavailable"; available_from: string | null;
  shop_category: string | null; business_hours: string | null; authorization_attested: boolean;
};
export type Revision = { id: string; listing_id: string; payload: Snapshot | null; schema_version: 0 | 1; status: string; version: number;
  revision_number: number; review_reason: string | null; created_at: string; submitted_at: string | null };
export type Photo = { id: string; revision_id: string | null; sort_order: number; processing_state: string; moderation_state: string };
export type OwnerListing = { id: string; slug: string; title: string; kind: string; category: string; status: string; version: number;
  published_revision_id: string | null; created_at: string; updated_at: string; revisions?: Revision[]; photos?: Photo[] };
export type Thread = { id: string; listing_id: string; message: string | null; state: string; version: number;
  created_at: string; closed_at: string | null; enquiry_replies: {id: string; message: string | null; created_at: string}[] };
export type Report = { id: string; listing_id: string; category: string; explanation: string | null; status: string; version: number;
  resolution_reason: string | null; created_at: string; resolved_at: string | null; escalated_at: string | null; escalation_reason: string | null };
export const reportCategories = ["misleading_description", "incorrect_rent_or_deposit", "incorrect_availability", "misleading_photographs",
  "unsafe_or_discriminatory_rules", "duplicate_listing", "other_concern"] as const;
const record = (v: unknown): Record<string, unknown> => { if (!v || typeof v !== "object" || Array.isArray(v)) throw Error("Invalid response"); return v as Record<string, unknown>; };
export const records = (v: unknown): Record<string, unknown>[] => { if (!Array.isArray(v) || v.length > 500) throw Error("Invalid response"); return v.map(record); };
const id = (v: unknown): string => { if (typeof v !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) throw Error("Invalid record"); return v; };
const text = (v: unknown): string => { if (typeof v !== "string") throw Error("Invalid record"); return v; };
const version = (v: unknown): number => { if (!Number.isSafeInteger(v) || Number(v) < 1) throw Error("Invalid version"); return Number(v); };
export function readSnapshot(value: unknown): Snapshot {
  const v=record(value),category=text(v.category),kind=text(v.kind);
  if(!["pg","private_room","whole_apartment","shop"].includes(category)||kind!==(category==="shop"?"shop":"residential")
    || typeof v.title!=="string"||v.title.trim().length<5||v.title.length>120||typeof v.description!=="string"||v.description.trim().length<20||v.description.length>3000
    || !Number.isSafeInteger(v.monthly_rent)||Number(v.monthly_rent)<1||Number(v.monthly_rent)>10000000
    || !Number.isSafeInteger(v.security_deposit)||Number(v.security_deposit)<0||Number(v.security_deposit)>10000000
    || v.authorization_attested!==true||!["available_now","available_from","unavailable"].includes(String(v.availability)))throw Error("Invalid listing snapshot");
  const optional=(key:string,max=120)=>{if(v[key]===null||v[key]===undefined)return null;const s=text(v[key]);if(s.length>max)throw Error("Invalid listing field");return s;};
  const strings=(key:string)=>{if(!Array.isArray(v[key])||v[key].length>30||v[key].some(s=>typeof s!=="string"||!s.trim()||s.length>120))throw Error("Invalid listing field");return [...v[key]] as string[];};
  return {title:v.title,description:v.description,category:category as Snapshot["category"],kind:kind as Snapshot["kind"],city_id:id(v.city_id),locality_id:id(v.locality_id),
    monthly_rent:Number(v.monthly_rent),security_deposit:Number(v.security_deposit),occupancy:optional("occupancy"),bedrooms:optional("bedrooms"),meals:optional("meals"),furnishing:optional("furnishing"),
    amenities:strings("amenities"),house_rules:strings("house_rules"),availability:v.availability as Snapshot["availability"],available_from:optional("available_from"),
    shop_category:optional("shop_category"),business_hours:optional("business_hours",500),authorization_attested:true};
}
export function readOwnerListing(value: unknown): OwnerListing {
  const v = record(value);
  const row: OwnerListing = { id: id(v.id), slug: text(v.slug), title: text(v.title), kind: text(v.kind), category: text(v.category),
    status: text(v.status), version: version(v.version), published_revision_id: v.published_revision_id === null ? null : id(v.published_revision_id),
    created_at: text(v.created_at), updated_at: text(v.updated_at) };
  if (v.revisions !== undefined) row.revisions = records(v.revisions).map(r => ({ id: id(r.id), listing_id: id(r.listing_id), payload: r.schema_version===0 ? null : readSnapshot(r.payload),schema_version:r.schema_version===0?0:1,
    status: text(r.status), version: version(r.version), revision_number: version(r.revision_number), review_reason: r.review_reason === null ? null : text(r.review_reason),
    created_at: text(r.created_at), submitted_at: r.submitted_at === null ? null : text(r.submitted_at) }));
  if (v.photos !== undefined) row.photos = records(v.photos).map(p => ({ id: id(p.id), revision_id: p.revision_id===null?null:id(p.revision_id), sort_order: Number(p.sort_order), processing_state: text(p.processing_state), moderation_state: text(p.moderation_state) }));
  return row;
}
export const readOwnerListings = (value: unknown) => records(value).map(readOwnerListing);
export function readThread(value: unknown): Thread {
  const v = record(value);
  const replies = v.enquiry_replies === null ? [] : Array.isArray(v.enquiry_replies) ? records(v.enquiry_replies) : [record(v.enquiry_replies)];
  if (replies.length > 1) throw Error("Invalid reply history");
  return { id: id(v.id), listing_id: id(v.listing_id), message: v.message === null ? null : text(v.message), state: text(v.state), version: version(v.version),
    created_at: text(v.created_at), closed_at: v.closed_at === null ? null : text(v.closed_at), enquiry_replies: replies.map(r => ({id:id(r.id),message:r.message===null?null:text(r.message),created_at:text(r.created_at)})) };
}
export const readThreads = (value: unknown) => records(value).map(readThread);
export function readReports(value: unknown): Report[] { return records(value).map(v => ({ id:id(v.id), listing_id:id(v.listing_id),category:text(v.category),explanation:v.explanation===null?null:text(v.explanation),
  status:text(v.status),version:version(v.version),resolution_reason:v.resolution_reason===null?null:text(v.resolution_reason),created_at:text(v.created_at),resolved_at:v.resolved_at===null?null:text(v.resolved_at),
  escalated_at:v.escalated_at==null?null:text(v.escalated_at),escalation_reason:v.escalation_reason==null?null:text(v.escalation_reason) })); }
