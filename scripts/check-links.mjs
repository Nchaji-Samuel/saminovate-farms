const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const seen = new Set();
const queue = ["/"];
const broken = [];

while (queue.length > 0) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);

  let res;
  try {
    res = await fetch(BASE + path, { redirect: "manual" });
  } catch {
    broken.push([path, "no response"]);
    continue;
  }

  if (res.status >= 300 && res.status < 400) continue;
  if (res.status !== 200) {
    broken.push([path, res.status]);
    continue;
  }
  if (!(res.headers.get("content-type") ?? "").includes("text/html")) continue;

  const html = await res.text();
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    let href = match[1].replace(/&amp;/g, "&").split("#")[0].split("?")[0];
    if (!href.startsWith("/") || href.startsWith("//")) continue;
    if (href.startsWith("/_next") || href.startsWith("/api/")) continue;
    if (/\.[a-z0-9]+$/i.test(href)) continue;
    if (href && !seen.has(href)) queue.push(href);
  }
}

console.log(`Checked ${seen.size} pages.`);
if (broken.length === 0) {
  console.log("No broken links found.");
} else {
  console.log("Broken links:");
  for (const [path, status] of broken) console.log(`  ${status}  ${path}`);
  process.exitCode = 1;
}