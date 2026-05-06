const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

function encodeRootPath(path) {
  if (!path || path === "/") return "";
  return path
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
}

function encodeShareUrl(url) {
  return "u!" + btoa(url).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function normalizeItem(item, parentPath = "/") {
  const isFolder = Boolean(item.folder);
  const extension = (item.name.split(".").pop() || "").toLowerCase();
  const category = isFolder
    ? "folder"
    : ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extension)
      ? "image"
      : ["mp4", "webm", "mov", "m4v"].includes(extension)
        ? "video"
        : extension === "pdf"
          ? "pdf"
          : ["doc", "docx", "xls", "xlsx", "ppt", "pptx"].includes(extension)
            ? "office"
            : "other";

  return {
    id: item.id,
    name: item.name,
    isFolder,
    folderPath: parentPath,
    path: `${parentPath === "/" ? "" : parentPath}/${item.name}` || "/",
    type: extension || (isFolder ? "folder" : "file"),
    category,
    size: item.size ?? 0,
    modified: item.lastModifiedDateTime ?? null,
    downloadUrl: item["@microsoft.graph.downloadUrl"] ?? "",
    thumbnailUrl: item.thumbnails?.[0]?.medium?.url ?? item.thumbnails?.[0]?.small?.url ?? "",
  };
}

export function createGraphClient({ getAccessToken, driveId: initialDriveId }) {
  let resolvedDriveId = initialDriveId || "";

  async function graphFetch(pathOrUrl, options = {}) {
    const token = await getAccessToken();
    const endpoint = pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH_BASE}${pathOrUrl}`;
    const response = await fetch(endpoint, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Graph request failed (${response.status}): ${message}`);
    }
    return response.status === 204 ? null : response.json();
  }

  async function getRootFolder(rootFolderPath) {
    const encodedPath = encodeRootPath(rootFolderPath);
    const endpoint = encodedPath
      ? `/drives/${resolvedDriveId}/root:/${encodedPath}?$select=id,name,parentReference`
      : `/drives/${resolvedDriveId}/root?$select=id,name,parentReference`;
    return graphFetch(endpoint);
  }

  async function getRootFromShareUrl(shareUrl) {
    const encoded = encodeShareUrl(shareUrl);
    const item = await graphFetch(
      `/shares/${encoded}/driveItem?$select=id,name,parentReference`
    );
    if (item.parentReference?.driveId) {
      resolvedDriveId = item.parentReference.driveId;
    }
    return { id: item.id, driveId: resolvedDriveId, name: item.name };
  }

  async function listChildren(folderId, parentPath = "/") {
    let url = `/drives/${resolvedDriveId}/items/${folderId}/children?$expand=thumbnails&$top=200`;
    const folders = [];
    const files = [];

    while (url) {
      const payload = await graphFetch(url);
      for (const item of payload.value ?? []) {
        const normalized = normalizeItem(item, parentPath);
        if (normalized.isFolder) {
          folders.push(normalized);
        } else {
          files.push(normalized);
        }
      }
      url = payload["@odata.nextLink"] || null;
    }

    return { folders, files };
  }

  async function getDownloadUrl(itemId) {
    const payload = await graphFetch(
      `/drives/${resolvedDriveId}/items/${itemId}?$select=id,name,@microsoft.graph.downloadUrl`
    );
    return payload["@microsoft.graph.downloadUrl"] ?? "";
  }

  async function getPreviewUrl(itemId) {
    const payload = await graphFetch(
      `/drives/${resolvedDriveId}/items/${itemId}/preview`,
      { method: "POST", body: JSON.stringify({}) }
    );
    return payload?.getUrl ?? payload?.postUrl ?? "";
  }

  async function pollDelta(deltaLink = null) {
    if (!resolvedDriveId) return { changes: [], deltaLink: null, nextLink: null };
    const payload = await graphFetch(deltaLink || `/drives/${resolvedDriveId}/root/delta`);
    return {
      changes: payload?.value ?? [],
      deltaLink: payload?.["@odata.deltaLink"] ?? deltaLink ?? null,
      nextLink: payload?.["@odata.nextLink"] ?? null,
    };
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
