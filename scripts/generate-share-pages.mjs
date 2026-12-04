import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIG = await fs.readFile(path.join(ROOT, "assets/supabase-config.js"), "utf8");
const SUPABASE_URL = CONFIG.match(/SUPABASE_URL:\s*"([^"]+)"/)?.[1];
const KEY = CONFIG.match(/SUPABASE_PUBLISHABLE_KEY:\s*"([^"]+)"/)?.[1];
if (!SUPABASE_URL || !KEY) throw new Error("Missing public Supabase configuration");

const SITE = "https://storyorange.github.io/Web";
const response = await fetch(
  SUPABASE_URL + "/rest/v1/posts?select=title,slug,image_url,seo_title,seo_description,intro_content,content,status,updated_at,published_at&status=eq.published&order=updated_at.desc",
  { headers: { apikey: KEY, Authorization: "Bearer " + KEY } }
);
if (!response.ok) throw new Error("Supabase query failed: " + response.status + " " + (await response.text()).slice(0, 500));
const posts = await response.json();

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const plain = value => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const imageDimensions = (b, mime) => {
  try {
    if (mime === "image/png" && b.length > 24) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (mime === "image/gif" && b.length > 10) return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1], len = b.readUInt16BE(i + 2);
        if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
          return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
        }
        if (!len || len < 2) break;
        i += 2 + len;
      }
    }
    if (mime === "image/webp" && b.toString("ascii", 12, 16) === "VP8X" && b.length >= 30) {
      return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    }
  } catch {}
  return null;
};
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

  const version = String(Date.parse(post.updated_at || post.published_at || "") || 1);
  const pagePath = "/s/" + encodeURIComponent(routeSlug) + "/";
  const pageUrl = SITE + pagePath + "?v=" + version;
  const target = SITE + "/story.html?slug=" + encodeURIComponent(slug);
  const title = post.seo_title || post.title || "StoryOrange";
  const description = (post.seo_description || plain(post.intro_content || post.content).slice(0, 220) || "Read this story on StoryOrange.").slice(0, 300);
  let image = "", imageType = "", dimensions = null;
  try {
    const parsed = new URL(String(post.image_url || ""));
    if (parsed.protocol === "https:") {
      const remoteImage = parsed.href;
      const imageResponse = await fetch(remoteImage, { headers: { "User-Agent": "StoryOrangeSharePageGenerator/1.0" } });
      if (imageResponse.ok) {
        const mime = (imageResponse.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[mime];
        if (ext) {
          const bytes = Buffer.from(await imageResponse.arrayBuffer());
          if (bytes.length > 0 && bytes.length <= 8 * 1024 * 1024) {
            const filename = "cover." + ext;
            await fs.writeFile(path.join(dir, filename), bytes);
            image = SITE + pagePath + filename + "?v=" + version;
            imageType = mime;
            dimensions = imageDimensions(bytes, mime);
          }
        }
      }
      if (!image) image = remoteImage;
    }
  } catch (error) {
    console.warn("Could not mirror cover for " + slug + ": " + error.message);
  }
  const imageMeta = image ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:secure_url" content="${esc(image)}"><meta property="og:image:type" content="${esc(imageType || "image/jpeg")}">${dimensions ? `<meta property="og:image:width" content="${dimensions.width}"><meta property="og:image:height" content="${dimensions.height}">` : ""}<meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">';

  const html = `<!doctype html>
<!-- STORYORANGE_GENERATED_SHARE_PAGE -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — StoryOrange</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(pageUrl)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="StoryOrange">
<meta property="og:url" content="${esc(pageUrl)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${imageMeta}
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
