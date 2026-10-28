const {login,API}=require('./lib.js');
(async()=>{
 const sup=await login('SUPER'); const docs=await (await sup.ctx.request.get(API+'/api/projects/43/all-documents',{headers:sup.H})).json(); await sup.b.close();
 const hid=docs.find(x=>x.documentName==='QA MATRIX COMMERCIAL CONTRACT'); const vis=docs.find(x=>x.documentName==='QA MATRIX PROGRESS REPORT');
 console.log('hidden path',hid.filePath,'| visible path',vis.filePath);
 const {b,ctx,H}=await login(process.argv[2]||'WORKSHOP');
 const tryit=async(label,url)=>{ const r=await ctx.request.get(API+url,{headers:H}); const t=await r.text(); let f='';
   try{const j=JSON.parse(t); if(j.url){const g=await ctx.request.get(j.url,{headers:{}}); f=' -> blob '+g.status()+' '+g.headers()['content-type']+' '+(await g.body()).length+'B';}}catch(e){}
   console.log(label.padEnd(46),r.status(),t.slice(0,110).replace(/sig=[^"&]+/,'sig=…').replace(/\n/g,' '),f); };
 const e=encodeURIComponent; const en=(p,n)=>`filePath=${e(p)}&documentName=${e(n)}`;
 await tryit('hidden direct (control)',`/api/project-documents/43/download?${en(hid.filePath,hid.documentName)}`);
 await tryit('hidden double-encoded',`/api/project-documents/43/download?filePath=${e(e(hid.filePath))}&documentName=${e(hid.documentName)}`);
 await tryit('hidden, no documentName',`/api/project-documents/43/download?filePath=${e(hid.filePath)}`);
 await tryit('hidden, skipAudit=true',`/api/project-documents/43/download?filePath=${e(hid.filePath)}&skipAudit=true`);
 await tryit('hidden, leading slash',`/api/project-documents/43/download?filePath=${e('/'+hid.filePath)}&documentName=${e(hid.documentName)}`);
 await tryit('hidden, ./ segment',`/api/project-documents/43/download?filePath=${e(hid.filePath.replace('/2609-01/','/2609-01/./'))}&documentName=${e(hid.documentName)}`);
await tryit('hidden, backslashes',`/api/project-documents/43/download?filePath=${e(hid.filePath.split('/').join(String.fromCharCode(92)))}&documentName=${e(hid.documentName)}`);
 await tryit('hidden, trailing space',`/api/project-documents/43/download?filePath=${e(hid.filePath+' ')}&documentName=${e(hid.documentName)}`);
 await tryit('hidden, uppercase ext',`/api/project-documents/43/download?filePath=${e(hid.filePath.replace('.pdf','.PDF'))}&documentName=${e(hid.documentName)}`);
 await tryit('hidden preview, no documentName',`/api/project-documents/43/preview?filePath=${e(hid.filePath)}`);
 await tryit('hidden PREVIEW, project id 1',`/api/project-documents/1/preview?${en(hid.filePath,hid.documentName)}`);
 await tryit('hidden, project id 1',`/api/project-documents/1/download?${en(hid.filePath,hid.documentName)}`);
 await tryit('hidden, project id 999999',`/api/project-documents/999999/download?${en(hid.filePath,hid.documentName)}`);
 await tryit('nonexistent file, allowed folder',`/api/project-documents/43/download?${en(vis.filePath.replace(/[^/]+$/,'nope.pdf'),'x')}`);
 await tryit('allowed doc, project id 1',`/api/project-documents/1/download?${en(vis.filePath,vis.documentName)}`);
 await b.close();})();
