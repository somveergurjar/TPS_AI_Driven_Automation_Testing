const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js'); const fs=require('fs');
(async()=>{ const who=process.argv[2]||'WORKSHOP'; const {b,page}=await login(who); await toProjectDocs(page);
 await page.getByRole('button',{name:'Project',exact:true}).click(); await page.waitForTimeout(2500);
 const hdr=async()=>JSON.stringify((await page.locator('button').allInnerTexts()).map(x=>x.trim()).filter(x=>/zip|download|selected|clear/i.test(x)));
 console.log('before',await hdr());
 await page.locator('thead input[type="checkbox"]').first().check(); await page.waitForTimeout(1000); console.log('after select',await hdr());
 const z=page.getByRole('button',{name:/zip/i}).first(); console.log('zip count',await z.count());
 if(await z.count()){ console.log('enabled',await z.isEnabled()); const calls=[]; page.on('request',r=>{if(/\/api\//.test(r.url())&&!/column-pref|search-history/.test(r.url()))calls.push(r.method()+' '+r.url().split('/api/')[1].slice(0,160)+(r.postData()?' BODY '+r.postData().slice(0,400):''))});
  const [dl]=await Promise.all([page.waitForEvent('download',{timeout:60000}).catch(()=>null),z.click()]); await page.waitForTimeout(3000); console.log(calls.join('\n'));
  if(dl){const p=__dirname+'/z_'+who+'.zip'; await dl.saveAs(p); console.log('zip',dl.suggestedFilename(),fs.statSync(p).size);} }
 await b.close();})();
