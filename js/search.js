function debounce(fn, delayMs) {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

export function setupSearch(inputEl, onChange) {
  const emit = debounce((value) => onChange(value), 120);
  inputEl.addEventListener("input", () => emit(inputEl.value));
}
