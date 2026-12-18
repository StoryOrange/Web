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
 const collapseFailedAd=()=>{node.hidden=true;node.style.minHeight="0";node.style.margin="0";node.replaceChildren();};
 const frame=document.createElement("div");frame.className="adsterra-frame";frame.style.width=slot.width+"px";frame.style.height=slot.height+"px";frame.style.maxWidth="100%";frame.style.margin="0 auto";node.appendChild(frame);
 adsterraQueue=adsterraQueue.then(()=>new Promise(resolve=>{
  window.atOptions={key:slot.key,format:"iframe",height:slot.height,width:slot.width,params:{}};
  const script=document.createElement("script");script.async=false;script.dataset.cfasync="false";script.src=slot.src;
  script.onload=()=>{window.setTimeout(()=>{if(!frame.querySelector("iframe"))collapseFailedAd()},8000);resolve()};script.onerror=()=>{console.warn("Adsterra ad failed to load:",slot.key);collapseFailedAd();resolve()};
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
function isChapterUnlocked(post,index){
 try{
  if(localStorage.getItem(unlockKey(post,index))==="1")return true;
  const chapterId=post?._chapterIds?.[index];
  return !!chapterId&&localStorage.getItem("orangestories-chapter-unlocked:"+post.id+":"+chapterId)==="1";
 }catch(_){return false}
}
function grantChapter(post,index){
 try{localStorage.setItem(unlockKey(post,index),"1");return true}
 catch(error){console.warn("Could not persist chapter unlock:",error);return false}
}
function buildChapterGate(html,index){
 const parsed=document.createElement("div");parsed.innerHTML=html;
 const walker=document.createTreeWalker(parsed,NodeFilter.SHOW_TEXT);
 const textNodes=[];let totalChars=0,node;
 while((node=walker.nextNode()))if(node.nodeValue){textNodes.push(node);totalChars+=node.nodeValue.length}
 if(totalChars<2||!textNodes.length)return html;
 const target=Math.max(1,Math.floor(totalChars*.40));
 let seen=0,boundaryNode=null,boundaryOffset=0;
 for(const textNode of textNodes){
  const length=textNode.nodeValue.length;
  if(seen+length>=target){boundaryNode=textNode;boundaryOffset=target-seen;break}
  seen+=length;
 }
 if(!boundaryNode)return html;
 const nextSpace=boundaryNode.nodeValue.slice(boundaryOffset).search(/\\s/);
 if(nextSpace>=0&&nextSpace<80)boundaryOffset+=nextSpace+1;
 const firstRange=document.createRange();firstRange.setStart(textNodes[0],0);firstRange.setEnd(boundaryNode,boundaryOffset);
 const secondRange=document.createRange();secondRange.setStart(boundaryNode,boundaryOffset);
 const lastNode=textNodes[textNodes.length-1];secondRange.setEnd(lastNode,lastNode.nodeValue.length);
 const visibleWrap=document.createElement("div"),lockedWrap=document.createElement("div");
 visibleWrap.appendChild(firstRange.cloneContents());lockedWrap.appendChild(secondRange.cloneContents());
 const visible=visibleWrap.innerHTML,locked=lockedWrap.innerHTML;
 if(!locked.trim())return html;
 const smartlink="https://araplhn.org/4/4377d20e05711066d5be8671872170a0";
 return '<div class="chapter-preview-content">'+visible+'</div>'+
  '<section class="chapter-gate"><div class="chapter-gate-blurred">'+locked+'</div><div class="chapter-gate-shade"><span class="chapter-gate-lock">🔒</span><strong>40% nội dung đã đọc</strong><small>Mở khóa để tiếp tục chương này</small></div></section>'+
  '<div class="chapter-gate-bar" id="chapterGateBar"><div class="chapter-gate-icon">🔒</div><div class="chapter-gate-copy"><strong>Chương đang khóa</strong><small>Hãy dành khoảng 10 giây xem trang quảng cáo để ủng hộ website. Sau đó quay lại đọc truyện nhé!</small></div><a class="chapter-gate-button" id="chapterGateStart" href="'+escapeHTML(smartlink)+'" target="_blank" rel="sponsored nofollow noopener noreferrer">Mở khóa chương ↗</a></div>';
}
function wrapLockedPageTail(root){
 const article=root.querySelector("#chapterText"),gate=article?.querySelector(".chapter-gate"),bar=article?.querySelector("#chapterGateBar");
 const main=article?.closest(".reader-main");
 if(!article||!gate||!bar||!main)return false;
 const region=document.createElement("section");region.className="locked-page-region";
 const content=document.createElement("div");content.className="locked-page-content";
 const shade=document.createElement("div");shade.className="locked-page-shade";shade.setAttribute("aria-hidden","true");
 region.append(content,shade);
 main.insertBefore(region,article.nextSibling);
 gate.querySelector(".chapter-gate-shade")?.remove();
 content.appendChild(gate);
 bar.remove();root.appendChild(bar);
 while(region.nextSibling)content.appendChild(region.nextSibling);
 return true;
}
function attachChapterGate(root,post,index){
 const gate=root.querySelector(".chapter-gate"),button=root.querySelector("#chapterGateStart"),bar=root.querySelector("#chapterGateBar");
 if(!gate||!button||!bar)return;
 // Keep the unlock prompt hidden until the reader scrolls to the end of the 40% preview.
 bar.classList.remove("is-visible");
 if("IntersectionObserver" in window){
  const gateObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)bar.classList.toggle("is-visible",entry.isIntersecting);
  },{root:null,rootMargin:"0px 0px -12% 0px",threshold:0});
  gateObserver.observe(gate);
 }else{
  const updateBar=()=>{
   const rect=gate.getBoundingClientRect(),visible=rect.top<window.innerHeight*.88&&rect.bottom>0;
   bar.classList.toggle("is-visible",visible);
  };
  window.addEventListener("scroll",updateBar,{passive:true});
  window.addEventListener("resize",updateBar,{passive:true});
  updateBar();
 }
 button.addEventListener("click",()=>{
  const saved=grantChapter(post,index);
  gate.classList.add("is-unlocked");
  gate.querySelector(".chapter-gate-shade")?.remove();
  gate.querySelector(".chapter-gate-blurred")?.classList.add("is-unlocked");
  root.querySelector(".locked-page-region")?.classList.add("is-unlocked");
  root.querySelector(".locked-page-content")?.classList.add("is-unlocked");
  root.querySelector(".locked-page-shade")?.remove();
  bar.remove();
  const chapterLink=root.querySelectorAll(".chapter-link")[index];
  if(chapterLink){
   chapterLink.classList.remove("locked");
   const icon=chapterLink.querySelector(".chapter-link-icon"),state=chapterLink.querySelector(".chapter-link-state");
   if(icon)icon.textContent="◉";
   if(state)state.textContent="READING";
  }
  if(!saved)console.warn("Chapter unlocked for this view only; localStorage is unavailable.");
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
function setStorySeo(post){
 const canonical=shareStoryUrl(post.slug);
 const description=String(post.seo_description||postExcerpt(post)||"Read this story on StoryOrange.").replace(/\s+/g," ").trim().slice(0,160);
 const image=safeHttpsUrl(post.image_url);
 document.title=(post.seo_title||post.title)+" — StoryOrange";
 const setMeta=(key,value,isProperty=false)=>{const attr=isProperty?"property":"name";let node=[...document.head.querySelectorAll("meta")].find(item=>item.getAttribute(attr)===key);if(!node){node=document.createElement("meta");node.setAttribute(attr,key);document.head.appendChild(node)}node.content=value};
 setMeta("description",description);setMeta("robots","index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1");
 setMeta("og:type","article",true);setMeta("og:site_name","StoryOrange",true);setMeta("og:title",post.seo_title||post.title,true);setMeta("og:description",description,true);setMeta("og:url",canonical,true);
 setMeta("twitter:card",image?"summary_large_image":"summary");setMeta("twitter:title",post.seo_title||post.title);setMeta("twitter:description",description);
 if(image){setMeta("og:image",image,true);setMeta("twitter:image",image)}
 let link=document.head.querySelector("link[rel=canonical]");if(!link){link=document.createElement("link");link.rel="canonical";document.head.appendChild(link)}link.href=canonical;
 const structured={"@context":"https://schema.org","@type":"CreativeWork","name":post.title,"headline":post.seo_title||post.title,"description":description,"url":canonical,"inLanguage":post.lang==="VI"?"vi":"en","publisher":{"@type":"Organization","name":"StoryOrange","url":location.origin+"/Web/"},...(image?{"image":image}:{}),...(post.published_at?{"datePublished":post.published_at}:{})};
 let json=document.getElementById("storyorange-story-schema");if(!json){json=document.createElement("script");json.type="application/ld+json";json.id="storyorange-story-schema";document.head.appendChild(json)}json.textContent=JSON.stringify(structured);
}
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
 const preview=article.querySelector('.chapter-preview-content');
 if(!preview)return;
 const banner=document.createElement('div');
 banner.className='ad-slot chapter-inline-banner';
 banner.dataset.adSlot='story_inline';
 banner.setAttribute('aria-label','Sponsored advertisement');
 // Place the ad at 20% of the readable preview (the preview itself is 40%
 // of the chapter), rather than at the preview/locked-content boundary.
 const walker=document.createTreeWalker(preview,NodeFilter.SHOW_TEXT);
 const nodes=[];let total=0,node;
 while((node=walker.nextNode())){const n=(node.nodeValue||'').length;if(n){nodes.push(node);total+=n;}}
 if(!total){preview.appendChild(banner);return;}
 const target=Math.max(1,Math.floor(total*.20));
 let seen=0,targetNode=null,targetOffset=0;
 for(const textNode of nodes){
  const length=textNode.nodeValue.length;
  if(seen+length>=target){targetNode=textNode;targetOffset=target-seen;break;}
  seen+=length;
 }
 if(!targetNode){preview.appendChild(banner);return;}
 const paragraph=targetNode.parentElement?.closest('p');
 if(paragraph&&preview.contains(paragraph)){
  // Split a long paragraph at the target so the ad really appears mid-reading,
  // without placing a block element inside a paragraph or inline formatting.
  const range=document.createRange();
  range.setStart(targetNode,Math.min(targetNode.nodeValue.length,targetOffset));
  range.setEnd(paragraph,paragraph.childNodes.length);
  const remainder=range.extractContents();
  const tail=paragraph.cloneNode(false);
  tail.appendChild(remainder);
  paragraph.after(banner);
  if(tail.textContent.trim())banner.after(tail);
  return;
 }
 // For headings, lists, and other block structures, place after the block
 // containing the target text, never inside an inline element.
 let block=targetNode.parentElement;
 while(block&&block.parentElement!==preview)block=block.parentElement;
 if(block&&block.parentElement===preview)block.after(banner);
 else preview.appendChild(banner);
}
function shareStoryUrl(slug){
 const value=String(slug||"").trim();
 let routeSlug=value;
 if(routeSlug.length>180){let hash=2166136261;for(let i=0;i<routeSlug.length;i++){hash^=routeSlug.charCodeAt(i);hash=Math.imul(hash,16777619)}routeSlug=routeSlug.slice(0,160)+"-"+(hash>>>0).toString(36)}
 return location.origin+"/Web/story.html?slug="+encodeURIComponent(routeSlug);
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
 setStorySeo(post);
 const saved=JSON.parse(localStorage.getItem("storyorange-saved")||"[]");
 post._chapterIds=chapters.map(chapter=>chapter.id);
 const total=chapters.length,locked=total>0&&!isChapterUnlocked(post,activeIndex);
 const chapterTitle=current?current.title:"Coming soon";
  const chapterMarkup=current?(locked?'<article class="chapter-text" id="chapterText"><h2>'+escapeHTML(chapterTitle)+'</h2>'+chapterImageMarkup(current)+buildChapterGate(safeRichText(chapterRowsToContent(current)),activeIndex)+'</article>':'<article class="chapter-text" id="chapterText"><h2>'+escapeHTML(chapterTitle)+'</h2>'+chapterImageMarkup(current)+safeRichText(chapterRowsToContent(current))+'</article>'):'<article class="chapter-text" id="chapterText"><p>Chapters will be available soon.</p></article>';
  const intro=post.skip_intro?"":(post.intro_content?'<section class="story-intro">'+safeRichText(post.intro_content)+'</section>':"");
 const audioUrl=safeHttpsUrl(post.audio_youtube_url,YOUTUBE_HOSTS);const audio=audioUrl?'<p class="audio-note"><a href="'+escapeHTML(audioUrl)+'" target="_blank" rel="noopener noreferrer">Listen to the story audio ↗</a></p>':"";
 const nav=(id,label,disabled)=>'<button class="reader-nav-btn" id="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const toc=chapters.map((c,i)=>'<a class="chapter-link '+(i===activeIndex?'active ':'')+(!isChapterUnlocked(post,i)?'locked':'')+'" href="'+escapeHTML(shareStoryUrl(post.slug))+'&chapter='+(i+1)+'"><span class="chapter-link-icon">'+(isChapterUnlocked(post,i)?'◉':'▣')+'</span><span><small>CHAPTER '+(i+1)+'</small><strong>'+escapeHTML(c.title||('Chapter '+(i+1)))+'</strong><small class="chapter-link-views">👁 '+Number(c.views||0).toLocaleString("en-US")+' views</small></span><span class="chapter-link-state">'+(isChapterUnlocked(post,i)?(i===activeIndex?'READING':'OPEN'):'PREVIEW')+'</span></a>').join("");
 host.innerHTML='<div class="reader-shell"><div class="reader-main"><div class="reader-brandline"><a class="reader-wordmark" href="/Web/">storyorange</a><div class="reader-toplinks"><a href="blog.html">Blog</a><a href="terms.html">Terms and Conditions</a></div></div><div class="reader-breadcrumb"><a href="/Web/">HOME</a><span>›</span><span>'+escapeHTML(post.category||'STORY')+'</span><span>›</span><span>'+escapeHTML(post.title)+'</span></div>'+
 '<header class="story-heading">'+(safeHttpsUrl(post.image_url)?'<img class="reader-cover" src="'+escapeHTML(safeHttpsUrl(post.image_url))+'" alt="'+escapeHTML(post.title)+'">':'')+'<div class="story-heading-meta">'+escapeHTML(post.category||'STORY')+' · '+total+' CHAPTERS</div><h1>'+escapeHTML(post.title)+'</h1><div class="reader-tools"><button class="reader-small-btn" id="saveBtn">'+(saved.includes(post.id)?'♥ SAVED':'♡ SAVE STORY')+'</button><button class="reader-small-btn" id="shareBtn">↗ SHARE</button><button class="reader-small-btn" id="fontDown">A−</button><button class="reader-small-btn" id="fontUp">A+</button></div></header>'+
 intro+audio+'<div class="ad-slot" data-ad-slot="story_top"></div>'+
 '<div class="chapter-topbar"><div><small>NOW READING</small><strong>CHAPTER '+(activeIndex+1)+' <span>/ '+total+'</span></strong><small class="current-chapter-views">👁 '+Number(current?.views||0).toLocaleString("en-US")+' views</small></div><div class="chapter-top-actions">'+nav('prevChapter','← PREVIOUS',activeIndex===0)+' '+nav('nextChapter','NEXT →',activeIndex===total-1)+'</div></div>'+
 chapterMarkup+'<div class="ad-slot" data-ad-slot="story_bottom"></div>'+(total?'<div class="chapter-bottom-nav">'+nav('prevBottom','← PREVIOUS CHAPTER',activeIndex===0)+nav('nextBottom','NEXT CHAPTER →',activeIndex===total-1)+'</div>':'')+
 '<section class="related-section"><div class="related-heading"><small>KEEP READING</small><h2>Related Stories</h2></div>'+(stories.filter(x=>x.id!==post.id).length?'<div class="story-grid">'+stories.filter(x=>x.id!==post.id).slice(0,4).map(card).join('')+'</div>':'<p class="related-empty">More stories are coming soon. Check back for new releases.</p>')+'</section><div class="ad-slot" data-ad-slot="story_bottom"></div><div class="ad-slot" data-ad-slot="adsterra_native"></div><div class="ad-slot" data-ad-slot="adsterra_smartlink"></div><div class="ad-slot adsterra-smartlink-secondary" data-ad-slot="adsterra_smartlink_secondary" data-smartlink-url="https://asiafilm.org/4/eea969f0949766e15d108e945849277b" data-smartlink-label="Discover another sponsored offer ↗"></div></div>'+
 '<aside class="reader-sidebar"><div class="sidebar-story-title"><small>YOU ARE READING</small><strong>'+escapeHTML(post.title)+'</strong></div><div class="sidebar-chapter-heading"><strong>CHAPTERS</strong><span>'+total+'</span></div><nav class="sidebar-chapter-list" aria-label="Chapter list">'+toc+'</nav><div class="ad-slot ad-slot-vertical-tall" data-ad-slot="reader_sidebar_tall"></div><a class="sidebar-back" href="/Web/">← Browse all stories</a></aside></div>'+
 '';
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
 if(locked&&current)wrapLockedPageTail(host);
 if(chapterArticle)mountChapterInlineBanner(chapterArticle);
 mountAdSlots(host);
 if(locked&&current)attachChapterGate(host,post,activeIndex);

 const go=n=>{if(n>=0&&n<total){if(!isChapterUnlocked(post,n)){location.href=shareStoryUrl(post.slug)+'&chapter='+(n+1);return}location.href=shareStoryUrl(post.slug)+'&chapter='+(n+1)}};
 ['prevChapter','prevBottom'].forEach(id=>$('#'+id)?.addEventListener('click',()=>go(activeIndex-1)));
 ['nextChapter','nextBottom'].forEach(id=>$('#'+id)?.addEventListener('click',()=>go(activeIndex+1)));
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