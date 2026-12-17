const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pdf = path.join(root, "node_modules/pdfjs-dist");
const out = path.join(root, "dist");
fs.mkdirSync(out, { recursive: true });
for (const [from, name] of [
  ["build/pdf.mjs", "pdf.mjs"], ["build/pdf.worker.mjs", "pdf.worker.mjs"],
  ["LICENSE", "PDFJS-LICENSE"], ["cmaps", "cmaps"], ["standard_fonts", "standard_fonts"],
  ["wasm", "wasm"], ["iccs", "iccs"],
]) fs.cpSync(path.join(pdf, from), path.join(out, name), { recursive: true });
for (const name of ["viewer.mjs", "viewer.css"]) fs.copyFileSync(path.join(root, "web", name), path.join(out, name));
