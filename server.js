// Zevu backend — zero-dependency Node server (Render-ready)
// Serves the static app + /api/health + /api/chat
// Optional env: PORT (Render sets it), AI_API_URL, AI_API_KEY, AI_MODEL
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000,ROOT=__dirname;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.md':'text/markdown'};
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});res.end(JSON.stringify(obj));}
async function chat(message){
  const url=process.env.AI_API_URL,key=process.env.AI_API_KEY;
  if(url&&key){ // OpenAI-compatible chat completions endpoint
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model:process.env.AI_MODEL||'gpt-4o-mini',messages:[{role:'system',content:'You are Zevu, a helpful AI assistant. Jaddo is your mascot.'},{role:'user',content:message}]})});
    if(!r.ok)throw new Error('AI provider '+r.status);
    const d=await r.json();return d.choices?.[0]?.message?.content||'No reply.';
  }
  return 'Zevu backend is live. You said: "'+message+'". Set AI_API_URL + AI_API_KEY on Render for real AI replies.';
}
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='OPTIONS')return json(res,204,{});
  if(u.pathname==='/api/health')return json(res,200,{ok:true,app:'zevu',time:new Date().toISOString(),aiConfigured:!!(process.env.AI_API_URL&&process.env.AI_API_KEY)});
  if(u.pathname==='/api/connectors')return json(res,200,{connectors:[{id:'github',name:'GitHub',status:'available'},{id:'gmail',name:'Gmail',status:'available'},{id:'drive',name:'Google Drive',status:'available'},{id:'whatsapp',name:'WhatsApp',status:'available'}]});
  if(u.pathname==='/api/chat'&&req.method==='POST'){
    let body='';req.on('data',c=>{body+=c;if(body.length>1e6)req.destroy();});
    req.on('end',async()=>{try{const m=(JSON.parse(body||'{}').message||'').trim();if(!m)return json(res,400,{error:'message required'});json(res,200,{reply:await chat(m)});}catch(e){json(res,502,{error:String(e.message||e)});}});
    return;
  }
  let file=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
  if(!file.startsWith(ROOT))return json(res,403,{error:'forbidden'});
  fs.readFile(file,(err,data)=>{if(err){ // SPA fallback
      return fs.readFile(path.join(ROOT,'index.html'),(e2,d2)=>{if(e2)return json(res,404,{error:'not found'});res.writeHead(200,{'Content-Type':TYPES['.html']});res.end(d2);});}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});
});
server.listen(PORT,()=>console.log('Zevu listening on '+PORT));
