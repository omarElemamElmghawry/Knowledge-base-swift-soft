import { loadJson } from "./utils.js";
import { createBrowserController } from "./file-browser.js";
import { createViewerController } from "./viewer.js";
import { setupSearch } from "./search.js";
import { setupRevealAnimations } from "./animations.js";
import { createApiClient } from "./api-client.js";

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
    const config = await loadJson("./config.json");
    applyAppConfig(config);

    const syncIndicator = document.getElementById("syncIndicator");
    const syncNowBtn = document.getElementById("syncNowBtn");
    const alertBanner = document.getElementById("alertBanner");

    function showAlert(message) {
      if (!alertBanner) return;
      alertBanner.textContent = message;
      alertBanner.classList.remove("hidden");
    }

    function hideAlert() {
      if (!alertBanner) return;
      alertBanner.classList.add("hidden");
      alertBanner.textContent = "";
    }

    function isAccessDeniedError(error) {
      const message = String(error?.message || "").toLowerCase();
      return message.includes("accessdenied") || message.includes("access denied") || message.includes("(403)");
    }

    const apiClient = createApiClient({
      backendUrl: config.backendUrl || "",
    });
    let resolvedDriveId = "";
    const graphClient = {
      async getRootFolder() {
        return apiClient.getRootFolder();
      },
      async getRootFromShareUrl() {
        return apiClient.getRootFromShareUrl();
      },
      async listChildren(folderId, parentPath = "/") {
        return apiClient.listChildren(folderId, parentPath, resolvedDriveId);
      },
      async getDownloadUrl(itemId) {
        return apiClient.getDownloadUrl(itemId, resolvedDriveId);
      },
      async getPreviewUrl(itemId) {
        return apiClient.getPreviewUrl(itemId, resolvedDriveId);
      },
      async pollDelta(deltaLink = null) {
        return apiClient.pollDelta(resolvedDriveId, deltaLink);
      },
    };

    const viewer = createViewerController(graphClient);
    const browser = createBrowserController({
      folderTreeEl: document.getElementById("folderTree"),
      fileGridEl: document.getElementById("fileGrid"),
      breadcrumbListEl: document.getElementById("breadcrumbList"),
      statsEl: document.getElementById("stats"),
      emptyStateEl: document.getElementById("emptyState"),
      loadingSkeletonEl: document.getElementById("loadingSkeleton"),
      graphClient,
      onPreview: (file) => viewer.open(file),
    });

    async function loadData() {
      const root = await graphClient.getRootFromShareUrl();
      resolvedDriveId = root.driveId || "";
      await browser.init({
        rootFolderId: root.id,
        rootFolderPath: "/",
      });
      syncIndicator.classList.remove("hidden");
      syncIndicator.textContent = `Last sync: ${new Date().toLocaleTimeString()}`;
    }

    let deltaLink = null;
    let syncInProgress = false;

    async function runSyncNow() {
      if (syncInProgress) {
        return;
      }
      syncInProgress = true;
      if (syncNowBtn) {
        syncNowBtn.disabled = true;
        syncNowBtn.textContent = "Syncing...";
      }
      syncIndicator.textContent = "Syncing...";
      try {
        hideAlert();
        const delta = await graphClient.pollDelta(deltaLink);
        deltaLink = delta.deltaLink || delta.nextLink || deltaLink;
        if ((delta.changes || []).length > 0) {
          browser.invalidateCache();
          await browser.refreshCurrentFolder();
        }
        syncIndicator.textContent = `Last sync: ${new Date().toLocaleTimeString()}`;
      } catch (error) {
        console.error("Delta polling error", error);
        if (isAccessDeniedError(error)) {
          showAlert("Sync blocked by permissions. You do not have access to this shared folder.");
        }
        syncIndicator.textContent = "Sync failed. Retrying...";
      } finally {
        syncInProgress = false;
        if (syncNowBtn) {
          syncNowBtn.disabled = false;
          syncNowBtn.textContent = "Sync now";
        }
      }
    }

    function startDeltaPolling() {
      setInterval(runSyncNow, Number(config.pollIntervalMs) || 30000);
    }

    async function loadAndStart() {
      syncNowBtn?.classList.remove("hidden");
      try {
        hideAlert();
        await loadData();
        startDeltaPolling();
      } catch (error) {
        if (isAccessDeniedError(error)) {
          showAlert(
            "Access denied: Backend app does not have access to this site. Ask admin to grant Sites.Selected for this OneDrive site."
          );
          return;
        }
        throw error;
      }
    }

    syncNowBtn?.addEventListener("click", async () => {
      await runSyncNow();
    });

    setupSearch(document.getElementById("searchInput"), (query) => browser.setQuery(query));
    setupViewToggle(browser);
    setupRevealAnimations();
    await loadAndStart();
  } catch (error) {
    console.error(error);
    const alertBanner = document.getElementById("alertBanner");
    const message = String(error?.message || "").toLowerCase();
    if (alertBanner && (message.includes("accessdenied") || message.includes("access denied") || message.includes("(403)"))) {
      alertBanner.textContent = "Access denied: Please verify folder sharing and app permissions.";
      alertBanner.classList.remove("hidden");
    }
    document.getElementById("fileGrid").innerHTML = `
      <article class="file-card">
        <h3>Could not load Knowledge Base data</h3>
        <p class="file-meta">Check app permissions, shared folder access, and config.json values.</p>
      </article>
    `;
  }
}

bootstrap();
