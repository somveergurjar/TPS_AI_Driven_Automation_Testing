// Project Documents matrix check. node matrix.js [ROLES,comma] ; rows = types.js order. Columns: CA/EPC, PO Tech, Automation, Installation, Workshop, Affiliates, GlobalAgent/Partner/Expert
const {login,API}=require('./lib.js'); const {TYPES}=require('./types.js'); const fs=require('fs');
const M=[ // [POCT/EPC,POTO,AUTO,INST,WORK,AFF,GPE]
[1,0,1,1,0,0,0],[1,0,1,1,0,0,0],[1,0,0,0,0,0,0],[1,0,0,0,0,0,0],
[1,1,1,1,0,1,0],[1,1,1,1,0,1,1],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,1,1,0,1,1],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],
[1,1,1,1,1,1,1],[1,1,1,1,1,1,1],[1,1,1,1,1,1,1],[1,1,1,1,0,1,1],[1,1,0,1,0,1,0],[1,1,1,1,1,1,1],[1,1,1,1,0,1,0],[1,1,0,1,0,1,0],[1,1,0,1,1,1,1],
[1,1,0,0,1,0,1],[1,1,0,1,1,0,1],[1,1,0,1,1,0,0],[0,0,0,0,0,0,0],
[1,1,0,1,1,0,0],[1,1,0,1,1,0,0],[1,1,0,1,1,0,0],[1,1,0,1,1,0,0],[1,1,0,1,1,0,0],[1,1,0,0,1,0,0],[1,1,0,0,1,0,0],
[1,1,0,1,0,0,1],[1,1,1,1,0,0,1],[1,1,1,1,0,0,1],[1,1,0,1,0,0,1],
[1,1,0,1,1,0,0],[1,0,0,0,1,0,0],[1,1,0,0,0,0,0],[1,1,1,1,0,1,1],
[1,1,1,1,0,1,1],[1,1,1,1,0,1,0],[1,1,1,1,0,1,1],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,1,1,0,1,0],[1,1,0,0,0,0,0],
[1,1,0,0,0,0,1],[1,1,0,0,0,0,1],[1,1,0,0,0,0,1],[1,1,0,0,0,0,1],[1,1,0,0,0,0,0],[1,1,1,0,0,0,0],[1,1,0,1,0,0,0],[1,1,1,1,0,0,1],[1,1,0,1,0,0,1],[1,1,1,1,0,0,1],[1,1,0,0,0,0,0],[1,1,0,0,0,0,0],
[1,1,1,1,0,1,0],[1,1,1,1,0,1,1],[1,1,1,1,0,1,1],[1,1,1,1,0,1,1]];
const COL={SUPER:null,CLIENT_ADMIN:0,EPC:0,PO_TECH:1,EXTERNAL:2,INSTALLATION:3,WORKSHOP:4,AFFILIATE:5,GLOBAL_AGENT:6,PARTNER:6,EXPERT:6};
const ROLES=(process.argv[2]||Object.keys(COL).join(',')).split(',');
(async()=>{
 const sup=await login('SUPER'); const rr=await sup.ctx.request.get(API+'/api/projects/43/all-documents',{headers:sup.H});
 const docs={}; (await rr.json()).filter(x=>/QA MATRIX/.test(x.documentName)).forEach(x=>{const i=TYPES.findIndex(t=>x.documentName===(t[2]||'QA MATRIX '+t[1])); if(i>=0)docs[i]=x;}); await sup.b.close();
 console.log('docs found',Object.keys(docs).length,'of',TYPES.length);
 const res={};
 for(const who of ROLES){
  const {b,ctx,H}=await login(who);
  const lr=await ctx.request.get(API+'/api/projects/43/all-documents',{headers:H});
  const vis=lr.status()===200?(await lr.json()).filter(x=>/QA MATRIX/.test(x.documentName)).map(x=>x.documentId):[];
  const rows=[];
  for(let i=0;i<TYPES.length;i++){ const d=docs[i]; const exp=COL[who]===null?true:!!M[i][COL[who]]; const q=`filePath=${encodeURIComponent(d.filePath)}&documentName=${encodeURIComponent(d.documentName)}`;
   const [pv,dl]=await Promise.all(['preview','download'].map(a=>ctx.request.get(`${API}/api/project-documents/43/${a}?${q}`,{headers:H}).then(r=>r.status())));
   const listed=vis.includes(d.documentId); rows.push({i,type:TYPES[i][1],exp,listed,pv,dl,ok:listed===exp&&(pv===200)===exp&&(dl===200)===exp}); }
  const bad=rows.filter(r=>!r.ok); res[who]={listStatus:lr.status(),rows};
  console.log(who,'visible',vis.length,'expected',rows.filter(r=>r.exp).length,'|',bad.length?'FAIL':'PASS','|',bad.map(r=>`#${r.i<2?2:r.i+1} ${r.type} (exp ${r.exp?'see':'hide'}, listed ${r.listed}, pv ${r.pv}, dl ${r.dl})`).join(' ; '));
  await b.close();
 }
 fs.writeFileSync(__dirname+'/matrix-result.json',JSON.stringify(res,null,1));
})();
