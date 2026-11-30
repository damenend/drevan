const form = document.querySelector("[data-attribute-reset]");
const checkbox = form?.querySelector<HTMLInputElement>("input[name=confirm]");
const submit = form?.querySelector<HTMLButtonElement>("button[type=submit]");

if (checkbox && submit) {
  const update = () => {
    submit.disabled = !checkbox.checked;
  };

  update();
  checkbox.addEventListener("change", update);
  window.addEventListener("pageshow", update);
}
