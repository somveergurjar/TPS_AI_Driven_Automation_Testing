const R='c:/Users/dell/Documents/GitHub/TPS_AI_Driven_Automation_Testing/';
require(R+'node_modules/dotenv').config({path:R+'.env'});
const {chromium}=require(R+'node_modules/@playwright/test');
exports.API='https://tps-api-development-bmcjbhcma3e7ecaq.southeastasia-01.azurewebsites.net';
exports.CR={SUPER:['USER_EMAIL','USER_PASSWORD'],AFFILIATE:['AFFILIATE_EMAIL','AFFILIATE_PASSWORD'],CLIENT_ADMIN:['CLIENT_ADMIN_EMAIL','CLIENT_ADMIN_PASSWORD'],PO_TECH:['PO_TECH_EMAIL','PO_TECH_PASSWORD'],WORKSHOP:['WORKSHOP_EMAIL','WORKSHOP_PASSWORD'],INSTALLATION:['INSTALLATION_EMAIL','INSTALLATION_PASSWORD'],EPC:['EPC_EMAIL','EPC_PASSWORD'],GLOBAL_AGENT:['GLOBAL_AGENT_EMAIL','GLOBAL_AGENT_PASSWORD'],PARTNER:['PARTNER_EMAIL','PARTNER_PASSWORD'],EXPERT:['EXPERT_EMAIL','EXPERT_PASSWORD'],EXTERNAL:['EXTERNAL_EMAIL','EXTERNAL_PASSWORD']};
exports.login=async(who)=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}}); const page=await ctx.newPage();
  const [e,p]=exports.CR[who];
  await page.goto(process.env.LOGIN_URL,{waitUntil:'domcontentloaded',timeout:90000});
  await page.fill('input[type="email"]',process.env[e]); await page.fill('input[type="password"]',process.env[p]);
  await page.click('button:has-text("Continue to Verification")'); await page.waitForTimeout(7000);
  const tok=await page.evaluate(()=>localStorage.getItem('authToken'));
  return {b,ctx,page,H:{authorization:'Bearer '+tok},tok};
};
exports.openTab=async(ctx,path,wait=9000)=>{const t=await ctx.newPage();const calls=[];t.on('response',r=>{if(/\/api\//.test(r.url()))calls.push(r.status()+' '+r.request().method()+' '+r.url().split('/api/')[1].slice(0,100))});await t.goto(process.env.BASE_URL+path,{waitUntil:'domcontentloaded'});await t.waitForTimeout(wait);return {t,calls};};
