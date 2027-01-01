// Zevu backend — zero-dependency Node server (Render-ready)
// Serves the static app + /api/health + /api/chat
// Env (Render > Environment only, never commit keys): PORT, GEMINI_API_KEY, GEMINI_MODEL, CLAUDE_API_KEY, CLAUDE_MODEL
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000,ROOT=__dirname;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.md':'text/markdown'};
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});res.end(JSON.stringify(obj));}
const SYSTEM='You are Zevu, a helpful AI assistant by KURUVA SIVA. Jaddo is your mascot.';
async function chat(message){
  if(process.env.GEMINI_API_KEY){
    const model=process.env.GEMINI_MODEL||'gemini-2.0-flash';
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:SYSTEM}]},contents:[{role:'user',parts:[{text:message}]}]})});
    if(!r.ok)throw new Error('Gemini provider '+r.status);
    const d=await r.json();return d.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'No reply.';
  }
  if(process.env.CLAUDE_API_KEY){
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':process.env.CLAUDE_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:process.env.CLAUDE_MODEL||'claude-sonnet-4-5',max_tokens:1024,system:SYSTEM,messages:[{role:'user',content:message}]})});
    if(!r.ok)throw new Error('Claude provider '+r.status);
    const d=await r.json();return d.content?.map(c=>c.text||'').join('')||'No reply.';
  }
  return 'Zevu backend is live. Add GEMINI_API_KEY in Render > Environment for real AI replies (see backend/README.md).';
}
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='OPTIONS')return json(res,204,{});
  if(u.pathname==='/api/health')return json(res,200,{ok:true,app:'zevu',time:new Date().toISOString(),aiConfigured:!!(process.env.GEMINI_API_KEY||process.env.CLAUDE_API_KEY),provider:process.env.GEMINI_API_KEY?'gemini':process.env.CLAUDE_API_KEY?'claude':null});
  if(u.pathname==='/api/connectors')return json(res,200,{connectors:[{id:'github',name:'GitHub',status:'available'},{id:'gmail',name:'Gmail',status:'available'},{id:'drive',name:'Google Drive',status:'available'},{id:'whatsapp',name:'WhatsApp',status:'available'}]});
  if((u.pathname==='/api/chat'||u.pathname==='/chat')&&req.method==='POST'){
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
