import { getDocument, GlobalWorkerOptions } from "./pdf.mjs";

const vscode = acquireVsCodeApi();
const asset = name => new URL(name, import.meta.url).href;
GlobalWorkerOptions.workerSrc = asset("pdf.worker.mjs");

const canvas = document.querySelector("canvas");
const position = document.querySelector("#position");
const status = document.querySelector("#status");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
let documentPdf;
let page = 1;
let busy = false;

async function render() {
  if (busy || !documentPdf) return;
  busy = true;
  previous.disabled = next.disabled = true;
  status.textContent = "Rendering page…";
  try {
    const pdfPage = await documentPdf.getPage(page);
    const unit = pdfPage.getViewport({ scale: 1 });
    const scale = Math.min(2, 1600 / Math.max(unit.width, unit.height));
    if (!Number.isFinite(scale) || scale <= 0) throw Error();
    const viewport = pdfPage.getViewport({ scale });
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    await pdfPage.render({ canvas, viewport }).promise;
    pdfPage.cleanup();
    position.textContent = `Page ${page} of ${documentPdf.numPages}`;
    status.textContent = "";
  } catch {
    canvas.width = canvas.height = 1;
    status.textContent = "Could not render this PDF page.";
  } finally {
    busy = false;
    previous.disabled = page <= 1;
    next.disabled = page >= documentPdf.numPages;
  }
}

previous.addEventListener("click", () => { if (!busy && page > 1) { page--; void render(); } });
next.addEventListener("click", () => { if (!busy && page < documentPdf.numPages) { page++; void render(); } });
let started = false;
window.addEventListener("message", async event => {
  const message = event.data;
  if (started || !["pdf", "error"].includes(message?.type)) return;
  started = true;
  try {
    if (message.type !== "pdf" || !(message.bytes instanceof ArrayBuffer)) throw Error();
    documentPdf = await getDocument({
      data: new Uint8Array(message.bytes), isEvalSupported: false, enableXfa: false,
      maxImageSize: 16777216, useWasm: false, isOffscreenCanvasSupported: false,
      cMapUrl: asset("cmaps/"), standardFontDataUrl: asset("standard_fonts/"),
      iccUrl: asset("iccs/"), wasmUrl: asset("wasm/"),
    }).promise;
    await render();
  } catch { status.textContent = "Could not open this PDF. It may be damaged, protected, or over 32 MiB."; }
});
vscode.postMessage({ type: "ready" });
