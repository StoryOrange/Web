const SITE = "https://storyorange.github.io/Web";
const SUPABASE_URL = "https://sxgztvdgxjaimkxyratf.supabase.co";
const SUPABASE_KEY = "sb_publishable_nAj68No8jkxeskr53KvmEA_PuSuArjx";

function xmlEscape(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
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

export async function onRequest() {
  const fixed = ["", "about.html", "blog.html", "contact.html", "privacy.html", "terms.html"];
  let urls = fixed.map(path => ({ loc: SITE + "/" + path }));
  try {
    const endpoint = new URL(SUPABASE_URL + "/rest/v1/posts");
    endpoint.searchParams.set("select", "slug,published_at,created_at");
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "published_at.desc.nullslast,created_at.desc");
    const response = await fetch(endpoint, {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY }
    });
    if (response.ok) {
      const posts = await response.json();
      for (const post of posts) {
        if (!post.slug) continue;
        const slug = routeSlug(post.slug);
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) continue;
        urls.push({
          loc: SITE + "/s/" + encodeURIComponent(slug) + "/",
          lastmod: post.published_at || post.created_at || null
        });
      }
    }
  } catch (error) {
    console.error("StoryOrange sitemap could not load published stories:", error);
  }

  const body = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(item => '<url><loc>' + xmlEscape(item.loc) + '</loc>' +
      (item.lastmod ? '<lastmod>' + xmlEscape(new Date(item.lastmod).toISOString().slice(0, 10)) + '</lastmod>' : '') +
      '</url>').join("") + '</urlset>';

  return new Response(body, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=900",
      "x-content-type-options": "nosniff"
    }
  });
}
