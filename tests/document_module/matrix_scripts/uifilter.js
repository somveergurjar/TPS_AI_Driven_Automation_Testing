// UI edge: Name filter with a hidden and an allowed document name per role
const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js');
const CASES={WORKSHOP:{hid:'COMMERCIAL CONTRACT',vis:'WORKSHOP FAT REPORT'},GLOBAL_AGENT:{hid:'COMMERCIAL CONTRACT',vis:'UTILITY INFORMATION'},PARTNER:{hid:'RISK ASSESSMENT',vis:'PROGRESS REPORT'},EXPERT:{hid:'RISK ASSESSMENT',vis:'PUNCH LIST'},PO_TECH:{hid:'COMMERCIAL QUOTATION',vis:'RISK ASSESSMENT'},EXTERNAL:{hid:'COMMERCIAL CONTRACT',vis:'COMMISSIONING REPORT'},INSTALLATION:{hid:'TPS FAT / ACCEPTANCE TEST PROTOCOL',vis:'WELDING QUALIFICATION RECORDS'},AFFILIATE:{hid:'COMMERCIAL CONTRACT',vis:'RISK ASSESSMENT'}};
(async()=>{ for(const who of (process.argv[2]||Object.keys(CASES).join(',')).split(',')){ try{ const {b,page}=await login(who); await toProjectDocs(page);
  await page.getByRole('button',{name:'Project',exact:true}).click(); await page.waitForTimeout(2500);
  const ths=await page.locator('thead th').allInnerTexts(); const ni=ths.findIndex(t=>/DOCUMENT NAME/i.test(t));
  const inp=page.locator('thead th').nth(ni).locator('input,[role="combobox"],button').last();
  const count=async(name)=>{ await page.locator('thead th').nth(ni).locator('input').first().fill(''); await page.locator('thead th').nth(ni).locator('input').first().fill('QA MATRIX '+name); await page.waitForTimeout(1500); return page.locator('tbody tr',{hasText:'QA MATRIX'}).count(); };
  const h=await count(CASES[who].hid), v=await count(CASES[who].vis);
  const total=await page.locator('body').innerText(); 
  console.log(who,'hidden-name filter rows =',h,(who==='AFFILIATE'?'(matrix: 0)':'(expect 0)'),'| allowed-name filter rows =',v,'(expect >=1)', h===0&&v>=1?'PASS':'FAIL'); await b.close(); }catch(e){console.log(who,'ERR',String(e).split('\n')[0].slice(0,100));}}})();
