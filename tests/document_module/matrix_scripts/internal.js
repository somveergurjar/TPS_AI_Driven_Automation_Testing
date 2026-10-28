// creates one Internal Only Progress Report on 2609-01 for the visibility edge case
const {login}=require('./lib.js'); const {toProjectDocs}=require('./nav.js'); const fs=require('fs');
(async()=>{ const {b,page}=await login('SUPER'); await toProjectDocs(page);
 await page.getByRole('button',{name:'Project',exact:true}).click(); await page.waitForTimeout(1500);
 await page.getByRole('button',{name:'Upload Document'}).click(); await page.waitForTimeout(2500);
 await page.getByPlaceholder('ENTER DOCUMENT NAME').fill('QA MATRIX INTERNAL ONLY PROGRESS REPORT');
 const s=page.locator('select'); await s.nth(0).selectOption({label:'PROJECT MANAGEMENT'}); await page.waitForTimeout(800); await s.nth(1).selectOption({label:'PROGRESS REPORT'}); await s.nth(2).selectOption({label:'TPS'}); await s.nth(3).selectOption({label:'INTERNAL ONLY'});
 fs.mkdirSync(__dirname+'/pdfs',{recursive:true}); fs.copyFileSync('c:/Users/dell/Documents/GitHub/TPS_AI_Driven_Automation_Testing/test-data/calibration-certificate-rev1.pdf',__dirname+'/pdfs/qa-internal.pdf');
 await page.locator('input[type="file"]').first().setInputFiles(__dirname+'/pdfs/qa-internal.pdf'); await page.waitForTimeout(1500);
 await page.getByRole('button',{name:'Save Document'}).click(); await page.waitForTimeout(8000);
 console.log('saved'); await b.close(); fs.rmSync(__dirname+'/pdfs',{recursive:true,force:true});})();
