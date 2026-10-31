import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { intakeFormById, renderIntakeForm } from "./render-form.mjs";

const script = readFileSync(
  new URL("../site/js/site.js", import.meta.url),
  "utf8",
);
const donationPage = readFileSync(
  new URL("../site/pages/donate.html", import.meta.url),
  "utf8",
);

function loadPage(
  search,
  { message = "", checked = false, selectedOther = false, hasForm = true } = {},
) {
  const topic = { checked };
  const field = { value: message };
  const form = {
    querySelector(selector) {
      if (selector === 'input[name="topic"][value="Donations"]') return topic;
      if (selector === 'input[name="topic"]:checked')
        return checked || selectedOther ? {} : null;
      if (selector === 'textarea[name="message"]') return field;
      return null;
    },
  };
  const context = vm.createContext({
    URLSearchParams,
    window: { location: { pathname: "/contact", search } },
    document: {
      addEventListener() {},
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      getElementById(id) {
        return hasForm && id === "contact-form" ? form : null;
      },
    },
  });
  vm.runInContext(script, context);
  return { topic, field, context };
}

test("both donation inquiry buttons navigate to the existing contact form", () => {
  assert.match(
    donationPage,
    /href="\/contact\?inquiry=sponsorship#contact-form"/,
  );
  assert.match(
    donationPage,
    /href="\/contact\?inquiry=item-donation#contact-form"/,
  );
  assert.doesNotMatch(donationPage, /mailto:board@/);
  const form = renderIntakeForm(intakeFormById("contact"), "/forms/contact");
  assert.match(form, /id="contact-form"/);
  assert.match(form, /name="topic"[^>]*value="Donations"/);
  assert.match(form, /textarea[^>]*name="message"/);
});

for (const [inquiry, heading] of [
  ["sponsorship", "Sponsorship Inquiry"],
  ["item-donation", "Item Donation Inquiry"],
]) {
  test(`prefills ${inquiry} without submitting`, () => {
    const { topic, field } = loadPage(`?inquiry=${inquiry}`);
    assert.equal(topic.checked, true);
    assert.equal(field.value, heading + ":\n\n");
  });
}

test("preserves typed/restored message and selected topic", () => {
  const { topic, field } = loadPage("?inquiry=sponsorship", {
    message: "My existing message",
    selectedOther: true,
  });
  assert.equal(topic.checked, false);
  assert.equal(field.value, "My existing message");
});

test("repeated initialization does not overwrite edits", () => {
  const { field, context } = loadPage("?inquiry=sponsorship");
  field.value = "Edited message";
  vm.runInContext("prefillDonationInquiry()", context);
  assert.equal(field.value, "Edited message");
});

test("ordinary and unknown queries leave the form unchanged", () => {
  for (const query of ["", "?inquiry=unknown", "?inquiry=%3Cscript%3E"]) {
    const { field, topic } = loadPage(query);
    assert.equal(field.value, "");
    assert.equal(topic.checked, false);
  }
});

test("other pages without the contact form remain unaffected", () => {
  assert.doesNotThrow(() =>
    loadPage("?inquiry=sponsorship", { hasForm: false }),
  );
});

test("external giving destinations remain unchanged", () => {
  assert.equal(
    (
      donationPage.match(
        /href="https:\/\/donate\.faithhomerestoration\.org\/"/g,
      ) || []
    ).length,
    3,
  );
});
