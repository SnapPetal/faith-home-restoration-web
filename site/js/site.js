document.addEventListener("alpine:init", function () {
  Alpine.data("testimonials", function () {
    return {
      category: "all",
      query: "",
      visibleCount: 0,
      init: function () {
        this.refresh();
      },
      showItem: function (el) {
        var categories = (el.getAttribute("data-categories") || "").split(
          /\s+/,
        );
        var categoryOk =
          this.category === "all" || categories.indexOf(this.category) !== -1;
        var normalized = this.query.trim().toLowerCase();
        var searchOk =
          normalized === "" ||
          (el.getAttribute("data-search") || "").indexOf(normalized) !== -1;
        return categoryOk && searchOk;
      },
      refresh: function () {
        var items = this.$root.querySelectorAll(".testimonial-item");
        var visible = 0;
        for (var i = 0; i < items.length; i += 1) {
          if (this.showItem(items[i])) visible += 1;
        }
        this.visibleCount = visible;
      },
      select: function (category) {
        this.category = category;
        this.refresh();
      },
      clearFilters: function () {
        this.category = "all";
        this.query = "";
        this.refresh();
      },
      share: function (el) {
        var shareUrl =
          "https://www.facebook.com/sharer/sharer.php?u=" +
          encodeURIComponent(el.getAttribute("data-url") || "") +
          "&quote=" +
          encodeURIComponent(el.getAttribute("data-quote") || "") +
          "&hashtag=" +
          encodeURIComponent(
            el.getAttribute("data-hashtag") || "#FaithHomeRestoration",
          );
        window.open(shareUrl, "facebook-share-dialog", "width=800,height=600");
      },
    };
  });
});

function trackAnalyticsEvent(name, params) {
  if (typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

function markCurrentNav() {
  var path =
    window.location.pathname.replace(/\/index\.html$/, "").replace(/\/$/, "") ||
    "/";
  var links = document.querySelectorAll("[data-nav]");
  for (var i = 0; i < links.length; i += 1) {
    if (links[i].getAttribute("data-nav") === path) {
      links[i].classList.add("active");
      links[i].setAttribute("aria-current", "page");
    }
  }
  if (path === "/volunteer" || path === "/donate") {
    var toggle = document.getElementById("get-involved-toggle");
    if (toggle) toggle.classList.add("active");
  }
}

markCurrentNav();

function prefillDonationInquiry() {
  var form = document.getElementById("contact-form");
  if (!form) return;
  var inquiry = new URLSearchParams(window.location.search).get("inquiry");
  var heading;
  if (inquiry === "sponsorship") heading = "Sponsorship Inquiry";
  if (inquiry === "item-donation") heading = "Item Donation Inquiry";
  if (!heading) return;
  var topic = form.querySelector('input[name="topic"][value="Donations"]');
  if (topic && !form.querySelector('input[name="topic"]:checked')) {
    topic.checked = true;
  }
  var message = form.querySelector('textarea[name="message"]');
  if (message && !message.value) message.value = heading + ":\n\n";
}

prefillDonationInquiry();

var recaptchaSiteKey = "";
var recaptchaMeta = document.querySelector('meta[name="recaptcha-site-key"]');
if (recaptchaMeta) {
  recaptchaSiteKey = (recaptchaMeta.getAttribute("content") || "").trim();
}
var recaptchaReady = null;
var recaptchaFailureMessage =
  "We could not confirm this submission. Please try again, or call (512) 552-3259.";

function loadRecaptcha() {
  if (!recaptchaSiteKey) return Promise.resolve();
  if (window.grecaptcha && typeof window.grecaptcha.execute === "function") {
    return Promise.resolve();
  }
  if (recaptchaReady) return recaptchaReady;
  recaptchaReady = new Promise(function (resolve, reject) {
    var script = document.createElement("script");
    script.src =
      "https://www.google.com/recaptcha/api.js?render=" +
      encodeURIComponent(recaptchaSiteKey);
    script.async = true;
    script.onload = function () {
      window.grecaptcha.ready(function () {
        resolve();
      });
    };
    script.onerror = function () {
      recaptchaReady = null;
      reject(new Error("reCAPTCHA failed to load"));
    };
    document.head.appendChild(script);
  });
  return recaptchaReady;
}

function recaptchaAction(form) {
  if (!form || typeof form.getAttribute !== "function") return "";
  return form.getAttribute("data-recaptcha-action") || "";
}

function showRecaptchaError(form) {
  var selector = form.getAttribute("hx-target");
  var target = selector ? document.querySelector(selector) : null;
  if (!target) return;
  target.innerHTML =
    '<div class="alert alert-danger mb-0 py-2 px-3" role="status">' +
    recaptchaFailureMessage +
    "</div>";
}

function armRecaptcha() {
  if (!recaptchaSiteKey) return;
  function preload(event) {
    var node = event.target;
    if (!node || typeof node.closest !== "function") return;
    if (!node.closest("form[data-recaptcha-action]")) return;
    loadRecaptcha().catch(function () {});
  }
  document.addEventListener("focusin", preload);
  document.addEventListener("pointerdown", preload);
  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!recaptchaAction(form)) return;
      if (form.getAttribute("data-recaptcha-pass") === "1") {
        form.removeAttribute("data-recaptcha-pass");
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (form.getAttribute("data-recaptcha-pending") === "1") return;
      form.setAttribute("data-recaptcha-pending", "1");
      loadRecaptcha()
        .then(function () {
          return window.grecaptcha.execute(recaptchaSiteKey, {
            action: recaptchaAction(form),
          });
        })
        .then(function (token) {
          var input = form.querySelector('input[name="recaptchaToken"]');
          if (!input) {
            input = document.createElement("input");
            input.type = "hidden";
            input.name = "recaptchaToken";
            form.appendChild(input);
          }
          input.value = token;
          form.removeAttribute("data-recaptcha-pending");
          form.setAttribute("data-recaptcha-pass", "1");
          form.requestSubmit();
        })
        .catch(function () {
          form.removeAttribute("data-recaptcha-pending");
          showRecaptchaError(form);
        });
    },
    true,
  );
}

armRecaptcha();

function syncRevealFields(form) {
  if (!form || typeof form.querySelectorAll !== "function") return;
  var wraps = form.querySelectorAll("[data-reveal-name]");
  for (var i = 0; i < wraps.length; i += 1) {
    var wrap = wraps[i];
    var name = wrap.getAttribute("data-reveal-name") || "";
    var value = wrap.getAttribute("data-reveal-value") || "";
    var boxes = form.querySelectorAll('input[type="checkbox"]');
    var open = false;
    for (var j = 0; j < boxes.length; j += 1) {
      if (
        boxes[j].name === name &&
        boxes[j].value === value &&
        boxes[j].checked
      ) {
        open = true;
      }
    }
    wrap.hidden = !open;
    var controls = wrap.querySelectorAll("input, textarea, select");
    for (var k = 0; k < controls.length; k += 1) {
      controls[k].disabled = !open;
    }
  }
}

var revealForms = document.querySelectorAll("form");
for (var revealIndex = 0; revealIndex < revealForms.length; revealIndex += 1) {
  syncRevealFields(revealForms[revealIndex]);
}

document.addEventListener("change", function (event) {
  var changed = event.target;
  if (!changed || !changed.form) return;
  syncRevealFields(changed.form);
});

document.addEventListener("htmx:afterRequest", function (event) {
  var form = event.target;
  if (!form) return;
  var xhr = event.detail && event.detail.xhr;
  var status = xhr && xhr.status;
  if (typeof status !== "number" || status < 200 || status >= 300) return;
  if (form.id === "newsletter-form") {
    trackAnalyticsEvent("sign_up", { method: "newsletter" });
  }
  if (form.id === "application-form") {
    trackAnalyticsEvent("generate_lead", { method: "application" });
  }
  syncRevealFields(form);
});

document.addEventListener("click", function (event) {
  var node = event.target;
  if (!node || typeof node.closest !== "function") return;
  var link = node.closest("a");
  if (!link) return;
  var href = link.getAttribute("href") || "";
  if (href.indexOf("https://donate.faithhomerestoration.org") !== 0) return;
  trackAnalyticsEvent("donate_click", {
    method: "raisely",
    link_url: link.href,
    transport_type: "beacon",
  });
});
