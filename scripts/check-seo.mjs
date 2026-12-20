// Run against a running dev server or a deployment: node scripts/check-seo.mjs [origin]
import assert from "node:assert/strict";

const origin = process.argv[2] || "http://localhost:3000";
const production = "https://www.nestdesk.in";

async function request(path) {
  const response = await fetch(new URL(path, origin), {
    redirect: "manual",
    headers: { "User-Agent": "Googlebot" },
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, path + " returned " + response.status + " " + (response.headers.get("location") || ""));
  return response;
}

const robots = await (await request("/robots.txt")).text();
assert.ok(robots.includes("Sitemap: " + production + "/sitemap.xml"));
const xml = await (await request("/sitemap.xml")).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url));
const paths = new Set(urls.map(url => url.pathname));
assert.equal(paths.size, urls.length, "Duplicate sitemap paths");
for (const path of [
  "/", "/pricing", "/help", "/privacy", "/terms", "/refund", "/cookies",
  "/hostel-management-software", "/coliving-management-software",
  "/features/rent-tracking", "/features/room-occupancy",
  "/features/tenant-management", "/features/whatsapp-rent-reminders",
  "/features/food-mess-management",
]) {
  assert.ok(paths.has(path), "Missing sitemap URL: " + path);
}

const titles = new Set();
const descriptions = new Set();
const images = new Set();
for (const url of urls) {
  const path = url.pathname;
  assert.equal(url.origin, production);
  const html = await (await request(path)).text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
  assert.ok(canonical && ogUrl, path + " missing canonical or share URL");
  assert.equal(new URL(canonical).href, url.href, path);
  assert.equal(new URL(ogUrl).href, url.href, path);
  assert.match(html, /<meta name="robots" content="index, follow/, path);
  assert.doesNotMatch(html, /<meta name="(?:googlebot|robots)" content="[^"]*noindex/, path);
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1, path + " must have one H1");
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title), path + " missing or duplicate title");
  assert.ok(description && !descriptions.has(description), path + " missing or duplicate description");
  titles.add(title);
  descriptions.add(description);
  const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(image && image.startsWith(production + "/"), path + " missing share image");
  images.add(new URL(image).pathname);
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)) {
    JSON.parse(json);
  }
  if (path === "/") {
    const links = new Set([...html.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map(match => match[1]));
    for (const target of paths) assert.ok(links.has(target), "Homepage missing link: " + target);
  }
}
for (const path of images) {
  const image = await request(path);
  assert.equal(image.headers.get("content-type"), "image/png");
  const png = Buffer.from(await image.arrayBuffer());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
}
for (const path of ["/join", "/tenant/register", "/register", "/login"]) {
  assert.ok(!paths.has(path));
  const html = await (await request(path)).text();
  assert.match(html, /<meta name="robots" content="noindex/, path);
  assert.doesNotMatch(html, /<link rel="canonical"/, path);
}
for (const path of ["/dashboard", "/tenant/dashboard", "/admin", "/payments", "/onboarding", "/food-mess", "/tenant/food-mess"]) {
  assert.ok(!paths.has(path));
  const response = await fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 307, path + " must require authentication");
  assert.equal(new URL(response.headers.get("location"), origin).pathname, "/login", path);
}
console.log("SEO checks passed:", urls.length, "public pages, share images, account entry and protected pages.");
