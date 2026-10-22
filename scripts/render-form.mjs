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
  const label = `<label class="form-label" for="${id}">${escapeHtml(field.label)}${
    field.required ? ' <span class="text-danger">*</span>' : ""
  }</label>`;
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
    return `<fieldset><legend class="form-label mb-2">${escapeHtml(field.label)}${
      field.required ? ' <span class="text-danger">*</span>' : ""
    }</legend>${options}${help}</fieldset>`;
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
  return `${label}<input class="form-control" id="${id}" name="${escapeHtml(
    field.name,
  )}" type="${type}"${inputMode}${autocomplete}${required}${maxLength}>${help}`;
}

export function renderIntakeForm(form, action) {
  const sections = form.sections
    .map((section) => {
      const intro = section.intro
        ? `<p class="text-secondary">${escapeHtml(section.intro)}</p>`
        : "";
      const fields = section.fields
        .map((field) => {
          const column = field.col || "col-12";
          return `<div class="${escapeHtml(column)}">${fieldControl(field)}</div>`;
        })
        .join("");
      return `<fieldset class="mb-4"><legend class="h3 fw-bold mb-3">${escapeHtml(
        section.title,
      )}</legend>${intro}<div class="row g-3">${fields}</div></fieldset>`;
    })
    .join("");
  const statusId = `${form.htmlId}-status`;

  return `<form id="${escapeHtml(form.htmlId)}" class="card border-0 shadow rounded-4" x-data="{ submitting: false, networkError: false }" hx-post="${escapeHtml(
    action,
  )}" hx-target="#${statusId}" hx-swap="innerHTML" @htmx:before-request="submitting = true; networkError = false" @htmx:after-request="submitting = false; if ($event.detail.xhr && $event.detail.xhr.status >= 200 && $event.detail.xhr.status < 300) $el.reset()" @htmx:send-error="submitting = false; networkError = true; $refs.status.innerHTML = ''">
    <div class="card-body p-4 p-lg-5">
      ${sections}
      <input class="d-none" tabindex="-1" autocomplete="off" aria-hidden="true" name="website">
      <p class="small text-secondary">${escapeHtml(form.privacyNote)} <a href="/privacy">Privacy policy</a>.</p>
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
