const form = document.querySelector<HTMLFormElement>(
  "[data-allocation-budget]",
);
const remaining = form?.querySelector<HTMLOutputElement>(
  "[data-allocation-remaining]",
);
const submit = form?.querySelector<HTMLButtonElement>("button[type=submit]");

if (form && remaining && submit) {
  const fields = form.querySelectorAll<HTMLInputElement>("input[type=number]");
  const budget = Number(form.dataset.allocationBudget);

  const update = () => {
    let total = 0;
    for (const field of fields) {
      const value = Number(field.value);
      if (
        field.validity.badInput ||
        (field.value !== "" && !/^\d+$/.test(field.value)) ||
        !Number.isSafeInteger(total + value)
      ) {
        remaining.value = "Enter whole numbers within the available budget.";
        submit.disabled = true;
        return;
      }
      total += value;
    }

    const left = budget - total;
    remaining.value =
      left < 0
        ? `${-left} Attribute ${left === -1 ? "Point" : "Points"} over budget`
        : `${left} Attribute ${left === 1 ? "Point" : "Points"} left`;
    submit.disabled = total === 0 || left < 0;
  };

  form.addEventListener("input", update);
  form.addEventListener("submit", (event) => {
    update();
    if (submit.disabled) event.preventDefault();
  });
  window.addEventListener("pageshow", update);
  update();
  remaining.hidden = false;
}
