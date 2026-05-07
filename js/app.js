import { loadJson } from "./utils.js";
import { createBrowserController } from "./file-browser.js";
import { createViewerController } from "./viewer.js";
import { setupSearch } from "./search.js";
import { setupRevealAnimations } from "./animations.js";
import { createAuthController } from "./auth.js";
import { createGraphClient } from "./graph-client.js";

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

    const loginScreen = document.getElementById("loginScreen");
    const loginBtn = document.getElementById("loginBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const userBar = document.getElementById("userBar");
    const userLabel = document.getElementById("userLabel");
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

    const auth = await createAuthController(config.auth, config.graphScopes || ["User.Read", "Files.Read"]);
    const graphClient = createGraphClient({
      getAccessToken: auth.getAccessToken,
      driveId: config.drive.driveId,
    });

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
      let root;
      if (config.drive.shareUrl) {
        root = await graphClient.getRootFromShareUrl(config.drive.shareUrl);
      } else {
        root = await graphClient.getRootFolder(config.drive.rootFolderPath);
      }
      await browser.init({
        rootFolderId: root.id,
        rootFolderPath: config.drive.rootFolderPath || "/",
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

    async function ensureSessionAndLoad() {
      const account = auth.getActiveAccount();
      if (!account) {
        loginScreen.classList.remove("hidden");
        return;
      }
      loginScreen.classList.add("hidden");
      userBar.classList.remove("hidden");
      syncNowBtn?.classList.remove("hidden");
      userLabel.textContent = account.username || "Signed in";
      try {
        hideAlert();
        await loadData();
        startDeltaPolling();
      } catch (error) {
        if ((error?.message || "").includes("AUTH_INTERACTION_REQUIRED")) {
          loginScreen.classList.remove("hidden");
          loginBtn.disabled = false;
          loginBtn.textContent = "Reconnect to OneDrive";
          syncIndicator.classList.remove("hidden");
          syncIndicator.textContent = "Session needs reconnect. Click Reconnect.";
          return;
        }
        if (isAccessDeniedError(error)) {
          showAlert(
            "Access denied: You do not have permission to this shared folder. Ask the owner/admin to share it with your account."
          );
          return;
        }
        throw error;
      }
    }

    loginBtn.addEventListener("click", async () => {
      loginBtn.disabled = true;
      loginBtn.textContent = "Redirecting...";
      await auth.login();
      // loginRedirect navigates away; no further code should run here.
    });

    logoutBtn.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      try {
        await auth.logout();
      } catch (error) {
        console.error("Logout error", error);
      }
      // logoutRedirect navigates away; no reload here.
    });

    syncNowBtn?.addEventListener("click", async () => {
      await runSyncNow();
    });

    setupSearch(document.getElementById("searchInput"), (query) => browser.setQuery(query));
    setupViewToggle(browser);
    setupRevealAnimations();
    await ensureSessionAndLoad();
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
