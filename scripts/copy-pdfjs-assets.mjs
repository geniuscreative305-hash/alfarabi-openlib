import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pdfjsRoot = path.join(root, "node_modules", "pdfjs-dist");
const publicDir = path.join(root, "public");

if (!fs.existsSync(pdfjsRoot)) {
  console.warn("[copy-pdfjs-assets] node_modules/pdfjs-dist tidak ditemukan, melewati salinan.");
  process.exit(0);
}

fs.mkdirSync(publicDir, { recursive: true });

const workerSrc = path.join(pdfjsRoot, "build", "pdf.worker.min.mjs");
const workerDest = path.join(publicDir, "pdf.worker.min.mjs");
if (fs.existsSync(workerSrc)) {
  fs.cpSync(workerSrc, workerDest, { force: true });
}

for (const folder of ["cmaps", "standard_fonts", "wasm"]) {
  const srcDir = path.join(pdfjsRoot, folder);
  const destDir = path.join(publicDir, folder);
  if (fs.existsSync(srcDir)) {
    fs.cpSync(srcDir, destDir, { recursive: true, force: true });
  }
}

console.log("[copy-pdfjs-assets] Tersalin: pdf.worker.min.mjs, cmaps/, standard_fonts/, wasm/");

