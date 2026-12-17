// The repository is public: no API key, no project data. This test fails if a file looks like it holds one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set([".git", "node_modules", "vendor"]);

/** Every file outside vendor/ and .git, whatever its extension (a stray .env or .har must be caught too); binaries are skipped. */
function* files(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}
const textOf = (path) => {
  const buffer = readFileSync(path);
  return buffer.includes(0) ? "" : buffer.toString("utf8");
};

test("no file holds an API key", () => {
  const key = /ck_(?:prod|stg)_[A-Za-z0-9_-]{12,}/;
  const bearer = /Bearer [A-Za-z0-9_-]{16,}/;
  const found = [];
  for (const path of files(root)) {
    const text = textOf(path);
    if (key.test(text) || bearer.test(text)) found.push(relative(root, path));
  }
  assert.deepEqual(found, []);
});

test("no file holds a project UUID", () => {
  const uuid = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
  const found = [];
  for (const path of files(root)) {
    if (uuid.test(textOf(path))) found.push(relative(root, path));
  }
  assert.deepEqual(found, []);
});
