(function () {
  var year = document.getElementById("copyright-year");
  if (year) year.textContent = String(new Date().getFullYear());

  document.body.addEventListener("htmx:beforeSwap", function (event) {
    var status = event.detail.xhr.status;
    if (status === 400 || status === 422 || status >= 500) {
      event.detail.shouldSwap = true;
      event.detail.isError = false;
    }
  });

  document.body.addEventListener("htmx:afterRequest", function (event) {
    if (!event.detail.elt || event.detail.elt.id !== "newsletter-form") return;
    var status = event.detail.xhr && event.detail.xhr.status;
    if (status >= 200 && status < 300) event.detail.elt.reset();
  });

  document.body.addEventListener("htmx:sendError", function (event) {
    if (!event.detail.elt || event.detail.elt.id !== "newsletter-form") return;
    var status = document.getElementById("signup-status");
    if (!status) return;
    status.innerHTML =
      '<div class="alert alert-danger mb-0 py-2 px-3" role="status">We could not process your signup. Please check your information and try again.</div>';
  });

  document.addEventListener("click", function (event) {
    var shareButton = event.target.closest(".facebook-share");
    if (shareButton) {
      event.preventDefault();
      var shareUrl =
        "https://www.facebook.com/sharer/sharer.php?u=" +
        encodeURIComponent(shareButton.getAttribute("data-url") || "") +
        "&quote=" +
        encodeURIComponent(shareButton.getAttribute("data-quote") || "") +
        "&hashtag=" +
        encodeURIComponent(
          shareButton.getAttribute("data-hashtag") || "#FaithHomeRestoration",
        );
      window.open(shareUrl, "facebook-share-dialog", "width=800,height=600");
      return;
    }

    if (event.target.closest("[data-clear-search]")) {
      var searchInput = document.getElementById("testimonial-search");
      if (!searchInput) return;
      searchInput.value = "";
      applyTestimonials();
    }

    if (event.target.closest("[data-clear-filters]")) {
      var search = document.getElementById("testimonial-search");
      if (search) search.value = "";
      setActiveCategory("all");
      applyTestimonials();
    }
  });

  var categoryButtons = Array.prototype.slice.call(
    document.querySelectorAll("[data-category]"),
  );
  var testimonialItems = Array.prototype.slice.call(
    document.querySelectorAll(".testimonial-item"),
  );
  var activeCategory = "all";

  function setActiveCategory(category) {
    activeCategory = category;
  }

  function escapeHtml(value) {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function applyTestimonials() {
    var search = document.getElementById("testimonial-search");
    if (!search) return;
    var query = search.value;
    var normalized = query.trim().toLowerCase();
    var visible = 0;

    testimonialItems.forEach(function (item) {
      var categories = (item.getAttribute("data-categories") || "").split(
        /\s+/,
      );
      var matchesCategory =
        activeCategory === "all" || categories.indexOf(activeCategory) !== -1;
      var matchesSearch =
        normalized === "" ||
        (item.getAttribute("data-search") || "").indexOf(normalized) !== -1;
      var show = matchesCategory && matchesSearch;
      item.classList.toggle("d-none", !show);
      if (show) visible += 1;
    });

    categoryButtons.forEach(function (button) {
      var selected = button.getAttribute("data-category") === activeCategory;
      button.classList.toggle("btn-primary", selected);
      button.classList.toggle("btn-outline-primary", !selected);
      var icon = button.querySelector(".category-check");
      if (icon) icon.classList.toggle("d-none", !selected);
    });

    var summary = document.getElementById("testimonial-search-summary");
    if (summary) {
      if (query) {
        summary.classList.remove("d-none");
        summary.innerHTML =
          "Showing " +
          visible +
          ' testimonies matching "' +
          escapeHtml(query) +
          '" <button type="button" class="btn btn-link text-decoration-none" data-clear-search>Clear search</button>';
      } else {
        summary.classList.add("d-none");
        summary.textContent = "";
      }
    }

    var list = document.getElementById("testimonial-list");
    var empty = document.getElementById("testimonial-empty");
    if (list) list.classList.toggle("d-none", visible === 0);
    if (empty) empty.classList.toggle("d-none", visible !== 0);
  }

  categoryButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setActiveCategory(button.getAttribute("data-category") || "all");
      applyTestimonials();
    });
  });

  var searchBox = document.getElementById("testimonial-search");
  if (searchBox) searchBox.addEventListener("input", applyTestimonials);
})();
