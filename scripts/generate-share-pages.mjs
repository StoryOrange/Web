import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIG = await fs.readFile(path.join(ROOT, "assets/supabase-config.js"), "utf8");
const SUPABASE_URL = CONFIG.match(/SUPABASE_URL:\s*"([^"]+)"/)?.[1];
const KEY = CONFIG.match(/SUPABASE_PUBLISHABLE_KEY:\s*"([^"]+)"/)?.[1];
if (!SUPABASE_URL || !KEY) throw new Error("Missing public Supabase configuration");

const SITE = "https://storyorange.github.io/Web";
const response = await fetch(
  SUPABASE_URL + "/rest/v1/posts?select=title,slug,image_url,seo_title,seo_description,intro_content,content,status&status=eq.published&order=updated_at.desc",
  { headers: { apikey: KEY, Authorization: "Bearer " + KEY } }
);
if (!response.ok) throw new Error("Supabase query failed: " + response.status + " " + (await response.text()).slice(0, 500));
const posts = await response.json();

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const plain = value => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const shareSlug = slug => {
  if (slug.length <= 180) return slug;
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) { hash ^= slug.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return slug.slice(0, 160) + "-" + (hash >>> 0).toString(36);
};

const generated = new Set();
for (const post of posts) {
  const slug = String(post.slug || "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
  const routeSlug = shareSlug(slug);
  const dir = path.join(ROOT, "s", routeSlug);
  await fs.mkdir(dir, { recursive: true });

  const pageUrl = SITE + "/s/" + encodeURIComponent(routeSlug) + "/";
  const target = SITE + "/story.html?slug=" + encodeURIComponent(slug);
  const title = post.seo_title || post.title || "StoryOrange";
  const description = (post.seo_description || plain(post.intro_content || post.content).slice(0, 220) || "Read this story on StoryOrange.").slice(0, 300);
  let image = "";
  try {
    const parsed = new URL(String(post.image_url || ""));
    if (parsed.protocol === "https:") image = parsed.href;
  } catch {}

  const html = `<!doctype html>
<!-- STORYORANGE_GENERATED_SHARE_PAGE -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — StoryOrange</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(pageUrl)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="StoryOrange">
<meta property="og:url" content="${esc(pageUrl)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:secure_url" content="${esc(image)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}">
<script>const target=new URL(${JSON.stringify(target)});const chapter=new URLSearchParams(location.search).get("chapter");if(chapter&&/^[1-9][0-9]*$/.test(chapter))target.searchParams.set("chapter",chapter);location.replace(target.href);</script>
</head><body><p>Opening <a href="${esc(target)}">${esc(title)}</a>…</p></body></html>`;
  await fs.writeFile(path.join(dir, "index.html"), html, "utf8");
  generated.add(routeSlug);
  console.log(`Generated share page: /s/${routeSlug}/ -> /story.html?slug=${slug}`);
}

const root = path.join(ROOT, "s");
await fs.mkdir(root, { recursive: true });
for (const entry of await fs.readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || generated.has(entry.name)) continue;
  const file = path.join(root, entry.name, "index.html");
  try {
    const old = await fs.readFile(file, "utf8");
    if (old.includes("STORYORANGE_GENERATED_SHARE_PAGE")) {
      await fs.rm(path.join(root, entry.name), { recursive: true, force: true });
    }
  } catch {}
}
console.log(`Generated ${generated.size} story share pages.`);

// Keep static preview pages synchronized with newly published stories.
// This generator writes /s/<slug>/index.html into the GitHub Pages artifact.
