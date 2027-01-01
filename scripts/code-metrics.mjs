import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TARGET_DIRS = ["src", "backend/src"];
const EXTENSIONS = new Set([".js", ".jsx", ".css"]);

function walk(dirPath, collected = []) {
  if (!fs.existsSync(dirPath)) return collected;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, collected);
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      collected.push(fullPath);
    }
  }
  return collected;
}

function analyzeFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);

  let blank = 0;
  let comments = 0;
  let inBlockComment = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      blank += 1;
      continue;
    }
    if (inBlockComment) {
      comments += 1;
      if (trimmed.includes("*/")) inBlockComment = false;
      continue;
    }
    if (trimmed.startsWith("//")) {
      comments += 1;
    } else if (trimmed.startsWith("/*")) {
      comments += 1;
      if (!trimmed.includes("*/")) inBlockComment = true;
    }
  }

  const code = Math.max(0, lines.length - blank - comments);
  const routeMatches = raw.match(/router\.(get|post|put|patch|delete)\s*\(/g) || [];
  const componentMatches = raw.match(/export\s+(default\s+)?function\s+[A-Z]\w*/g) || [];

  return {
    file: path.relative(ROOT, filePath),
    total: lines.length,
    code,
    comments,
    blank,
    routes: routeMatches.length,
    components: componentMatches.length,
  };
}

const files = TARGET_DIRS.flatMap((dir) => walk(path.join(ROOT, dir)));
const stats = files.map(analyzeFile).sort((a, b) => b.code - a.code);

const totals = stats.reduce(
  (acc, item) => ({
    total: acc.total + item.total,
    code: acc.code + item.code,
    comments: acc.comments + item.comments,
    blank: acc.blank + item.blank,
    routes: acc.routes + item.routes,
    components: acc.components + item.components,
  }),
  { total: 0, code: 0, comments: 0, blank: 0, routes: 0, components: 0 }
);

console.log("\n=== CineBook Code Metrics ===");
console.log(`Files scanned     : ${stats.length}`);
console.log(`Total lines       : ${totals.total}`);
console.log(`Code lines        : ${totals.code}`);
console.log(`Comment lines     : ${totals.comments}`);
console.log(`Blank lines       : ${totals.blank}`);
console.log(`Avg code / file   : ${stats.length ? Math.round(totals.code / stats.length) : 0}`);
console.log(`Express endpoints : ${totals.routes}`);
console.log(`React components  : ${totals.components}`);

console.log("\nTop 8 files by code lines:");
for (const item of stats.slice(0, 8)) {
  console.log(
    `  ${item.file.padEnd(36)} ${String(item.code).padStart(4)} code | ${String(item.total).padStart(4)} total`
  );
}
console.log("");
