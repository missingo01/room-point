// Read-only public availability probe. Never sends credentials or logs response bodies.
import { writeFileSync, mkdirSync } from 'node:fs';
const projects={staging:'ggoqxphkqmivoikxolgt',production:'xlixjbcuvlpkdjdysqaw'},results=[];
for(const [environment,project] of Object.entries(projects))for(const path of ['/v1/health','/v1/listings?limit=1']){
 const started=performance.now();let status=0,valid=false;
 try{const response=await fetch(`https://${project}.supabase.co/functions/v1/api${path}`,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});status=response.status;
 const body=await response.json();valid=response.ok&&(path==='/v1/health'?body?.data?.service==='room-point-api':Array.isArray(body?.data));}catch{/* No provider errors or payloads are logged. */}
 results.push({environment,probe:path.startsWith('/v1/health')?'api_liveness':'public_database_read',status,valid,elapsed_ms:Math.round(performance.now()-started)});
}
mkdirSync('test-results/operations',{recursive:true});writeFileSync('test-results/operations/health.json',JSON.stringify({checked_at:new Date().toISOString(),results},null,2)+'\n');
for(const result of results)console.log(JSON.stringify(result));
if(results.some(r=>!r.valid))process.exitCode=1;
