"use client";
import Link from "next/link";
import { useState,type FormEvent } from "react";
import { apiFetch } from "../../lib/backend/api";
import { getAccountAuth } from "../../lib/backend/auth";
import { readAccountProfile,useAccountSession } from "../auth/session-provider";
import { ApiFailure,styles,useCommand,Workspace } from "./shell";
export function ApiAccount(){
  const[deleted,setDeleted]=useState(false);
  if(deleted)return <main className={styles.main}><h1>Account deletion requested</h1><p role="status">Account access is disabled and public listings have been withdrawn. Your request is recorded. Retained history follows the published retention policy; Auth deletion is scheduled after thirty days unless an operator records a hold.</p><Link href="/listings">Browse listings</Link></main>;
  return <Workspace role="account" title="My account"><AccountForm onDeleted={()=>setDeleted(true)}/></Workspace>;
}
function AccountForm({onDeleted}:{onDeleted:()=>void}){
  const account=useAccountSession(),command=useCommand(),[name,setName]=useState(account.profile?.display_name||""),[email,setEmail]=useState(""),[password,setPassword]=useState("");
  async function save(event:FormEvent){event.preventDefault();await command.run(()=>apiFetch('/v1/me',{method:'PATCH',body:JSON.stringify({display_name:name})}),"Profile saved.",()=>void account.refresh());}
  async function remove(event:FormEvent){event.preventDefault();if(command.busy||!account.profile)return;const actor=account.profile.id;
    await command.run(async()=>{
      await getAccountAuth().signIn(email,password);setPassword("");
      const current=await apiFetch('/v1/me',{},readAccountProfile);
      if(current.id!==actor){await account.signOut();throw Error('Sign in with the account you intend to delete.');}
      await apiFetch('/v1/me/deletion-request',{method:'POST',body:JSON.stringify({confirm:true,expected_updated_at:current.updated_at})});
      onDeleted();await account.signOut().catch(()=>{});
    },'Deletion request recorded.');
  }
  return <><section className={styles.panel}><h2>Profile</h2><p>Account type: {account.profile?.account_type}</p><form onSubmit={save} className={styles.form}><label>Display name<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={command.busy}>Save profile</button></form></section>
    <section className={styles.panel}><h2>Delete my account</h2><p>Listings are withdrawn and open enquiries close immediately. Retained message/audit history is not silently erased. Sign in again to confirm this request.</p>
      {account.profile?.staff_role?<p>Staff memberships must be revoked through the protected operator process before account deletion.</p>:<form onSubmit={remove} className={styles.form}><label>Confirm account email<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
        <label>Confirm current password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <label className={styles.inline}><input required type="checkbox"/>I understand that account access and public listings will be disabled.</label><button disabled={command.busy}>Request account deletion</button></form>}
    </section>{!!command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}</>;
}
