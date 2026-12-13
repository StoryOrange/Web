(() => {
"use strict";
const $ = (s, root=document) => root.querySelector(s);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const safeHttpsUrl = (value, allowedHosts = null) => {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:") return "";
    if (allowedHosts && !allowedHosts.includes(url.hostname.toLowerCase())) return "";
    return url.href;
  } catch (_) { return ""; }
};
const YOUTUBE_HOSTS = ["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be","music.youtube.com"];
const cfg = window.ORANGESTORIES_CONFIG || {};
const client = window.supabase?.createClient && cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {auth:{persistSession:false,autoRefreshToken:false}})
  : null;
let stories=[], page=1, perPage=9, activeCategory="all", query="";
const dateLabel = value => value ? new Date(value).toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"}) : "";
const plainText = html => {const d=document.createElement("div");d.innerHTML=window.DOMPurify?DOMPurify.sanitize(String(html||""),{ALLOWED_TAGS:["p","br","strong","b","em","i","u","h1","h2","h3","ul","ol","li","blockquote","a"]}):escapeHTML(html);return d.textContent||d.innerText||""};
const wordCount = value => (plainText(value).trim().match(/\S+/g)||[]).length;
const readTime = value => Math.max(1,Math.ceil(wordCount(value)/220))+" min read";
const safeRichText = value => {
  const source=String(value||"");
  if(!source)return "<p>Chapter content will be available soon.</p>";
  if(window.DOMPurify)return DOMPurify.sanitize(source,{USE_PROFILES:{html:true},ADD_ATTR:["target","rel"]});
  return "<p>"+escapeHTML(source).replace(/\n/g,"</p><p>")+"</p>";
};
/* Adsterra placements supplied by the site owner. Third-party scripts are loaded only in their assigned containers. */
const ADSTERRA_IFRAMES={
 home_top_desktop:{key:"5a7c9f03a0d96f08fb2bb47d6aff23c1",width:728,height:90,src:"https://bauval.org/22/5a7c9f03a0d96f08fb2bb47d6aff23c1"},
 home_top_mobile:{key:"5e548a0a65a79f42420633096bc3c9db",width:320,height:50,src:"https://bauval.org/22/5e548a0a65a79f42420633096bc3c9db"},
 sidebar_medium:{key:"f7149c1b24b69e75001814a8a338863a",width:160,height:300,src:"https://bauval.org/22/f7149c1b24b69e75001814a8a338863a"},
 sidebar_tall:{key:"bd91abb83aad8a0d14915d31058c72e0",width:160,height:600,src:"https://bauval.org/22/bd91abb83aad8a0d14915d31058c72e0"},
 inline_rect:{key:"6e1cca65bc3c422bcb81d4d7b2d89e67",width:300,height:250,src:"https://bauval.org/22/6e1cca65bc3c422bcb81d4d7b2d89e67"},
 footer_banner:{key:"d949ed6da94f26f4498af04a1fc15a87",width:468,height:60,src:"https://bauval.org/22/d949ed6da94f26f4498af04a1fc15a87"}
};
let adsterraQueue=Promise.resolve();
function loadAdsterraIframe(node,slot){
 if(node.dataset.mounted==="1")return;
 node.dataset.mounted="1";node.hidden=false;node.classList.add("adsterra-placement");
 node.style.minHeight=slot.height+"px";
 const frame=document.createElement("div");frame.className="adsterra-frame";frame.style.width=slot.width+"px";frame.style.height=slot.height+"px";frame.style.maxWidth="100%";frame.style.margin="0 auto";node.appendChild(frame);
 adsterraQueue=adsterraQueue.then(()=>new Promise(resolve=>{
  window.atOptions={key:slot.key,format:"iframe",height:slot.height,width:slot.width,params:{}};
  const script=document.createElement("script");script.async=false;script.dataset.cfasync="false";script.src=slot.src;
  script.onload=()=>resolve();script.onerror=()=>{console.warn("Adsterra ad failed to load:",slot.key);resolve()};
  frame.appendChild(script);
 }));
}
function loadAdsterraNative(node){
 if(node.dataset.mounted==="1")return;
 node.dataset.mounted="1";node.hidden=false;node.classList.add("adsterra-placement");
 const container=document.createElement("div");container.id="container-7a6796445947a112153f3f4131579487";container.style.width="100%";node.appendChild(container);
 const script=document.createElement("script");script.async=true;script.fetchPriority="high";script.dataset.cfasync="false";script.src="https://bauval.org/21/7a6796445947a112153f3f4131579487";node.appendChild(script);
}
function loadAdsterraSmartlink(node){
 if(node.dataset.mounted==="1")return;
 node.dataset.mounted="1";node.hidden=false;node.classList.add("adsterra-smartlink");
 const url=node.dataset.smartlinkUrl||"https://araplhn.org/4/4377d20e05711066d5be8671872170a0";
 const label=node.dataset.smartlinkLabel||"Explore a sponsored offer ↗";
 node.innerHTML='<span class="ad-label">SPONSORED</span><a href="'+url+'" target="_blank" rel="sponsored nofollow noopener noreferrer">'+label+'</a>';
}
function mountAdSlots(root=document){
 root.querySelectorAll("[data-ad-slot]").forEach(node=>{
  const name=node.dataset.adSlot;
  if(name==="home_top"||name==="story_top"){
   loadAdsterraIframe(node,window.matchMedia("(max-width: 760px)").matches?ADSTERRA_IFRAMES.home_top_mobile:ADSTERRA_IFRAMES.home_top_desktop);
  }else if(name==="home_inline"||name==="story_inline")loadAdsterraIframe(node,ADSTERRA_IFRAMES.inline_rect);
  else if(name==="home_bottom"||name==="story_bottom")loadAdsterraIframe(node,ADSTERRA_IFRAMES.footer_banner);
  else if(name==="reader_sidebar_medium")loadAdsterraIframe(node,ADSTERRA_IFRAMES.sidebar_medium);
  else if(name==="reader_sidebar_tall")loadAdsterraIframe(node,window.matchMedia("(max-width: 760px)").matches?ADSTERRA_IFRAMES.sidebar_medium:ADSTERRA_IFRAMES.sidebar_tall);
  else if(name==="adsterra_native")loadAdsterraNative(node);
  else if(name==="adsterra_smartlink"||name==="adsterra_smartlink_secondary")loadAdsterraSmartlink(node);
  else{node.hidden=true;node.replaceChildren()}
 });
 }
function unlockKey(post,index){return "storyorange-unlocked:"+post.id+":"+index}
function chapterPreviewPercent(content){
 const words=wordCount(content);
 return Math.max(40,Math.min(70,Math.round(40+(words/2500)*30)));
}
function chapterPreviewHtml(content,percent){
 const box=document.createElement("div");box.innerHTML=safeRichText(content);
 const limit=Math.max(1,Math.ceil(wordCount(content)*percent/100));let used=0,cutoff=false;
 const trim=node=>{
  for(const child of Array.from(node.childNodes)){
   if(cutoff){child.remove();continue}
   if(child.nodeType===3){
    const matches=Array.from(child.textContent.matchAll(/\S+/g)),remaining=limit-used;
    if(matches.length<=remaining){used+=matches.length;continue}
    const last=matches[Math.max(0,remaining-1)];
    child.textContent=remaining>0?child.textContent.slice(0,last.index+last[0].length):"";
    used=limit;cutoff=true;
   }else trim(child);
  }
 };
 trim(box);return box.innerHTML;
}
function isChapterUnlocked(post,index){return localStorage.getItem(unlockKey(post,index))==="1"}
function grantChapter(post,index){localStorage.setItem(unlockKey(post,index),"1")}
const READING_UNLOCK_SECONDS=30;
function readingProgressKey(post,index){return "storyorange-reading-seconds:"+post.id+":"+index}
function startReadingUnlock(post,index,content){
 const gate=document.querySelector(".chapter-preview-gate");if(!gate||isChapterUnlocked(post,index))return;
 const status=gate.querySelector("[data-reading-status]"),bar=gate.querySelector("[data-reading-progress]");
 let elapsed=Math.min(READING_UNLOCK_SECONDS,Math.max(0,Number(localStorage.getItem(readingProgressKey(post,index)))||0));
 let last=Date.now(),timer=null,finished=false,started=false,observer=null;
 const paint=()=>{const remaining=Math.max(0,Math.ceil(READING_UNLOCK_SECONDS-elapsed));if(status)status.textContent=started?(remaining?("Continue reading — unlocks automatically in "+remaining+" seconds"):"Chapter unlocked"):"Scroll to the end of the preview to start the timer.";if(bar)bar.style.width=Math.min(100,elapsed/READING_UNLOCK_SECONDS*100)+"%"};
 const stop=()=>{if(timer){clearInterval(timer);timer=null}if(observer){observer.disconnect();observer=null}document.removeEventListener("visibilitychange",visibility)};
 const finish=()=>{if(finished)return;finished=true;stop();grantChapter(post,index);const article=document.querySelector("#chapterText");if(article){article.innerHTML='<h2>'+escapeHTML(content.title||"Chapter")+'</h2>'+chapterImageMarkup(content)+safeRichText(chapterRowsToContent(content));mountChapterInlineBanner(article);mountAdSlots(article)}document.querySelectorAll(".chapter-link.locked").forEach(link=>{if(Number(new URL(link.href).searchParams.get("chapter"))===index+1){link.classList.remove("locked");const icon=link.querySelector(".chapter-link-icon"),state=link.querySelector(".chapter-link-state");if(icon)icon.textContent="◉";if(state)state.textContent="READING"}});const sticky=document.querySelector(".sticky-unlock-bar");if(sticky)sticky.remove()};
 const tick=()=>{const now=Date.now();if(document.visibilityState==="visible"&&now-last<5000){elapsed=Math.min(READING_UNLOCK_SECONDS,elapsed+(now-last)/1000);localStorage.setItem(readingProgressKey(post,index),String(Math.floor(elapsed)))}last=now;paint();if(elapsed>=READING_UNLOCK_SECONDS)finish()};
 const visibility=()=>{last=Date.now();if(document.visibilityState==="visible"&&started&&!timer)timer=setInterval(tick,1000);if(document.visibilityState!=="visible"&&timer){clearInterval(timer);timer=null}};
 const begin=()=>{if(started||finished)return;started=true;last=Date.now();paint();document.addEventListener("visibilitychange",visibility);if(document.visibilityState==="visible")timer=setInterval(tick,1000)};
 if("IntersectionObserver" in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting&&entry.intersectionRatio>=0.15))begin()},{threshold:[0.15]});observer.observe(gate)}
 else{const check=()=>{const r=gate.getBoundingClientRect();if(r.top<window.innerHeight&&r.bottom>0){window.removeEventListener("scroll",check);begin()}};window.addEventListener("scroll",check,{passive:true});check()}
 paint();
}
async function requestRewardedUnlock(post,index,onGranted){
 const network=cfg.GAM_NETWORK_CODE,unit=cfg.GAM_REWARDED_AD_UNIT;
 if(!validAdValue(network)||!validAdValue(unit)){alert("Rewarded Ads chưa được cấu hình. Nội dung vẫn bị khóa cho đến khi đơn vị quảng cáo được thiết lập.");return}
 const loaded=await loadGPT();if(!loaded){alert("Không thể tải dịch vụ quảng cáo lúc này. Vui lòng thử lại sau.");return}
 const gt=window.googletag;let slot=null,granted=false,finished=false;
 const cleanup=()=>{if(slot){try{gt.destroySlots([slot])}catch(_){}}};
 gt.cmd.push(()=>{
  try{
   slot=gt.defineOutOfPageSlot(unit,gt.enums.OutOfPageFormat.REWARDED);
   if(!slot){alert("Thiết bị hoặc trang này chưa hỗ trợ quảng cáo có thưởng.");return}
   slot.addService(gt.pubads());
   const ready=e=>{if(e.slot!==slot)return;const shown=e.makeRewardedVisible();if(!shown){alert("Quảng cáo chưa thể hiển thị. Vui lòng thử lại.");cleanup()}};
   const reward=e=>{if(e.slot!==slot||granted)return;granted=true;grantChapter(post,index);};
   const closed=e=>{if(e.slot!==slot)return;finished=true;cleanup();if(granted)onGranted();else alert("Bạn đã đóng quảng cáo trước khi nhận thưởng. Chương vẫn đang khóa.")};
   gt.pubads().addEventListener("rewardedSlotReady",ready);
   gt.pubads().addEventListener("slotRenderEnded",e=>{if(e.slot===slot&&e.isEmpty){cleanup();alert("Hiện chưa có quảng cáo phù hợp. Chương vẫn đang khóa; bạn có thể thử lại sau.")}});
   gt.pubads().addEventListener("rewardedSlotGranted",reward);
   gt.pubads().addEventListener("rewardedSlotClosed",closed);
   gt.enableServices();gt.display(slot);
  }catch(error){console.error("Rewarded ad error",error);cleanup();alert("Không thể tải quảng cáo có thưởng.")}
 });
}
function getViewSessionId(){
 try{
  let id=sessionStorage.getItem("storyorange-view-session");
  if(!id){id=crypto.randomUUID();sessionStorage.setItem("storyorange-view-session",id)}
  return id;
 }catch(_){return crypto.randomUUID()}
}
async function recordStoryView(post,chapter){
 if(!client||!post?.id)return;
 const postKey="storyorange-view-post:"+post.id;
 const chapterKey=chapter?.id?"storyorange-view-chapter:"+chapter.id:null;
 let countPost=false,countChapter=false;
 try{countPost=!sessionStorage.getItem(postKey);countChapter=!!chapterKey&&!sessionStorage.getItem(chapterKey)}
 catch(_){countPost=true;countChapter=!!chapterKey}
 if(!countPost&&!countChapter)return;
 const session_id=getViewSessionId();
 if(countPost){
  const {error}=await client.from("story_view_events").insert({post_id:post.id,event_type:"post",session_id});
  if(!error||error.code==="23505"){try{sessionStorage.setItem(postKey,"1")}catch(_){}}
  else console.error("StoryOrange post view tracking:",error);
 }
 if(countChapter){
  const {error}=await client.from("story_view_events").insert({post_id:post.id,chapter_id:chapter.id,event_type:"chapter",session_id});
  if(!error||error.code==="23505"){try{sessionStorage.setItem(chapterKey,"1")}catch(_){}}
  else console.error("StoryOrange chapter view tracking:",error);
 }
}
function initTheme(){
  if(localStorage.getItem("storyorange-theme")==="dark")document.body.classList.add("dark");
  $("#themeToggle")?.addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("storyorange-theme",document.body.classList.contains("dark")?"dark":"light")});
}
function initMenu(){$("#menuToggle")?.addEventListener("click",()=>$("#mainNav")?.classList.toggle("open"))}
function initCommon(){$("#year")&&($("#year").textContent=new Date().getFullYear());initTheme();initMenu()}
function postExcerpt(post){return post.seo_description || plainText(post.intro_content || post.content || "").slice(0,180)}
function cover(post){const image=safeHttpsUrl(post.image_url);return image ? '<img loading="lazy" decoding="async" src="'+escapeHTML(image)+'" alt="'+escapeHTML(post.title)+'">' : '<span class="cover-symbol">'+(post.lang==="VI"?"✦":"✧")+'</span>'}
function card(post){
 const href=shareStoryUrl(post.slug);
 const content=post.intro_content||post.content||"";
 return '<article class="story-card"><a href="'+href+'"><div class="story-cover">'+cover(post)+'</div><div class="story-body"><div class="meta">'+escapeHTML(post.category||"Story")+' · '+escapeHTML(dateLabel(post.published_at||post.created_at))+' · '+escapeHTML(readTime(content))+'</div><h3>'+escapeHTML(post.title)+'</h3><p>'+escapeHTML(postExcerpt(post))+'</p><span class="read-link">READ STORY →</span></div></a></article>';
}
function renderHome(){
 const grid=$("#storyGrid"); if(!grid)return;
 const cats=[...new Set(stories.map(s=>s.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const filter=$("#categoryFilter");
 if(filter){const previous=activeCategory;filter.innerHTML='<option value="all">All categories</option>'+cats.map(c=>'<option value="'+escapeHTML(c)+'">'+escapeHTML(c)+'</option>').join("");filter.value=cats.includes(previous)?previous:"all";activeCategory=filter.value;}
 $("#categoryPills").innerHTML=["all",...cats].map(c=>'<button class="pill '+(activeCategory===c?'active':'')+'" data-cat="'+escapeHTML(c)+'">'+(c==="all"?"All stories":escapeHTML(c))+'</button>').join("");
 const filtered=stories.filter(s=>(activeCategory==="all"||s.category===activeCategory)&&((s.title+" "+postExcerpt(s)+" "+(s.category||"")).toLowerCase().includes(query)));
 const pages=Math.max(1,Math.ceil(filtered.length/perPage));page=Math.min(page,pages);
 const shown=filtered.slice((page-1)*perPage,page*perPage);
 grid.innerHTML=shown.map(card).join("");
 const recommended=$("#recommendedGrid");
 if(recommended){const popular=[...stories].sort((a,b)=>Number(b.views||0)-Number(a.views||0)).slice(0,4);recommended.innerHTML=popular.map(card).join("");const section=$("#recommended");if(section)section.hidden=popular.length===0;}
 mountAdSlots(document);
 $("#emptyState").hidden=filtered.length>0;
 $("#pagination").innerHTML=pages>1?Array.from({length:pages},(_,i)=>'<button class="page-btn '+(page===i+1?'active':'')+'" data-page="'+(i+1)+'">'+(i+1)+'</button>').join(""):"";
 $("#categoryPills").querySelectorAll("[data-cat]").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.cat;page=1;renderHome()}));
 $("#pagination").querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{page=Number(b.dataset.page);renderHome();$("#latest").scrollIntoView({behavior:"smooth"})}));
}
async function loadHome(){
 if(!client){const status=$("#loadStatus");if(status)status.textContent="The reading service is not configured. Please try again later.";return}
 const loadStatus=$("#loadStatus");if(loadStatus)loadStatus.textContent="Loading published stories…";
 const {data,error}=await client.from("posts").select("id,title,slug,status,category,content,lang,post_type,image_url,seo_title,seo_description,views,published_at,created_at,featured,intro_content,skip_intro,audio_youtube_url").eq("status","published").order("featured",{ascending:false}).order("published_at",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false});
 if(error){console.error("StoryOrange load posts:",error);const status=$("#loadStatus");if(status)status.textContent="Stories could not be loaded right now. Please refresh in a moment.";return}
 stories=data||[];const status=$("#loadStatus");if(status){status.hidden=stories.length>0;if(!stories.length)status.textContent="No published stories yet. New stories will appear here as soon as they are published.";}
 renderHome();
}
function chapterRowsToContent(chapter){return chapter.content||""}
function chapterImageMarkup(chapter){
 const image=safeHttpsUrl(chapter?.image_url);
 return image?'<figure class="chapter-image" style="margin:18px 0 24px"><img src="'+escapeHTML(image)+'" alt="'+escapeHTML(chapter?.title||"Chapter illustration")+'" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;max-height:680px;object-fit:contain;border-radius:14px"></figure>':"";
}
function mountChapterInlineBanner(article){
 if(!article||article.querySelector('.chapter-inline-banner'))return;
 const content=article.querySelector('.chapter-preview-content')||article;
 const paragraphs=content.querySelectorAll(':scope > p');
 const banner=document.createElement('div');
 banner.className='ad-slot chapter-inline-banner';
 banner.dataset.adSlot='story_inline';
 if(paragraphs.length>=2){
  const target=paragraphs[Math.min(paragraphs.length-1,Math.max(0,Math.floor(paragraphs.length/2)))];
  target.insertAdjacentElement('afterend',banner);
 }else{
  article.insertBefore(banner,article.querySelector('.chapter-preview-gate')||null);
 }
}
function shareStoryUrl(slug){
 const value=String(slug||"").trim();
 let routeSlug=value;
 if(routeSlug.length>180){let hash=2166136261;for(let i=0;i<routeSlug.length;i++){hash^=routeSlug.charCodeAt(i);hash=Math.imul(hash,16777619)}routeSlug=routeSlug.slice(0,160)+"-"+(hash>>>0).toString(36)}
 return location.origin+"/Web/s/"+encodeURIComponent(routeSlug)+"/";
}
async function renderStory(){
 const host=$("#reader");if(!host)return;
 if(!client){host.innerHTML='<div class="empty-state">The reading service is not configured. Please try again later.</div>';return}
 const params=new URLSearchParams(location.search),pathSlug=document.body.dataset.storySlug||"",slug=params.get("slug")||pathSlug;
 if(!slug){host.innerHTML='<div class="empty-state">Story not found. <a href="./">Return to the home page</a>.</div>';return}
 const {data:post,error}=await client.from("posts").select("id,title,slug,category,content,lang,post_type,image_url,seo_title,seo_description,views,published_at,created_at,intro_content,skip_intro,audio_youtube_url").eq("slug",slug).eq("status","published").maybeSingle();
 if(error||!post){console.error("StoryOrange story:",error);host.innerHTML='<div class="empty-state">This story is unavailable or has not been published. <a href="./">Browse published stories</a>.</div>';return}
 const chapterResult=await client.from("post_chapters").select("id,chapter_number,title,slug,content,image_url,status,sort_order,published_at,views").eq("post_id",post.id).eq("status","published").order("sort_order",{ascending:true}).order("chapter_number",{ascending:true});
 if(chapterResult.error){console.error("StoryOrange chapters:",chapterResult.error);host.innerHTML='<div class="empty-state">Chapters could not be loaded. Please try again later.</div>';return}
 let chapters=chapterResult.data||[];
 if(!chapters.length&&post.content)chapters=[{id:post.id,chapter_number:1,title:"Full story",content:post.content,sort_order:0}];
 post._chapterCount=chapters.length;
 const requested=Math.max(1,Number(params.get("chapter")||1));
 const activeIndex=Math.min(chapters.length-1,requested-1),current=chapters[activeIndex];
 await recordStoryView(post,current&&current.id!==post.id?current:null);
 document.title=(post.seo_title||post.title)+" — StoryOrange";
 const meta=$('meta[name="description"]');if(meta)meta.content=post.seo_description||postExcerpt(post);
 const saved=JSON.parse(localStorage.getItem("storyorange-saved")||"[]");
 const total=chapters.length,locked=total>0&&!isChapterUnlocked(post,activeIndex);
 const chapterTitle=current?current.title:"Coming soon";
 const previewPercent=current?chapterPreviewPercent(chapterRowsToContent(current)):40;
 const chapterMarkup=current?(locked?'<article class="chapter-text" id="chapterText"><h2>'+escapeHTML(chapterTitle)+'</h2>'+chapterImageMarkup(current)+'<div class="chapter-preview-content">'+chapterPreviewHtml(chapterRowsToContent(current),previewPercent)+'</div><section class="chapter-preview-gate"><p class="lock-kicker">PREVIEW · '+previewPercent+'% OF THIS CHAPTER</p><h3>Continue reading</h3><p data-reading-status>Scroll to the end of the preview to start the timer.</p><div class="reading-progress-track"><span data-reading-progress></span></div><small>The rest of the chapter unlocks after 30 seconds of active reading time, or use the sponsored unlock below.</small><button type="button" class="chapter-smartlink-unlock" id="chapterSmartlinkUnlock">Open sponsored link to unlock chapter ↗</button><small class="chapter-unlock-disclosure">Opens an Adsterra sponsored link in a new tab. The chapter unlocks when you choose this option.</small></section></article>':'<article class="chapter-text" id="chapterText"><h2>'+escapeHTML(chapterTitle)+'</h2>'+chapterImageMarkup(current)+safeRichText(chapterRowsToContent(current))+'</article>'):'<article class="chapter-text" id="chapterText"><p>Chapters will be available soon.</p></article>';
 const intro=post.skip_intro?"":(post.intro_content?'<section class="story-intro">'+safeRichText(post.intro_content)+'</section>':"");
 const audioUrl=safeHttpsUrl(post.audio_youtube_url,YOUTUBE_HOSTS);const audio=audioUrl?'<p class="audio-note"><a href="'+escapeHTML(audioUrl)+'" target="_blank" rel="noopener noreferrer">Listen to the story audio ↗</a></p>':"";
 const nav=(id,label,disabled)=>'<button class="reader-nav-btn" id="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const toc=chapters.map((c,i)=>'<a class="chapter-link '+(i===activeIndex?'active ':'')+(!isChapterUnlocked(post,i)?'locked':'')+'" href="'+escapeHTML(shareStoryUrl(post.slug))+'?chapter='+(i+1)+'"><span class="chapter-link-icon">'+(isChapterUnlocked(post,i)?'◉':'▣')+'</span><span><small>CHAPTER '+(i+1)+'</small><strong>'+escapeHTML(c.title||('Chapter '+(i+1)))+'</strong><small class="chapter-link-views">👁 '+Number(c.views||0).toLocaleString("en-US")+' views</small></span><span class="chapter-link-state">'+(isChapterUnlocked(post,i)?(i===activeIndex?'READING':'OPEN'):'PREVIEW')+'</span></a>').join("");
 host.innerHTML='<div class="reader-shell"><div class="reader-main"><div class="reader-brandline"><a class="reader-wordmark" href="/Web/">storyorange</a><div class="reader-toplinks"><a href="blog.html">Blog</a><a href="terms.html">Terms and Conditions</a></div></div><div class="reader-breadcrumb"><a href="/Web/">HOME</a><span>›</span><span>'+escapeHTML(post.category||'STORY')+'</span><span>›</span><span>'+escapeHTML(post.title)+'</span></div>'+
 '<header class="story-heading">'+(safeHttpsUrl(post.image_url)?'<img class="reader-cover" src="'+escapeHTML(safeHttpsUrl(post.image_url))+'" alt="'+escapeHTML(post.title)+'">':'')+'<div class="story-heading-meta">'+escapeHTML(post.category||'STORY')+' · '+total+' CHAPTERS</div><h1>'+escapeHTML(post.title)+'</h1><p>'+escapeHTML(post.seo_description||postExcerpt(post))+'</p><div class="reader-tools"><button class="reader-small-btn" id="saveBtn">'+(saved.includes(post.id)?'♥ SAVED':'♡ SAVE STORY')+'</button><button class="reader-small-btn" id="shareBtn">↗ SHARE</button><button class="reader-small-btn" id="fontDown">A−</button><button class="reader-small-btn" id="fontUp">A+</button></div></header>'+
 intro+audio+'<div class="ad-slot" data-ad-slot="story_top"></div>'+
 '<div class="chapter-topbar"><div><small>NOW READING</small><strong>CHAPTER '+(activeIndex+1)+' <span>/ '+total+'</span></strong><small class="current-chapter-views">👁 '+Number(current?.views||0).toLocaleString("en-US")+' views</small></div><div class="chapter-top-actions">'+nav('prevChapter','← PREVIOUS',activeIndex===0)+' '+nav('nextChapter','NEXT →',activeIndex===total-1)+'</div></div>'+
 chapterMarkup+'<div class="ad-slot" data-ad-slot="story_bottom"></div>'+(total?'<div class="chapter-bottom-nav">'+nav('prevBottom','← PREVIOUS CHAPTER',activeIndex===0)+nav('nextBottom','NEXT CHAPTER →',activeIndex===total-1)+'</div>':'')+
 '<section class="related-section"><div class="related-heading"><small>KEEP READING</small><h2>Related Stories</h2></div>'+(stories.filter(x=>x.id!==post.id).length?'<div class="story-grid">'+stories.filter(x=>x.id!==post.id).slice(0,4).map(card).join('')+'</div>':'<p class="related-empty">More stories are coming soon. Check back for new releases.</p>')+'</section><div class="ad-slot" data-ad-slot="story_bottom"></div><div class="ad-slot" data-ad-slot="adsterra_native"></div><div class="ad-slot" data-ad-slot="adsterra_smartlink"></div><div class="ad-slot adsterra-smartlink-secondary" data-ad-slot="adsterra_smartlink_secondary" data-smartlink-url="https://asiafilm.org/4/eea969f0949766e15d108e945849277b" data-smartlink-label="Discover another sponsored offer ↗"></div></div>'+
 '<aside class="reader-sidebar"><div class="sidebar-story-title"><small>YOU ARE READING</small><strong>'+escapeHTML(post.title)+'</strong><span>'+total+' chapters · 40–70% preview each</span></div><div class="sidebar-chapter-heading"><strong>CHAPTERS</strong><span>'+total+'</span></div><nav class="sidebar-chapter-list" aria-label="Chapter list">'+toc+'</nav><div class="ad-slot ad-slot-vertical-tall" data-ad-slot="reader_sidebar_tall"></div><a class="sidebar-back" href="/Web/">← Browse all stories</a></aside></div>'+
 (locked?'<div class="sticky-unlock-bar"><div class="sticky-lock-icon">▣</div><div><strong>Chapter locked</strong><span>Scroll to the end of the preview to start the unlock timer.</span></div></div>':'');
 // Build a dedicated two-column cover + chapter navigator row on phones.
 const mobileReaderLayout=window.matchMedia("(max-width:680px)");
 const syncMobileCoverToc=()=>{
  const heading=host.querySelector(".story-heading"),sidebar=host.querySelector(".reader-sidebar"),cover=heading?.querySelector(".reader-cover");
  if(!heading||!sidebar||!cover)return;
  let row=heading.querySelector(":scope > .mobile-cover-toc");
  if(mobileReaderLayout.matches){
   if(!row){row=document.createElement("div");row.className="mobile-cover-toc";heading.insertBefore(row,cover);}
   row.append(cover,sidebar);
  }else{
   const meta=heading.querySelector(".story-heading-meta");
   if(row){row.remove();}
   if(meta)heading.insertBefore(cover,meta);else heading.prepend(cover);
   host.querySelector(".reader-shell")?.appendChild(sidebar);
  }
 };
 syncMobileCoverToc();
 if(!window.__storyOrangeCoverTocListener){
  window.__storyOrangeCoverTocListener=true;
  window.addEventListener("resize",()=>{
   const root=document.querySelector("#reader"),heading=root?.querySelector(".story-heading"),sidebar=root?.querySelector(".reader-sidebar"),cover=heading?.querySelector(".reader-cover");
   if(!heading||!sidebar||!cover)return;
   const mobile=window.matchMedia("(max-width:680px)").matches;
   let row=heading.querySelector(":scope > .mobile-cover-toc");
   if(mobile){if(!row){row=document.createElement("div");row.className="mobile-cover-toc";heading.insertBefore(row,cover);}row.append(cover,sidebar);}
   else{if(row)row.remove();const meta=heading.querySelector(".story-heading-meta");if(meta)heading.insertBefore(cover,meta);root.querySelector(".reader-shell")?.appendChild(sidebar);}
  },{passive:true});
 }
 const chapterArticle=host.querySelector("#chapterText");
 if(chapterArticle)mountChapterInlineBanner(chapterArticle);
 mountAdSlots(host);
 if(locked&&current)startReadingUnlock(post,activeIndex,current);

 const go=n=>{if(n>=0&&n<total){if(!isChapterUnlocked(post,n)){location.href=shareStoryUrl(post.slug)+'?chapter='+(n+1);return}location.href=shareStoryUrl(post.slug)+'?chapter='+(n+1)}};
 ['prevChapter','prevBottom'].forEach(id=>$('#'+id)?.addEventListener('click',()=>go(activeIndex-1)));
 ['nextChapter','nextBottom'].forEach(id=>$('#'+id)?.addEventListener('click',()=>go(activeIndex+1)));
 const unlock=()=>requestRewardedUnlock(post,activeIndex,()=>location.reload());
 $('#unlockChapterBtn')?.addEventListener('click',unlock);$('#stickyUnlockBtn')?.addEventListener('click',unlock);
 $('#chapterSmartlinkUnlock')?.addEventListener('click',()=>{
  const smartlink='https://araplhn.org/4/4377d20e05711066d5be8671872170a0';
  const sponsoredLink=document.createElement('a');
  sponsoredLink.href=smartlink;sponsoredLink.target='_blank';sponsoredLink.rel='sponsored nofollow noopener noreferrer';
  sponsoredLink.style.display='none';document.body.appendChild(sponsoredLink);sponsoredLink.click();sponsoredLink.remove();
  grantChapter(post,activeIndex);
  const article=document.querySelector('#chapterText');
  if(article){article.innerHTML='<h2>'+escapeHTML(current.title||'Chapter')+'</h2>'+chapterImageMarkup(current)+safeRichText(chapterRowsToContent(current));mountChapterInlineBanner(article);mountAdSlots(article)}
  document.querySelectorAll('.chapter-link.locked').forEach(link=>{if(Number(new URL(link.href).searchParams.get('chapter'))===activeIndex+1){link.classList.remove('locked');const icon=link.querySelector('.chapter-link-icon'),state=link.querySelector('.chapter-link-state');if(icon)icon.textContent='◉';if(state)state.textContent='READING'}});
  document.querySelector('.sticky-unlock-bar')?.remove();
 });
 $('#saveBtn')?.addEventListener('click',()=>{let list=JSON.parse(localStorage.getItem('storyorange-saved')||'[]');list=list.includes(post.id)?list.filter(x=>x!==post.id):[...list,post.id];localStorage.setItem('storyorange-saved',JSON.stringify(list));$('#saveBtn').textContent=list.includes(post.id)?'♥ SAVED':'♡ SAVE STORY'});
 $('#shareBtn')?.addEventListener('click',async()=>{const shareUrl=shareStoryUrl(post.slug);try{if(navigator.share){await navigator.share({title:post.title,url:shareUrl});return}}catch(e){if(e?.name==='AbortError')return}try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareUrl)}else{const field=document.createElement('textarea');field.value=shareUrl;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Clipboard unavailable')}$('#shareBtn').textContent='LINK COPIED'}catch(_){window.prompt('Copy story share link:',shareUrl)}});
 let size=19;$('#fontUp')?.addEventListener('click',()=>{size=Math.min(27,size+1);$('#chapterText')&&($('#chapterText').style.fontSize=size+'px')});$('#fontDown')?.addEventListener('click',()=>{size=Math.max(15,size-1);$('#chapterText')&&($('#chapterText').style.fontSize=size+'px')});
}
document.addEventListener("DOMContentLoaded",async()=>{
 initCommon();
 $("#searchInput")?.addEventListener("input",e=>{query=e.target.value.toLowerCase();page=1;renderHome()});
 $("#categoryFilter")?.addEventListener("change",e=>{activeCategory=e.target.value;page=1;renderHome()});
 $("#newsletterForm")?.addEventListener("submit",e=>{e.preventDefault();$("#newsletterMessage").textContent="Thanks for your interest! Email subscriptions are not enabled yet."});
 await loadHome();
 await renderStory();
});
})();