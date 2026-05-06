import { loadConfig, loadManifest } from "./manifest-loader.js";
import { createBrowserController } from "./file-browser.js";
import { createViewerController } from "./viewer.js";
import { setupSearch } from "./search.js";
import { setupRevealAnimations } from "./animations.js";

function applyAppConfig(config) {
  const titleEl = document.getElementById("appTitle");
  const subtitleEl = document.getElementById("appSubtitle");
  titleEl.textContent = config.appTitle || titleEl.textContent;
  subtitleEl.textContent = config.appSubtitle || subtitleEl.textContent;
}

function setupViewToggle(browserController) {
  const gridViewBtn = document.getElementById("gridViewBtn");
  const listViewBtn = document.getElementById("listViewBtn");

  function setActive(mode) {
    const isGrid = mode === "grid";
    gridViewBtn.classList.toggle("active", isGrid);
    listViewBtn.classList.toggle("active", !isGrid);
    browserController.setViewMode(mode);
  }

  gridViewBtn.addEventListener("click", () => setActive("grid"));
  listViewBtn.addEventListener("click", () => setActive("list"));
}

async function bootstrap() {
  try {
    const [config, manifest] = await Promise.all([loadConfig(), loadManifest()]);
    applyAppConfig(config);

    const viewer = createViewerController();
    const browser = createBrowserController({
      manifest,
      folderTreeEl: document.getElementById("folderTree"),
      fileGridEl: document.getElementById("fileGrid"),
      breadcrumbListEl: document.getElementById("breadcrumbList"),
      statsEl: document.getElementById("stats"),
      emptyStateEl: document.getElementById("emptyState"),
      onPreview: (file) => viewer.open(file),
    });

    setupSearch(document.getElementById("searchInput"), (query) => browser.setQuery(query));
    setupViewToggle(browser);
    browser.render();
    setupRevealAnimations();
  } catch (error) {
    console.error(error);
    document.getElementById("fileGrid").innerHTML = `
      <article class="file-card">
        <h3>Could not load Knowledge Base data</h3>
        <p class="file-meta">Check config.json and manifest.json paths and JSON syntax.</p>
      </article>
    `;
  }
}

bootstrap();
