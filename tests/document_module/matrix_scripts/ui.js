const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js');
const ROLES=(process.argv[2]||'AFFILIATE,CLIENT_ADMIN,EPC,PO_TECH,EXTERNAL,INSTALLATION,WORKSHOP,GLOBAL_AGENT,PARTNER,EXPERT').split(',');
(async()=>{
 for(const who of ROLES){ try{
  const {b,page}=await login(who);
  try{ await toProjectDocs(page);}catch(e){ console.log(who,'NAV FAIL',String(e).split('\n')[0].slice(0,120)); await page.screenshot({path:`${__dirname}/ui_${who}.png`}); await b.close(); continue; }
  const rows=async()=>{ const r=page.locator('tbody tr',{hasText:'QA MATRIX'}); const n=await r.count(); const ids=[]; for(let i=0;i<n;i++){ids.push(/PD0*(\d+)/.exec(await r.nth(i).innerText())?.[1]);} const btn=n?await r.first().locator('button').evaluateAll(b=>b.map(x=>x.title||x.getAttribute('aria-label')||x.innerText)):[]; return {n,ids:ids.join(','),btn:btn.join('/')}; };
  const all=await rows();
  await page.getByRole('button',{name:'Project',exact:true}).click().catch(()=>{}); await page.waitForTimeout(2500);
  const proj=await rows();
  const up=await page.getByRole('button',{name:'Upload Document'}).count();
  console.log(who,'ALL-filter',JSON.stringify(all),'| PROJECT-filter',JSON.stringify(proj),'| Upload btn',up);
  await page.screenshot({path:`${__dirname}/ui_${who}.png`}); await b.close();
 }catch(e){console.log(who,'ERR',String(e).split('\n')[0].slice(0,150));}}
})();
