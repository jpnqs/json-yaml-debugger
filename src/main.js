const input = document.getElementById("input");
const treeEl = document.getElementById("tree");
const watchesEl = document.getElementById("watches");

/* ---------- WATCH STORAGE ---------- */

let watches = JSON.parse(localStorage.getItem("jsonWatches") || "[]");

function save() {
  localStorage.setItem("jsonWatches", JSON.stringify(watches));
}

/* ---------- PARSING (JSON + YAML) ---------- */

function parseInput(text) {
  text = text.trim();
  if (!text) throw new Error("Empty input");

  // 1. Try JSON
  try {
    let data = JSON.parse(text);
    if (typeof data === "string") data = JSON.parse(data);
    return data;
  } catch (_) {}

  // 2. Try YAML
  try {
    return jsyaml.load(text);
  } catch (_) {}

  throw new Error("Invalid JSON or YAML");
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
  update();
}

function removeWatch(i) {
  watches.splice(i, 1);
  save();
  renderWatches();
  update();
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
      update();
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

function renderTree(obj, parent) {
  if (typeof obj !== "object" || obj === null) return;

  Object.entries(obj).forEach(([key, value]) => {
    if (typeof value === "object" && value !== null) {
      const node = document.createElement("div");
      node.className = "tree-node";

      const header = document.createElement("div");
      header.className = "tree-header";
      header.textContent = "▸ " + key;

      const children = document.createElement("div");
      children.className = "tree-children";
      children.style.display = "none";

      header.onclick = () => {
        const open = children.style.display === "none";
        children.style.display = open ? "block" : "none";
        header.textContent = (open ? "▾ " : "▸ ") + key;
      };

      node.append(header, children);
      parent.appendChild(node);

      renderTree(value, children);
    } else {
      const leaf = document.createElement("div");
      leaf.className = "leaf";
      leaf.textContent = `${key}: ${JSON.stringify(value)}`;
      parent.appendChild(leaf);
    }
  });
}

/* ---------- TREE CONTROLS ---------- */

function collapseAll() {
  document.querySelectorAll(".tree-children").forEach((el) => {
    el.style.display = "none";
  });

  document.querySelectorAll(".tree-header").forEach((el) => {
    el.textContent = "▸ " + el.textContent.slice(2);
  });
}

function expandAll() {
  document.querySelectorAll(".tree-children").forEach((el) => {
    el.style.display = "block";
  });

  document.querySelectorAll(".tree-header").forEach((el) => {
    el.textContent = "▾ " + el.textContent.slice(2);
  });
}

/* ---------- UPDATE LOOP ---------- */

function update() {
  let parsed;

  try {
    parsed = parseInput(input.value);
    treeEl.innerHTML = "";
    renderTree(parsed, treeEl);
  } catch (e) {
    treeEl.innerHTML = `<div class="error">${e.message}</div>`;
    return;
  }

  [...watchesEl.children].forEach((row, i) => {
    const path = watches[i];
    const val = path ? byPath(parsed, path) : undefined;

    row._val.textContent =
      val === undefined ? "undefined" : JSON.stringify(val);
  });
}

/* ---------- INIT ---------- */

renderWatches();
input.addEventListener("input", update);
