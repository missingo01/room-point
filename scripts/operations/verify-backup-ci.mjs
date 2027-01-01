import assert from 'node:assert/strict';
import {appendFileSync,mkdirSync,writeFileSync} from 'node:fs';

export function acceptedCI(run,jobs,source){
 assert.match(source,/^[a-f0-9]{40}$/);assert.equal(run.head_sha,source);assert.equal(run.head_branch,'main');assert.equal(run.event,'push');assert.equal(run.conclusion,'success');assert.ok(jobs.length>=15);assert.ok(jobs.every(j=>j.conclusion==='success'));
 return true;
}
export function acceptedBackup(run,repo){
 assert.equal(repo,'missingo01/room-point');assert.equal(run.head_branch,'main');assert.equal(run.head_repository.full_name,repo);assert.ok(['schedule','workflow_dispatch'].includes(run.event));assert.equal(run.conclusion,'success');assert.match(run.path,/^\.github\/workflows\/backups\.yml(?:@refs\/heads\/main)?$/);assert.match(run.head_sha,/^[a-f0-9]{40}$/);return run.head_sha;
}
if(import.meta.main){
 const repo=process.env.GITHUB_REPOSITORY,source=process.env.GITHUB_SHA;
 assert.equal(repo,'missingo01/room-point');assert.equal(process.env.GITHUB_REF,'refs/heads/main');assert.equal(process.env.GITHUB_WORKFLOW_REF,repo+'/.github/workflows/backups.yml@refs/heads/main');
 const token=process.env.GH_TOKEN||process.env.GITHUB_TOKEN;assert.ok(token);
 async function api(path){const r=await fetch('https://api.github.com/'+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Backup source verification API request failed');return r.json();}
 const id=process.argv[2];
 if(id){
  assert.match(id,/^[1-9][0-9]{0,19}$/);const run=await api(`repos/${repo}/actions/runs/${id}`),sha=acceptedBackup(run,repo);
  appendFileSync(process.env.GITHUB_OUTPUT,`source_sha=${sha}\nbackup_run_id=${id}\n`);console.log('Validated same-repository successful production backup workflow source.');
 }else{
  assert.match(source,/^[a-f0-9]{40}$/);const runs=await api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${source}&event=push&per_page=1`),run=runs.workflow_runs?.[0];assert.ok(run,'Current main source must already have push CI');const jobs=(await api(`repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`)).jobs;acceptedCI(run,jobs,source);
  appendFileSync(process.env.GITHUB_OUTPUT,`source_sha=${source}\n`);mkdirSync('test-results/operations',{recursive:true});writeFileSync('test-results/operations/backup-ci-source.json',JSON.stringify({status:'passed',source_sha:source,CI_run:run.id,successful_jobs:jobs.length})+'\n');console.log('All exact-source main CI jobs passed before backup credential access.');
 }
}
