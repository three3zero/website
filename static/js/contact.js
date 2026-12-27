import { postJson, protectedForm } from "./forms.js";

const form = document.querySelector("[data-contact-form]");

if (form) {
  protectedForm(form, {
    success: "Thank you. Your message is sent, and we will reply by email.",
    submit: (data, token) =>
      postJson(form.dataset.endpoint, {
        name: data.get("name"),
        email: data.get("email"),
        message: data.get("message"),
        turnstile_token: token,
      }),
  });
}
