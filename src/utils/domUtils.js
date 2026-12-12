export function bindOverlayClose(overlay, onClose) {
  if (!overlay || typeof onClose !== "function") return;
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      onClose();
    }
  });
}


export function rememberPopupSize(idKey, boundsKey) {
  if (!globalThis.chrome?.windows || !chrome.storage?.local) return;
  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const { id, type, state, left, top, width, height } = await chrome.windows.getCurrent();
        if (type !== "popup" || state === "minimized") return;
        const current = await chrome.storage.local.get(idKey);
        if (current[idKey] === id && [left, top, width, height].every(Number.isFinite)) {
          await chrome.storage.local.set({ [boundsKey]: { left, top, width, height } });
        }
      } catch (error) {
        console.warn("Could not remember popup size", error);
      }
    }, 150);
  });
}
