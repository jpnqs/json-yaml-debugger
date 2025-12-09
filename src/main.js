const input = document.getElementById("input");
const treeEl = document.getElementById("tree");
const watchesEl = document.getElementById("watches");

/* ---------- WATCH STORAGE ---------- */

let watches = JSON.parse(localStorage.getItem("jsonWatches") || "[]");

function save() {
  localStorage.setItem("jsonWatches", JSON.stringify(watches));
}

/* ---------- PARSING (JSON + YAML + XML) ---------- */

function parseInput(text) {
  text = text.trim();
  if (!text) throw new Error("Empty input");

  try {
    let data = JSON.parse(text);
    if (typeof data === "string") data = JSON.parse(data);
    return data;
  } catch (_) {}

  try {
    return xmlToObject(text);
  } catch (_) {}

  try {
    return jsyaml.load(text);
  } catch (_) {}

  throw new Error("Invalid JSON, YAML or XML");
}

/* ---------- PATH RESOLUTION ---------- */

function byPath(obj, path) {
  return path
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .reduce((a, k) => a && a[k], obj);
}

/* ---------- WATCH MANAGEMENT ---------- */

function addWatch(val = "") {
  watches.push(val);
  save();
  renderWatches();
  updateWatches();
}

function removeWatch(i) {
  watches.splice(i, 1);
  save();
  renderWatches();
  updateWatches();
}

function renderWatches() {
  watchesEl.innerHTML = "";

  watches.forEach((w, i) => {
    const row = document.createElement("div");
    row.className = "watch";

    const inp = document.createElement("input");
    inp.value = w;
    inp.placeholder = "path.to.value";

    inp.oninput = (e) => {
      watches[i] = e.target.value;
      save();
      updateWatches();
    };

    const val = document.createElement("span");

    const del = document.createElement("button");
    del.textContent = "✕";
    del.onclick = () => removeWatch(i);

    row.append(inp, val, del);
    watchesEl.appendChild(row);
    row._val = val;
  });
}

/* ---------- TREE RENDERING ---------- */

function renderTree(obj, parent, basePath = "") {
  if (typeof obj !== "object" || obj === null) return;

  const isArray = Array.isArray(obj);

  Object.entries(obj).forEach(([key, value]) => {
    const path = isArray
      ? `${basePath}[${key}]`
      : basePath
      ? `${basePath}.${key}`
      : key;

    const label = isArray ? `[${key}]` : key;

    if (typeof value === "object" && value !== null) {
      const header = document.createElement("div");
      header.className = "tree-header";
      header.textContent = "▸ " + label;
      header.tabIndex = 0;
      header.dataset.path = path;

      const children = document.createElement("div");
      children.className = "tree-children";
      children.style.display = "none";

      header.onclick = () => toggleNode(header, children);
      attachContextMenu(header, path, value);

      parent.append(header, children);
      renderTree(value, children, path);
    } else {
      const leaf = document.createElement("div");
      leaf.className = "leaf";
      leaf.textContent = `${label}: ${JSON.stringify(value)}`;
      leaf.tabIndex = 0;
      leaf.dataset.path = path;

      attachContextMenu(leaf, path, value);
      parent.appendChild(leaf);
    }
  });
}

/* ---------- NODE TOGGLE WITH FOCUS SUPPORT ---------- */

function toggleNode(header, children, focusFirstChild = false) {
  const isOpen = children.style.display !== "none";
  children.style.display = isOpen ? "none" : "block";
  header.textContent = (isOpen ? "▸ " : "▾ ") + header.textContent.slice(2);

  if (!isOpen && focusFirstChild) {
    const first = children.querySelector(".tree-header, .leaf");
    first?.focus();
  }
}

/* ---------- EXPAND / COLLAPSE ALL ---------- */

function expandAll() {
  document.querySelectorAll(".tree-header").forEach((header) => {
    const children = header.nextElementSibling;
    if (children?.classList.contains("tree-children")) {
      children.style.display = "block";
      header.textContent = "▾ " + header.textContent.slice(2);
    }
  });
}

function collapseAll() {
  document.querySelectorAll(".tree-header").forEach((header) => {
    const children = header.nextElementSibling;
    if (children?.classList.contains("tree-children")) {
      children.style.display = "none";
      header.textContent = "▸ " + header.textContent.slice(2);
    }
  });
}

/* ---------- CONTEXT MENU ---------- */

const contextMenu = document.createElement("div");
contextMenu.className = "tree-context-menu";
contextMenu.style.display = "none";
document.body.appendChild(contextMenu);

let contextData = null;

function attachContextMenu(el, path, value) {
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    openContextMenu(e.pageX, e.pageY, path, value);
  });
}

function openContextMenu(x, y, path, value) {
  contextData = { path, value };

  contextMenu.innerHTML = `
    <button data-a="path">Copy path</button>
    <button data-a="value">Copy value</button>
  `;

  contextMenu.style.left = x + "px";
  contextMenu.style.top = y + "px";
  contextMenu.style.display = "block";
}

contextMenu.addEventListener("click", async (e) => {
  if (!contextData) return;

  const a = e.target.dataset.a;

  if (a === "path") {
    await navigator.clipboard.writeText(contextData.path);
  }

  if (a === "value") {
    await navigator.clipboard.writeText(
      typeof contextData.value === "string"
        ? contextData.value
        : JSON.stringify(contextData.value, null, 2)
    );
  }

  hideContextMenu();
});

function hideContextMenu() {
  contextMenu.style.display = "none";
  contextData = null;
}

document.addEventListener("click", hideContextMenu);
document.addEventListener("scroll", hideContextMenu);

/* ---------- KEYBOARD NAVIGATION ---------- */

treeEl.addEventListener("keydown", (e) => {
  const focusables = [...treeEl.querySelectorAll(".tree-header, .leaf")].filter(
    (el) => el.offsetParent !== null
  );

  const current = document.activeElement;
  const index = focusables.indexOf(current);
  if (index === -1) return;

  switch (e.key) {
    case "ArrowDown":
      focusables[index + 1]?.focus();
      e.preventDefault();
      break;

    case "ArrowUp":
      focusables[index - 1]?.focus();
      e.preventDefault();
      break;

    case "ArrowRight": {
      const children = current.nextElementSibling;
      if (
        children?.classList.contains("tree-children") &&
        children.style.display === "none"
      ) {
        toggleNode(current, children, true);
        e.preventDefault();
      }
      break;
    }

    case "ArrowLeft": {
      const children = current.nextElementSibling;

      if (
        children?.classList.contains("tree-children") &&
        children.style.display === "block"
      ) {
        toggleNode(current, children);
        e.preventDefault();
      } else {
        const parentChildren = current.parentElement.closest(".tree-children");
        if (parentChildren) {
          parentChildren.previousElementSibling?.focus();
          e.preventDefault();
        }
      }
      break;
    }

    case "Enter": {
      const children = current.nextElementSibling;
      if (children?.classList.contains("tree-children")) {
        toggleNode(current, children, true);
        e.preventDefault();
      }
      break;
    }

    case "ContextMenu":
    case "F10":
      if (e.shiftKey || e.key === "ContextMenu") {
        const r = current.getBoundingClientRect();
        openContextMenu(
          r.left + 8,
          r.top + 8,
          current.dataset.path,
          byPath(window.__parsedData, current.dataset.path)
        );
        e.preventDefault();
      }
      break;
  }
});

/* ---------- XML PARSER ---------- */

function xmlToObject(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Invalid XML");

  const walk = (n) =>
    n.children.length
      ? Object.fromEntries([...n.children].map((c) => [c.nodeName, walk(c)]))
      : n.textContent.trim();

  return { [doc.documentElement.nodeName]: walk(doc.documentElement) };
}

/* ---------- UPDATE ---------- */

function updateWatches() {
  if (!window.__parsedData) return;

  [...watchesEl.children].forEach((row, i) => {
    const path = watches[i];
    const val = path ? byPath(window.__parsedData, path) : undefined;

    row._val.textContent =
      val === undefined ? "undefined" : JSON.stringify(val);
  });
}

function updateTree() {
  try {
    window.__parsedData = parseInput(input.value);
    treeEl.innerHTML = "";
    renderTree(window.__parsedData, treeEl);
    updateWatches();
  } catch (e) {
    treeEl.innerHTML = `<div class="error">${e.message}</div>`;
  }
}

/* BEAUTIFY INPUT */
function beautifyInput() {
  const input = document.getElementById("input");
  try {
    input.value = JSON.stringify(JSON.parse(input.value), null, 2);
  } catch (_) {}
}

/* ---------- SIDE PANEL COLLAPSE ---------- */

const leftPanel = document.getElementById("left-panel");
const toggleBtn = document.getElementById("toggle-left");

let isCollapsed = false;

toggleBtn.addEventListener("click", () => {
  isCollapsed = !isCollapsed;
  leftPanel.classList.toggle("collapsed", isCollapsed);
  toggleBtn.textContent = isCollapsed ? "⮞" : "⮜";
});

/* ---------- INIT ---------- */

renderWatches();
input.addEventListener("input", updateTree);
