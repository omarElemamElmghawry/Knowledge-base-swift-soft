function officeEmbedFrom(file) {
  if (file.embedUrl) return file.embedUrl;
  if (!file.downloadUrl) return "";
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(file.downloadUrl)}`;
}

function buildViewerContent(file) {
  const category = (file.category || "").toLowerCase();
  if (category === "image") {
    return `<img src="${file.downloadUrl}" alt="${file.name}" loading="lazy" />`;
  }
  if (category === "video") {
    return `<video src="${file.downloadUrl}" controls preload="metadata"></video>`;
  }
  if (category === "pdf") {
    return `<iframe title="${file.name}" src="${file.downloadUrl}"></iframe>`;
  }
  if (category === "office") {
    return `<iframe title="${file.name}" src="${officeEmbedFrom(file)}"></iframe>`;
  }
  return `
    <div class="fallback">
      <div>
        <p>Preview is not available for this file type.</p>
        <p>Use the Download button to open the file.</p>
      </div>
    </div>
  `;
}

export function createViewerController() {
  const modal = document.getElementById("viewerModal");
  const body = document.getElementById("viewerBody");
  const title = document.getElementById("viewerTitle");
  const downloadLink = document.getElementById("downloadLink");
  const closeButton = document.getElementById("closeViewerBtn");

  function close() {
    modal.classList.add("hidden");
    body.innerHTML = "";
  }

  function open(file) {
    title.textContent = file.name;
    downloadLink.href = file.downloadUrl || "#";
    body.innerHTML = buildViewerContent(file);
    modal.classList.remove("hidden");
  }

  modal.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.dataset.closeViewer === "true") {
      close();
    }
  });

  closeButton.addEventListener("click", close);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });

  return { open, close };
}
