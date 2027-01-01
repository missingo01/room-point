import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';

export function operatorAlert({repository,runId,rehearsal=false,category='availability'}){
 assert.equal(repository,'missingo01/room-point');assert.match(String(runId),/^[1-9][0-9]{0,19}$/);
 assert.ok(['availability','backup'].includes(category));
 return {title:rehearsal?'[Room Point operations] Notification rehearsal':category==='backup'?'[Room Point operations] Backup/recovery alert':'[Room Point operations] Backend availability alert',assignees:['missingo01'],body:[rehearsal?'Controlled notification rehearsal; no outage is being reported.':category==='backup'?'The encrypted backup or isolated recovery workflow failed. Do not treat an incomplete export as a valid backup.':'The public API availability monitor failed. Review the protected operational run.',`Run: https://github.com/${repository}/actions/runs/${runId}`,'No credentials, private records, message content or signed URLs are included.','Operator: review the incident runbook; keep onboarding/upload gates closed during an unresolved incident.'].join('\n\n')};
}
if(import.meta.main){
 const repository=process.env.GITHUB_REPOSITORY;assert.equal(repository,'missingo01/room-point');assert.equal(process.env.GITHUB_REF,'refs/heads/main');assert.ok(['operations.yml','backups.yml'].some(file=>process.env.GITHUB_WORKFLOW_REF===repository+'/.github/workflows/'+file+'@refs/heads/main'));
 const token=process.env.GH_TOKEN;assert.ok(token);const rehearsal=process.env.ROOM_POINT_NOTIFICATION_REHEARSAL==='true',payload=operatorAlert({repository,runId:process.env.GITHUB_RUN_ID,rehearsal,category:process.env.ROOM_POINT_ALERT_CATEGORY||'availability'});
 async function api(path,method='GET',body){const r=await fetch('https://api.github.com/'+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Operator notification request failed; no payload logged.');return r.json();}
 const issues=await api(`repos/${repository}/issues?state=open&per_page=100`),existing=issues.find(v=>!v.pull_request&&v.title===payload.title&&v.user?.login==='github-actions[bot]');
 let issue;if(existing){await api(`repos/${repository}/issues/${existing.number}/comments`,'POST',{body:payload.body});issue=existing;}else issue=await api(`repos/${repository}/issues`,'POST',payload);
 assert.ok(issue.assignees?.some(v=>v.login==='missingo01'));mkdirSync('test-results/operations',{recursive:true});writeFileSync('test-results/operations/operator-notification.json',JSON.stringify({status:'passed',channel:'owner-assigned GitHub issue',recipient:'missingo01',rehearsal,issue_number:issue.number,url:issue.html_url,run_id:process.env.GITHUB_RUN_ID,private_payload:false,verified_at_utc:new Date().toISOString(),email_delivery_claimed:false},null,2)+'\n');
 console.log('Operator notification recorded in an owner-assigned issue; no private payload.');
}
