// 3D printing quote request. The API checks the CAPTCHA and returns a one-time
// upload URL, then the model goes straight to S3. The email is sent once S3 has it.
import { FormError, postJson, protectedForm } from "./forms.js";

const form = document.querySelector("[data-print-form]");

function fileProblem(file, maxMb) {
  if (!file) return "Please attach an STL or 3MF file.";
  if (!/\.(stl|3mf)$/i.test(file.name)) return "Please attach an STL or 3MF file.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > maxMb * 1024 * 1024) return `That file is larger than the ${maxMb} MB limit.`;
  return "";
}

// XMLHttpRequest rather than fetch, for upload progress.
function upload(ticket, file, onProgress) {
  return new Promise((resolve, reject) => {
    const failed = () => reject(new FormError("The upload failed. Please try again."));
    const request = new XMLHttpRequest();
    request.open("PUT", ticket.upload_url);
    for (const [name, value] of Object.entries(ticket.headers)) {
      request.setRequestHeader(name, value);
    }
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : failed());
    request.onerror = failed;
    request.send(file);
  });
}

if (form) {
  const input = form.elements.namedItem("model");
  const status = form.querySelector("[data-form-status]");
  const maxMb = Number(form.dataset.maxMb);

  // Say so as soon as a file is picked, and let the browser block the submit.
  input.addEventListener("change", () => {
    input.setCustomValidity(fileProblem(input.files[0], maxMb));
    input.reportValidity();
  });
  form.addEventListener("reset", () => input.setCustomValidity(""));

  protectedForm(form, {
    success: "Thank you. We have your request and will reply by email with a quote.",
    submit: async (data, token) => {
      const file = data.get("model");
      const ticket = await postJson(form.dataset.endpoint, {
        name: data.get("name"),
        email: data.get("email"),
        phone: data.get("phone"),
        postal_code: data.get("postal_code"),
        process: data.get("process"),
        description: data.get("description"),
        file_name: file.name,
        file_size: file.size,
        turnstile_token: token,
      });
      await upload(ticket, file, (percent) => {
        status.textContent = `Uploading ${percent}%`;
      });
    },
  });
}
