"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { apiFetch, readThread, readThreads, readReports, reportCategories } from "../../lib/backend/workspace";
import { useAccountSession } from "../auth/session-provider";
import { realLoginEnabled } from "../auth/provider";
import { ApiFailure, styles, useCommand, usePrivateResource, Workspace } from "./shell";

export function ApiEnquiryList({owner=false}:{owner?:boolean}){return <Workspace role={owner?"owner":"student"} title={owner?"Enquiry inbox":"My enquiries"}><EnquiryList owner={owner}/></Workspace>;}
export function ApiStudentReports(){return <Workspace role="student" title="My private reports"><StudentReports/></Workspace>;}
function StudentReports(){const[offset,setOffset]=useState(0),resource=usePrivateResource(`/v1/me/reports?limit=20&offset=${offset}`,readReports);
  return <><button onClick={resource.reload}>Refresh reports</button>{resource.loading&&<p role="status">Loading your reports…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {resource.data?.length===0&&<p className={styles.panel}>You have not submitted any reports.</p>}{resource.data?.map(report=><article key={report.id} className={styles.panel}><h2>{report.category.replaceAll("_"," ")}</h2><p>{report.status} · {new Date(report.created_at).toLocaleString()}</p>
      <p className={styles.message}>{report.explanation||"No additional explanation."}</p>{report.resolution_reason&&<p>Resolution: {report.resolution_reason}</p>}</article>)}
    <div className={styles.actions}><button disabled={offset===0||resource.loading} onClick={()=>setOffset(n=>Math.max(0,n-20))}>Previous</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setOffset(n=>n+20)}>Next</button></div></>;
}
function EnquiryList({owner}:{owner:boolean}){
  const [offset,setOffset]=useState(0),resource=usePrivateResource(`${owner?"/v1/owner/enquiries":"/v1/me/enquiries"}?limit=20&offset=${offset}`,readThreads);
  return <><button onClick={resource.reload}>Refresh</button>{resource.loading&&<p role="status">Loading private enquiries…</p>}
    {!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}{resource.data?.length===0&&<section className={styles.panel}><h2>No enquiries yet</h2><p>{owner?"Enquiries from students will appear here.":"Browse published listings to send an enquiry."}</p><Link href="/listings">Browse listings</Link></section>}
    {resource.data?.map(row=><article key={row.id} className={styles.panel}><span className={styles.badge}>{row.state}</span><h2>Enquiry {row.id.slice(0,8)}</h2>
      <p className={styles.message}>{row.message||"Message removed under the retention policy."}</p><p className={styles.muted}>{new Date(row.created_at).toLocaleString()}</p>
      <Link href={`/${owner?"owner":"student"}/enquiries/view?id=${row.id}`}>Open private conversation</Link></article>)}<div className={styles.actions}><button disabled={offset===0||resource.loading} onClick={()=>setOffset(n=>Math.max(0,n-20))}>Previous</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setOffset(n=>n+20)}>Next</button></div></>;
}
export function ApiEnquiryDetail({id,owner=false}:{id:string;owner?:boolean}){return <Workspace role={owner?"owner":"student"} title="Enquiry details"><ThreadDetail id={id} owner={owner}/></Workspace>;}
function ThreadDetail({id,owner}:{id:string;owner:boolean}){
  const resource=usePrivateResource(`/v1/${owner?"owner":"me"}/enquiries/${encodeURIComponent(id)}`,readThread),command=useCommand(),[reply,setReply]=useState("");
  const thread=resource.data;
  async function respond(event:FormEvent){event.preventDefault();if(!thread||command.busy)return;
    const done=await command.run(()=>apiFetch(`/v1/owner/enquiries/${thread.id}/reply`,{method:"POST",headers:{"If-Match":`"${thread.version}"`},body:JSON.stringify({message:reply})}),"Response confirmed by the server.",resource.reload);
    if(done)setReply("");
  }
  return <>{resource.loading&&<p role="status">Loading conversation…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {thread&&<section className={styles.panel}><span className={styles.badge}>{thread.state}</span><h2>Original enquiry</h2><p className={styles.message}>{thread.message||"Message removed under the retention policy."}</p>
      <p className={styles.muted}>Sent {new Date(thread.created_at).toLocaleString()}</p>{thread.enquiry_replies.map(r=><section className={styles.row} key={r.id}><h2>Owner response</h2><p className={styles.message}>{r.message||"Response removed under the retention policy."}</p><p className={styles.muted}>{new Date(r.created_at).toLocaleString()}</p></section>)}
      {thread.state==="closed"?<p className={styles.notice}>This enquiry is closed. Its retained history is read-only.</p>:owner?thread.enquiry_replies.length?<p>One owner response has already been sent.</p>:<form onSubmit={respond} className={styles.form}><label>Owner response<textarea required maxLength={1200} value={reply} onChange={e=>setReply(e.target.value)}/></label><button disabled={command.busy||!reply.trim()}>Send response</button></form>
        :<button disabled={command.busy} onClick={()=>{if(window.confirm("Close this enquiry? Its history will remain read-only."))void command.run(()=>apiFetch(`/v1/me/enquiries/${thread.id}/close`,{method:"POST",headers:{"If-Match":`"${thread.version}"`},body:"{}"}),"Enquiry closed.",resource.reload);}}>Close enquiry</button>}
      <div className={styles.actions}><button onClick={resource.reload} disabled={command.busy}>Reload current state</button><Link href={`/${owner?"owner":"student"}/enquiries`}>Back to enquiries</Link></div>
    </section>}{!!command.error&&<ApiFailure error={command.error} retry={resource.reload}/>} {command.notice&&<p role="status">{command.notice}</p>}</>;
}

export function ListingActions({listingId,title}:{listingId:string;title:string}){
  const account=useAccountSession(),[message,setMessage]=useState(""),[explanation,setExplanation]=useState(""),[category,setCategory]=useState<string>(reportCategories[0]);
  const enquiryKey=useRef(""),reportKey=useRef(""),command=useCommand(),[sent,setSent]=useState(false),[reported,setReported]=useState(false);
  if(!realLoginEnabled)return <p>Enquiries and reports open with account access at launch.</p>;
  if(account.phase==="loading")return <p role="status">Checking account access…</p>;
  if(!account.profile)return <p><Link href="/sign-in">Sign in</Link> with a student account to enquire or report.</p>;
  if(account.profile.account_type!=="student")return <p>A student account is required to enquire or report a listing.</p>;
  async function send(event:FormEvent){event.preventDefault();if(command.busy)return;if(!enquiryKey.current)enquiryKey.current=crypto.randomUUID();
    const done=await command.run(()=>apiFetch(`/v1/listings/${encodeURIComponent(listingId)}/enquiries`,{method:"POST",headers:{"idempotency-key":enquiryKey.current},body:JSON.stringify({message})}),"Enquiry sent and saved to your private history.");
    if(done){setSent(true);setMessage("");}
  }
  async function report(event:FormEvent){event.preventDefault();if(command.busy)return;if(!reportKey.current)reportKey.current=crypto.randomUUID();
    const done=await command.run(()=>apiFetch(`/v1/listings/${encodeURIComponent(listingId)}/reports`,{method:"POST",headers:{"idempotency-key":reportKey.current},body:JSON.stringify({category,explanation})}),"Report submitted privately to the review team.");
    if(done){setReported(true);setExplanation("");}
  }
  return <section aria-label={`Contact about ${title}`}><h2>Send an enquiry</h2>{sent?<p role="status">Enquiry confirmed. <Link href="/student/enquiries">View your enquiries</Link>.</p>:<form onSubmit={send} className={styles.form}><label>Message to the owner<textarea required minLength={1} maxLength={1200} value={message} onChange={e=>setMessage(e.target.value)}/></label><button disabled={command.busy||!message.trim()}>Send enquiry</button></form>}
    <details><summary>Report a concern</summary>{reported?<p role="status">Report submitted. Your identity is not shown publicly.</p>:<form onSubmit={report} className={styles.form}><label>Concern category<select value={category} onChange={e=>setCategory(e.target.value)}>{reportCategories.map(c=><option key={c} value={c}>{c.replaceAll("_"," ")}</option>)}</select></label>
      <label>Explanation (optional)<textarea maxLength={500} value={explanation} onChange={e=>setExplanation(e.target.value)}/></label><button disabled={command.busy}>Submit private report</button></form>}</details>
    {!!command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}</section>;
}
