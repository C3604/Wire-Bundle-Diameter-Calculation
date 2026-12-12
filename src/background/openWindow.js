const storage = chrome.storage.local;
const windows = chrome.windows;
const mainWindowUrl = chrome.runtime.getURL("popup.html");
let windowOperation = Promise.resolve();

function enqueue(operation) {
  windowOperation = windowOperation.then(operation).catch((error) => {
    console.warn("主窗口操作失败:", error);
  });
  return windowOperation;
}

async function saveBounds(win) {
  const { left, top, width, height, state } = win;
  if (state === "minimized" || ![left, top, width, height].every(Number.isFinite)) return;
  await storage.set({ mainWindowBounds: { left, top, width, height } });
}

(chrome.action || chrome.browserAction).onClicked.addListener(() => enqueue(async () => {
  const { mainWindowId, mainWindowBounds } = await storage.get(["mainWindowId", "mainWindowBounds"]);
  if (mainWindowId != null) {
    const existing = await windows.get(mainWindowId, { populate: true }).catch(() => null);
    if (existing?.tabs?.some((tab) => (tab.url || tab.pendingUrl) === mainWindowUrl)) {
      await windows.update(existing.id, { focused: true, ...(existing.state === "minimized" && { state: "normal" }) });
      return;
    }
  }

  const bounds = mainWindowBounds;
  const options = { url: mainWindowUrl, type: "popup", focused: true };
  const hasBounds = bounds && Number.isInteger(bounds.width) && bounds.width > 0 &&
    Number.isInteger(bounds.height) && bounds.height > 0;
  if (hasBounds) {
    options.width = bounds.width;
    options.height = bounds.height;
    if (Number.isInteger(bounds.left)) options.left = bounds.left;
    if (Number.isInteger(bounds.top)) options.top = bounds.top;
  } else {
    options.width = 1920;
    options.height = 1000;
  }

  let win = await windows.create(options);
  if (win?.id == null) return;
  await storage.set({ mainWindowId: win.id });
  if (!hasBounds) {
    win = await windows.update(win.id, { state: "maximized" }).catch(() => win);
  }
  await saveBounds(win);
}));

windows.onBoundsChanged.addListener((windowId) => enqueue(async () => {
  const { mainWindowId } = await storage.get("mainWindowId");
  if (windowId !== mainWindowId) return;
  const win = await windows.get(windowId).catch(() => null);
  if (win) await saveBounds(win);
}));

windows.onRemoved.addListener((windowId) => enqueue(async () => {
  const { mainWindowId } = await storage.get("mainWindowId");
  if (windowId === mainWindowId) await storage.remove("mainWindowId");
}));
