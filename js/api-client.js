export function createApiClient({ backendUrl }) {
  const baseUrl = (backendUrl || "").replace(/\/$/, "");

  async function apiFetch(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Backend request failed (${response.status}): ${message}`);
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  }

  async function getRootFromShareUrl() {
    return apiFetch("/api/OneDrive/root");
  }

  async function getRootFolder() {
    return getRootFromShareUrl();
  }

  async function listChildren(folderId, parentPath = "/", driveId) {
    const params = new URLSearchParams({
      driveId,
      folderId,
      parentPath,
    });
    return apiFetch(`/api/OneDrive/children?${params}`);
  }

  async function getDownloadUrl(itemId, driveId) {
    const params = new URLSearchParams({
      driveId,
      itemId,
    });
    const payload = await apiFetch(`/api/OneDrive/download-url?${params}`);
    return payload?.url || "";
  }

  async function getPreviewUrl(itemId, driveId) {
    const params = new URLSearchParams({
      driveId,
      itemId,
    });
    const payload = await apiFetch(`/api/OneDrive/preview-url?${params}`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    return payload?.url || "";
  }

  async function pollDelta(driveId, deltaLink = null) {
    const params = new URLSearchParams({ driveId });
    if (deltaLink) {
      params.set("deltaLink", deltaLink);
    }
    return apiFetch(`/api/OneDrive/delta?${params}`);
  }

  return {
    getRootFolder,
    getRootFromShareUrl,
    listChildren,
    getDownloadUrl,
    getPreviewUrl,
    pollDelta,
  };
}
