const signupForm = document.getElementById("signup-form");
if (signupForm instanceof HTMLFormElement) connectSignup(signupForm);

function connectSignup(form: HTMLFormElement) {
  const password = form.elements.namedItem("password");
  const confirmation = form.elements.namedItem("passwordConfirmation");
  if (
    !(password instanceof HTMLInputElement) ||
    !(confirmation instanceof HTMLInputElement)
  )
    return;
  const mismatchMessage = "Passwords must match.";

  /** Uses a supplied message or native feedback and updates the invalid state. */
  function showFieldError(field: HTMLInputElement, message = "") {
    const feedback = document.getElementById(`signup-${field.name}-error`);
    if (!feedback) return;
    const { valid, patternMismatch } = field.validity;
    feedback.textContent =
      message ||
      (patternMismatch
        ? "Enter a player name that follows the rules below."
        : field.validationMessage);
    feedback.hidden = valid && !message;

    if (feedback.hidden) {
      field.removeAttribute("aria-invalid");
    } else {
      field.setAttribute("aria-invalid", "true");
    }
  }

  form.addEventListener(
    "invalid",
    (event) => {
      if (event.target instanceof HTMLInputElement)
        showFieldError(event.target);
    },
    true,
  );

  form.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    if (field !== confirmation && field.hasAttribute("aria-invalid")) {
      showFieldError(field);
    }
    if (
      (field === password || field === confirmation) &&
      confirmation.hasAttribute("aria-invalid")
    ) {
      const mismatch =
        confirmation.value && confirmation.value !== password.value;
      showFieldError(confirmation, mismatch ? mismatchMessage : "");
    }
  });

  form.addEventListener("submit", (event) => {
    if (confirmation.value !== password.value) {
      event.preventDefault();
      showFieldError(confirmation, mismatchMessage);
      confirmation.focus();
    }
  });
}
