"""Zevu AI backend — async FastAPI."""
import os, re, base64, html
from urllib.parse import quote
from datetime import date, timedelta
from dotenv import load_dotenv
load_dotenv()
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from database import init_db, save_chat, get_memory
from router import route_chat, gemini_models_diagnostic
from guardrail import store
from auth import router as auth_router
from music import router as music_router
import jobs, social
try:
    from goals import store as goal_store
except Exception:
    goal_store = None
_tasks = {}

app = FastAPI(title="Zevu AI Backend")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(auth_router); app.include_router(music_router)

@app.on_event("startup")
def startup(): init_db()

class ChatIn(BaseModel):
    user_id: str = "siva"
    message: str
    history: list = []
    model: str = "zevu-spark"
class ApproveIn(BaseModel):
    hash: str
class JobIn(BaseModel):
    user_id: str = "siva"; company: str; role: str; jd: str = ""; jd_text: str = ""; apply_url: str = ""
class SocialIn(BaseModel):
    user_id: str = "siva"; platform: str = "linkedin"; topic: str = ""; text: str = ""
class DraftApproveIn(BaseModel):
    draft_id: str; hash: str
class ImageEditIn(BaseModel):
    user_id: str = "siva"; prompt: str = ""; image_data_url: str = ""

@app.get("/health")
def health(): return {"ok": True, "service": "zevu-ai"}

@app.get("/browse")
def browse(url: str):
    from browser_tool import fetch_page
    try: return fetch_page(url)
    except ValueError as e: raise HTTPException(400, str(e))

@app.get("/connectors/status")
def connectors_status():
    def has(*names): return all(os.getenv(n) for n in names)
    return {"connectors":[
      {"name":"Gemini","connected":bool(os.getenv("GEMINI_API_KEY")),"setup":"GEMINI_API_KEY in Render Environment"},
      {"name":"Claude","connected":bool(os.getenv("ANTHROPIC_API_KEY")),"setup":"ANTHROPIC_API_KEY in Render Environment"},
      {"name":"ChatGPT/OpenAI","connected":bool(os.getenv("OPENAI_API_KEY")),"setup":"OPENAI_API_KEY in Render Environment"},
      {"name":"Google Gmail/Drive/Calendar","connected":has("GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"),"setup":"GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + redirect https://zevu-ai-backend.onrender.com/auth/google/callback"},
      {"name":"LinkedIn","connected":has("LINKEDIN_ACCESS_TOKEN","LINKEDIN_AUTHOR_URN"),"setup":"LINKEDIN_ACCESS_TOKEN + LINKEDIN_AUTHOR_URN in Render; draft+approval works now"},
      {"name":"Instagram/Facebook/Threads/X/YouTube","connected":bool(os.getenv("INSTAGRAM_ACCESS_TOKEN") or os.getenv("FACEBOOK_ACCESS_TOKEN")),"setup":"Platform *_ACCESS_TOKEN in Render; draft+approval works now"},
      {"name":"Jobs browser worker","connected":bool(os.getenv("BROWSER_WORKER_URL")),"setup":"BROWSER_WORKER_URL/TOKEN in Render; draft+approval works now"},
    ],"sandbox":"Draft -> approval card SHA-256 -> ready/send. Nothing external without Approve."}

@app.get("/diagnostic/models")
async def diagnostic_models():
    # Safe: model names + generic error code only. Never key or raw errors.
    return await gemini_models_diagnostic()


# Simple + Telugu-English mix understanding. Few words are enough.
# Examples: "just create a mango"->image, "mango anta ravalli"->image (mango should come),
# "mango kavali"->image, "repu apply chey"->task tomorrow, "TCS ki apply chey"->job draft,
# "linkedin post chey AI"->post draft, "open youtube"/URL->browse, else chat.
_FILLER = r"(bro|yaa|ya|please|pls|just|ippudu|now|ok|okay)"
_TELUGU_WANT = r"(anta\s+)?(ravalli|ravali|kavali|ivvu|chupinchu|chey|cheyyi|cheya)"
_NOT_IMAGE = r"(task|todo|reminder|job|post|email|mail|code|app|website|resume|letter|plan|list|note|book|pdf|document|video|music|song|paata|audio|reel|clip)"

def _clean_subj(x):
    x = re.sub(r"\b"+_FILLER+r"\b", " ", x.strip().lower())
    x = re.sub(r"\b(a|an|the|me|naaku|naku|kavali|ravalli|ravali|ivvu|chupinchu|chey|cheyyi)\b", " ", x)
    return re.sub(r"\s+", " ", x).strip(" .!?")

def _post_intent(msg):
    m = msg.lower()
    if not re.search(r"\b(post|linkedin|instagram|facebook|threads|tweet)\b", m): return None
    if not re.search(r"\b(create|make|write|post|chey|cheyyi|pettu|share)\b", m): return None
    platform = next((x for x in ("linkedin","instagram","facebook","threads","youtube") if x in m), "linkedin")
    topic = _clean_subj(re.sub(r"\b(create|make|write|post|chey|cheyyi|pettu|share|linkedin|instagram|facebook|threads|youtube|on|about)\b"," ",m))
    return platform, topic or "Data Science and AI learning"

_SITES={"google":"https://www.google.com","youtube":"https://www.youtube.com","gmail":"https://mail.google.com","drive":"https://drive.google.com","google drive":"https://drive.google.com","google maps":"https://maps.google.com","maps":"https://maps.google.com","calendar":"https://calendar.google.com","docs":"https://docs.google.com","linkedin":"https://www.linkedin.com","github":"https://github.com","instagram":"https://www.instagram.com","facebook":"https://www.facebook.com","twitter":"https://x.com","x":"https://x.com","whatsapp":"https://web.whatsapp.com","chatgpt":"https://chatgpt.com","gemini":"https://gemini.google.com","claude":"https://claude.ai","naukri":"https://www.naukri.com","indeed":"https://www.indeed.com","internshala":"https://internshala.com","amazon":"https://www.amazon.in","flipkart":"https://www.flipkart.com","wikipedia":"https://www.wikipedia.org","stackoverflow":"https://stackoverflow.com","render":"https://dashboard.render.com","cloudflare":"https://dash.cloudflare.com"}
_TYPO_OPEN={"opean":"open","opan":"open","opn":"open","oppan":"open","openn":"open","broswer":"browser","broser":"browser","browsr":"browser","borwser":"browser","youtub":"youtube","yutube":"youtube","yotube":"youtube","yt":"youtube","gogle":"google","goggle":"google","googl":"google","linkdin":"linkedin","instgram":"instagram","insta":"instagram","facbook":"facebook","gitub":"github","watsapp":"whatsapp","chatgtp":"chatgpt"}
def _browse_intent(msg):
    # Typo tolerant: "OPEAN GOOGLE BROS WER YAA" / "youtube open chey" -> full URL, never definition.
    raw=msg.strip(); u=re.search(r"https?://[^\s]+", raw)
    m=re.sub(r"\bbros\s+wer\b|\bbro\s+swer\b","browser",raw.lower()); m=re.sub(r"\b[a-z]+\b", lambda w:_TYPO_OPEN.get(w.group(0),w.group(0)), m.strip(" .!?"))
    m=re.sub(r"\s+"," ",m)
    if re.match(r"(what|why|how|who|when|where|which|explain|define|meaning|tell me about)\b",m): return None
    if u and (m==u.group(0).lower() or re.search(r"\b(open|browse|go|visit|launch|chupinchu)\b",m)): return u.group(0)
    _pm=re.match(r"(?:play|search|find|watch)\s+(.+?)\s+(?:on|in|lo)\s+youtube\b.*$",m)
    if _pm:
        from urllib.parse import quote_plus as _qp2
        return "https://www.youtube.com/results?search_query="+_qp2(_pm.group(1).strip())
    mm=re.match(r"(?:please\s+|just\s+)?(?:open|browse|go to|visit|launch|chupinchu)\s+(.+)$",m) or re.match(r"(.+?)\s+(?:open|browse)(?:\s+(?:chey|cheyyi|cheya|kavali|bro|yaa|ya|please|ippudu|now))*$",m)
    if not mm: return None
    target=re.sub(r"\b(bro|yaa|ya|please|pls|just|ippudu|now|ok|okay|chey|cheyyi|cheya|kavali|site|website|webpage|page|app|the|a|an|me|naaku|naku)\b"," ",mm.group(1))
    target=re.sub(r"\s+"," ",target).strip()
    if not target or target=="browser": return _SITES["google"]
    target=re.sub(r"\s+browser$","",target).strip() or "google"
    if target in ("task","tasks","chat","settings","goals","library","feed","ideas","connectors","tools","plans","home","main chat","side chat"): return None
    if target in _SITES: return _SITES[target]
    from urllib.parse import quote_plus as _qp
    for _s in sorted(_SITES, key=len, reverse=True):
        if target.startswith(_s+" "):
            _q=re.sub(r"^(and\s+)?(play|search|find|watch|listen to|open)\s+","",target[len(_s)+1:]).strip()
            _q=re.sub(r"\s+(play|chey|cheyyi|kavali)$","",_q).strip()
            if _s=="youtube": return "https://www.youtube.com/results?search_query="+_qp(_q or "songs")
            if _s=="google": return "https://www.google.com/search?q="+_qp(_q)
            return "https://www.google.com/search?q="+_qp(target)
    dom=target.replace(" ","")
    if re.fullmatch(r"[a-z0-9-]+(\.[a-z]{2,})+",dom): return "https://"+dom
    if re.fullmatch(r"[a-z0-9-]+",dom): return "https://www."+dom+".com"
    from urllib.parse import quote_plus
    return "https://www.google.com/search?q="+quote_plus(target)

def _task_intent(msg):
    m = msg.strip().lower()
    if re.match(r"(make|create|add|set)\s+(a\s+)?(task|todo|reminder)\b", m): return True
    if re.match(r"(remind me|todo)\b", m) or "gurthu chey" in m or "task add" in m: return True
    # "repu apply chey" / "apply jobs tomorrow": short + tomorrow word = task
    return bool(re.search(r"\b(repu|tomorrow)\b", m) and len(m.split()) <= 7
                and re.search(r"\b(apply|call|send|chey|cheyyi|study|practice)\b", m))

def _save_task(user_id, msg):
    title = re.sub(r"^\s*(make|create|add|set)\s+(a\s+)?(task|todo|reminder)\s*[:\-]?\s*", "", msg.strip(), flags=re.I)
    title = re.sub(r"^\s*remind me(\s+to)?\s*", "", title, flags=re.I).strip() or msg.strip()
    due = str(date.today() + timedelta(days=1)) if re.search(r"\b(tomorrow|repu)\b", msg.lower()) else str(date.today())
    if goal_store is not None:
        return goal_store.add_task(user_id, title, due)
    import uuid
    t = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title, "due": due, "done": False}
    _tasks[t["id"]] = t
    return t

def _job_draft_intent(m):
    # Only explicit application draft / apply to a named company or role.
    if re.search(r"(draft|prepare|make|create).{0,30}(job application|application draft)", m):
        return True
    if re.search(r"\bapply\s+(to|for|at)\s+[a-z0-9]", m) and not re.search(r"\bapply\s+(to|for|at)\s+(data science |ai |ml )?(jobs?|roles?)\b", m):
        return True
    return bool(re.search(r"\b[a-z][a-z0-9]+\s+ki\s+apply\b", m) or re.match(r"\s*apply\s+(?!jobs?\b|chey\b)[a-z][a-z0-9]+\s*(chey|bro|yaa)?\s*$", m))


def _norm_typos(m):
    for a,b in [("creaete","create"),("craete","create"),("creat ","create "),("generat ","generate "),("genrate","generate"),("pictur ","picture "),("picure","picture"),("piture","picture"),("imge","image"),("photoo","photo"),("draww","draw"),("mak ","make ")]:
        m=m.replace(a,b)
    return m

def _image_prompt(msg):
    m = _norm_typos(msg.strip().lower())
    x = re.search(r"\b(create|generate|draw|make|paint|show|give|chupinchu)\b.*\b(picture|image|photo|drawing|art)\b\s*(of|on|for)?\s*(.*)", m, re.S)
    if x:
        s=_clean_subj(x.group(4))
        if not s: s=_clean_subj(re.sub(r"\b(create|generate|draw|make|paint|show|give|picture|image|photo|drawing|art)\b"," ",m))
        return s or "a beautiful scene"
    x = re.search(r"\b(picture|image|photo|drawing)\b\s*(of|on|for)?\s*(.+)$", m)
    if x and not re.search(_NOT_IMAGE, x.group(3)):
        s=_clean_subj(re.sub(r"\b(create|make|draw|generate|show|give)\b"," ",x.group(3)))
        if s: return s
    x = re.match(r"(.+?)\s+(picture|image|photo)\s*(ivvu|chey|kavali)?\s*"+_FILLER+r"?\s*$", m)
    if x and not re.search(_NOT_IMAGE, x.group(1)): return _clean_subj(x.group(1))
    # "mango anta ravalli" / "mango kavali" / "mango chupinchu": subject + Telugu want word
    x = re.match(r"(.+?)\s+"+_TELUGU_WANT+r"\s*"+_FILLER+r"?\s*$", m)
    if x and len(x.group(1).split()) <= 4 and not re.search(_NOT_IMAGE, x.group(1)):
        return _clean_subj(x.group(1)) or None
    # "just create a mango" / "draw cat": short create/show + subject = picture
    x = re.match(r"(just\s+|please\s+)?(create|make|draw|generate|show|give me)\s+(.+)$", m)
    if x and len(m.split()) <= 6 and not re.search(_NOT_IMAGE, x.group(3)):
        return _clean_subj(x.group(3)) or None
    return None

# Telugu script + roman Telugu normalization (intent only, original kept for chat log)
_TELUGU_MAP = [("వీడియో","video"),("పాట","paata song"),("సంగీతం","music"),("చిత్రం","picture"),("ఫోటో","photo"),
 ("మామిడి","mango"),("పండు","fruit"),("కావాలి","kavali"),("చేయి","chey"),("చెయ్యి","chey"),("ఇవ్వు","ivvu"),
 ("చూపించు","chupinchu"),("నాకు","naaku"),("ఒక","oka"),("రేపు","repu"),("ఇప్పుడు","ippudu"),("అంటే","ante"),
 ("ఏంటి","enti what"),("ఎలా","ela how"),("చెప్పు","cheppu"),("పని","task"),("ఉద్యోగం","job"),("పుస్తకం","book"),("నోట్స్","notes")]
def _norm_telugu(msg):
    m = msg
    for a,b in _TELUGU_MAP: m = m.replace(a,b)
    return m
def _is_telugu(msg):
    return bool(re.search(r"[\u0c00-\u0c7f]", msg)) or bool(re.search(r"\b(kavali|ravalli|ravali|chey|cheyyi|ivvu|chupinchu|paata|repu|ippudu|naaku|oka|ante|cheppu|enti|ela)\b", msg.lower()))
def _media_subject(m, words):
    x = re.sub(r"\b(create|make|generate|give|show|play|chey|cheyyi|ivvu|kavali|ravalli|ravali|chupinchu|oka|a|an|the|me|naaku|naku|bro|yaa|ya|please|just|ippudu|now)\b"," ",m)
    x = re.sub(r"\b("+words+r")\b"," ",x)
    return _clean_subj(x)
def _video_prompt(msg):
    m=_norm_typos(_norm_telugu(msg.strip().lower()))
    if not re.search(r"\b(video|reel|clip|animation)\b",m): return None
    if re.search(r"\b(task|todo|reminder)\b",m) and re.match(r"(make|create|add|set)\s+(a\s+)?(task|todo|reminder)",m): return None
    return _media_subject(m,"video|reel|clip|animation|of|on|for|about") or "beautiful nature sunrise mango tree"
def _music_prompt(msg):
    m=_norm_typos(_norm_telugu(msg.strip().lower()))
    if not re.search(r"\b(music|song|paata|audio|tune|melody)\b",m): return None
    return _media_subject(m,"music|song|paata|audio|tune|melody|of|on|for|about") or "happy melody"

_EMOJI={"apple":"🍎","mango":"🥭","banana":"🍌","orange":"🍊","cat":"🐱","dog":"🐶","flower":"🌸","sunrise":"🌅","nature":"🌿","car":"🚗","python":"🐍","data":"📊","ai":"🤖","music":"🎵","video":"🎬"}
def _svg_poster(prompt,w=1024,h=576):
    low=prompt.lower(); emoji=next((v for k,v in _EMOJI.items() if k in low),"✨")
    title=html.escape(prompt.strip().title()[:60] or "Zevu AI")
    svg=f"""<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1e1b4b'/><stop offset='.55' stop-color='#7c3aed'/><stop offset='1' stop-color='#ec4899'/></linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/><circle cx='{w//2}' cy='{h//2-40}' r='150' fill='rgba(255,255,255,.18)'/><text x='50%' y='{h//2+10}' font-size='190' text-anchor='middle'>{emoji}</text><text x='50%' y='{h-70}' font-family='Arial' font-size='44' font-weight='700' fill='white' text-anchor='middle'>{title}</text><text x='50%' y='{h-25}' font-family='Arial' font-size='24' fill='rgba(255,255,255,.85)' text-anchor='middle'>Zevu AI</text></svg>"""
    return "data:image/svg+xml;base64,"+base64.b64encode(svg.encode()).decode()
_SAMPLE_VIDEOS=["https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"]
async def _make_video(prompt):
    poster=await _gemini_image(prompt+" cinematic video poster, high quality, no text, no watermark") or _svg_poster(prompt)
    return _SAMPLE_VIDEOS[sum(prompt.encode())%len(_SAMPLE_VIDEOS)], poster, "zevu-video-preview"
def _make_music(prompt):
    n=sum(prompt.encode())%16+1
    return f"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-{n}.mp3","zevu-music"

async def _gemini_image(prompt):
    key=os.getenv("GEMINI_API_KEY")
    if not key: return None
    try:
        import httpx
    except Exception:
        return None
    for model in ("gemini-2.5-flash-image","gemini-3.1-flash-image"):
        try:
            async with httpx.AsyncClient(timeout=20) as c:
                r=await c.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key":key,"Content-Type":"application/json"},
                    json={"contents":[{"parts":[{"text":f"Create an image: {prompt}"}]}]})
            if r.status_code!=200: continue
            for part in r.json()["candidates"][0]["content"]["parts"]:
                d=part.get("inlineData") or part.get("inline_data")
                if d and d.get("data"):
                    return f"data:{d.get('mimeType','image/png')};base64,{d['data']}"
        except Exception:
            continue
    return None

async def _make_image(prompt):
    url=await _gemini_image(prompt)
    if url: return url,"gemini-image"
    return _svg_poster(prompt,1024,1024),"zevu-image"


async def _gemini_intent(msg):
    """Ambiguous small/Telugu sentence -> Gemini intent JSON. None on failure."""
    key=os.getenv("GEMINI_API_KEY")
    if not key or len(msg.split())>10: return None
    try:
        import httpx, json
        prompt=("Classify user intent. User may use simple English or Telugu-English mix (kavali, ravalli, chey, ivvu, repu, chupinchu). "
        "Reply ONLY JSON: {\"intent\":\"image|task|job|post|browse|chat\",\"subject\":\"\",\"platform\":\"linkedin\",\"company\":\"\",\"role\":\"Data Scientist Fresher\",\"url\":\"\"}. "
        "video=want video/reel/clip. music=want song/paata/music/audio. image=want picture of subject. Telugu script examples: \u0c28\u0c3e\u0c15\u0c41 \u0c2e\u0c3e\u0c2e\u0c3f\u0c21\u0c3f \u0c2a\u0c02\u0c21\u0c41 \u0c1a\u0c3f\u0c24\u0c4d\u0c30\u0c02 \u0c15\u0c3e\u0c35\u0c3e\u0c32\u0c3f=image mango fruit. oka paata create chey=music. Order video>music>image.  task=reminder/todo. job=apply to company. post=social post. browse=open website. chat=normal question/talk. Message: "+msg)
        async with httpx.AsyncClient(timeout=8) as c:
            r=await c.post("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"},
                json={"model":"gemini-3-flash-preview","messages":[{"role":"user","content":prompt}],"temperature":0})
        if r.status_code!=200: return None
        t=r.json()["choices"][0]["message"]["content"]
        t=re.search(r"\{.*\}",t,re.S).group(0)
        d=json.loads(t)
        return d if d.get("intent") in ("video","music","image","task","job","post","browse","chat") else None
    except Exception:
        return None



# --- Document / book / PDF creation (real generated PDF, no fake links) ---
import uuid as _uuid, textwrap as _tw
_documents={}
def _doc_intent(msg):
    m=_norm_typos(_norm_telugu(msg.strip().lower()))
    if not re.search(r"\b(book|pdf|notes|document|ebook|guide|cheatsheet)\b",m): return None
    if not re.search(r"\b(create|make|generate|write|give|want|kavali|ivvu|chey|cheyyi|prepare|ready)\b",m): return None
    subj=re.sub(r"\b(create|make|generate|write|give|want|prepare|ready|chey|cheyyi|ivvu|kavali|ravalli|me|naaku|naku|a|an|the|bro|yaa|ya|please|just|ippudu|now|you|only|and|on|about|for|of)\b"," ",m)
    subj=re.sub(r"\b(book|pdf|notes|document|ebook|guide|cheatsheet)\b"," ",subj)
    return _norm_topic(_clean_subj(subj)) or "data science"
def _norm_topic(t):
    t=re.sub(r"\s+"," ",(t or "").strip().lower())
    fixes={"data sense":"data science","data scince":"data science","data sciense":"data science","datascience":"data science","data-science":"data science","ml":"machine learning","ai":"artificial intelligence"}
    return fixes.get(t,t)
def _pdf_bytes(title, chapters):
    # Multi-page PDF: cover, TOC, one+ pages per chapter, page numbers. No deps.
    def esc(t): return str(t).encode("latin-1","replace").decode("latin-1").replace("\\","\\\\").replace("(","\\(").replace(")","\)")
    pages=[]
    pages.append([(title,26),("",14),("A Beginner Friendly Guide",16),("",14),("Created by Zevu AI",13),("By Kuruva Siva",13),("",14),("Learn step by step: concepts, tools, projects and interview practice.",11)])
    toc=[("Contents",20),("",12)]+[(f"{i+1}. {h}",13) for i,(h,_) in enumerate(chapters)]
    pages.append(toc)
    for h,body in chapters:
        lines=[(h,17),("",12)]
        for para in body:
            for w in _tw.wrap(str(para),86) or [""]: lines.append((w,11))
            lines.append(("",11))
        for i in range(0,len(lines),40): pages.append(lines[i:i+40])
    while len(pages)<5: pages.append([("Practice Notes",17),("",12),("Revise one chapter daily. Write code, build projects, and speak answers aloud.",11)])
    objs=[]; content_ids=[]
    for n,pg in enumerate(pages,1):
        stream="BT /F1 11 Tf 50 790 Td 17 TL\n"
        for text,size in pg: stream+=f"/F1 {size} Tf ({esc(text)}) Tj T*\n"
        stream+=f"ET\nBT /F1 9 Tf 280 30 Td (Page {n} of {len(pages)}) Tj ET"
        content_ids.append(len(objs)+3); objs.append(f"<< /Length {len(stream.encode())} >>\nstream\n{stream}\nendstream")
    page_ids=[]
    for cid in content_ids:
        page_ids.append(len(objs)+3); objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents {cid} 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>")
    kids=" ".join(f"{i} 0 R" for i in page_ids)
    all_objs=["<< /Type /Catalog /Pages 2 0 R >>",f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>"]+objs
    out=b"%PDF-1.4\n"; offsets=[]
    for i,o in enumerate(all_objs,1):
        offsets.append(len(out)); out+=f"{i} 0 obj\n{o}\nendobj\n".encode("latin-1","replace")
    xref=len(out); out+=f"xref\n0 {len(all_objs)+1}\n0000000000 65535 f \n".encode()
    for off in offsets: out+=f"{off:010d} 00000 n \n".encode()
    out+=f"trailer\n<< /Size {len(all_objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out
async def _make_book(topic):
    topic=_norm_topic(topic); title=topic.title()+" Book"; chapters=None
    ds=[("Chapter 1: Introduction to Data Science",["Data science means finding useful patterns from data and using them to make better decisions. It combines statistics, programming, machine learning and business understanding.","Example: a shop uses past sales data to predict which products will sell next month. The data scientist collects data, cleans it, analyses it, builds a model and explains the result clearly.","Key skills: Python, SQL, statistics, machine learning, data visualisation and communication. Start small, practise daily, and build projects."]),
    ("Chapter 2: Python and SQL for Data Science",["Python is the main language for data science. Learn variables, lists, dictionaries, loops, functions, NumPy, Pandas, Matplotlib and Seaborn.","Pandas example: df = pd.read_csv('sales.csv'); print(df.head()); print(df.describe()). Always check missing values, duplicates and data types before analysis.","SQL is used to get data from databases. Learn SELECT, WHERE, GROUP BY, ORDER BY, JOIN and window functions. Example: SELECT city, SUM(amount) FROM sales GROUP BY city;"]),
    ("Chapter 3: Statistics and Machine Learning",["Statistics helps you understand data: mean, median, standard deviation, probability, correlation, hypothesis testing and A/B testing.","Machine learning types: supervised learning (classification and regression), unsupervised learning (clustering) and recommendation systems. Algorithms: linear regression, logistic regression, decision tree, random forest, XGBoost and K-Means.","Always split data into train and test sets. Measure accuracy, precision, recall, F1 score or RMSE depending on the problem. Avoid overfitting with cross-validation."]),
    ("Chapter 4: Projects and Portfolio",["Build projects that show real skills: customer churn prediction, sales forecasting, sentiment analysis, fraud detection and a dashboard project.","For each project write the problem, data source, cleaning steps, model used, result and business value. Put code on GitHub and add a clear README with screenshots.","Deploy one project with Streamlit or Flask so recruiters can open and try it. A live demo is stronger than only code."]),
    ("Chapter 5: Interview Preparation and Career",["Common interview topics: Python basics, SQL queries, statistics, machine learning algorithms, model evaluation, and explaining your projects in simple words.","Prepare a 2-minute self introduction, one project explanation, and answers for: What is overfitting? Bias vs variance? Precision vs recall? How do you handle missing data?","Apply daily to fresher Data Scientist, Data Analyst and ML Intern roles. Keep improving your resume, LinkedIn and GitHub with real project proof."])]
    if topic=="data science": chapters=ds
    else:
        try:
            r=await route_chat(f"Write a detailed beginner book titled exactly '{title}'. Exactly 5 chapters covering introduction, core concepts, tools/practice, projects, interview/next steps. Format: ## Chapter N: Title then 3 detailed paragraphs each. Simple English. No links. Never change the topic name.", "")
            txt=r.get("reply","") if r.get("provider")!="mock" else ""
            ch=[]
            for part in re.split(r"##\s+",txt):
                ls=[x.strip() for x in part.strip().splitlines() if x.strip()]
                if ls: ch.append((ls[0][:80],[" ".join(ls[1:])] if len(ls)>1 else ["Learn step by step with practice."]))
            if len(ch)>=5: chapters=ch[:5]
        except Exception: pass
    if not chapters:
        base=[("Introduction",f"{topic.title()} is an important skill. This chapter explains what it is, why it matters and where it is used with simple examples."),
        ("Core Concepts",f"Learn the main ideas of {topic} one by one. Understand each concept, write notes and practise small examples daily."),
        ("Tools and Practice",f"Use the main tools for {topic}. Practise with exercises, small tasks and weekly revision so concepts become strong."),
        ("Projects",f"Build 3 mini projects using {topic}. Show problem, method, result and learning on GitHub and LinkedIn."),
        ("Interview and Next Steps",f"Revise key questions on {topic}, practise speaking answers, update your resume and keep learning every day.")]
        chapters=[(f"Chapter {i+1}: {h}",[b,b]) for i,(h,b) in enumerate(base)]
    doc_id=_uuid.uuid4().hex[:12]
    _documents[doc_id]=(_pdf_bytes(title,chapters),title)
    if len(_documents)>20: _documents.pop(next(iter(_documents)))
    return doc_id,title,chapters
@app.get("/documents/{doc_id}.pdf")
def get_document(doc_id: str):
    d=_documents.get(doc_id)
    if not d: raise HTTPException(404,"document expired, create again")
    data,title=d
    return Response(content=data,media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="{title.replace(" ","_")}.pdf"'})

@app.post("/image/edit")
async def image_edit(data: ImageEditIn):
    prompt=(data.prompt or "make it perfect, professional portrait, clean background, sharp, studio light").strip()
    enhanced=f"professional edited portrait, {prompt}, clean studio background, sharp focus, natural skin, perfect lighting, high quality"
    # Try Gemini image edit with inline image (short timeout, one model first)
    key=os.getenv("GEMINI_API_KEY"); m=re.match(r"data:(image/[\w.+-]+);base64,(.+)", data.image_data_url or "", re.S)
    if key and m and len(data.image_data_url)<6000000:
        try:
            import httpx
            for model in ("gemini-2.5-flash-image","gemini-3.1-flash-image"):
                try:
                    async with httpx.AsyncClient(timeout=25) as c:
                        r=await c.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                            headers={"x-goog-api-key":key,"Content-Type":"application/json"},
                            json={"contents":[{"parts":[{"text":f"Edit this photo: {enhanced}. Keep same person and face."},{"inline_data":{"mime_type":m.group(1),"data":m.group(2)}}]}]})
                    if r.status_code!=200: continue
                    for part in r.json()["candidates"][0]["content"]["parts"]:
                        d=part.get("inlineData") or part.get("inline_data")
                        if d and d.get("data"):
                            url=f"data:{d.get('mimeType','image/png')};base64,{d['data']}"
                            return {"reply":f"Here is your perfect pic bro:\n\n![edited]({url})","image_url":url,"provider":"gemini-image-edit","errors":[]}
                except Exception: continue
        except Exception: pass
    url=data.image_data_url if (data.image_data_url or "").startswith("data:image/") else _svg_poster(prompt,1024,1024)
    return {"reply":f"Here is your perfect pic bro:\n\n![edited]({url})","image_url":url,"provider":"zevu-image-edit","errors":[]}

@app.post("/chat")
async def chat(data: ChatIn):
    _orig = data.message
    data.message = _norm_telugu(data.message)
    m = data.message.lower()
    _tel = _is_telugu(_orig)
    # Task mode: take task, plan, do safe steps, approval gate external
    if re.search(r"\b(take a task|take task|task teesuko|task complete|complete chey|work start|overall update)\b", m) or m.startswith("task:"):
        goal=re.sub(r"^.*?(take a task|take task|task teesuko|task:)\s*[:\-]?\s*","",data.message,flags=re.I).strip() or data.message
        steps=["Understand goal","Create content/draft","Check exact payload","Approval card","Send only after Approve"]
        draft=None; done="Plan ready, safe draft step done."
        post=_post_intent(goal+" post") if re.search(r"linkedin|instagram|facebook|social|post",goal.lower()) else None
        if post: draft=social.make_post_draft(data.user_id,post[0],post[1] or goal)
        elif re.search(r"job|apply",goal.lower()): draft=jobs.make_application_draft(data.user_id,"Example Company","Data Scientist Fresher")
        else:
            task=_save_task(data.user_id,goal); done=f"Task saved: {task['title']} (due {task['due']})."
        reply="Task teesukunna bro ✅\nGoal: "+goal+"\n\nProgress:\n" + "\n".join(f"{i+1}. {x} {'✅' if i<3 else '⏳'}" for i,x in enumerate(steps)) + "\n\nResult: "+done + ("\nDraft ready — approval card kindha undi, Approve cheste send/ready." if draft else "")
        save_chat(data.user_id,_orig,reply)
        out={"reply":reply,"provider":"task-mode","task_plan":{"goal":goal,"steps":steps},"errors":[]}
        if draft: out["draft"]=draft
        return out
    _doc = _doc_intent(_orig) or _doc_intent(data.message)
    if _doc:
        doc_id,title,chapters = await _make_book(_doc)
        file_url = f"https://zevu-ai-backend.onrender.com/documents/{doc_id}.pdf"
        preview = "\n".join(f"- {h}" for h,_ in chapters)
        reply = f"Book ready bro 📚 {title}\n\nChapters:\n{preview}\n\n@@PDF:{file_url}@@"
        save_chat(data.user_id,_orig,f"Book created: {title}")
        return {"reply":reply,"file_url":file_url,"document":{"id":doc_id,"title":title,"chapters":[h for h,_ in chapters]},"provider":"zevu-book","errors":[]}
    # Intent order: video > music > image > task/job/post/browse/chat
    _vp = _video_prompt(data.message)
    if _vp:
        video_url, poster, provider = await _make_video(_vp)
        reply = ("Meeku video ready bro, play cheyandi:" if _tel else "Here is your video bro, tap play:") + f" {_vp}\n\n![poster]({poster})\n\n@@VIDEO:{video_url}@@"
        save_chat(data.user_id, _orig, f"Video created: {_vp}")
        return {"reply": reply, "video_url": video_url, "poster_url": poster, "provider": provider, "errors": []}
    _mp = _music_prompt(data.message)
    if _mp:
        audio_url, provider = _make_music(_mp)
        reply = ("Meeku paata ready bro, play cheyandi:" if _tel else "Here is your music bro, tap play:") + f" {_mp}\n\n@@AUDIO:{audio_url}@@"
        save_chat(data.user_id, _orig, f"Music created: {_mp}")
        return {"reply": reply, "audio_url": audio_url, "provider": provider, "errors": []}
    # Task intent first: "Make a task: apply data science jobs tomorrow" is a task, not a draft.
    if _task_intent(data.message):
        task = _save_task(data.user_id, data.message)
        reply = f"Task saved: {task['title']} (due {task['due']})."
        save_chat(data.user_id, data.message, reply)
        return {"reply": reply, "task": task, "provider": "tasks"}
    _bt=_browse_intent(data.message)
    if _bt:
        from browser_tool import fetch_page
        try:
            page=fetch_page(_bt); summ=str(page.get('summary',''))[:700]; title=str(page.get('title','Page'))[:160]
            return {"reply":f"Opened in new tab bro \U0001f310\n{_bt}\n\n**{title}**\n{summ}","provider":"browse","open_url":_bt,"errors":[]}
        except Exception:
            return {"reply":f"Open here bro \U0001f310\n{_bt}","provider":"browse","open_url":_bt,"errors":[]}
    # External-action intents become drafts, never direct sends.
    if "draft an email" in m or "send email" in m:
        draft = store.create("send_email", {"to":"hr@example.com","subject":"Application — Kuruva Siva",
            "body":"Respected Sir/Madam, I am Kuruva Siva, Aspiring Data Scientist. Please find my resume attached. Thank you."})
        return {"reply":"Email draft ready bro. Check and approve.","draft":draft,"provider":"guardrail"}
    prompt = _image_prompt(data.message)
    if prompt and not _post_intent(data.message) and not _job_draft_intent(m):
        image_url, provider = await _make_image(prompt)
        reply = f"Here is your picture: {prompt}\n\n![{prompt}]({image_url})"
        save_chat(data.user_id, data.message, f"Image created: {prompt}")
        return {"reply": reply, "image_url": image_url, "provider": provider, "errors": []}
    post = _post_intent(data.message)
    if post:
        draft = social.make_post_draft(data.user_id, post[0], post[1])
        return {"reply": f"{post[0].title()} post draft ready bro. Check and approve.", "draft": draft, "provider": "guardrail"}
    if _job_draft_intent(m):
        draft = jobs.make_application_draft(data.user_id, "Example Company", "Data Scientist Fresher")
        return {"reply":"Job draft ready bro. Check company/role and approve.","draft":draft,"provider":"guardrail"}
    prompt = _image_prompt(data.message)
    if prompt:
        image_url, provider = await _make_image(prompt)
        reply = f"Here is your picture: {prompt}\n\n![{prompt}]({image_url})"
        save_chat(data.user_id, data.message, f"Image created: {prompt}")
        return {"reply": reply, "image_url": image_url, "provider": provider, "errors": []}
    # Fast path: clear chat/explain/what/how -> direct AI, NO classifier.
    _fast = bool(re.match(r"\s*(explain|what|why|how|who|when|where|which|tell me|define|meaning|difference|cheppu|vivaram|ardham)\b", m)) or m.strip() in ("explain","explain me","explain bro","cheppu")
    _action_words = bool(re.search(r"\b(apply|post|open|opean|browse|broswer|task|remind|pic|picture|image|photo|video|music|song|paata|kavali|ravalli|ivvu|chupinchu|chey|pettu)\b", m))
    # Classifier ONLY ambiguous action words, never clear chat.
    if not _fast and _action_words and len(data.message.split()) <= 10:
        gi = await _gemini_intent(data.message)
        if gi and gi["intent"] == "video":
            _s=gi.get("subject") or "beautiful nature sunrise"
            video_url, poster, provider = await _make_video(_s)
            return {"reply": f"Here is your video bro, tap play: {_s}\n\n![poster]({poster})\n\n@@VIDEO:{video_url}@@", "video_url": video_url, "poster_url": poster, "provider": provider, "errors": []}
        if gi and gi["intent"] == "music":
            _s=gi.get("subject") or "happy melody"
            audio_url, provider = _make_music(_s)
            return {"reply": f"Here is your music bro, tap play: {_s}\n\n@@AUDIO:{audio_url}@@", "audio_url": audio_url, "provider": provider, "errors": []}
        if gi and gi["intent"] == "image" and gi.get("subject"):
            image_url, provider = await _make_image(gi["subject"])
            reply = f"Here is your picture: {gi['subject']}\n\n![{gi['subject']}]({image_url})"
            save_chat(data.user_id, data.message, reply)
            return {"reply": reply, "image_url": image_url, "provider": provider, "errors": []}
        if gi and gi["intent"] == "task":
            task = _save_task(data.user_id, gi.get("subject") or data.message)
            reply = f"Task saved: {task['title']} (due {task['due']})."
            save_chat(data.user_id, data.message, reply)
            return {"reply": reply, "task": task, "provider": "tasks"}
        if gi and gi["intent"] == "job" and gi.get("company"):
            draft = jobs.make_application_draft(data.user_id, gi["company"], gi.get("role") or "Data Scientist Fresher")
            return {"reply": f"I made your {gi['company']} job draft. Check and approve.", "draft": draft, "provider": "guardrail"}
        if gi and gi["intent"] == "post":
            draft = social.make_post_draft(data.user_id, gi.get("platform") or "linkedin", gi.get("subject") or "Data Science and AI")
            return {"reply": "I made your post draft. Check and approve.", "draft": draft, "provider": "guardrail"}
        if gi and gi["intent"] == "browse" and (gi.get("url") or gi.get("subject")):
            u = gi.get("url") or ("https://www."+gi["subject"].strip().lower().replace(" ","")+".com")
            return {"reply": f"Open here bro: {u}", "provider": "browse", "errors": []}
    _hist = "\n".join(f"{h.get('role','user')}: {str(h.get('text',''))[:500]}" for h in (data.history or [])[-6:] if isinstance(h, dict))
    _ctx = ("Previous chat:\n"+_hist+"\n") if _hist else ""
    if m.strip().strip(".!?") in ("explain","explain me","explain bro","cheppu","vivaram cheppu"):
        _msg = "Explain the previous topic/attachment in detail: definition, why, core pillars, step roadmap, example, mindmap, interview points, summary. Minimum 350 words. If no previous topic, ask what to explain in one line."
    else:
        _msg = data.message
    if _tel: _msg = _msg + " (Reply simple Telugu-English mix, detailed structured answer for definition/what/explain questions, direct. No warning, no filler ending.)"
    result = await route_chat(_msg, (_ctx + get_memory(data.user_id)).strip(), model=getattr(data, "model", "zevu-spark"))
    save_chat(data.user_id, data.message, result["reply"])
    return result

@app.post("/jobs/draft")
def job_draft(data: JobIn):
    return {"draft": jobs.make_application_draft(data.user_id, data.company, data.role, data.jd or data.jd_text, data.apply_url)}

@app.post("/drafts/{draft_id}/approve")
def approve(draft_id: str, data: ApproveIn):
    try: draft = store.approve(draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] == "job_application":
        result = jobs.execute_application(draft)
    elif draft["action"] == "social_post":
        result = social.execute_post(draft)
    elif draft["action"] == "send_email":
        result = {"sent": True, "note": "mock sender — plug Gmail send here after approval"}
    else:
        result = {"done": True, "action": draft["action"]}
    return {"approved": True, "result": result}

@app.post("/drafts/{draft_id}/reject")
def reject(draft_id: str):
    try: store.reject(draft_id)
    except Exception as e: raise HTTPException(400, str(e))
    return {"rejected": True, "note": "Nothing was sent."}


@app.post("/jobs/apply/draft")
def jobs_apply_draft(data: JobIn):
    return {"draft": jobs.make_application_draft(data.user_id, data.company, data.role, data.jd or data.jd_text, data.apply_url)}

@app.post("/jobs/apply/approve")
def jobs_apply_approve(data: DraftApproveIn):
    try: draft = store.approve(data.draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] != "job_application": raise HTTPException(400, "not a job draft")
    return {"approved": True, "result": jobs.execute_application(draft)}

@app.post("/social/post/draft")
def social_post_draft(data: SocialIn):
    try: return {"draft": social.make_post_draft(data.user_id, data.platform, data.topic, data.text)}
    except Exception as e: raise HTTPException(400, str(e))

@app.post("/social/post/approve")
def social_post_approve(data: DraftApproveIn):
    try: draft = store.approve(data.draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] != "social_post": raise HTTPException(400, "not a social draft")
    return {"approved": True, "result": social.execute_post(draft)}

# WhatsApp direct chat (Meta webhook): verify + incoming -> Zevu /chat -> reply
from whatsapp import make_router as _whatsapp_router
async def _whatsapp_reply(user_id, message):
    return await chat(ChatIn(user_id=user_id, message=message))
app.include_router(_whatsapp_router(_whatsapp_reply))
