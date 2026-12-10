const sharedGrid = document.getElementById("sharedGrid");
const galleryMessage = document.getElementById("galleryMessage");
const refreshButton = document.getElementById("refreshButton");
const imageModal = document.getElementById("imageModal");
const largeImage = document.getElementById("largeImage");
const closeModalButton = document.getElementById("closeModal");
const uploadToast = document.getElementById("uploadToast");

function openImage(imageUrl, altText) {
  largeImage.src = imageUrl;
  largeImage.alt = altText;
  imageModal.hidden = false;
  closeModalButton.focus();
}

function closeImage() {
  imageModal.hidden = true;
  largeImage.removeAttribute("src");
}

async function loadSharedImages() {
  sharedGrid.replaceChildren();
  galleryMessage.textContent = "共有画像を読み込んでいます…";
  refreshButton.disabled = true;

  try {
    if (!window.SupabaseShare || !window.SupabaseShare.isConfigured()) {
      throw new Error("共有機能の設定がまだ完了していません。SUPABASE_SETUP.md を確認してください。");
    }
    const images = await window.SupabaseShare.getSharedImages();
    if (images.length === 0) {
      galleryMessage.textContent = "共有された画像はまだありません。";
      return;
    }

    galleryMessage.textContent = images.length + "枚の切り抜き画像";
    images.forEach(function (record, index) {
      const tile = document.createElement("button");
      const image = document.createElement("img");
      const label = "共有された切り抜き画像 " + (index + 1);

      tile.type = "button";
      tile.className = "gallery-tile";
      tile.setAttribute("aria-label", label + " を拡大表示");
      image.src = record.imageUrl;
      image.alt = label;
      image.loading = "lazy";
      tile.appendChild(image);
      tile.addEventListener("click", function () {
        openImage(record.imageUrl, label);
      });
      sharedGrid.appendChild(tile);
    });
  } catch (error) {
    console.error("共有画像を読み込めませんでした。", error);
    galleryMessage.textContent = error.message || "共有画像を読み込めませんでした。更新をお試しください。";
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadSharedImages);
closeModalButton.addEventListener("click", closeImage);
imageModal.addEventListener("click", function (event) {
  if (event.target === imageModal) closeImage();
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !imageModal.hidden) closeImage();
});

if (new URLSearchParams(window.location.search).get("uploaded") === "1") {
  uploadToast.hidden = false;
  window.setTimeout(function () {
    uploadToast.hidden = true;
  }, 2200);
}

loadSharedImages();
