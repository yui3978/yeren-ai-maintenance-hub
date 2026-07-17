import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const projectRoot = process.cwd();
const publicRoot = resolve(projectRoot, "public");
const outputRoot = resolve(projectRoot, "dist/client");
const rawBasePath = process.env.GITHUB_PAGES_BASE_PATH ?? "";
const basePath = rawBasePath
  ? `/${rawBasePath.replace(/^\/+|\/+$/g, "")}`
  : "";
const textExtensions = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".mjs",
  ".rsc",
  ".svg",
  ".txt",
  ".webmanifest",
  ".xml",
]);

async function walk(root) {
  const entries = await readdir(root, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else if (entry.isFile()) files.push(path);
  }

  return files;
}

function extensionOf(path) {
  const name = path.slice(path.lastIndexOf(sep) + 1);
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

if (basePath) {
  const publicPaths = (await walk(publicRoot))
    .map((path) => `/${relative(publicRoot, path).split(sep).join("/")}`)
    .sort((left, right) => right.length - left.length);

  for (const path of await walk(outputRoot)) {
    if (!textExtensions.has(extensionOf(path))) continue;

    const original = await readFile(path, "utf8");
    let prepared = original;

    for (const publicPath of publicPaths) {
      prepared = prepared.split(publicPath).join(`${basePath}${publicPath}`);
    }

    if (prepared !== original) await writeFile(path, prepared);
  }
}

await writeFile(join(outputRoot, ".nojekyll"), "");
