import i18n from "../i18n/index.js";

const icons = {
  add: '<path d="M12 5v14M5 12h14"/>',
  reset: '<path d="M4 5v6h6M4.5 11a8 8 0 1 1 1.9 6"/>',
  delete: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/>',
  save: '<path d="M5 4h11l3 3v13H5zM8 4v6h8V4M8 20v-6h8v6"/>',
  download: '<path d="M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4"/>',
  upload: '<path d="M12 15V4M8 8l4-4 4 4M5 16v4h14v-4"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1"/><path d="m5 17 4-4 3 3 4-5 3 3"/>',
  calculate: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 7h6M9 12h1m4 0h1m-6 4h1m4 0h1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5H5v11"/>',
  history: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  settings: '<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2.5-3 4m0 3h.01"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};

export function actionIcon(name) {
  return '<svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

export function createIconButton(icon, labelKey, buttonClass) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = buttonClass + " icon-action";
  button.title = i18n.getMessage(labelKey);
  button.setAttribute("aria-label", button.title);
  button.innerHTML = actionIcon(icon);
  return button;
}
