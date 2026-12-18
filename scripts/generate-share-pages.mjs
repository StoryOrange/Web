import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const ROOT = process.cwd();
const CONFIG = await fs.readFile(path.join(ROOT, "assets/supabase-config.js"), "utf8");
const SUPABASE_URL = CONFIG.match(/SUPABASE_URL:\s*"([^"]+)"/)?.[1];
const KEY = CONFIG.match(/SUPABASE_PUBLISHABLE_KEY:\s*"([^"]+)"/)?.[1];
if (!SUPABASE_URL || !KEY) throw new Error("Missing public Supabase configuration");

const SITE = "https://storyorange.github.io/Web";
const PAGE_SIZE = 1000;
const posts = [];
for (let offset = 0; ; offset += PAGE_SIZE) {
  const url = new URL(SUPABASE_URL + "/rest/v1/posts");
  url.searchParams.set("select", "title,slug,aliases,image_url,seo_title,seo_description,intro_content,content,category,lang,status,updated_at,published_at");
  url.searchParams.set("status", "eq.published");
  url.searchParams.set("order", "updated_at.desc");
  const response = await fetch(url, {
    headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Range-Unit": "items", Range: `${offset}-${offset + PAGE_SIZE - 1}` }
  });
  if (!response.ok) throw new Error("Supabase query failed: " + response.status + " " + (await response.text()).slice(0, 500));
  const batch = await response.json();
  posts.push(...batch);
  if (batch.length < PAGE_SIZE) break;
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const plain = value => String(value ?? "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"' ).replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
const shareSlug = slug => {
  if (slug.length <= 180) return slug;
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) { hash ^= slug.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return slug.slice(0, 160) + "-" + (hash >>> 0).toString(36);
};

async function buildSocialCover(sourceUrl) {
  const response = await fetch(sourceUrl, { redirect: "follow" });
  if (!response.ok) throw new Error("Cover download failed (" + response.status + "): " + sourceUrl);
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!type.startsWith("image/")) throw new Error("Cover URL did not return an image (" + type + "): " + sourceUrl);
  const input = Buffer.from(await response.arrayBuffer());
  if (!input.length || input.length > 20 * 1024 * 1024) throw new Error("Cover image is empty or exceeds 20 MB: " + sourceUrl);
  const metadata = await sharp(input, { failOn: "error" }).rotate().metadata();
  if (!metadata.width || !metadata.height || metadata.width < 200 || metadata.height < 200) throw new Error("Cover must be at least 200x200 pixels: " + sourceUrl);
  const background = await sharp(input).rotate().resize(1200, 630, { fit: "cover", position: "attention" }).blur(28).modulate({ brightness: 0.52 }).jpeg({ quality: 86 }).toBuffer();
  const foreground = await sharp(input).rotate().resize(1120, 580, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const output = await sharp(background).composite([{ input: foreground, gravity: "centre" }]).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  const hash = crypto.createHash("sha256").update(output).digest("hex").slice(0, 16);
  return { bytes: output, fileName: "cover-" + hash + ".jpg", width: 1200, height: 630, sourceWidth: metadata.width, sourceHeight: metadata.height };
}

const generated = new Set();
const manifest = [];
for (const post of posts) {
  const canonicalSlug = String(post.slug || "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(canonicalSlug)) {
    console.warn("Skipping published post with invalid slug:", canonicalSlug || "(empty)");
    continue;
  }
  const aliases = Array.isArray(post.aliases) ? post.aliases : [];
  const routeSlugs = [canonicalSlug, ...aliases.map(x => String(x || "").trim())]
    .filter((value, index, array) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && array.indexOf(value) === index);
  const title = post.seo_title || post.title || "StoryOrange";
  const description = (post.seo_description || plain(post.intro_content || post.content).slice(0, 220) || "Read this story on StoryOrange.").slice(0, 300);
  const sourceImage = String(post.image_url || "");
  let socialCover = null;
  if (sourceImage) {
    try {
      socialCover = await buildSocialCover(sourceImage);
    } catch (error) {
      console.warn("Could not prepare social cover for " + canonicalSlug + ": " + error.message);
    }
  }
  for (const routeSourceSlug of routeSlugs) {
    const routeSlug = shareSlug(routeSourceSlug);
    if (generated.has(routeSlug)) throw new Error("Duplicate share route slug or alias: " + routeSlug);
    generated.add(routeSlug);
    const dir = path.join(ROOT, "s", routeSlug);
    await fs.mkdir(dir, { recursive: true });
    const shareUrl = SITE + "/s/" + encodeURIComponent(routeSlug) + "/";
    const canonicalUrl = SITE + "/s/" + encodeURIComponent(shareSlug(canonicalSlug)) + "/";
    const coverUrl = socialCover ? shareUrl + socialCover.fileName : sourceImage;
    const introText = plain(post.intro_content || post.content).slice(0, 1600);
    const schema = { "@context": "https://schema.org", "@type": "CreativeWork", "name": post.title, "headline": title, "description": description, "url": canonicalUrl, "inLanguage": post.lang === "VI" ? "vi" : "en", "publisher": { "@type": "Organization", "name": "StoryOrange", "url": SITE + "/" }, ...(post.category ? { "genre": post.category } : {}), ...(coverUrl ? { "image": coverUrl } : {}), ...(post.published_at ? { "datePublished": post.published_at } : {}), ...(post.updated_at ? { "dateModified": post.updated_at } : {}) };
    const readerFallback = '<article class="seo-story-fallback"><h1>' + esc(post.title) + '</h1>' + (coverUrl ? '<img src="' + esc(coverUrl) + '" alt="' + esc(post.title) + '" width="1200" height="630" loading="eager" style="max-width:100%;height:auto">' : "") + (introText ? '<p>' + esc(introText) + '</p>' : '<p>' + esc(description) + '</p>') + '</article>';
    if (socialCover) await fs.writeFile(path.join(dir, socialCover.fileName), socialCover.bytes);
    const html = `<!doctype html>
<!-- STORYORANGE_GENERATED_SHARE_PAGE -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} — StoryOrange</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#fff9f2">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">
<link rel="canonical" href="${esc(canonicalUrl)}"><link rel="stylesheet" href="../../assets/styles.css?v=20261218-responsive-seo-1">
<meta property="og:type" content="article"><meta property="og:site_name" content="StoryOrange"><meta property="og:locale" content="${post.lang === "VI" ? "vi_VN" : "en_US"}">
<meta property="og:url" content="${esc(canonicalUrl)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${post.published_at ? `<meta property="article:published_time" content="${esc(post.published_at)}">` : ""}${post.updated_at ? `<meta property="article:modified_time" content="${esc(post.updated_at)}">` : ""}
${coverUrl ? `<meta property="og:image" content="${esc(coverUrl)}"><meta property="og:image:secure_url" content="${esc(coverUrl)}">${socialCover ? '<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ""}<meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(coverUrl)}"><meta name="twitter:image:alt" content="${esc(title)}">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}">
<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4077464206821075" crossorigin="anonymous"></script>
<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!=='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-KTX7MHSK');</script>
<!-- End Google Tag Manager -->
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script><script src="https://cdn.jsdelivr.net/npm/dompurify@3.3.1/dist/purify.min.js"></script><script src="../../assets/supabase-config.js"></script><script defer src="../../assets/app.js?v=20261218-responsive-seo-1"></script>
<link rel="icon" type="image/svg+xml" href="../../favicon.svg"><link rel="manifest" href="../../site.webmanifest"></head>
<body data-story-slug="${esc(canonicalSlug)}">
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-KTX7MHSK" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->
<header class="site-header"><div class="nav wrap"><a class="brand" href="/Web/"><span class="brand-mark">O</span> StoryOrange</a><button class="menu-toggle" id="menuToggle" aria-label="Open navigation">☰</button><nav id="mainNav"><a href="/Web/">Home</a><a href="/Web/#latest">Latest stories</a><a href="/Web/blog.html">Blog</a><a href="/Web/about.html">About</a><a href="/Web/contact.html">Contact</a></nav><button class="theme-toggle" id="themeToggle" aria-label="Toggle dark mode">◐</button></div></header>
<main class="wrap reader-wrap"><div id="reader">${readerFallback}</div></main>
<footer class="site-footer"><div class="wrap footer-inner"><a class="brand" href="/Web/"><span class="brand-mark">O</span> StoryOrange</a><div class="footer-links"><a href="/Web/privacy.html">Privacy</a><a href="/Web/terms.html">Terms</a><a href="/Web/contact.html">Contact</a></div><small>© <span id="year"></span> StoryOrange.</small></div></footer><script data-cfasync="false" src="https://abscloud.org/1/f2124de05c8da309d51aa99b32293c64"></script>
<script data-cfasync="false" src="https://bauval.org/14/497dc70c9a5401a14d67c0de2835be20"></script>
</body></html>`;

    await fs.writeFile(path.join(dir, "index.html"), html, "utf8");
    manifest.push({ slug: routeSourceSlug, canonicalSlug, routeSlug, title, shareUrl, isAlias: routeSourceSlug !== canonicalSlug, hasCover: !!coverUrl, coverUrl: coverUrl || null, sourceCoverUrl: sourceImage || null, coverWidth: socialCover?.width || null, coverHeight: socialCover?.height || null, sourceWidth: socialCover?.sourceWidth || null, sourceHeight: socialCover?.sourceHeight || null });
  }
}
const shareRoot = path.join(ROOT, "s");
await fs.mkdir(shareRoot, { recursive: true });
await fs.writeFile(path.join(shareRoot, "share-manifest.json"), JSON.stringify({ generatedAt: new Date().toISOString(), count: manifest.length, stories: manifest }, null, 2) + "\n", "utf8");
const sitemapUrls = [
  SITE + "/",
  ...["about.html", "blog.html", "contact.html", "privacy.html", "terms.html"].map(file => SITE + "/" + file),
  ...posts.filter(post => post.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(post.slug))).map(post => ({
    url: SITE + "/s/" + encodeURIComponent(shareSlug(String(post.slug))) + "/",
    lastmod: post.updated_at || post.published_at || null
  }))
];
const sitemapXml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemapUrls.map(item => {
    const url = typeof item === "string" ? item : item.url;
    const lastmod = typeof item === "string" ? null : item.lastmod;
    return "<url><loc>" + esc(url) + "</loc>" +
      (lastmod && !Number.isNaN(Date.parse(lastmod)) ? "<lastmod>" + new Date(lastmod).toISOString().slice(0, 10) + "</lastmod>" : "") +
      "</url>";
  }).join("\n") + "\n</urlset>\n";
await fs.writeFile(path.join(ROOT, "sitemap.xml"), sitemapXml, "utf8");
for (const entry of await fs.readdir(shareRoot, { withFileTypes: true })) {
  if (!entry.isDirectory() || generated.has(entry.name)) continue;
  const file = path.join(shareRoot, entry.name, "index.html");
  try {
    const old = await fs.readFile(file, "utf8");
    if (old.includes("STORYORANGE_GENERATED_SHARE_PAGE")) await fs.rm(path.join(shareRoot, entry.name), { recursive: true, force: true });
  } catch {}
}
console.log(`Generated ${manifest.length} share pages from published CMS stories.`);
console.log(`Prepared ${manifest.filter(x => x.hasCover).length}/${manifest.length} social cover images as local 1200x630 JPEGs.`);
