import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

// Served static files, no Next.js runtime and no API route mocks. Any
// Supabase request from the public preview is a boundary failure.
export async function adminPreviewAcceptance(mode){
 const browser=await chromium.launch({headless:true}),cases=[];
 try{
  const context=await browser.newContext(),page=await context.newPage(),privateRequests=[];
  page.on('request',request=>{if(new URL(request.url()).hostname.endsWith('.supabase.co'))privateRequests.push(request.method());});
  await page.addInitScript(()=>localStorage.setItem('roommx-admin-config-v1',JSON.stringify({role:'admin',siteName:'Forged stored authority'})));
  await page.goto('http://localhost:3001/room-point/admin/');
  await page.getByRole('heading',{name:'Synthetic data only',exact:true}).waitFor();
  assert.equal(await page.getByText('Forged stored authority',{exact:true}).count(),0);
  const owner=page.getByRole('article',{name:'Synthetic owner A',exact:true});
  await owner.getByRole('button',{name:'Simulate suspension',exact:true}).click();
  assert.match(await owner.textContent(),/Simulated: suspended/);
  assert.equal(await page.getByRole('button',{name:'Change staff roles (unavailable)',exact:true}).isDisabled(),true);
  await page.reload();await page.getByRole('heading',{name:'Synthetic data only',exact:true}).waitFor();
  assert.match(await owner.textContent(),/Simulated: active/);
  assert.deepEqual(privateRequests,[]);
  cases.push({id:'PADMIN-01',mode,passed:true,description:'Public static admin preview is isolated, resets on reload and makes no Supabase request despite forged legacy browser roles'});
  await page.setViewportSize({width:390,height:844});
  await page.goto('http://localhost:3001/room-point/admin/preview/');
  await page.getByRole('heading',{name:'Admin preview',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true);
  assert.deepEqual(privateRequests,[]);
  cases.push({id:'PADMIN-02',mode,passed:true,description:'Explicit static preview route respects base path and mobile width'});
  for(const path of ['privacy','terms']){
   await page.goto(`http://localhost:3001/room-point/${path}/`);
   await page.getByRole('heading',{name:path==='privacy'?'Privacy in this release':'Use and safety in this release',exact:true}).waitFor();
   assert.match(await page.locator('main').innerText(),/Public account access and uploads are closed/);
   assert.equal(await page.getByRole('link',{name:'Roommx',exact:true}).getAttribute('href'),'/room-point/');
  }
  cases.push({id:'PADMIN-03',mode,passed:true,description:'Exported policy notices describe closed gates and retain the Pages route prefix'});
  assert.deepEqual(privateRequests,[]);await context.close();
 }finally{await browser.close();}
 return {status:'passed',cases,production_private_requests:0};
}
