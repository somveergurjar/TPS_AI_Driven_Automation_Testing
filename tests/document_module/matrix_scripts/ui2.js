// UI functional checks per role on Project Documents (2609-01): list vs matrix, Preview, Download, Share, filters, hidden controls.
// node ui2.js [ROLES]
const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js'); const {TYPES}=require('./types.js'); const fs=require('fs');
const src=fs.readFileSync(__dirname+'/matrix.js','utf8'); const M=eval(src.split('const M=')[1].split('const COL')[0].replace(/;\s*$/,''));
const COL={CLIENT_ADMIN:0,EPC:0,PO_TECH:1,EXTERNAL:2,INSTALLATION:3,WORKSHOP:4,AFFILIATE:5,GLOBAL_AGENT:6,PARTNER:6,EXPERT:6};
const ROLES=(process.argv[2]||Object.keys(COL).join(',')).split(',');
const nameOf=t=>t[2]||('QA MATRIX '+t[1]);
(async()=>{
 for(const who of ROLES){ const R=[]; const add=(id,name,exp,act,pass)=>R.push({id,name,exp,act,pass});
  try{
   const {b,ctx,page}=await login(who); await page.setViewportSize({width:1440,height:2600}); await toProjectDocs(page);
   const calls=[]; page.on('response',r=>{if(/project-documents\/43\/(preview|download)/.test(r.url()))calls.push(r.status()+' '+r.url().split('/api/')[1].split('?')[0])});
   await page.getByRole('button',{name:'Project',exact:true}).click(); await page.waitForTimeout(3000);
   const col=COL[who]; const exp=TYPES.map((t,i)=>M[i][col]?nameOf(t):null).filter(Boolean);
   const hid=TYPES.map((t,i)=>M[i][col]?null:nameOf(t)).filter(Boolean);
   // UI-1 list equals matrix (ignoring the internal-only and row-27 docs)
   const rows=page.locator('tbody tr',{hasText:'QA MATRIX'}); const n=await rows.count(); const names=[]; for(let i=0;i<n;i++){const tx=(await rows.nth(i).innerText()).toUpperCase().replace(/\s+/g,' '); names.push(tx);}
   const known=TYPES.map(nameOf); const shown=known.filter(k=>names.some(tx=>tx.includes(k.toUpperCase())));
   const missing=exp.filter(e=>!shown.includes(e)); const extra=shown.filter(s=>!exp.includes(s)&&!/TEST & INSPECTION RECORDS/i.test(s));
   add('UI-1','Project Documents list shows exactly the matrix documents',`${exp.length} shown, none extra`,`${shown.length} shown; missing ${missing.length}, extra ${extra.length}`+(extra.length?' ('+extra.slice(0,4).map(x=>x.replace('QA MATRIX ','')).join(', ')+(extra.length>4?'…':'')+')':''),missing.length===0&&extra.length===0);
   // Action buttons on the first allowed row
   const first=rows.first(); const btns=(await first.locator('button').evaluateAll(bs=>bs.map(x=>(x.title||x.getAttribute('aria-label')||x.innerText||'').trim()))).filter(Boolean);
   const upload=await page.getByRole('button',{name:'Upload Document'}).count(); const zip=await page.getByRole('button',{name:/Download ZIP/}).count();
   const tps=who==='AFFILIATE';
   add('UI-2','Preview, Share and Download buttons present on allowed rows','Preview, Share, Download',btns.join('/'),['Preview','Share','Download'].every(x=>btns.some(b=>b.includes(x))));
   add('UI-3','Upload Document and Delete hidden for this role',tps?'(TPS role: confirm)':'absent',`upload ${upload}, delete ${btns.some(b=>/Delete/.test(b))?1:0}`,tps?null:(upload===0&&!btns.some(b=>/Delete/.test(b))));
   add('UI-4','Download ZIP offered only to TPS roles',tps?'present':'absent',String(zip),tps?zip>0:zip===0);
   // Preview
   calls.length=0; await first.locator('button[title*="Preview"],button:has-text("Preview")').first().click().catch(()=>{}); await page.waitForTimeout(3500);
   const pv=calls.find(c=>/preview/.test(c)); const modal=await page.locator('canvas, iframe, embed, [role="dialog"]').count();
   add('UI-5','Preview opens the document','preview 200 and a viewer',`${pv||'no preview call'} viewer elements ${modal}`,!!pv&&pv.startsWith('200')&&modal>0);
   await page.keyboard.press('Escape'); await page.waitForTimeout(800);
   // Download
   const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}).catch(()=>null),first.locator('button[title*="Download"],button:has-text("Download")').first().click().catch(()=>{})]);
   add('UI-6','Download saves a file','file saved',dl?dl.suggestedFilename():'no download',!!dl);
   // Share
   await first.locator('button[title*="Share"],button:has-text("Share")').first().click().catch(()=>{}); await page.waitForTimeout(1500);
   const toast=(await page.locator('body').innerText()).match(/copied|link/i); add('UI-7','Share copies a link (confirmation shown)','confirmation',toast?toast[0]:'none seen',!!toast);
   // Name filter negative / positive
   const ths=await page.locator('thead th').allInnerTexts(); const ni=ths.findIndex(t=>/DOCUMENT NAME/i.test(t));
   const filt=async(name)=>{ const inp=page.locator('thead th').nth(ni).locator('input').first(); await inp.fill(''); await inp.fill(name); await page.waitForTimeout(1500); return page.locator('tbody tr',{hasText:name.toUpperCase().slice(0,12)}).count(); };
   if(hid.length){ const h=hid.find(x=>!/INTERNAL/.test(x)); const c=await filt(h); add('UI-8','Name filter with a hidden document name',`0 rows (${h.replace('QA MATRIX ','')})`,String(c),c===0); }
   const v=exp[0]; const c2=await filt(v); add('UI-9','Name filter with an allowed document name','>=1 row',String(c2),c2>=1);
   const none=await filt('ZZZ NO SUCH DOCUMENT'); add('UI-10','Name filter with a name that does not exist (boundary)','0 rows, no error',String(none),none===0);
   const sp=await filt("QA MATRIX <script>alert(1)</script> ' OR 1=1"); const body=await page.locator('body').innerText(); add('UI-11','Special characters / script in the filter (boundary)','0 rows, page intact',`${sp} rows`,sp===0&&!/error|exception/i.test(body.slice(0,400)));
   await b.close();
  }catch(e){ add('ERR','script error','-',String(e).split('\n')[0].slice(0,120),false); }
  const bad=R.filter(r=>r.pass===false); console.log(who,'UI cases',R.length,'FAIL',bad.length,bad.map(r=>`${r.id} ${r.name}: expected ${r.exp}, got ${r.act}`).join(' || '));
  fs.appendFileSync(__dirname+'/ui2-result.jsonl',JSON.stringify({who,R})+'\n');
 }
})();
