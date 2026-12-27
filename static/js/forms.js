// Shared by the site's forms: Cloudflare Turnstile plus a JSON POST to the backend.
// The submit button stays disabled until the check passes. The backend verifies the
// token again, so this is a convenience for visitors and not the protection itself.

const TURNSTILE_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";

/** An error whose message can be shown to the visitor. */
export class FormError extends Error {}

function loadTurnstile() {
  return new Promise((resolve, reject) => {
    window.onTurnstileLoad = () => resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.append(script);
  });
}

export async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new FormError(data.error ?? "That did not go through. Please try again in a minute.");
  }
  return data;
}

/**
 * Wire up one form per page. `submit(formData, token)` sends it and throws on failure.
 * Each token works once, so the widget resets after every attempt.
 */
export async function protectedForm(form, { submit, success }) {
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector("[data-form-status]");
  let turnstile;
  let widget;
  let token = "";
  let busy = false;

  const say = (text, kind = "") => {
    status.textContent = text;
    status.dataset.kind = kind;
  };
  const update = () => {
    button.disabled = busy || !token;
  };
  const setToken = (value) => {
    token = value;
    update();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || !token) return;
    busy = true;
    update();
    say("Sending…");
    try {
      await submit(new FormData(form), token);
      form.reset();
      say(success, "ok");
    } catch (error) {
      say(
        error instanceof FormError ? error.message : "Could not reach the server. Please try again.",
        "error",
      );
    } finally {
      busy = false;
      setToken("");
      turnstile.reset(widget);
    }
  });

  try {
    turnstile = await loadTurnstile();
    widget = turnstile.render(form.querySelector("[data-turnstile]"), {
      sitekey: form.dataset.sitekey,
      action: form.dataset.action,
      theme: document.documentElement.dataset.theme ?? "auto",
      callback: setToken,
      "expired-callback": () => setToken(""),
      "error-callback": () => {
        setToken("");
        say("The verification check failed. Reload the page and try again.", "error");
      },
    });
  } catch {
    say("The verification check could not load. Please email us instead.", "error");
  }
}
