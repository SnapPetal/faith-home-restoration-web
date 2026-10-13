import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES, TESTIMONIALS } from "../site/data/testimonials.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = path.join(root, "site");
const distDir = path.join(root, "dist");
const newsletterApiUrl =
  process.env.NEWSLETTER_API_URL?.trim() ||
  "https://api.faithhomerestoration.org/newsletter/subscribe";

const description =
  "The mission of Faith Home Restoration is to see women walk through the restoration process with God and share our experience, strength, and hope to encourage every woman each step of the way. Giving them a safe place to call home.";
const homeTitle =
  "Faith Home Restoration - Healing, Hope, & Freedom For Women Survivors";

const pages = [
  {
    output: "index.html",
    source: "home.html",
    title: homeTitle,
    canonical: "https://www.faithhomerestoration.org/",
  },
  {
    output: "about/index.html",
    source: "about.html",
    title: "About | Faith Home Restoration",
    canonical: "https://www.faithhomerestoration.org/about",
  },
  {
    output: "donate/index.html",
    source: "donate.html",
    title: "Donate | Faith Home Restoration",
    canonical: "https://www.faithhomerestoration.org/donate",
  },
  {
    output: "testimonials/index.html",
    source: "testimonials.html",
    title: "Testimonials | Faith Home Restoration",
    canonical: "https://www.faithhomerestoration.org/testimonials",
    transform: renderTestimonialsPage,
  },
  {
    output: "404.html",
    source: "404.html",
    title: "Page not found | Faith Home Restoration",
    canonical: "https://www.faithhomerestoration.org/",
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
  canonical,
  content,
  header,
  footer,
  signup,
  integrity,
}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <script>
      !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
      posthog.init('phc_zAw7f8WGLRXmo85gxBWSQZ3cyjKnzLZiXhSxAXJFodx6', {
        api_host: '/ingest',
        ui_host: 'https://us.posthog.com',
        defaults: '2026-05-30',
        capture_pageview: true,
        autocapture: true,
        disable_session_recording: true,
        disable_surveys: true,
        capture_exceptions: false,
        respect_dnt: true
      })
    </script>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="/favicon.ico" />
    <meta name="theme-color" content="#000000" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="htmx-config" content='{"selfRequestsOnly":false}' />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Roboto:300,400,500,700&display=swap" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:site_name" content="Faith Home Restoration" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:type" content="website" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="https://www.faithhomerestoration.org/images/logo.png" />
    <meta property="og:image:alt" content="Faith Home Restoration Logo" />
    <meta property="fb:page_id" content="faithhomerestoration" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/css/bootstrap.min.css" integrity="${integrity.bootstrap}" crossorigin="anonymous" />
    <link rel="stylesheet" href="/css/bootstrap-icons.min.css" />
    <link rel="stylesheet" href="/css/site.css" />
  </head>
  <body
    x-data
    @htmx:before-swap="if ($event.detail.xhr && ($event.detail.xhr.status === 400 || $event.detail.xhr.status === 422 || $event.detail.xhr.status >= 500)) { $event.detail.shouldSwap = true; $event.detail.isError = false }"
  >
    <div class="d-flex flex-column min-vh-100">
      ${header}
      <main class="flex-grow-1 bg-light">
        ${content}
        ${signup}
      </main>
      ${footer}
    </div>
    <script src="/js/htmx.min.js" integrity="${integrity.htmx}" crossorigin="anonymous"></script>
    <script src="/js/site.js"></script>
    <script src="/js/alpine.min.js" integrity="${integrity.alpine}" crossorigin="anonymous"></script>
  </body>
</html>
`;
}

async function copyAssets() {
  await cp(path.join(root, "public", "images"), path.join(distDir, "images"), {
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
    path.join(siteDir, "vendor", "bootstrap.min.css"),
    path.join(cssDir, "bootstrap.min.css"),
  );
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

async function main() {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  const [header, footer, signupTemplate, htmx, alpine, bootstrap] =
    await Promise.all([
      readFile(path.join(siteDir, "partials", "header.html"), "utf8"),
      readFile(path.join(siteDir, "partials", "footer.html"), "utf8"),
      readFile(path.join(siteDir, "partials", "signup.html"), "utf8"),
      readFile(path.join(siteDir, "vendor", "htmx.min.js")),
      readFile(path.join(siteDir, "vendor", "alpine.min.js")),
      readFile(path.join(siteDir, "vendor", "bootstrap.min.css")),
    ]);
  const signup = signupTemplate.replaceAll(
    "{{NEWSLETTER_API_URL}}",
    escapeHtml(newsletterApiUrl),
  );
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
      canonical: page.canonical,
      content,
      header,
      footer,
      signup,
      integrity,
    });
    const target = path.join(distDir, page.output);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html);
  }

  await copyAssets();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
