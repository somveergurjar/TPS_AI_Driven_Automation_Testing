const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js'); const {TYPES}=require('./types.js'); const fs=require('fs');
const S=__dirname; fs.mkdirSync(S+'/pdfs',{recursive:true}); const only=process.argv[2]; // index or 'all'
(async()=>{
 const {b,ctx,page}=await login('SUPER'); await toProjectDocs(page);
 const idx=only==='rest'?TYPES.map((_,i)=>i).slice(1):only==='new'?TYPES.map((_,i)=>i).slice(14,27):only==='new2'?TYPES.map((_,i)=>i).slice(27,42):only==='new3'?TYPES.map((_,i)=>i).slice(42):[+only];
 for(const i of idx){
  const [cat,typ]=TYPES[i]; const name=TYPES[i][2]||('QA MATRIX '+typ); const pdf=S+'/pdfs/qa-matrix-'+i+'.pdf';
  const isPhoto=typ==='PHOTO / VIDEO'; const file=isPhoto?S+'/pdfs/qa-matrix-'+i+'.jpg':pdf; fs.copyFileSync(isPhoto?S+'/photo.jpg':'c:/Users/dell/Documents/GitHub/TPS_AI_Driven_Automation_Testing/test-data/calibration-certificate-rev1.pdf',file);
  await page.getByRole('button',{name:'Project',exact:true}).click(); await page.waitForTimeout(1500);
  await page.getByRole('button',{name:'Upload Document'}).click(); await page.waitForTimeout(2500);
  await page.getByPlaceholder('ENTER DOCUMENT NAME').fill(name);
  const sels=page.locator('select');
  await sels.nth(0).selectOption({label:cat}); await page.waitForTimeout(800);
  await sels.nth(1).selectOption({label:typ});
  await sels.nth(2).selectOption({label:'TPS'});
  await sels.nth(3).selectOption({label:'AUTHORIZED ACCESS'});
  fs.appendFileSync(file,Buffer.from(String.fromCharCode(10)+'% qa matrix '+i+' '+Date.now()+String.fromCharCode(10))); await page.locator('input[type="file"]').first().setInputFiles(file); await page.waitForTimeout(1500);
  await page.getByPlaceholder(/REMARKS/i).fill('QA matrix test').catch(()=>{}); await page.getByRole('button',{name:'Save Document'}).click(); await page.getByText('Saving...').waitFor({state:'detached',timeout:40000}).catch(()=>{}); await page.waitForTimeout(3000);
  const txt=(await page.locator('body').innerText()).replace(/\n+/g,' | ');
  console.log(i,typ,'=>',page.url().slice(-60),'|',txt.slice(txt.indexOf('Overview')>0?0:0,0)||'', /PD\d{5}/.exec(txt)?.[0]);
  await page.screenshot({path:S+'/up'+i+'.png'});
  if(only!=='rest'&&only!=='new'&&only!=='new2'&&only!=='new3')break;
  // return to project docs
  await page.getByRole('button',{name:'Cancel'}).click({timeout:3000}).catch(()=>{});
  await page.waitForTimeout(1500);
 }
 await b.close();
})();
