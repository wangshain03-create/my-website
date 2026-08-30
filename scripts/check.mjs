import { readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

for (const relativePath of ["server.mjs", "public/app.js"]) {
  const result = spawnSync(process.execPath, ["--check", path.join(root, relativePath)], { encoding: "utf8" });
  if (result.status !== 0) failures.push(`${relativePath}: ${result.stderr.trim()}`);
}

const brief = JSON.parse(await readFile(path.join(root, "public/ogl-offer-brief.json"), "utf8"));
const requiredTopLevel = ["schema_version", "brand", "locale", "campaign", "product", "strategy", "selling_points", "copy", "visual_direction", "claim_guardrails"];
for (const key of requiredTopLevel) {
  if (!(key in brief)) failures.push(`offer brief is missing ${key}`);
}

if (brief.selling_points.length < 3 || brief.selling_points.length > 5) {
  failures.push("offer brief must contain three to five selling points");
}

for (const asset of brief.product.assets) {
  if (!asset.path.startsWith("/assets/") && !asset.path.startsWith("./assets/")) continue;
  try {
    const assetStat = await stat(path.join(root, "public", asset.path.replace(/^\.\//, "")));
    if (!assetStat.isFile()) failures.push(`asset is not a file: ${asset.path}`);
  } catch {
    failures.push(`asset is missing: ${asset.path}`);
  }
}

const indexHtml = await readFile(path.join(root, "public/index.html"), "utf8");
for (const requiredId of ["productForm", "productUrl", "evidence", "assetUpload", "sellingPoints", "templatePicker", "pagePreview", "exportHtmlButton"]) {
  if (!indexHtml.includes(`id="${requiredId}"`)) failures.push(`index.html is missing #${requiredId}`);
}

for (const template of ["template1", "template2", "template3", "template4", "template5"]) {
  if (!indexHtml.includes(`data-template="${template}"`)) failures.push(`index.html is missing ${template}`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Checks passed: JavaScript syntax, offer brief contract, asset paths, and required UI hooks.");
