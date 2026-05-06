import { formatBytes, normalizeFolderPath } from "./manifest-loader.js";

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
}

function renderFolderTree({ container, folders, currentFolder, onOpenFolder }) {
  container.innerHTML = "";
  const allFolders = [{ name: "All Files", path: "/" }, ...folders];
  for (const folder of allFolders) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "folder-item-btn";
    if (normalizeFolderPath(folder.path) === normalizeFolderPath(currentFolder)) {
      btn.classList.add("active");
    }
    btn.textContent = folder.name;
    btn.addEventListener("click", () => onOpenFolder(normalizeFolderPath(folder.path)));
    li.appendChild(btn);
    container.appendChild(li);
  }
}

function createCard(file, onPreview) {
  const article = document.createElement("article");
  article.className = "file-card";
  article.innerHTML = `
    <h3>${file.name}</h3>
    <div class="file-meta">
      <span>${(file.type || file.category || "file").toUpperCase()}</span>
      <span>${formatBytes(file.size)}</span>
      <span>${formatDate(file.modified)}</span>
    </div>
    <div class="file-actions">
      <button class="btn preview" type="button">Preview</button>
      <a class="btn download" href="${file.downloadUrl}" target="_blank" rel="noopener">Download</a>
    </div>
  `;
  article.querySelector(".btn.preview").addEventListener("click", () => onPreview(file));
  return article;
}

function renderBreadcrumb({ container, currentFolder, onOpenFolder }) {
  container.innerHTML = "";
  const path = normalizeFolderPath(currentFolder);
  const segments = path === "/" ? [] : path.split("/").filter(Boolean);
  const crumbs = [{ name: "Home", path: "/" }];
  let progressivePath = "";
  for (const segment of segments) {
    progressivePath += `/${segment}`;
    crumbs.push({ name: segment, path: progressivePath });
  }
  for (const crumb of crumbs) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = crumb.name;
    button.addEventListener("click", () => onOpenFolder(crumb.path));
    li.appendChild(button);
    container.appendChild(li);
  }
}

export function createBrowserController({
  manifest,
  folderTreeEl,
  fileGridEl,
  breadcrumbListEl,
  statsEl,
  emptyStateEl,
  onPreview,
}) {
  const state = {
    viewMode: "grid",
    currentFolder: "/",
    query: "",
  };

  function getVisibleFiles() {
    const current = normalizeFolderPath(state.currentFolder);
    const query = state.query.trim().toLowerCase();
    return manifest.files.filter((file) => {
      const inFolder = current === "/" || normalizeFolderPath(file.folder) === current;
      const match = !query || file.name.toLowerCase().includes(query);
      return inFolder && match;
    });
  }

  function updateStats(files) {
    statsEl.textContent = `${files.length} file(s)`;
  }

  function render() {
    const visibleFiles = getVisibleFiles();

    renderFolderTree({
      container: folderTreeEl,
      folders: manifest.folders,
      currentFolder: state.currentFolder,
      onOpenFolder: openFolder,
    });
    renderBreadcrumb({
      container: breadcrumbListEl,
      currentFolder: state.currentFolder,
      onOpenFolder: openFolder,
    });

    fileGridEl.innerHTML = "";
    fileGridEl.classList.toggle("list-mode", state.viewMode === "list");
    for (const file of visibleFiles) {
      fileGridEl.appendChild(createCard(file, onPreview));
    }

    updateStats(visibleFiles);
    emptyStateEl.classList.toggle("hidden", visibleFiles.length !== 0);
  }

  function openFolder(folderPath) {
    state.currentFolder = normalizeFolderPath(folderPath);
    render();
  }

  return {
    render,
    setQuery(query) {
      state.query = query;
      render();
    },
    setViewMode(mode) {
      state.viewMode = mode;
      render();
    },
  };
}
