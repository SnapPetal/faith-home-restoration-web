import { createHash } from "node:crypto";
import {
  cp,
  mkdir,
  readFile,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PurgeCSS } from "purgecss";
import sharp from "sharp";
import { CATEGORIES, TESTIMONIALS } from "../site/data/testimonials.mjs";
import { intakeFormById, renderIntakeForm } from "./render-form.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = path.join(root, "site");
const distDir = path.join(root, "dist");
const siteScript = await readFile(path.join(siteDir, "js", "site.js"));
// Version the browser cache key without removing assets used by cached HTML.
const siteScriptUrl = `/js/site.js?v=${createHash("sha256").update(siteScript).digest("hex").slice(0, 16)}`;
const siteStyles = await readFile(path.join(siteDir, "css", "site.css"));
const siteStylesUrl = `/css/site.css?v=${createHash("sha256").update(siteStyles).digest("hex").slice(0, 16)}`;
const newsletterApiUrl =
  process.env.NEWSLETTER_API_URL?.trim() ||
  "https://api.faithhomerestoration.org/newsletter/subscribe";
const formsApiBase =
  process.env.FORMS_API_BASE?.trim() || "https://api.faithhomerestoration.org";
// Public reCAPTCHA v3 site key. RECAPTCHA_SITE_KEY overrides it for one build.
const recaptchaSiteKey =
  process.env.RECAPTCHA_SITE_KEY?.trim() ||
  "6LdPHvwtAAAAAKHFm1LS9JrUfekf9NxTWbjLVDAp";
// The only configured GA4 Measurement ID. Change this to use a different property.
// Set the GA_MEASUREMENT_ID environment variable to override it for one build.
const GA_MEASUREMENT_ID = "G-40PRLEDD4E";
const GA_MEASUREMENT_ID_PLACEHOLDER = "G-XXXXXXXXXX";

function resolveGaMeasurementId() {
  const override = process.env.GA_MEASUREMENT_ID?.trim() ?? "";
  const configured = override || GA_MEASUREMENT_ID.trim();
  if (configured === "" || configured === GA_MEASUREMENT_ID_PLACEHOLDER) {
    console.warn(
      "GA measurement ID is unset or still the G-XXXXXXXXXX placeholder. Skipping the Google tag.",
    );
    return "";
  }
  if (!/^G-[A-Z0-9]+$/.test(configured)) {
    console.warn(
      `GA measurement ID "${configured}" is not a GA4 measurement ID. Skipping the Google tag.`,
    );
    return "";
  }
  return configured;
}

function googleAnalyticsSnippet(measurementId) {
  if (!measurementId) return "";
  return `    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=${measurementId}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${measurementId}');
    </script>
`;
}

const description =
  "The mission of Faith Home Restoration is to see women walk through the restoration process with God and share our experience, strength, and hope to encourage every woman each step of the way. Giving them a safe place to call home.";
const homeTitle =
  "Faith Home Restoration - Healing, Hope, & Freedom For Women Survivors";

const siteOrigin = "https://www.faithhomerestoration.org";
const pages = [
  {
    output: "index.html",
    source: "home.html",
    title: homeTitle,
    description,
    canonical: `${siteOrigin}/`,
    headExtra: `    <link rel="preload" as="image" href="/images/house.webp" fetchpriority="high" />\n`,
    sitemap: true,
  },
  {
    output: "about/index.html",
    source: "about.html",
    title: "About | Faith Home Restoration",
    description:
      "Faith Home Restoration is a Christ-centered home where women can heal, grow, and begin building a new future.",
    canonical: `${siteOrigin}/about`,
    sitemap: true,
  },
  {
    output: "apply/index.html",
    source: "apply.html",
    title: "Apply | Faith Home Restoration",
    description: "Faith Home Restoration application.",
    canonical: `${siteOrigin}/apply`,
    sitemap: true,
    transform: (html) =>
      html.replace(
        "{{APPLICATION_FORM}}",
        renderIntakeForm(
          intakeFormById("apply"),
          `${formsApiBase}/forms/apply`,
        ),
      ),
  },
  {
    output: "donate/index.html",
    source: "donate.html",
    title: "Donate | Faith Home Restoration",
    description:
      "Give toward housing, essentials, spiritual care, and practical support for women at Faith Home Restoration.",
    canonical: `${siteOrigin}/donate`,
    sitemap: true,
  },
  {
    output: "volunteer/index.html",
    source: "volunteer.html",
    title: "Volunteer | Faith Home Restoration",
    description:
      "Offer to help Faith Home Restoration with mentoring, prayer, transportation, yard work, or household repairs.",
    canonical: `${siteOrigin}/volunteer`,
    sitemap: true,
    transform: (html) =>
      html.replace(
        "{{VOLUNTEER_FORM}}",
        renderIntakeForm(
          intakeFormById("volunteer"),
          `${formsApiBase}/forms/volunteer`,
        ),
      ),
  },
  {
    output: "news/index.html",
    source: "news.html",
    title: "News | Faith Home Restoration",
    description:
      "2026 updates from Faith Home Restoration on the ministry, applying and volunteering, and staying in touch.",
    canonical: `${siteOrigin}/news`,
    sitemap: true,
  },
  {
    output: "contact/index.html",
    source: "contact.html",
    title: "Contact | Faith Home Restoration",
    description:
      "Call, email, or message Faith Home Restoration. Amy Crawford and the board receive contact form messages.",
    canonical: `${siteOrigin}/contact`,
    sitemap: true,
    transform: (html) =>
      html.replace(
        "{{CONTACT_FORM}}",
        renderIntakeForm(
          intakeFormById("contact"),
          `${formsApiBase}/forms/contact`,
        ),
      ),
  },
  {
    output: "privacy/index.html",
    source: "privacy.html",
    title: "Privacy | Faith Home Restoration",
    description:
      "How Faith Home Restoration uses newsletter signups, Google Analytics, Raisely and Stripe donations, and application information.",
    canonical: `${siteOrigin}/privacy`,
    sitemap: true,
  },
  {
    output: "testimonials/index.html",
    source: "testimonials.html",
    title: "Testimonials | Faith Home Restoration",
    description:
      "Stories women have shared about healing, faith, and life at Faith Home Restoration.",
    canonical: `${siteOrigin}/testimonials`,
    sitemap: true,
    transform: renderTestimonialsPage,
  },
  {
    output: "404.html",
    source: "404.html",
    title: "Page not found | Faith Home Restoration",
    description,
    canonical: `${siteOrigin}/`,
  },
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderCategoryButtons() {
  return Object.entries(CATEGORIES)
    .map(([key, label]) => {
      return `<button type="button" @click="select('${escapeHtml(key)}')" :class="category === '${escapeHtml(key)}' ? 'btn-primary' : 'btn-outline-primary'" class="btn btn-sm px-3 py-2">${escapeHtml(label)}<span class="ms-2" :class="{ 'd-none': category !== '${escapeHtml(key)}' }"><i class="bi bi-check-lg" aria-hidden="true"></i></span></button>`;
    })
    .join("\n");
}

function renderTestimonialCards() {
  return TESTIMONIALS.map((testimonial) => {
    const shareQuote = `"${testimonial.content[0].substring(0, 200)}..." - ${testimonial.name}, Faith Home Restoration`;
    const searchable = testimonial.content.join(" ").toLowerCase();
    const paragraphs = testimonial.content
      .slice(1)
      .map((paragraph) => `<p class="mb-3">${escapeHtml(paragraph)}</p>`)
      .join("");
    const details =
      testimonial.content.length > 1
        ? `<details class="text-start testimonial-details">
            <summary class="text-success fw-semibold">Read full testimony</summary>
            <div class="pt-3">${paragraphs}</div>
          </details>`
        : "";
    const badges = testimonial.categories
      .map(
        (category) =>
          `<span class="badge fw-medium bg-light text-primary me-1 mb-1" style="font-size: 0.7rem">${escapeHtml(
            CATEGORIES[category],
          )}</span>`,
      )
      .join("");

    return `<div class="col-lg-6 mb-4 testimonial-item" :class="{ 'd-none': !showItem($el) }" data-categories="${escapeHtml(
      testimonial.categories.join(" "),
    )}" data-search="${escapeHtml(searchable)}">
      <div class="card h-100 shadow border-0 p-4 testimonial-card">
        <div class="card-body d-flex flex-column">
          <blockquote class="mb-4">
            <p class="text-start mb-3">${escapeHtml(testimonial.content[0])}</p>
            ${details}
          </blockquote>
          <div class="mt-auto">
            <div class="d-flex align-items-center mb-3">
              <div class="d-flex align-items-center justify-content-center rounded-circle me-3 bg-primary text-white" style="width: 48px; height: 48px; font-size: 1.5rem" aria-hidden="true">
                <i class="bi bi-quote"></i>
              </div>
              <div class="text-start">
                <div class="fw-bold">${escapeHtml(testimonial.name)}</div>
                <div class="text-secondary small">${escapeHtml(testimonial.role)}</div>
                <div class="mt-2">${badges}</div>
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-2" @click="share($el)" data-url="https://www.faithhomerestoration.org/testimonials" data-quote="${escapeHtml(
              shareQuote,
            )}" data-hashtag="#FaithHomeRestoration" aria-label="${escapeHtml(
              `Share on Facebook: ${shareQuote.substring(0, 60)}`,
            )}">
              <i class="bi bi-facebook"></i>
              <span>Share on Facebook</span>
            </button>
          </div>
        </div>
      </div>
    </div>`;
  }).join("\n");
}

function renderTestimonialsPage(html) {
  return html
    .replace("{{CATEGORY_BUTTONS}}", renderCategoryButtons())
    .replace("{{TESTIMONIAL_CARDS}}", renderTestimonialCards());
}

function renderDocument({
  title,
  description: pageDescription,
  canonical,
  content,
  header,
  footer,
  integrity,
  analyticsSnippet,
  headExtra,
}) {
  return `<!doctype html>
<html lang="en">
  <head>
${analyticsSnippet}    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="/favicon.ico" />
    <meta name="theme-color" content="#000000" />
    <meta name="description" content="${escapeHtml(pageDescription)}" />
    <meta name="recaptcha-site-key" content="${escapeHtml(recaptchaSiteKey)}" />
    <meta name="htmx-config" content='{"selfRequestsOnly":false}' />
    <link rel="manifest" href="/manifest.json" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:site_name" content="Faith Home Restoration" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:type" content="website" />
    <meta property="og:description" content="${escapeHtml(pageDescription)}" />
    <meta property="og:image" content="https://www.faithhomerestoration.org/images/logo.png" />
    <meta property="og:image:alt" content="Faith Home Restoration Logo" />
    <meta property="fb:page_id" content="faithhomerestoration" />
${headExtra || ""}    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/css/bootstrap.min.css" integrity="${integrity.bootstrap}" crossorigin="anonymous" />
    <link rel="stylesheet" href="/css/bootstrap-icons.min.css" />
    <link rel="stylesheet" href="${siteStylesUrl}" />
  </head>
  <body
    x-data
    @htmx:before-swap="if ($event.detail.xhr && ($event.detail.xhr.status === 400 || $event.detail.xhr.status === 422 || $event.detail.xhr.status >= 500)) { $event.detail.shouldSwap = true; $event.detail.isError = false }"
  >
    <div class="d-flex flex-column min-vh-100">
      ${header}
      <main class="flex-grow-1 bg-light">
        ${content}
      </main>
      ${footer}
    </div>
    <script defer src="/js/htmx.min.js" integrity="${integrity.htmx}" crossorigin="anonymous"></script>
    <script defer src="${siteScriptUrl}"></script>
    <script defer src="/js/alpine.min.js" integrity="${integrity.alpine}" crossorigin="anonymous"></script>
  </body>
</html>
`;
}

async function copyAssets() {
  await cp(path.join(root, "public", "images"), path.join(distDir, "images"), {
    recursive: true,
  });
  await cp(path.join(root, "public", "files"), path.join(distDir, "files"), {
    recursive: true,
  });
  for (const file of [
    "favicon.ico",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "favicon-96x96.png",
    "manifest.json",
    "robots.txt",
  ]) {
    await cp(path.join(root, "public", file), path.join(distDir, file));
  }

  const cssDir = path.join(distDir, "css");
  const jsDir = path.join(distDir, "js");
  await mkdir(cssDir, { recursive: true });
  await mkdir(jsDir, { recursive: true });
  await cp(
    path.join(
      root,
      "node_modules",
      "bootstrap-icons",
      "font",
      "bootstrap-icons.min.css",
    ),
    path.join(cssDir, "bootstrap-icons.min.css"),
  );
  await cp(
    path.join(root, "node_modules", "bootstrap-icons", "font", "fonts"),
    path.join(cssDir, "fonts"),
    { recursive: true },
  );
  await cp(
    path.join(siteDir, "css", "site.css"),
    path.join(cssDir, "site.css"),
  );
  await cp(path.join(siteDir, "js", "site.js"), path.join(jsDir, "site.js"));
  await cp(
    path.join(siteDir, "vendor", "htmx.min.js"),
    path.join(jsDir, "htmx.min.js"),
  );
  await cp(
    path.join(siteDir, "vendor", "alpine.min.js"),
    path.join(jsDir, "alpine.min.js"),
  );
}

function sri(contents) {
  return `sha384-${createHash("sha384").update(contents).digest("base64")}`;
}

async function purgedBootstrapCss() {
  const source = await readFile(
    path.join(siteDir, "vendor", "bootstrap.min.css"),
    "utf8",
  );
  const purged = await new PurgeCSS().purge({
    content: [
      path.join(root, "site/**/*.html"),
      path.join(root, "site/**/*.js"),
      path.join(root, "site/**/*.mjs"),
      path.join(root, "scripts/**/*.mjs"),
      path.join(root, ".infrastructure/lambda/**/*.ts"),
    ],
    css: [{ raw: source }],
    safelist: {
      standard: ["show", "collapse", "collapsing", "fade", "active"],
      greedy: [/^alert/, /^dropdown/, /^btn/, /^nav/, /^modal/],
    },
  });
  return purged[0].css;
}

async function optimizeImages() {
  const images = path.join(distDir, "images");
  await sharp(path.join(images, "logo.png"))
    .resize({ height: 52, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(images, "logo-nav.webp"));

  let quality = 76;
  let hero = await sharp(path.join(images, "house.jpg"))
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  while (hero.length > 100 * 1024 && quality > 40) {
    quality -= 6;
    hero = await sharp(path.join(images, "house.jpg"))
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }
  if (hero.length > 100 * 1024) {
    throw new Error(
      `Hero WebP is ${hero.length} bytes, above the 100KB limit.`,
    );
  }
  await writeFile(path.join(images, "house.webp"), hero);
  await unlink(path.join(images, "house.jpg"));
  await unlink(path.join(images, "logo_full.png"));
}

function renderSitemap() {
  const urls = pages
    .filter((page) => page.sitemap)
    .map(
      (page) =>
        `  <url><loc>${escapeHtml(page.canonical)}</loc><lastmod>2026-10-22</lastmod></url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

async function main() {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  const [header, footerTemplate, signupTemplate, htmx, alpine, bootstrap] =
    await Promise.all([
      readFile(path.join(siteDir, "partials", "header.html"), "utf8"),
      readFile(path.join(siteDir, "partials", "footer.html"), "utf8"),
      readFile(path.join(siteDir, "partials", "signup.html"), "utf8"),
      readFile(path.join(siteDir, "vendor", "htmx.min.js")),
      readFile(path.join(siteDir, "vendor", "alpine.min.js")),
      purgedBootstrapCss(),
    ]);
  const signup = signupTemplate.replaceAll(
    "{{NEWSLETTER_API_URL}}",
    escapeHtml(newsletterApiUrl),
  );
  const footer = footerTemplate.replace("{{SIGNUP}}", signup);
  const analyticsSnippet = googleAnalyticsSnippet(resolveGaMeasurementId());
  const integrity = {
    htmx: sri(htmx),
    alpine: sri(alpine),
    bootstrap: sri(bootstrap),
  };

  for (const page of pages) {
    let content = await readFile(
      path.join(siteDir, "pages", page.source),
      "utf8",
    );
    if (page.transform) content = page.transform(content);
    const html = renderDocument({
      title: page.title,
      description: page.description,
      canonical: page.canonical,
      content,
      header,
      footer,
      integrity,
      analyticsSnippet,
      headExtra: page.headExtra,
    });
    const target = path.join(distDir, page.output);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html);
  }

  await copyAssets();
  await writeFile(path.join(distDir, "css", "bootstrap.min.css"), bootstrap);
  await optimizeImages();
  await writeFile(path.join(distDir, "sitemap.xml"), renderSitemap());

  const builtHome = await readFile(path.join(distDir, "index.html"), "utf8");
  const robots = await readFile(path.join(distDir, "robots.txt"), "utf8");
  const heroStat = await stat(path.join(distDir, "images", "house.webp"));
  const logoStat = await stat(path.join(distDir, "images", "logo-nav.webp"));
  if (
    builtHome.includes("Material+Icons") ||
    builtHome.includes("fonts.googleapis.com")
  ) {
    throw new Error(
      "Unused Google font stylesheets are still in the built pages.",
    );
  }
  if (!builtHome.includes('defer src="/js/htmx.min.js"')) {
    throw new Error("Scripts were not deferred.");
  }
  if (!robots.includes("sitemap.xml")) {
    throw new Error("robots.txt does not reference the sitemap.");
  }
  if (heroStat.size > 100 * 1024) {
    throw new Error(`Hero WebP is ${heroStat.size} bytes.`);
  }
  if (logoStat.size > 20 * 1024) {
    throw new Error(`Nav logo WebP is ${logoStat.size} bytes.`);
  }
  const applyPage = await readFile(
    path.join(distDir, "apply", "index.html"),
    "utf8",
  );
  const siteCss = await readFile(path.join(distDir, "css", "site.css"), "utf8");
  const applicationPdf = await readFile(
    path.join(distDir, "files", "faith-home-application.pdf"),
  );
  const applyText = applyPage.replaceAll(/\s+/g, " ");
  if (
    !applyPage.includes('id="print-application"') ||
    !applyPage.includes('href="/files/faith-home-application.pdf"') ||
    !applyText.includes("Two ways to apply") ||
    !applyText.includes(
      "Fill out the form below and submit it. Amy will get it right away.",
    ) ||
    !applyPage.includes('href="#online-application"') ||
    !applyText.includes("Online application") ||
    !applyText.includes(
      "Print the application, fill it out by hand, and mail it to: Faith Home Restoration, 1511 White Post Rd., Cedar Park, TX 78613.",
    ) ||
    applyText.includes("Print this application, fill it out by hand") ||
    !applyPage.includes('id="application-form"') ||
    applyPage.includes('id="paper-application"') ||
    siteCss.includes("@media print") ||
    applicationPdf.subarray(0, 5).toString("utf8") !== "%PDF-"
  ) {
    throw new Error("The printable application PDF was not built.");
  }
  const privacyPage = await readFile(
    path.join(distDir, "privacy", "index.html"),
    "utf8",
  );
  const recaptchaNotice = "This site is protected by reCAPTCHA and the Google";
  if (
    !builtHome.includes(
      `name="recaptcha-site-key" content="${recaptchaSiteKey}"`,
    ) ||
    !builtHome.includes('data-recaptcha-action="newsletter"') ||
    !builtHome.includes(recaptchaNotice) ||
    builtHome.includes("www.google.com/recaptcha/api.js") ||
    !applyPage.includes('data-recaptcha-action="apply"') ||
    !applyPage.includes(recaptchaNotice) ||
    !privacyPage.includes("reCAPTCHA v3") ||
    !privacyPage.includes("https://policies.google.com/privacy") ||
    !privacyPage.includes("https://policies.google.com/terms")
  ) {
    throw new Error("reCAPTCHA was not added to the public forms.");
  }
  console.log(
    `Optimized images: logo ${logoStat.size} bytes, hero ${heroStat.size} bytes, bootstrap ${Buffer.byteLength(bootstrap)} bytes.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
