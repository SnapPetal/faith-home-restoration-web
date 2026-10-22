import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const intakeForms = JSON.parse(
  readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../.infrastructure/lambda/intake-forms.json",
    ),
    "utf8",
  ),
);

export function intakeFormById(id) {
  const form = intakeForms.forms.find((item) => item.id === id);
  if (!form) throw new Error(`Unknown intake form: ${id}`);
  return form;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fieldControl(field) {
  const id = `field-${field.name}`;
  const required = field.required ? " required" : "";
  const autocomplete = field.autocomplete
    ? ` autocomplete="${escapeHtml(field.autocomplete)}"`
    : "";
  const maxLength = field.maxLength
    ? ` maxlength="${escapeHtml(field.maxLength)}"`
    : "";
  const labelText = field.hideLabel ? "" : field.label;
  const label = labelText
    ? `<label class="form-label" for="${id}">${escapeHtml(labelText)}</label>`
    : "";
  const help = field.help
    ? `<div class="form-text">${escapeHtml(field.help)}</div>`
    : "";

  if (field.type === "textarea") {
    return `${label}<textarea class="form-control" id="${id}" name="${escapeHtml(
      field.name,
    )}" rows="4"${required}${maxLength}></textarea>${help}`;
  }

  if (field.type === "radio" || field.type === "checkboxes") {
    const inputType = field.type === "radio" ? "radio" : "checkbox";
    const options = (field.options ?? [])
      .map((option, index) => {
        const optionId = `${id}-${index}`;
        return `<div class="form-check"><input class="form-check-input" type="${inputType}" name="${escapeHtml(
          field.name,
        )}" id="${optionId}" value="${escapeHtml(option)}"${
          field.required && inputType === "radio" ? " required" : ""
        }><label class="form-check-label" for="${optionId}">${escapeHtml(
          option,
        )}</label></div>`;
      })
      .join("");
    const legend =
      field.hideLabel || !field.label
        ? ""
        : `<legend class="form-label mb-2">${escapeHtml(field.label)}</legend>`;
    return `<fieldset>${legend}${options}${help}</fieldset>`;
  }

  if (field.type === "checkbox") {
    return `<div class="form-check"><input class="form-check-input" type="checkbox" name="${escapeHtml(
      field.name,
    )}" id="${id}" value="yes"${required}><label class="form-check-label" for="${id}">${escapeHtml(
      field.label,
    )}</label></div>${help}`;
  }

  const type =
    field.type === "ssn" || field.type === "number" ? "text" : field.type;
  const inputMode =
    field.type === "ssn" || field.type === "number"
      ? ' inputmode="numeric"'
      : "";
  const initiallyHidden = field.showWhen ? " disabled" : "";
  return `${label}<input class="form-control" id="${id}" name="${escapeHtml(
    field.name,
  )}" type="${type}"${inputMode}${autocomplete}${required}${maxLength}${initiallyHidden}>${help}`;
}

function fieldWrapper(field) {
  const column = field.col || "col-12";
  const control = fieldControl(field);
  if (!field.showWhen) {
    return `<div class="${escapeHtml(column)}">${control}</div>`;
  }
  return `<div class="${escapeHtml(column)}" data-reveal-name="${escapeHtml(
    field.showWhen.field,
  )}" data-reveal-value="${escapeHtml(field.showWhen.value)}" hidden>${control}</div>`;
}

const paperPageBreakSections = new Set([
  "Employment - Please list 3 employers, the dates that you worked there and why you left.",
  "Legal Issues",
  "Medical and Dental Conditions/Mental Health",
  "Financial Information",
  "FAITH FOR THE FUTURE",
]);

function paperLines(count) {
  return Array.from(
    { length: count },
    () => `<div class="paper-line"></div>`,
  ).join("");
}

function paperLabel(field) {
  if (field.hideLabel || !field.label) return "";
  return `<p class="paper-label">${escapeHtml(field.label)}</p>`;
}

function paperQuestion(field) {
  const help = field.help
    ? `<p class="paper-help">${escapeHtml(field.help)}</p>`
    : "";
  const label = paperLabel(field);

  if (field.type === "radio") {
    const options = (field.options ?? [])
      .map(
        (option) =>
          `<span class="paper-yesno">${escapeHtml(option)} <span class="paper-blank"></span></span>`,
      )
      .join(" ");
    return `<div class="paper-question">${label}<p class="paper-choices">${options}</p>${help}</div>`;
  }

  if (field.type === "checkboxes") {
    const options = (field.options ?? [])
      .map(
        (option) =>
          `<div class="paper-option"><span class="paper-box" aria-hidden="true"></span>${escapeHtml(option)}</div>`,
      )
      .join("");
    return `<div class="paper-question">${label}${options}${help}</div>`;
  }

  if (field.type === "checkbox") {
    return `<div class="paper-question paper-consent"><div class="paper-option"><span class="paper-box" aria-hidden="true"></span><span>${escapeHtml(field.label)}</span></div>${help}</div>`;
  }

  const lines = field.type === "textarea" ? 3 : 1;
  return `<div class="paper-question">${label}${help}${paperLines(lines)}</div>`;
}

const paperMailInstruction = `<p class="paper-mail-instruction"><strong>If you print a paper copy, please mail to:</strong> Faith Home Restoration, 1511 White Post Rd., Cedar Park, TX 78613</p>`;

export function renderPaperApplication(form) {
  const sections = form.sections
    .map((section) => {
      const pageBreak = paperPageBreakSections.has(section.title)
        ? " paper-section-break"
        : "";
      const intro = section.intro
        ? `<p class="paper-intro">${escapeHtml(section.intro)}</p>`
        : "";
      const heading = section.title
        ? `<h2>${escapeHtml(section.title)}</h2>`
        : "";
      const fields = section.fields
        .map((field) => paperQuestion(field))
        .join("");
      return `<section class="paper-section${pageBreak}">${heading}${intro}${fields}</section>`;
    })
    .join("");

  return `<article class="paper-application" id="paper-application">
    <header class="paper-header">
      <h1>Application</h1>
      ${paperMailInstruction}
      <p class="paper-address">Mail to: Amy J. Crawford, 1511 White Post Rd. Cedar Park, Tx 78613 (512) 552-3259</p>
    </header>
    ${sections}
    <div class="paper-mail-footer">${paperMailInstruction}</div>
  </article>`;
}

export function renderIntakeForm(form, action) {
  const sections = form.sections
    .map((section) => {
      const intro = section.intro ? `<p>${escapeHtml(section.intro)}</p>` : "";
      const fields = section.fields
        .map((field) => fieldWrapper(field))
        .join("");
      const legend = section.title
        ? `<legend class="h3 fw-bold mb-3">${escapeHtml(section.title)}</legend>`
        : "";
      return `<fieldset class="mb-4">${legend}${intro}<div class="row g-3">${fields}</div></fieldset>`;
    })
    .join("");
  const statusId = `${form.htmlId}-status`;
  const privacy = form.privacyNote
    ? `<p class="small text-secondary">${escapeHtml(form.privacyNote)} <a href="/privacy">Privacy policy</a>.</p>`
    : "";

  return `<form id="${escapeHtml(form.htmlId)}" class="card border-0 shadow rounded-4" x-data="{ submitting: false, networkError: false }" hx-post="${escapeHtml(
    action,
  )}" hx-target="#${statusId}" hx-swap="innerHTML" @htmx:before-request="submitting = true; networkError = false" @htmx:after-request="submitting = false; if ($event.detail.xhr && $event.detail.xhr.status >= 200 && $event.detail.xhr.status < 300) $el.reset()" @htmx:send-error="submitting = false; networkError = true; $refs.status.innerHTML = ''">
    <div class="card-body p-4 p-lg-5">
      ${sections}
      <input class="d-none" tabindex="-1" autocomplete="off" aria-hidden="true" name="website">
      ${privacy}
      <div class="d-flex align-items-center gap-3 flex-wrap">
        <button type="submit" class="btn btn-success btn-lg" :disabled="submitting">
          <span x-show="!submitting">${escapeHtml(form.submitLabel)}</span>
          <span x-show="submitting" x-cloak>Sending…</span>
        </button>
        <div id="${statusId}" x-ref="status"></div>
        <div x-show="networkError" x-cloak class="alert alert-danger mb-0 py-2 px-3" role="status">We could not send that. Please check your connection and try again, or call (512) 552-3259.</div>
      </div>
    </div>
  </form>`;
}
