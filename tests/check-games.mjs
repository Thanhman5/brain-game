import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const root = new URL("../dist/", import.meta.url).pathname;
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    if (path === "/" || path === ".") path = "/index.html";
    const file = join(root, path);
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not file");
    res.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/`;
const executablePath =
  process.env.CHROMIUM_PATH ??
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;

const browser = await chromium.launch({
  executablePath,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let currentErrors = [];
page.on("pageerror", (error) => currentErrors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") currentErrors.push(`console: ${message.text()}`);
});

const failures = [];
const results = [];

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForFunction(() => Boolean(window.__BRAIN_GAME__));

  const catalogCheck = await page.evaluate(async () => {
    const hooks = window.__BRAIN_GAME__;
    const factories = await hooks.loadAllFactories();
    const catalogIds = hooks.catalog.map((meta) => meta.id);
    return {
      count: hooks.catalog.length,
      factoryCount: Object.keys(factories).length,
      missing: catalogIds.filter((id) => typeof factories[id] !== "function"),
      extra: Object.keys(factories).filter((id) => !catalogIds.includes(id)),
      errors: hooks.validateCatalog(),
      catalog: hooks.catalog,
    };
  });

  console.log(
    `Catalog: ${catalogCheck.count} games, factories: ${catalogCheck.factoryCount}, missing: ${catalogCheck.missing.length}, extra: ${catalogCheck.extra.length}`,
  );
  if (catalogCheck.count !== 144 || catalogCheck.missing.length || catalogCheck.extra.length || catalogCheck.errors.length) {
    failures.push({ id: "catalog", errors: [...catalogCheck.errors, ...catalogCheck.missing, ...catalogCheck.extra] });
  }

  for (const meta of catalogCheck.catalog) {
    currentErrors = [];
    const started = Date.now();
    try {
      await page.evaluate(
        async ({ id }) => {
          await window.__BRAIN_GAME__.openGame(id, 2, 12345);
        },
        { id: meta.id },
      );
      await page.waitForSelector(`[data-game-id="${meta.id}"][data-ready="true"]`, { timeout: 10000 });
      await page.waitForTimeout(140);

      const snapshot = await page.evaluate(() => {
        const stage = document.querySelector("[data-testid='game-stage']");
        return {
          textLength: stage?.textContent?.trim().length ?? 0,
          interactive: stage?.querySelectorAll("button, input, canvas, select, textarea").length ?? 0,
          children: stage?.childElementCount ?? 0,
        };
      });
      if (snapshot.children === 0 || snapshot.interactive === 0) {
        throw new Error(`Stage rỗng hoặc không có tương tác: ${JSON.stringify(snapshot)}`);
      }

      // Fill a text input when present so submit-style games can advance.
      const textInput = page.locator("[data-testid='game-stage'] input[type='text']").first();
      if ((await textInput.count()) > 0 && (await textInput.isVisible())) {
        await textInput.fill("1");
      }

      const primary = page.locator("[data-testid='game-stage'] [data-testid='primary-action']").first();
      if ((await primary.count()) > 0 && (await primary.isVisible()) && (await primary.isEnabled())) {
        await primary.click({ timeout: 3000 });
      } else {
        const firstButton = page.locator("[data-testid='game-stage'] button:not([disabled])").first();
        if ((await firstButton.count()) > 0 && (await firstButton.isVisible())) {
          await firstButton.click({ timeout: 3000 });
        } else {
          const canvas = page.locator("[data-testid='game-stage'] canvas").first();
          if ((await canvas.count()) > 0) {
            const box = await canvas.boundingBox();
            if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          }
        }
      }
      await page.waitForTimeout(320);

      await page.evaluate(() => window.__BRAIN_GAME__.goHome());
      await page.waitForSelector(".game-grid", { timeout: 5000 });
      await page.waitForTimeout(30);

      if (currentErrors.length > 0) throw new Error(currentErrors.join(" | "));
      results.push({ number: meta.number, id: meta.id, ok: true, ms: Date.now() - started, ...snapshot });
      console.log(`PASS #${meta.number} ${meta.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ number: meta.number, id: meta.id, errors: [message, ...currentErrors] });
      results.push({ number: meta.number, id: meta.id, ok: false, ms: Date.now() - started });
      console.log(`FAIL #${meta.number} ${meta.id}: ${message}`);
      try {
        await page.evaluate(() => window.__BRAIN_GAME__?.goHome());
        await page.waitForTimeout(80);
      } catch {
        await page.goto(baseUrl, { waitUntil: "networkidle" });
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}

const passed = results.filter((result) => result.ok).length;
console.log(`\nResult: ${passed}/${results.length} games passed mount + primary interaction + dispose.`);
if (failures.length > 0) {
  console.log(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
