import { rememberPopupSize } from "../../utils/domUtils.js";

rememberPopupSize("helpWindowId", "helpWindowBounds");

const lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "zh_CN";
const english = lang === "en";
document.documentElement.lang = english ? "en" : "zh-CN";

const main = document.querySelector("main");
const toc = document.querySelector("#toc");
const tocList = document.querySelector("#toc-list");
const toggle = document.querySelector("#toc-toggle-btn");
const search = document.querySelector("#search-input");
const clear = document.querySelector("#clear-search");
const results = document.querySelector("#search-results");

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function setCollapsed(collapsed) {
  toc.classList.toggle("collapsed", collapsed);
  document.querySelector(".help-container").classList.toggle("toc-collapsed", collapsed);
  toggle.setAttribute("aria-expanded", String(!collapsed));
}

async function loadHelp() {
  const url = new URL(`../../../_locales/${lang}/help.json`, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(response.statusText);
  const guide = await response.json();

  document.title = guide.title;
  document.querySelector("h1").textContent = guide.title;
  toc.querySelector("h2").textContent = guide.contents;
  toggle.setAttribute("aria-label", guide.contents);
  search.placeholder = guide.search;
  search.setAttribute("aria-label", guide.search);
  clear.setAttribute("aria-label", guide.clear);
  for (const { id, title, text } of guide.sections) {
    const section = element("section", "");
    section.id = id;
    section.append(element("h2", title), element("p", text));
    if (id === "parameters") {
      const table = document.createElement("table");
      const header = table.createTHead().insertRow();
      header.append(...[guide.parameter, guide.range, guide.defaultValue].map((label) => element("th", label)));
      const body = table.createTBody();
      for (const values of guide.parameters) {
        body.insertRow().append(...values.map((value) => element("td", value)));
      }
      section.append(table);
    }
    main.append(section);

    const link = element("a", title);
    link.href = "#" + id;
    const item = document.createElement("li");
    item.append(link);
    tocList.append(item);
  }

  function updateSearch() {
    const query = search.value.trim().toLocaleLowerCase();
    clear.style.display = query ? "flex" : "none";
    tocList.hidden = Boolean(query);
    results.classList.toggle("show", Boolean(query));
    results.replaceChildren();
    if (!query) return;
    setCollapsed(false);

    for (const section of main.querySelectorAll("section")) {
      if (!section.textContent.toLocaleLowerCase().includes(query)) continue;
      const link = element("a", section.querySelector("h2").textContent);
      link.href = "#" + section.id;
      link.className = "search-result-item";
      results.append(link);
    }
    if (!results.children.length) results.append(element("p", guide.noResults));
  }

  search.addEventListener("input", updateSearch);
  clear.addEventListener("click", () => {
    search.value = "";
    updateSearch();
    search.focus();
  });
  clear.hidden = false;
  updateSearch();

  const narrow = matchMedia("(max-width: 760px)");
  setCollapsed(narrow.matches);
  narrow.addEventListener("change", () => setCollapsed(narrow.matches));
  toggle.addEventListener("click", () => setCollapsed(!toc.classList.contains("collapsed")));
  toc.addEventListener("click", (event) => {
    if (narrow.matches && event.target.closest("a")) setCollapsed(true);
  });
}

loadHelp().catch(() => {
  main.textContent = english ? "Help is unavailable. Reopen this window to retry." : "帮助内容暂不可用，请重新打开窗口。";
});
