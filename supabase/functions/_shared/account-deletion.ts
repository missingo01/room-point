import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
export async function fulfillAccountDeletions(admin: SupabaseClient) {
  const claimed=await admin.rpc("account_deletion_jobs",{p_action:"claim"});
  if(claimed.error||!Array.isArray(claimed.data))throw Error("Account deletion queue unavailable");
  let revoked=0,purged=0,retry=0;
  await Promise.all(claimed.data.map(async task=>{
    try{
      if(task.purge_due){
        const lookup=await admin.auth.admin.getUserById(task.user_id);
        if(lookup.data?.user){const removed=await admin.auth.admin.deleteUser(task.user_id);if(removed.error)throw Error("retry");}
        else if(lookup.error?.status!==404)throw Error("retry");
        const done=await admin.rpc("account_deletion_jobs",{p_action:"purged",p_request:task.id,p_lease:task.lease_id});if(done.error)throw Error("retry");purged++;
      }else{
        const blocked=await admin.auth.admin.updateUserById(task.user_id,{ban_duration:"876000h"});if(blocked.error)throw Error("retry");
        const done=await admin.rpc("account_deletion_jobs",{p_action:"revoked",p_request:task.id,p_lease:task.lease_id});if(done.error)throw Error("retry");revoked++;
      }
    }catch{retry++;}
  }));
  return {revoked,purged,retry};
}
