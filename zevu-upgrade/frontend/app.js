const API=(window.ZEVU_CONFIG||{}).API_BASE||"http://localhost:8000";
const chat=document.getElementById("chat");
function bubble(text,who="ai"){const d=document.createElement("div");d.className="bubble "+who;d.textContent=text;chat.appendChild(d);d.scrollIntoView({behavior:"smooth"});return d;}
async function api(path,opts={}){const r=await fetch(API+path,{headers:{"Content-Type":"application/json"},...opts});if(!r.ok)throw new Error(await r.text());return r.json();}
// ZevuApprovalCard: shows exact payload + SHA-256 hash. Nothing sends without Approve.
window.ZevuApprovalCard=function(draft){
  const box=document.getElementById("approval");
  box.innerHTML=`<div class="approval"><h3>⚠️ Approval needed: ${draft.action}</h3>
  <pre>${JSON.stringify(draft.payload,null,2)}</pre>
  <p class="hash">SHA-256: ${draft.hash}</p>
  <div class="row"><button id="approveBtn">Approve & send</button><button id="rejectBtn">Reject</button></div></div>`;
  document.getElementById("approveBtn").onclick=async()=>{
    const res=await api("/drafts/"+draft.id+"/approve",{method:"POST",body:JSON.stringify({hash:draft.hash})});
    box.innerHTML="";bubble("Approved ✅ "+JSON.stringify(res.result));};
  document.getElementById("rejectBtn").onclick=async()=>{
    await api("/drafts/"+draft.id+"/reject",{method:"POST",body:"{}"});box.innerHTML="";bubble("Rejected. Nothing was sent.");};
};
async function send(text){
  if(!text.trim())return;bubble(text,"user");
  const wait=bubble("Zevu is thinking…");
  try{
    const res=await api("/chat",{method:"POST",body:JSON.stringify({user_id:"siva",message:text})});
    wait.textContent=res.reply;
    if(res.draft)ZevuApprovalCard(res.draft);
  }catch(e){wait.textContent="Backend not reachable. Start FastAPI server or update frontend/config.js API_BASE. Error: "+e.message;}
}
document.getElementById("composer").onsubmit=e=>{e.preventDefault();const i=document.getElementById("msg");send(i.value);i.value="";};
document.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>send(b.dataset.q));
document.getElementById("connectBtn").onclick=()=>{window.location.href=API+"/auth/google/login?user_id=siva";};
document.getElementById("musicBtn").onclick=async()=>{
  const prompt=document.getElementById("musicPrompt").value||"calm piano music";
  const st=document.getElementById("musicStatus");st.textContent="Generating music…";
  try{const res=await api("/music/generate",{method:"POST",body:JSON.stringify({prompt,duration:15})});
    document.getElementById("player").src=res.audio_url;st.textContent=res.note||"Ready. Press play ▶";}
  catch(e){st.textContent="Music backend error: "+e.message;}
};
bubble("Hello Siva 👋 I am Zevu AI. Ask me anything — jobs, code, mail, music. External actions always need your approval first.");
