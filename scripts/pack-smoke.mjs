import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const staging = mkdtempSync(join(tmpdir(), "agent-obs-pack-"));
const consumer = mkdtempSync(join(tmpdir(), "agent-obs-consumer-"));

function pack(workspace, packagePrefix) {
  execFileSync("npm", ["pack", "--workspace", workspace, "--pack-destination", staging], {
    cwd: root,
    stdio: "inherit",
  });
  const tarball = readdirSync(staging).find((name) => name.startsWith(packagePrefix) && name.endsWith(".tgz"));
  assert.ok(tarball, `packed artifact missing for ${workspace}`);
  return join(staging, tarball);
}

try {
  const coreTarball = pack("@agent-obs/core", "agent-obs-core-");
  const adapterTarball = pack("@agent-obs/adapter-spectrum-imessage", "agent-obs-adapter-spectrum-imessage-");

  for (const [tarball, expected] of [
    [coreTarball, ["package/dist/index.js", "package/dist/index.d.ts"]],
    [adapterTarball, ["package/dist/index.js", "package/dist/index.d.ts"]],
  ]) {
    const listing = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" });
    for (const path of expected) assert.match(listing, new RegExp(`^${path.replaceAll("/", "\\/")}$`, "m"));
    assert.doesNotMatch(listing, /^package\/src\//m);
  }

  execFileSync("npm", ["init", "-y"], { cwd: consumer, stdio: "ignore" });
  execFileSync(
    "npm",
    ["install", "--no-audit", "--no-fund", "--no-package-lock", "--ignore-scripts", coreTarball, adapterTarball],
    { cwd: consumer, stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      "const core = await import('@agent-obs/core'); const adapter = await import('@agent-obs/adapter-spectrum-imessage'); if (typeof core.createObservability !== 'function' || typeof adapter.createSpectrumIMessageAdapter !== 'function') process.exit(1);",
    ],
    { cwd: consumer, stdio: "inherit" },
  );
} finally {
  rmSync(staging, { recursive: true, force: true });
  rmSync(consumer, { recursive: true, force: true });
}
