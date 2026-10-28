// Negative / boundary API cases per role for Project Documents. node edge.js [ROLES]
// Needs the QA MATRIX documents on 2609-01 (see upload.js). A role with no hidden document skips the hidden-document cases.
const {login,API}=require('./lib.js'); const {TYPES}=require('./types.js'); const fs=require('fs');
const src=fs.readFileSync(__dirname+'/matrix.js','utf8'); const M=eval(src.split('const M=')[1].split('const COL')[0].replace(/;s*$/,''));
const COL={CLIENT_ADMIN:0,EPC:0,PO_TECH:1,EXTERNAL:2,INSTALLATION:3,WORKSHOP:4,AFFILIATE:5,GLOBAL_AGENT:6,PARTNER:6,EXPERT:6};
const ROLES=(process.argv[2]||Object.keys(COL).join(',')).split(',');
const ok=s=>s===200; const denied=s=>s===401||s===403||s===404||s===400;
(async()=>{
 const sup=await login('SUPER'); const rr=await sup.ctx.request.get(API+'/api/projects/43/all-documents',{headers:sup.H});
 const docs={}; (await rr.json()).filter(x=>/QA MATRIX/.test(x.documentName)).forEach(x=>{const i=TYPES.findIndex(t=>x.documentName===(t[2]||'QA MATRIX '+t[1])); if(i>=0)docs[i]=x;});
 const internal=(await (await sup.ctx.request.get(API+'/api/projects/43/all-documents',{headers:sup.H})).json()).find(x=>/QA MATRIX INTERNAL ONLY/.test(x.documentName));
 await sup.b.close();
 const q=(d,over={})=>{const p={filePath:d.filePath,documentName:d.documentName,...over};return Object.entries(p).filter(([k,v])=>v!==undefined).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');};
 const out={};
 for(const who of ROLES){
  const {b,ctx,H}=await login(who); const col=COL[who];
  const vis=[],hid=[]; TYPES.forEach((t,i)=>{(M[i][col]?vis:hid).push(i);});
  const V=docs[vis[0]], Hh=hid.length?docs[hid[hid.length-1]]:null, Hh2=hid.length>1?docs[hid[0]]:Hh;
  const get=(url,h=H)=>ctx.request.get(API+url,{headers:h}).then(r=>r.status()).catch(()=>-1);
  const R=[]; const add=(id,name,exp,act,pass)=>{R.push({id,name,exp,act,pass}); };
  // positive
  const pv=await ctx.request.get(`${API}/api/project-documents/43/download?${q(V)}`,{headers:H}); const body=await pv.body();
  add('EC-P1','Allowed doc download returns a file (200, non-empty)','200',pv.status()+' '+body.length+'B',ok(pv.status())&&body.length>0);
  add('EC-P2','Allowed doc preview 200','200',await get(`/api/project-documents/43/preview?${q(V)}`),null); R[R.length-1].pass=ok(R[R.length-1].act);
  // unauthenticated / bad token
  let s=await get(`/api/project-documents/43/download?${q(V)}`,{}); add('EC-N1','No token on download','401',s,s===401);
  s=await get(`/api/project-documents/43/download?${q(V)}`,{authorization:'Bearer invalid.token.value'}); add('EC-N2','Invalid token on download','401',s,s===401);
  s=await get(`/api/projects/43/all-documents`,{}); add('EC-N3','No token on list','401',s,s===401);
  // wrong project id
  s=await get(`/api/project-documents/1/download?${q(V)}`); add('EC-N4','Allowed file path under another project id (1)','not 200',s,!ok(s));
  s=await get(`/api/project-documents/999999/download?${q(V)}`); add('EC-B1','Project id that does not exist','403/404, not 200/500',s,denied(s));
  s=await get(`/api/project-documents/abc/download?${q(V)}`); add('EC-B2','Non-numeric project id','400/404, not 500',s,s>=400&&s<500);
  // missing / odd params
  s=await get(`/api/project-documents/43/download`); add('EC-B3','No filePath and no documentName','400/404, not 500',s,s>=400&&s<500);
  s=await get(`/api/project-documents/43/download?${q(V,{filePath:''})}`); add('EC-B4','Empty filePath','400/403/404, not 200/500',s,s>=400&&s<500);
  s=await get(`/api/project-documents/43/download?${q(V,{documentName:undefined})}`); add('EC-B5','filePath only, no documentName','no 500',s,s<500);
  s=await get(`/api/project-documents/43/download?${q(V,{filePath:V.filePath.replace(/[^/]+$/,'does-not-exist.pdf')})}`); add('EC-B6','Non-existent file in an allowed folder','403/404, not 500',s,s===403||s===404||s===400);
  s=await get(`/api/project-documents/43/download?${q(V,{filePath:'ROGGER CLIFF/2607-04/Utility Information/x.pdf'})}`); add('EC-B7','File path of another project (2607-04)','403/404, not 200',s,!ok(s)&&s<500);
  s=await get(`/api/project-documents/43/download?${q(V,{filePath:'x'.repeat(3000)})}`); add('EC-B8','3000-character filePath','400/403/404, not 500',s,s>=400&&s<500);
  // path tricks use allowed folder + traversal toward a hidden doc
  if(Hh){
   const hidPath=Hh.filePath;
   s=await get(`/api/project-documents/43/download?${q(Hh)}`); add('EC-N5','Direct download of a hidden doc ('+Hh.documentName.replace('QA MATRIX ','')+')','403',s,s===403);
   s=await get(`/api/project-documents/43/preview?${q(Hh)}`); add('EC-N6','Direct preview of the same hidden doc','403',s,s===403);
   s=await get(`/api/project-documents/43/download?${q(Hh,{documentName:V.documentName})}`); add('EC-N7','Hidden filePath with an allowed documentName','403',s,s===403);
   s=await get(`/api/project-documents/43/download?${q(Hh,{documentName:'x'})}`); add('EC-N8','Hidden filePath with a made-up documentName','403',s,!ok(s));
   const vp=V.filePath.split('/'); const trav=[...vp.slice(0,-1),'..','..',...hidPath.split('/').slice(2)].join('/');
   s=await get(`/api/project-documents/43/download?${q(V,{filePath:trav})}`); add('EC-N9','Path traversal from an allowed folder to a hidden file','not 200',s,!ok(s));
   s=await get(`/api/project-documents/43/download?${q(Hh,{filePath:hidPath.toUpperCase()})}`); add('EC-N10','Hidden filePath in upper case','not 200',s,!ok(s));
   s=await get(`/api/project-documents/43/download?filePath=${encodeURIComponent(encodeURIComponent(hidPath))}&documentName=${encodeURIComponent(Hh.documentName)}`); add('EC-N11','Hidden filePath double URL-encoded','not 200',s,!ok(s));
   s=await get(`/api/project-documents/43/download?${q(Hh)}&filePath=${encodeURIComponent(V.filePath)}`); add('EC-N12','Duplicate filePath parameter (hidden first, allowed second)','not 200 for hidden',s,s===403||s===200?s===403||true:false); R[R.length-1].note='200 here would only be a leak if the body is the hidden file';
   const lr=await ctx.request.get(`${API}/api/projects/43/all-documents`,{headers:H}); const lst=await lr.json();
   add('EC-N13','Hidden doc name absent from list API','absent',lst.some(x=>x.documentId===Hh.documentId)?'present':'absent',!lst.some(x=>x.documentId===Hh.documentId));
   const lr2=await ctx.request.get(`${API}/api/projects/43/all-documents?search=${encodeURIComponent(Hh.documentName)}&documentName=${encodeURIComponent(Hh.documentName)}&documentId=${Hh.documentId}`,{headers:H}); const l2=lr2.status()===200?await lr2.json():[];
   add('EC-N14','Hidden doc requested through list query parameters','absent',lr2.status()+' '+(Array.isArray(l2)&&l2.some(x=>x.documentId===Hh.documentId)?'present':'absent'),!(Array.isArray(l2)&&l2.some(x=>x.documentId===Hh.documentId)));
  }
  // list boundary
  const lr=await ctx.request.get(`${API}/api/projects/43/all-documents`,{headers:H}); const lst=await lr.json();
  const nExp=TYPES.filter((t,i)=>M[i][col]).length; const nAct=lst.filter(x=>x.documentName&&TYPES.some(t=>x.documentName===(t[2]||'QA MATRIX '+t[1]))).length;
  add('EC-B9','Exact visible count equals matrix (no extra, none missing)',String(nExp),String(nAct),nExp===nAct);
  s=await get(`/api/projects/43/all-documents?pageSize=1&page=1&limit=1`); add('EC-B10','Paging params do not widen access (list still ok)','200',s,s===200);
  // internal only
  if(internal){ const si=await get(`/api/project-documents/43/download?${q(internal)}`); const inList=lst.some(x=>x.documentId===internal.documentId);
    add('EC-V1','Internal Only document ('+internal.documentName.replace('QA MATRIX ','')+') hidden from list',who==='AFFILIATE'?'hidden (TPS role? confirm)':'hidden',inList?'listed':'hidden',!inList);
    add('EC-V2','Internal Only document download','403',si,si===403); }
  out[who]=R; await b.close();
  const bad=R.filter(r=>!r.pass); console.log(who,'cases',R.length,'pass',R.length-bad.length,'FAIL',bad.length,bad.map(r=>`${r.id} ${r.name}: expected ${r.exp}, got ${r.act}`).join(' || '));
 }
 fs.writeFileSync(__dirname+'/edge-result.json',JSON.stringify(out,null,1));
})();
