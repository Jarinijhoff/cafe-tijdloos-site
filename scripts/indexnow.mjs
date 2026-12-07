// Meldt alle pagina's uit de live sitemap aan bij IndexNow (Bing, Yandex,
// Seznam, Naver). Draaien na een deploy met inhoudelijke wijzigingen:
//   node scripts/indexnow.mjs
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const site = JSON.parse(readFileSync(new URL("../src/site.json", import.meta.url), "utf8"));
const sleutel = createHash("sha256").update(`${site.url}#indexnow`).digest("hex").slice(0, 32);
const host = new URL(site.url).host;

const xml = await (await fetch(`${site.url}/sitemap.xml`)).text();
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !/\.(webp|jpe?g|png|avif)$/.test(u));

const antwoord = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: sleutel, keyLocation: `${site.url}/${sleutel}.txt`, urlList }),
});
console.log(`IndexNow: ${antwoord.status} voor ${urlList.length} URL's`);
