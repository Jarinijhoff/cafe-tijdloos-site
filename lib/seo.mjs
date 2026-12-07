// Vindbaarheid: canonical, Open Graph, sitemap en gestructureerde gegevens.
//
// Alles wat een absoluut adres nodig heeft (canonical, og:image, sitemap)
// verschijnt pas zodra "url" in src/site.json is ingevuld. Tot dan zou het naar
// een tijdelijk adres wijzen, en dat wil je niet in Google of in WhatsApp-previews.

import { DAGEN, html } from "./inhoud.mjs";

const SCHEMA_DAG = {
  maandag: "Monday", dinsdag: "Tuesday", woensdag: "Wednesday", donderdag: "Thursday",
  vrijdag: "Friday", zaterdag: "Saturday", zondag: "Sunday",
};

export const OG_BEELD = { pad: "og-image.jpg", breedte: 1200, hoogte: 630 };

const basisUrl = (site) => (site.url || "").replace(/\/+$/, "");

// index.html -> "/", contact.html -> "/contact" (zo serveert Cloudflare Pages ze).
export const schoonPad = (bestand) => (bestand === "index.html" ? "/" : `/${bestand.replace(/\.html$/, "")}`);

// Interne links zonder .html, zodat ze overeenkomen met de canonical en er geen
// omleiding tussen zit. GitHub Pages, Cloudflare Pages en dev.mjs serveren
// /contact allemaal als contact.html.
export const schoneLinks = (tekst) =>
  tekst.replace(/href="([a-z0-9-]+)\.html([?#][^"]*)?"/g, (_, naam, rest = "") =>
    `href="${naam === "index" ? "./" : naam}${rest}"`,
  );

export function seoHead(pagina, inhoud) {
  const url = basisUrl(inhoud.site);
  const regels = ['<meta name="twitter:card" content="summary_large_image" />'];
  if (url && !pagina.meta.noindex) {
    const adres = url + schoonPad(pagina.bestand);
    regels.push(
      `<link rel="canonical" href="${adres}" />`,
      `<meta property="og:url" content="${adres}" />`,
    );
  }
  if (url) {
    regels.push(
      `<meta property="og:image" content="${url}/${OG_BEELD.pad}" />`,
      `<meta property="og:image:width" content="${OG_BEELD.breedte}" />`,
      `<meta property="og:image:height" content="${OG_BEELD.hoogte}" />`,
      `<meta property="og:image:alt" content="${html(`Rick achter de tap van ${inhoud.bedrijf.naam}`)}" />`,
    );
  }
  if (!pagina.meta.noindex) regels.push(jsonLd(pagina, inhoud));
  return regels.join("\n");
}

// Gestructureerde gegevens voor Google en AI-zoekmachines: alleen wat echt
// bekend is. Eén samenhangende graaf per pagina: het café, de website, de
// pagina zelf met kruimelpad en op de contactpagina de veelgestelde vragen.
const telInternationaal = (tel) => {
  const cijfers = (tel || "").replace(/[^\d+]/g, "");
  return cijfers ? (cijfers.startsWith("+") ? cijfers : "+31" + cijfers.replace(/^0/, "")) : "";
};

const KRUIMEL = {
  kroeg: "Onze kroeg", feesten: "Feesten", spel: "Biljart & darten", zaal: "Zaal", fotos: "Foto's",
  kaart: "Kaart", contact: "Contact", privacy: "Privacyverklaring", cookies: "Cookieverklaring",
};

function jsonLd(pagina, inhoud) {
  const { bedrijf, site } = inhoud;
  const url = basisUrl(site);
  const thuis = url ? url + "/" : "";
  const id = (naam) => `${thuis}#${naam}`;
  const cafe = {
    "@type": "BarOrPub",
    "@id": id("cafe"),
    name: bedrijf.naam,
    alternateName: "Tijdloos",
    description:
      "Oud bruin café in een nieuw jasje in Oudenbosch, voor alle leeftijden. Met vier biljarts, dartborden, sport op tv, een terras en een zaal voor feesten tot 200 personen.",
    address: {
      "@type": "PostalAddress",
      streetAddress: bedrijf.adres.straat,
      postalCode: bedrijf.adres.postcode,
      addressLocality: bedrijf.adres.plaats,
      addressRegion: bedrijf.geo?.provincie,
      addressCountry: "NL",
    },
    sameAs: [bedrijf.social.instagram, bedrijf.social.facebook].filter(Boolean),
    hasMap: inhoud.route,
    areaServed: [bedrijf.adres.plaats, bedrijf.geo?.gemeente].filter(Boolean),
    amenityFeature: [
      ["Biljart (4 tafels)", true],
      ["Darts", true],
      ["Sport op tv", true],
      ["Terras", true],
      ["Zaal voor feesten en partijen", true],
    ].map(([name, value]) => ({ "@type": "LocationFeatureSpecification", name, value })),
    maximumAttendeeCapacity: 200,
    employee: { "@type": "Person", name: "Rick Suijkerbuijk", jobTitle: "Kastelein" },
  };
  if (bedrijf.geo) {
    cafe.geo = { "@type": "GeoCoordinates", latitude: bedrijf.geo.lat, longitude: bedrijf.geo.lng };
  }
  if (url) {
    cafe.url = thuis;
    cafe.logo = `${url}/icon-512.png`;
    cafe.image = [`${url}/${OG_BEELD.pad}`, `${url}/images/gevel.webp`, `${url}/images/rick-tap.webp`];
  }
  if (bedrijf.telefoon) cafe.telephone = telInternationaal(bedrijf.telefoon);
  if (bedrijf.email) cafe.email = bedrijf.email;
  if (inhoud.tijden) {
    cafe.openingHoursSpecification = DAGEN.filter((dag) => typeof inhoud.tijdenPerDag[dag] === "object").map((dag) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${SCHEMA_DAG[dag]}`,
      opens: inhoud.tijdenPerDag[dag].open,
      closes: inhoud.tijdenPerDag[dag].dicht,
    }));
  }

  const graaf = [cafe];
  if (url) {
    const adres = url + schoonPad(pagina.bestand);
    const naam = KRUIMEL[pagina.meta.nav] || pagina.meta.title.split(" | ")[0];
    graaf.push({
      "@type": "WebSite",
      "@id": id("website"),
      url: thuis,
      name: bedrijf.naam,
      inLanguage: "nl-NL",
      publisher: { "@id": id("cafe") },
    });
    const webpagina = {
      "@type": pagina.bestand === "contact.html" ? ["WebPage", "ContactPage"] : "WebPage",
      "@id": adres + "#pagina",
      url: adres,
      name: pagina.meta.title,
      description: vulAdres(pagina.meta.description, bedrijf),
      inLanguage: "nl-NL",
      isPartOf: { "@id": id("website") },
      about: { "@id": id("cafe") },
    };
    if (pagina.bestand !== "index.html") {
      webpagina.breadcrumb = {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: thuis },
          { "@type": "ListItem", position: 2, name: naam, item: adres },
        ],
      };
    }
    graaf.push(webpagina);
  }
  if (pagina.bestand === "contact.html") {
    graaf.push({
      "@type": "FAQPage",
      mainEntity: vragen(inhoud).map(({ vraag, antwoord }) => ({
        "@type": "Question",
        name: vraag,
        acceptedAnswer: { "@type": "Answer", text: antwoord },
      })),
    });
  }
  const data = { "@context": "https://schema.org", "@graph": graaf };
  // "</" mag niet in een script-blok voorkomen.
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

const vulAdres = (tekst, bedrijf) => tekst.replaceAll("{{bedrijf.adres.straat}}", bedrijf.adres.straat);

// Veelgestelde vragen: zichtbaar op de contactpagina en als FAQPage in de
// gestructureerde gegevens. Alleen feiten die elders op de site al staan.
const VOLUIT = { ma: "maandag", di: "dinsdag", wo: "woensdag", do: "donderdag", vr: "vrijdag", za: "zaterdag", zo: "zondag" };

export function vragen(inhoud) {
  const { bedrijf } = inhoud;
  const { straat, postcode, plaats } = bedrijf.adres;
  const tijden = inhoud.tijden
    ? inhoud.tijden.tekst
        .split("<br />")
        .map((r) =>
          r
            .replace(/&amp;/g, "&")
            .replace(/\b(Ma|Di|Wo|Do|Vr|Za|Zo)\b/gi, (d) => VOLUIT[d.toLowerCase()])
            .replace(/(\d{2}:\d{2}) – (\d{2}:\d{2})/, "van $1 tot $2")
            .replace(/(\w+dag) t\/m (\w+dag)/, (_, van, tot) =>
              `${van} ${DAGEN.indexOf(tot) - DAGEN.indexOf(van) === 1 ? "en" : "tot en met"} ${tot}`),
        )
        .join(", ")
        .replace(/, ([^,]*)$/, " en $1")
    : "";
  const lijst = [
    {
      vraag: `Wat zijn de openingstijden van ${bedrijf.naam}?`,
      antwoord: tijden
        ? `${bedrijf.naam} is zeven dagen per week open: ${tijden}.`
        : `${bedrijf.naam} is zeven dagen per week open. De actuele tijden staan op Facebook.`,
    },
    {
      vraag: `Waar zit ${bedrijf.naam}?`,
      antwoord: `Aan de ${straat}, ${postcode} ${plaats}${bedrijf.geo?.gemeente ? ` (gemeente ${bedrijf.geo.gemeente})` : ""}. Met een terras voor de deur en de zaal achter het café.`,
    },
    {
      vraag: "Kan ik bij Tijdloos een zaal huren?",
      antwoord:
        "Ja. Achter het café zit een zaal voor bruiloften, feestjes, verenigingen en teams. Er passen 80 mensen zittend en 120 tot 150 staand, samen met het café tot 200. Reserveer uiterlijk een maand vooraf.",
    },
    {
      vraag: "Kun je bij Tijdloos biljarten en darten?",
      antwoord:
        "Ja. Op de vier biljarts spelen zestien teams doordeweeks hun competitie en in het zaaltje hangen dartborden. Wil je meedoen, vraag het dan gewoon aan de bar.",
    },
    {
      vraag: "Kun je bij Tijdloos sport kijken?",
      antwoord: "Ja. Is er sport op tv, dan staat het hier aan. Topwedstrijden zoals Ajax tegen PSV en de Formule 1 worden goed bezocht.",
    },
  ];
  const kanalen = [bedrijf.telefoon && `bel ${bedrijf.telefoon}`, bedrijf.email && `mail naar ${bedrijf.email}`].filter(Boolean);
  lijst.push({
    vraag: `Hoe neem ik contact op met ${bedrijf.naam}?`,
    antwoord: `${kanalen.length ? kanalen.join(", ").replace(/^b/, "B") + " of stuur" : "Stuur"} een bericht via het formulier op de contactpagina. Of loop gewoon even binnen.`,
  });
  return lijst;
}

export function vragenHtml(inhoud, mobiel) {
  return vragen(inhoud)
    .map(
      ({ vraag, antwoord }) =>
        `<details class="vraag${mobiel ? " vraag-mobiel" : ""}"><summary>${html(vraag)}</summary><p>${html(antwoord)}</p></details>`,
    )
    .join("");
}

export function sitemap(paginas, site, beelden = {}, gewijzigd = {}) {
  const url = basisUrl(site);
  if (!url || !site.indexeren) return null;
  const regels = paginas.map((p) => {
    const fotos = (beelden[p] || []).map((b) => `\n    <image:image><image:loc>${url}/${b}</image:loc></image:image>`).join("");
    const lastmod = gewijzigd[p] ? `<lastmod>${gewijzigd[p]}</lastmod>` : "";
    return `  <url><loc>${url}${schoonPad(p)}</loc>${lastmod}${fotos}${fotos ? "\n  " : ""}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${regels.join("\n")}\n</urlset>\n`;
}

export function manifest(bedrijf) {
  return JSON.stringify(
    {
      name: bedrijf.naam,
      short_name: "Tijdloos",
      lang: "nl",
      start_url: "./",
      display: "browser",
      background_color: "#14100C",
      theme_color: "#1E1409",
      icons: [
        { src: "apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        { src: "icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    null,
    2,
  );
}

// llms.txt: een korte, feitelijke samenvatting voor AI-zoekmachines (ChatGPT,
// Perplexity, Claude, Gemini). Zelfde feiten als op de site, in platte tekst.
export function llms(paginas, inhoud, metaVan) {
  const url = basisUrl(inhoud.site);
  if (!url || !inhoud.site.indexeren) return null;
  const { bedrijf } = inhoud;
  const a = bedrijf.adres;
  const regels = [
    `# ${bedrijf.naam}`,
    "",
    `> ${bedrijf.naam} is een oud bruin café in een nieuw jasje aan de ${a.straat} in ${a.plaats}${bedrijf.geo?.gemeente ? ` (gemeente ${bedrijf.geo.gemeente}, ${bedrijf.geo.provincie})` : ""}. Een kroeg voor alle leeftijden, met vier biljarts, dartborden, sport op tv, een terras en een zaal voor feesten tot 200 personen. Kastelein is Rick Suijkerbuijk.`,
    "",
    "## Gegevens",
    "",
    `- Adres: ${a.straat}, ${a.postcode} ${a.plaats}, Nederland`,
    bedrijf.telefoon && `- Telefoon: ${bedrijf.telefoon}`,
    bedrijf.email && `- E-mail: ${bedrijf.email}`,
    `- Website: ${url}/`,
    bedrijf.social.instagram && `- Instagram: ${bedrijf.social.instagram}`,
    bedrijf.social.facebook && `- Facebook: ${bedrijf.social.facebook}`,
    "",
    "## Veelgestelde vragen",
    "",
    ...vragen(inhoud).flatMap(({ vraag, antwoord }) => [`### ${vraag}`, "", antwoord, ""]),
    "## Pagina's",
    "",
    ...[...paginas]
      .sort((x, y) => (y === "index.html") - (x === "index.html"))
      .filter((p) => !["privacyverklaring.html", "cookieverklaring.html"].includes(p))
      .map((p) => {
        const meta = metaVan(p);
        return `- [${meta.title.split(" | ")[0]}](${url}${schoonPad(p)}): ${vulAdres(meta.description, bedrijf)}`;
      }),
    "",
  ];
  return regels.filter((r) => typeof r === "string").join("\n");
}
