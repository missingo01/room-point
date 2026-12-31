"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { ModerationQueueItem } from "../../shared/contracts/moderation";
import { apiFetch, readOwnerListing, readReports, records, type Report } from "../../lib/backend/workspace";
import ListingImage from "../media/listing-image";
import { ApiFailure, styles, useCommand, usePrivateResource, Workspace } from "./shell";

const readQueue=(v:unknown)=>records(v).map(r=>{
  if(typeof r.listing_id!=="string"||typeof r.revision_id!=="string"||typeof r.title!=="string"||!Number.isSafeInteger(r.listing_version))throw Error("Invalid queue");
  return r as unknown as ModerationQueueItem;
});
export function ApiModerationQueue(){return <Workspace role="staff" title="Listing review queue"><Queue/></Workspace>;}
function Queue(){const [cursor,setCursor]=useState<string|null>(null),resource=usePrivateResource(`/v1/moderation/listings?limit=20${cursor?`&cursor=${encodeURIComponent(cursor)}`:""}`,readQueue);
  return <><button onClick={resource.reload}>Refresh queue</button>{resource.loading&&<p role="status">Loading submissions…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {resource.data?.length===0&&<p className={styles.panel}>No submissions are waiting for review.</p>}{resource.data?.map(row=><article className={styles.panel} key={row.revision_id}><span className={styles.badge}>{row.listing_status}</span><h2>{row.title}</h2>
      <p>{row.category.replaceAll("_"," ")} · {row.locality}, {row.city} · ₹{row.rent}/month</p><p>Photos: {row.photo_processing.status} · Submitted {new Date(row.submitted_at).toLocaleString()}</p>
      <Link href={`/moderation/listings/review?id=${row.listing_id}`}>Review revision</Link></article>)}
    <div className={styles.actions}><button disabled={!cursor||resource.loading} onClick={()=>setCursor(null)}>First page</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setCursor(String(resource.meta?.next_cursor))}>Next page</button></div></>;
}
export function ApiListingReview({id}:{id:string}){return <Workspace role="staff" title="Listing review"><Review id={id}/></Workspace>;}
function Review({id}:{id:string}){
  const resource=usePrivateResource(`/v1/moderation/listings/${encodeURIComponent(id)}`,readOwnerListing),command=useCommand(),[reason,setReason]=useState("");
  const listing=resource.data,revision=listing?.revisions?.find(r=>r.schema_version===1&&r.status==="pending_review")||listing?.revisions?.find(r=>r.schema_version===1)||listing?.revisions?.[0];
  if(listing&&revision&&!revision.payload)return <section className={styles.panel}><h2>Legacy revision requires a new owner draft</h2><p>This historical record has no reviewed canonical snapshot. It cannot be promoted into a publication.</p><Link href="/moderation/listings">Back to queue</Link></section>;
  async function decide(action:string){if(!listing||!revision||command.busy)return;if(!window.confirm(`Confirm ${action.replaceAll("_"," ")} for this exact listing revision?`))return;
    await command.run(()=>apiFetch(`/v1/moderation/listings/${listing.id}/decisions`,{method:"POST",body:JSON.stringify({action,expected_state:listing.status,revision_id:revision.id,
      listing_version:listing.version,revision_version:revision.version,...(reason.trim()?{reason:reason.trim()}:{})})}),"Decision confirmed and recorded in audit history.",resource.reload);
  }
  return <>{resource.loading&&<p role="status">Loading private review…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {listing&&revision&&revision.payload&&<section className={styles.panel}><span className={styles.badge}>{listing.status} · revision {revision.revision_number} ({revision.status})</span>
      <h2>{revision.payload.title}</h2><p className={styles.message}>{revision.payload.description}</p><p>Rent ₹{revision.payload.monthly_rent} · Deposit ₹{revision.payload.security_deposit}</p>
      <dl>{Object.entries(revision.payload).filter(([k])=>!["title","description","city_id","locality_id"].includes(k)).map(([key,value])=><div className={styles.row} key={key}><dt>{key.replaceAll("_"," ")}</dt><dd>{Array.isArray(value)?value.join(", "):String(value??"Not specified")}</dd></div>)}</dl>
      <div className={styles.photos}>{listing.photos?.filter(p=>p.revision_id===revision.id&&p.processing_state==="ready").map(photo=><ListingImage key={photo.id} mediaId={photo.id} alt="Validated private review photograph" width={240} height={180}/>)}</div>
      {revision.review_reason&&<p>Previous reason: {revision.review_reason}</p>}<label className={styles.form}>Decision reason<textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Required for rejection, hide, or reopening"/></label>
      <div className={styles.actions}>{revision.status==="pending_review"&&<><button disabled={command.busy} onClick={()=>void decide("approve")}>Approve and publish</button><button disabled={command.busy||!reason.trim()} onClick={()=>void decide("reject")}>Reject revision</button></>}
        {["published","paused","unavailable","pending_review"].includes(listing.status)&&<button disabled={command.busy||!reason.trim()} onClick={()=>void decide("hide")}>Hide listing</button>}
        {listing.status==="hidden"&&<button disabled={command.busy||!reason.trim()} onClick={()=>void decide("reopen")}>Reopen for review</button>}
        <button disabled={command.busy} onClick={resource.reload}>Reload current state</button></div>
      <h3>Revision history</h3>{listing.revisions?.map(r=><p key={r.id}>Revision {r.revision_number}: {r.status}{r.review_reason?` — ${r.review_reason}`:""}</p>)}
    </section>}{!!command.error&&<ApiFailure error={command.error} retry={resource.reload}/>} {command.notice&&<p role="status">{command.notice}</p>}<Link href="/moderation/listings">Back to queue</Link></>;
}
export function ApiReportsQueue(){return <Workspace role="staff" title="Private listing reports"><Reports/></Workspace>;}
function Reports(){const [offset,setOffset]=useState(0),[status,setStatus]=useState("open"),[escalated,setEscalated]=useState(false),resource=usePrivateResource(`/v1/moderation/reports?status=${status}&limit=20&offset=${offset}${escalated?"&escalated=true":""}`,readReports);
  return <><label>Report status <select value={status} onChange={e=>{setStatus(e.target.value);setOffset(0);}}><option value="open">Open</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></label>
    <label><input type="checkbox" checked={escalated} onChange={e=>{setEscalated(e.target.checked);setOffset(0);}}/>Escalated reports only</label>
    {resource.loading&&<p role="status">Loading private reports…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}{resource.data?.length===0&&<p className={styles.panel}>No reports in this view.</p>}
    {resource.data?.map(report=><article className={styles.panel} key={report.id}><h2>{report.category.replaceAll("_"," ")}</h2><p>{report.status}{report.escalated_at?" · Escalated":""} · {new Date(report.created_at).toLocaleString()}</p><Link href={`/moderation/reports/review?id=${report.id}`}>Review concern</Link></article>)}
    <div className={styles.actions}><button disabled={offset===0||resource.loading} onClick={()=>setOffset(n=>Math.max(0,n-20))}>Previous</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setOffset(n=>n+20)}>Next</button></div></>;
}
const readReport=(v:unknown)=>readReports([v])[0];
export function ApiReportReview({id}:{id:string}){return <Workspace role="staff" title="Report review"><ReportDetail id={id}/></Workspace>;}
function ReportDetail({id}:{id:string}){
  const resource=usePrivateResource(`/v1/moderation/reports/${encodeURIComponent(id)}`,readReport);
  return <><button onClick={resource.reload}>Refresh report</button>{resource.loading&&<p role="status">Loading concern…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}{resource.data&&<ReportDecision report={resource.data} refreshing={resource.loading} reload={resource.reload}/>}</>;
}
function ReportDecision({report,reload,refreshing}:{report:Report;reload:()=>void;refreshing:boolean}){
  const listing=usePrivateResource(`/v1/moderation/listings/${report.listing_id}`,readOwnerListing),command=useCommand(),[reason,setReason]=useState(""),[escalationReason,setEscalationReason]=useState(""),[outcome,setOutcome]=useState("resolved");
  async function resolve(event:FormEvent){event.preventDefault();const row=listing.data,revision=row?.revisions?.[0];if(!row||!revision||command.busy)return;
    if(!window.confirm("Confirm this report resolution? Any listing takedown is a separate audited decision."))return;
    await command.run(()=>apiFetch(`/v1/moderation/listings/${row.id}/decisions`,{method:"POST",body:JSON.stringify({action:"resolve_report",expected_state:row.status,revision_id:revision.id,
      listing_version:row.version,revision_version:revision.version,reason,report_id:report.id,report_version:report.version,report_outcome:outcome})}),"Report resolution recorded.",()=>{reload();listing.reload();});
  }
  return <section className={styles.panel}><span className={styles.badge}>{report.status}</span><h2>{report.category.replaceAll("_"," ")}</h2><p className={styles.message}>{report.explanation||"No additional explanation."}</p>
    <Link href={`/moderation/listings/review?id=${report.listing_id}`}>Review listing and publication</Link>{report.resolution_reason&&<p>Resolution: {report.resolution_reason}</p>}
    {report.escalated_at&&<p className={styles.notice}>Escalated: {report.escalation_reason}</p>}
    {report.status==="open"&&<form className={styles.form} onSubmit={resolve}><label>Outcome<select value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></label>
      <label>Resolution reason<textarea aria-label="Resolution reason" required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><p>This resolution is shared privately with the reporter.</p><button disabled={command.busy||refreshing||listing.loading||!listing.data||!reason.trim()}>Confirm resolution</button></form>}
    {report.status==="open"&&!report.escalated_at&&<div className={styles.form}><label>Internal escalation reason<textarea maxLength={500} value={escalationReason} onChange={e=>setEscalationReason(e.target.value)}/></label><p>Visible only to independent review staff.</p><button disabled={command.busy||refreshing||!escalationReason.trim()} onClick={()=>{if(window.confirm("Escalate this report to the shared staff queue?"))void command.run(()=>apiFetch(`/v1/moderation/reports/${report.id}/escalate`,{method:"POST",body:JSON.stringify({expected_version:report.version,reason:escalationReason})}),"Report escalated for staff review.",()=>{setEscalationReason("");reload();});}}>Escalate for staff review</button></div>}
    {!!listing.error&&<ApiFailure error={listing.error} retry={listing.reload}/>} {!!command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}
  </section>;
}
export function ApiAuditHistory(){return <Workspace role="staff" title="Immutable audit history"><History/></Workspace>;}
function History(){const[cursor,setCursor]=useState<string|null>(null),resource=usePrivateResource(`/v1/moderation/audit-events?limit=20${cursor?`&cursor=${encodeURIComponent(cursor)}`:""}`,records);
  return <>{resource.loading&&<p role="status">Loading audit history…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}{resource.data?.length===0&&<p>No visible audit records.</p>}
    {resource.data?.map(row=><article className={styles.panel} key={String(row.id)}><h2>{String(row.action)}</h2><p>Actor role: {String(row.actor_role)} · {String(row.created_at)}</p><p>Entity: {String(row.target_type)} / {String(row.target_id)}</p><p className={styles.muted}>Correlation: {String(row.request_id)}</p></article>)}
    <div className={styles.actions}><button onClick={()=>setCursor(null)} disabled={!cursor}>First page</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setCursor(String(resource.meta?.next_cursor))}>Older records</button></div></>;
}
