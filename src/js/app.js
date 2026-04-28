const STORAGE_KEY = "welcom-long-image:v1";

const imageInput = document.getElementById("imageInput");
const clearPositionBtn = document.getElementById("clearPositionBtn");
const clearAllBtn = document.getElementById("clearAllBtn");
const emptyState = document.getElementById("emptyState");
const readerSection = document.getElementById("readerSection");
const scrollContainer = document.getElementById("scrollContainer");
const readerImage = document.getElementById("readerImage");
const fileName = document.getElementById("fileName");
const statusText = document.getElementById("statusText");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");

let state = loadState();
let currentBookId = "";
let activeObjectURL = "";
let saveTimer = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { lastBookId: "", books: {} };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { lastBookId: "", books: {} };
    }
    if (!parsed.books || typeof parsed.books !== "object") {
      parsed.books = {};
    }
    if (typeof parsed.lastBookId !== "string") {
      parsed.lastBookId = "";
    }
    return parsed;
  } catch {
    return { lastBookId: "", books: {} };
  }
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getBookId(file) {
  return `${file.name}__${file.size}__${file.lastModified}`;
}

function showReader() {
  emptyState.classList.add("hidden");
  readerSection.classList.remove("hidden");
}

function setStatus(text) {
  statusText.textContent = text;
}

function setProgress(scrollTop, maxScrollTop) {
  const ratio = maxScrollTop <= 0 ? 0 : Math.min(1, Math.max(0, scrollTop / maxScrollTop));
  const percent = Math.round(ratio * 100);
  progressBar.style.width = `${percent}%`;
  progressText.textContent = `${percent}%`;
}

function scheduleSavePosition() {
  if (!currentBookId) {
    return;
  }

  if (saveTimer) {
    window.clearTimeout(saveTimer);
  }

  saveTimer = window.setTimeout(() => {
    const maxScrollTop = scrollContainer.scrollHeight - scrollContainer.clientHeight;
    const ratio = maxScrollTop <= 0 ? 0 : scrollContainer.scrollTop / maxScrollTop;

    if (!state.books[currentBookId]) {
      state.books[currentBookId] = {};
    }

    state.books[currentBookId].positionRatio = ratio;
    state.books[currentBookId].updatedAt = Date.now();
    state.lastBookId = currentBookId;
    persistState();

    setStatus(`已自动保存：${Math.round(ratio * 100)}%`);
  }, 180);
}

function restorePosition() {
  const book = state.books[currentBookId];
  const ratio = book && typeof book.positionRatio === "number" ? book.positionRatio : 0;
  const maxScrollTop = scrollContainer.scrollHeight - scrollContainer.clientHeight;
  const targetTop = maxScrollTop > 0 ? ratio * maxScrollTop : 0;

  scrollContainer.scrollTop = targetTop;
  setProgress(scrollContainer.scrollTop, maxScrollTop);
  setStatus(ratio > 0 ? `已恢复到 ${Math.round(ratio * 100)}%` : "从头开始阅读");
}

function revokeCurrentURL() {
  if (activeObjectURL) {
    URL.revokeObjectURL(activeObjectURL);
    activeObjectURL = "";
  }
}

function openImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    setStatus("请选择有效图片文件");
    return;
  }

  revokeCurrentURL();
  currentBookId = getBookId(file);
  state.lastBookId = currentBookId;

  if (!state.books[currentBookId]) {
    state.books[currentBookId] = {
      fileName: file.name,
      positionRatio: 0,
      updatedAt: Date.now()
    };
  } else {
    state.books[currentBookId].fileName = file.name;
  }

  persistState();
  fileName.textContent = file.name;

  activeObjectURL = URL.createObjectURL(file);
  readerImage.src = activeObjectURL;
  readerImage.alt = `${file.name} 内容`;

  showReader();
  setStatus("加载中...");
}

imageInput.addEventListener("change", (event) => {
  const target = event.target;
  if (!target.files || target.files.length === 0) {
    return;
  }
  openImage(target.files[0]);
});

readerImage.addEventListener("load", () => {
  restorePosition();
});

scrollContainer.addEventListener("scroll", () => {
  const maxScrollTop = scrollContainer.scrollHeight - scrollContainer.clientHeight;
  setProgress(scrollContainer.scrollTop, maxScrollTop);
  scheduleSavePosition();
});

clearPositionBtn.addEventListener("click", () => {
  if (!currentBookId || !state.books[currentBookId]) {
    setStatus("当前没有可清除的位置");
    return;
  }
  state.books[currentBookId].positionRatio = 0;
  state.books[currentBookId].updatedAt = Date.now();
  persistState();
  scrollContainer.scrollTop = 0;
  setProgress(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
  setStatus("已清除当前长图的阅读位置");
});

clearAllBtn.addEventListener("click", () => {
  state = { lastBookId: "", books: {} };
  persistState();
  currentBookId = "";
  setStatus("已清空全部阅读记录");
});

window.addEventListener("beforeunload", () => {
  revokeCurrentURL();
});
