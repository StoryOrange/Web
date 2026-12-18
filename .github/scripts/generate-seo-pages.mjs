import fs from "node:fs/promises";
import path from "node:path";

// GitHub Pages SEO static generator.
const SITE = "https://storyorange.github.io/Web";
const SUPABASE_URL = "https://sxgztvdgxjaimkxyratf.supabase.co";
const SUPABASE_KEY = "sb_publishable_nAj68No8jkxeskr53KvmEA_PuSuArjx";
const OUT = process.env.GITHUB_WORKSPACE || process.cwd();

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}
function xml(value = "") {
  return esc(value).replace(/&#39;/g, "&apos;");
}
function routeSlug(value) {
  let slug = String(value || "").trim();
  if (slug.length > 180) {
    let hash = 2166136261;
    for (let i = 0; i < slug.length; i++) {
      hash ^= slug.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    slug = slug.slice(0, 160) + "-" + (hash >>> 0).toString(36);
  }
  return slug;
}
function plainText(value = "") {
  return String(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ").trim();
}
function absoluteImage(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" ? u.href : "";
  } catch { return ""; }
}
async function supabaseRows(table, params) {
  const url = new URL(SUPABASE_URL + "/rest/v1/" + table);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Supabase " + table + " request failed (" + response.status + "): " + detail);
  }
  return response.json();
}

const posts = await supabaseRows("posts", {
  select: "id,title,slug,category,lang,post_type,image_url,seo_title,seo_description,published_at,created_at,intro_content,content",
  status: "eq.published",
  order: "published_at.desc.nullslast,created_at.desc"
});
let chaptersByPost = new Map();
try {
  const chapters = await supabaseRows("post_chapters", {
    select: "post_id,chapter_number,title,status,sort_order",
    status: "eq.published",
    order: "sort_order.asc,chapter_number.asc"
  });
  for (const chapter of chapters) {
    const list = chaptersByPost.get(chapter.post_id) || [];
    list.push(chapter);
    chaptersByPost.set(chapter.post_id, list);
  }
} catch (error) {
  console.warn("Chapter title list unavailable; story pages will still be generated:", error.message);
}

const template = await fs.readFile(path.join(OUT, "story.html"), "utf8");
const generated = [];
const seen = new Set();

for (const post of posts) {
  if (!post.slug || !post.title) continue;
  const route = routeSlug(post.slug);
  if (!/^[a-zA-Z0-9_-]+$/.test(route) || seen.has(route)) {
    console.warn("Skipping invalid or duplicate story route:", post.slug);
    continue;
  }
  seen.add(route);

  const canonical = SITE + "/s/" + encodeURIComponent(route) + "/";
  const titleText = (post.seo_title || post.title) + " — StoryOrange";
  const description = plainText(post.seo_description || post.intro_content || post.content || post.title).slice(0, 160)
    || "Read this story on StoryOrange.";
  const image = absoluteImage(post.image_url);
  const date = post.published_at || post.created_at || "";
  const intro = plainText(post.intro_content || post.content || "").slice(0, 1400);
  const chapters = chaptersByPost.get(post.id) || [];
  const chapterList = chapters.length
    ? '<nav class="seo-chapter-list" aria-label="Published chapters"><h2>Chapters</h2><ol>' +
      chapters.map((chapter, i) => "<li>" + esc(chapter.title || ("Chapter " + (chapter.chapter_number || i + 1))) + "</li>").join("") +
      "</ol></nav>"
    : "";
  const imageHtml = image
    ? '<img src="' + esc(image) + '" alt="' + esc(post.title) + '" width="1200" height="675" loading="eager" style="max-width:100%;height:auto">'
    : "";
  const fallback = '<article class="seo-story-fallback"><p class="seo-story-category">' + esc(post.category || "Story") + '</p>' +
    '<h1>' + esc(post.title) + '</h1>' + imageHtml +
    (intro ? '<p>' + esc(intro) + '</p>' : '<p>' + esc(description) + '</p>') +
    chapterList + '<p><a href="' + esc(canonical) + '">Read the story on StoryOrange</a></p></article>';

  const schema = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "name": post.title,
    "headline": post.seo_title || post.title,
    "description": description,
    "url": canonical,
    "inLanguage": String(post.lang || "EN").toUpperCase() === "VI" ? "vi" : "en",
    "publisher": { "@type": "Organization", "name": "StoryOrange", "url": SITE + "/" },
    ...(image ? { image } : {}),
    ...(date ? { datePublished: date } : {})
  };

  let html = template;
  html = html.replace("<head>", '<head>\n<base href="/Web/">');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + esc(titleText) + "</title>");
  html = html.replace(/<meta name="description" content="[^"]*">/i,
    '<meta name="description" content="' + esc(description) + '">');
  html = html.replace(/<link rel="canonical" href="[^"]*">/i,
    '<link rel="canonical" href="' + esc(canonical) + '">');
  const headTags = [
    '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">',
    '<meta property="og:type" content="article">',
    '<meta property="og:site_name" content="StoryOrange">',
    '<meta property="og:title" content="' + esc(post.seo_title || post.title) + '">',
    '<meta property="og:description" content="' + esc(description) + '">',
    '<meta property="og:url" content="' + esc(canonical) + '">',
    ...(image ? ['<meta property="og:image" content="' + esc(image) + '">'] : []),
    '<meta name="twitter:card" content="' + (image ? "summary_large_image" : "summary") + '">',
    '<meta name="twitter:title" content="' + esc(post.seo_title || post.title) + '">',
    '<meta name="twitter:description" content="' + esc(description) + '">',
    ...(image ? ['<meta name="twitter:image" content="' + esc(image) + '">'] : []),
    '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") + '</script>'
  ].join("\n");
  html = html.replace(/<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|robots)"[^>]*>\s*/gi, "");
  html = html.replace("</head>", headTags + "\n</head>");
  html = html.replace("<body>", '<body data-story-slug="' + esc(post.slug) + '">');
  html = html.replace('<div id="reader"><div class="status-message">Loading story…</div></div>',
    '<div id="reader">' + fallback + '</div>');
  const dir = path.join(OUT, "s", route);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "index.html"), html, "utf8");
  generated.push({ url: canonical, date });
}

const fixed = ["", "about.html", "blog.html", "contact.html", "privacy.html", "terms.html"];
const sitemapEntries = [
  ...fixed.map(p => ({ url: SITE + "/" + p })),
  ...generated
];
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemapEntries.map(item => '<url><loc>' + xml(item.url) + '</loc>' +
    (item.date && !Number.isNaN(Date.parse(item.date))
      ? '<lastmod>' + new Date(item.date).toISOString().slice(0, 10) + '</lastmod>' : '') +
    '</url>').join("\n") +
  '\n</urlset>\n';
await fs.writeFile(path.join(OUT, "sitemap.xml"), sitemap, "utf8");
console.log("Generated " + generated.length + " static story pages and sitemap with " + sitemapEntries.length + " URLs.");
