// Zevu browser worker: runs ONLY approved jobs. Deploy separately with Playwright.
// Env: WORKER_TOKEN (optional; if set, required on /jobs — set same value as backend BROWSER_WORKER_TOKEN), PORT. Never stores user passwords; uses official
// OAuth/session provided by user in worker browser profile (WORKER_PROFILE_DIR).
const http=require('http'),crypto=require('crypto');
const ok=(req)=>{const t=process.env.WORKER_TOKEN||'';if(!t)return true;const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+t);return a.length===b.length&&crypto.timingSafeEqual(a,b)};
async function runJob(job){let pw;try{pw=require('playwright')}catch{return{status:'blocked',reason:'playwright_not_installed',submitted:false}}
 const ctx=await pw.chromium.launchPersistentContext(process.env.WORKER_PROFILE_DIR||'/tmp/zevu-profile',{headless:true});
 try{const page=await ctx.newPage();await page.goto(job.url,{waitUntil:'domcontentloaded',timeout:30000});
  if(job.draft)await page.keyboard.type(job.draft).catch(()=>{});
  const shot=await page.screenshot({type:'png'}); // proof BEFORE submit; submit only if job.approved===true
  let submitted=false;if(job.approved===true&&job.submitSelector){await page.click(job.submitSelector);submitted=true;await page.waitForTimeout(1500)}
  return{status:submitted?'submitted':'ready_for_review',submitted,proofPngBase64:shot.toString('base64'),url:page.url()}}
 finally{await ctx.close()}}
const server=http.createServer((req,res)=>{const j=(c,o)=>{res.writeHead(c,{'content-type':'application/json'});res.end(JSON.stringify(o))};
 if(req.url==='/health')return j(200,{ok:true,worker:'zevu-browser',configured:true,tokenConfigured:!!process.env.WORKER_TOKEN});
 if(req.method!=='POST'||req.url!=='/jobs')return j(404,{error:'not found'});
 if(!ok(req))return j(401,{error:'unauthorized'});
 let b='';req.on('data',d=>b+=d);req.on('end',async()=>{try{const job=JSON.parse(b||'{}');
  if(!job.url||job.approved!==true)return j(400,{error:'approved job with url required',submitted:false});
  j(200,await runJob(job))}catch(e){j(500,{error:String(e.message||e),submitted:false})}})});
if(require.main===module)server.listen(process.env.PORT||8790,()=>console.log('zevu worker listening'));
module.exports={runJob,server};
