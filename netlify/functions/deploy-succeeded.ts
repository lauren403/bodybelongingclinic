// Tells Bing (and the other IndexNow search engines) which pages just changed.
//
// WHY THIS EXISTS
// ---------------
// Bing barely knew the site: 10 clicks from 137 searches in the three months to
// 2 Dec 2026, against Google's 46 clicks from 4,170 searches in 28 days. Bing
// waits to visit on its own schedule unless a site tells it what changed, and
// ChatGPT's web search draws largely on Bing's index. The IndexNow key file
// (/b97bb7b237c9543b44af21d82220ee9a.txt) went live on 21 Nov 2026, but nothing
// ever sent Bing a list. Added 4 Dec 2026.
//
// HOW IT WORKS
// ------------
// Netlify runs this automatically after every successful deploy (it is an
// event function, not a public endpoint). On production deploys only, it reads
// the live sitemap and sends every page whose <lastmod> is within the last
// three days to api.indexnow.org, which shares it with Bing, Yandex, Seznam,
// Naver and Yep. Google does not use IndexNow; Search Console still covers it.
//
// Keeping <lastmod> current in sitemap.xml is what makes a page count as
// changed. Pages not touched recently are not resent, so a busy day of deploys
// does not spam the same list. Nothing about visitors is sent, only page
// addresses that are already public in the sitemap.

const SITE = "https://www.bodybelongingclinic.com.au";
const HOST = "www.bodybelongingclinic.com.au";
const INDEXNOW_KEY = "b97bb7b237c9543b44af21d82220ee9a";
const KEY_LOCATION = `${SITE}/${INDEXNOW_KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const WINDOW_DAYS = 3;

interface DeployEvent {
  payload?: {
    context?: string;
    branch?: string;
  };
}

function recentlyChanged(sitemapXml: string, now: Date): string[] {
  const cutoff = new Date(now.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10); // YYYY-MM-DD, compared as text against <lastmod>
  const urls: string[] = [];
  for (const block of sitemapXml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = block.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1];
    const lastmod = block.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1];
    if (!loc || !lastmod) continue;
    if (!loc.startsWith(`${SITE}/`)) continue; // IndexNow accepts this host only
    if (lastmod.slice(0, 10) >= cutoff) urls.push(loc);
  }
  return urls;
}

export default async function handler(request: Request): Promise<Response> {
  let event: DeployEvent = {};
  try {
    event = (await request.json()) as DeployEvent;
  } catch {
    // An unreadable payload is treated as unknown context and skipped below.
  }

  // Branch and preview deploys are not the public site: never announce them.
  if (event.payload?.context !== "production") {
    return new Response("not production", { status: 200 });
  }

  const sitemapRes = await fetch(`${SITE}/sitemap.xml`, {
    headers: { "Cache-Control": "no-cache" },
  });
  if (!sitemapRes.ok) {
    console.error("indexnow: sitemap fetch failed", sitemapRes.status);
    return new Response("sitemap unavailable", { status: 200 });
  }

  const urlList = recentlyChanged(await sitemapRes.text(), new Date());
  if (urlList.length === 0) {
    console.log("indexnow: no pages changed in the last", WINDOW_DAYS, "days");
    return new Response("nothing to send", { status: 200 });
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: KEY_LOCATION, urlList }),
  });

  // 200 = accepted, 202 = accepted while the key is being checked.
  if (res.status === 200 || res.status === 202) {
    console.log("indexnow: sent", urlList.length, "pages", res.status);
  } else {
    console.error("indexnow: rejected", res.status, await res.text());
  }
  // Always 200: a failed ping must never look like a failed deploy.
  return new Response("done", { status: 200 });
}
