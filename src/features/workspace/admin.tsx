"use client";
import { useState } from "react";
import { apiFetch } from "../../lib/backend/api";
import { ApiFailure, styles, useCommand, usePrivateResource, Workspace } from "./shell";
type AdminData={settings:{maintenance:boolean;version:number};counts:Record<string,number>;owners:{id:string;display_name:string;status:string;updated_at:string}[];owner_page:{limit:number;offset:number;has_more:boolean}};
const readAdmin=(v:unknown)=>{const d=v as AdminData;if(!d||!d.settings||typeof d.settings.maintenance!=="boolean"||!Number.isSafeInteger(d.settings.version)||!Array.isArray(d.owners)||!d.counts||typeof d.owner_page?.has_more!=="boolean")throw Error("Invalid admin response");return d;};
export function ApiAdmin(){return <Workspace role="admin" title="Platform administration"><Admin/></Workspace>;}
function Admin(){const[offset,setOffset]=useState(0),resource=usePrivateResource(`/v1/admin/overview?limit=20&offset=${offset}`,readAdmin),command=useCommand(),[reason,setReason]=useState("");
  return <>{resource.loading&&<p role="status">Loading protected operational data…</p>}{!!resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {resource.data&&<><section className={styles.grid}>{Object.entries(resource.data.counts).map(([name,count])=><article className={styles.panel} key={name}><h2>{name.replaceAll("_"," ")}</h2><strong>{count}</strong></article>)}</section>
      <section className={styles.panel}><h2>Operational reason</h2><label className={styles.form}>Reason for an account or maintenance change<textarea minLength={5} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><p>Staff provisioning remains a protected operator workflow. This screen cannot grant roles.</p></section>
      <section className={styles.panel}><h2>Maintenance</h2><p>Current mode: {resource.data.settings.maintenance?"Maintenance":"Available"}</p>
        <button disabled={command.busy||resource.loading||reason.trim().length<5} onClick={()=>{if(window.confirm("Change public application availability?"))void command.run(()=>apiFetch("/v1/admin/settings",{method:"PATCH",body:JSON.stringify({maintenance:!resource.data!.settings.maintenance,expected_version:resource.data!.settings.version,reason})}),"Maintenance setting confirmed.",resource.reload);}}>Turn {resource.data.settings.maintenance?"off":"on"} maintenance</button></section>
      <section className={styles.panel}><h2>Owner accounts</h2><p>Account status is separate from listing moderation. Suspending an owner removes their listings from public discovery.</p>
        {resource.data.owners.length===0&&<p>No owner accounts.</p>}{resource.data.owners.map(owner=><article className={styles.row} key={owner.id}><h3>{owner.display_name}</h3><p>{owner.status}</p><button disabled={command.busy||resource.loading||reason.trim().length<5} onClick={()=>{
          if(window.confirm(`Confirm ${owner.status==="active"?"suspension":"reactivation"} of this owner account?`))void command.run(()=>apiFetch(`/v1/admin/accounts/${owner.id}/status`,{method:"POST",body:JSON.stringify({status:owner.status==="active"?"suspended":"active",expected_updated_at:owner.updated_at,reason})}),"Owner account state confirmed.",resource.reload);
        }}>{owner.status==="active"?"Suspend":"Reactivate"} owner</button></article>)}<div className={styles.actions}><button disabled={offset===0||resource.loading||command.busy} onClick={()=>setOffset(n=>Math.max(0,n-20))}>Previous accounts</button><button disabled={!resource.data.owner_page.has_more||resource.loading||command.busy} onClick={()=>setOffset(n=>n+20)}>Next accounts</button></div></section></>}
      {!!command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}</>;
}
