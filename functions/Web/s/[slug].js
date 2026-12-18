const SITE = "https://storyorange.github.io/Web";
const SUPABASE_URL = "https://sxgztvdgxjaimkxyratf.supabase.co";
const SUPABASE_KEY = "sb_publishable_nAj68No8jkxeskr53KvmEA_PuSuArjx";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}

export async function onRequest(context) {
  const slug = String(context.params.slug || "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) {
    return new Response("Not found", { status: 404 });
  }

  const endpoint = new URL(SUPABASE_URL + "/rest/v1/posts");
  endpoint.searchParams.set("select", "title,slug,category,lang,image_url,seo_title,seo_description,published_at");
  endpoint.searchParams.set("slug", "eq." + slug);
  endpoint.searchParams.set("status", "eq.published");
  endpoint.searchParams.set("limit", "1");

  let post;
  try {
    const response = await fetch(endpoint, {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY }
    });
    if (!response.ok) return new Response("Story temporarily unavailable", { status: 503 });
    const rows = await response.json();
    post = rows[0];
  } catch (error) {
    console.error("StoryOrange SEO route could not load story:", error);
    return new Response("Story temporarily unavailable", { status: 503 });
  }
  if (!post) return new Response("Story not found", { status: 404 });

  const canonical = SITE + "/s/" + encodeURIComponent(post.slug) + "/";
  const title = (post.seo_title || post.title) + " — StoryOrange";
  const description = String(post.seo_description || post.title || "Read this story on StoryOrange.")
    .replace(/\s+/g, " ").trim().slice(0, 160);
  const image = /^https:\/\//i.test(post.image_url || "") ? post.image_url : "";
  const structured = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "name": post.title,
    "headline": post.seo_title || post.title,
    "description": description,
    "url": canonical,
    "inLanguage": post.lang === "VI" ? "vi" : "en",
    "publisher": { "@type": "Organization", "name": "StoryOrange", "url": SITE + "/" },
    ...(image ? { "image": image } : {}),
    ...(post.published_at ? { "datePublished": post.published_at } : {})
  };

  const assetUrl = new URL(SITE + "/story.html", context.request.url);
  assetUrl.searchParams.set("slug", post.slug);
  const assetResponse = await context.env.ASSETS.fetch(assetUrl);
  if (!assetResponse.ok) return new Response("Story page template unavailable", { status: 503 });
  let html = await assetResponse.text();

  html = html.replace("<head>", '<head><base href="/Web/">');
  html = html.replace("<title>Read story — StoryOrange</title>", "<title>" + escapeHtml(title) + "</title>");
  html = html.replace(
    '<meta name="description" content="Read stories and chapters on StoryOrange.">',
    '<meta name="description" content="' + escapeHtml(description) + '">'
  );
  html = html.replace(
    '<link rel="canonical" href="https://storyorange.github.io/Web/story.html">',
    '<link rel="canonical" href="' + escapeHtml(canonical) + '">'
  );
  html = html.replace("</head>",
    '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">' +
    '<meta property="og:type" content="article"><meta property="og:site_name" content="StoryOrange">' +
    '<meta property="og:title" content="' + escapeHtml(post.seo_title || post.title) + '">' +
    '<meta property="og:description" content="' + escapeHtml(description) + '">' +
    '<meta property="og:url" content="' + escapeHtml(canonical) + '">' +
    (image ? '<meta property="og:image" content="' + escapeHtml(image) + '">' +
      '<meta name="twitter:image" content="' + escapeHtml(image) + '">' : "") +
    '<meta name="twitter:card" content="' + (image ? "summary_large_image" : "summary") + '">' +
    '<meta name="twitter:title" content="' + escapeHtml(post.seo_title || post.title) + '">' +
    '<meta name="twitter:description" content="' + escapeHtml(description) + '">' +
    '<script type="application/ld+json">' + JSON.stringify(structured).replace(/</g, "\\u003c") + '</script></head>'
  );
  html = html.replace("<body>", '<body data-story-slug="' + escapeHtml(post.slug) + '">');

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60, s-maxage=300",
      "x-content-type-options": "nosniff"
    }
  });
}
