// Persistent DB adapter (Step 2): Supabase/Postgres REST when configured, else in-memory.
// Env: SUPABASE_URL + SUPABASE_SERVICE_KEY (server only). Tables: zevu_kv(key text pk, value jsonb)
const configured=()=>!!(process.env.SUPABASE_URL&&process.env.SUPABASE_SERVICE_KEY);
async function kvSet(key,value){if(!configured())return{stored:false,reason:'not_configured'};
 const r=await fetch(process.env.SUPABASE_URL+'/rest/v1/zevu_kv',{method:'POST',headers:{apikey:process.env.SUPABASE_SERVICE_KEY,authorization:'Bearer '+process.env.SUPABASE_SERVICE_KEY,'content-type':'application/json',prefer:'resolution=merge-duplicates'},body:JSON.stringify({key,value})});
 return{stored:r.ok,status:r.status}}
async function kvGet(key){if(!configured())return null;
 const r=await fetch(process.env.SUPABASE_URL+'/rest/v1/zevu_kv?key=eq.'+encodeURIComponent(key)+'&select=value',{headers:{apikey:process.env.SUPABASE_SERVICE_KEY,authorization:'Bearer '+process.env.SUPABASE_SERVICE_KEY}});
 const rows=await r.json().catch(()=>[]);return rows[0]?.value??null}
module.exports={configured,kvSet,kvGet};
