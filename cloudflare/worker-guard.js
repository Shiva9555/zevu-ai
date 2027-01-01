// CORS + auth + payload + rate-limit guard for Zevu Worker.
// Browser-only secret is not DRM: strict Origin + optional Bearer + caps + IP rate limit.
export function parseAllowedOrigins(env){
  const raw=env.ALLOWED_ORIGINS||"https://shiva9555.github.io";
  return new Set(raw.split(",").map(s=>s.trim()).filter(Boolean));
}
export function buildCorsHeaders(origin,allowedOrigins){
  return {"Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"null",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Access-Control-Allow-Headers":"Content-Type, Authorization, X-Zevu-Client","Vary":"Origin"};
}
async function timingSafeEqual(a,b){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",enc.encode("zevu-auth-check"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const [x,y]=await Promise.all([crypto.subtle.sign("HMAC",key,enc.encode(a)),crypto.subtle.sign("HMAC",key,enc.encode(b))]);
  const A=new Uint8Array(x),B=new Uint8Array(y); if(A.length!==B.length)return false;
  let d=0; for(let i=0;i<A.length;i++)d|=A[i]^B[i]; return d===0;
}
export async function verifyRequestAuth(request,env){
  if(!env.ZEVU_PROXY_TOKEN)return{ok:true};
  const auth=request.headers.get("Authorization")||"";
  const token=auth.startsWith("Bearer ")?auth.slice(7).trim():"";
  if(!token||!(await timingSafeEqual(token,env.ZEVU_PROXY_TOKEN)))return{ok:false,status:401,error:"Unauthorized"};
  return{ok:true};
}
export async function enforceGuardrails(request,env,origin,allowedOrigins){
  const cors=buildCorsHeaders(origin,allowedOrigins);
  if(!allowedOrigins.has(origin))return{blocked:Response.json({error:"Origin not allowed"},{status:403,headers:cors})};
  const len=Number(request.headers.get("Content-Length")||0);
  if(len>Number(env.MAX_BODY_BYTES||65536))return{blocked:Response.json({error:"Payload too large"},{status:413,headers:cors})};
  const auth=await verifyRequestAuth(request,env);
  if(!auth.ok)return{blocked:Response.json({error:auth.error},{status:auth.status,headers:cors})};
  if(env.ZEVU_RATE_LIMITER){
    const ip=request.headers.get("CF-Connecting-IP")||"anon";
    const {success}=await env.ZEVU_RATE_LIMITER.limit({key:`zevu:${ip}`});
    if(!success)return{blocked:Response.json({error:"Rate limit exceeded"},{status:429,headers:cors})};
  }
  return{blocked:null,cors};
}
