import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const root = new URL("../dist/", import.meta.url).pathname;
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, req.url === "/" ? "index.html" : req.url.split("?")[0]));
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": mime[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;
const executablePath = process.env.CHROMIUM_PATH || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(base);
  await page.waitForSelector(".game-card");
  const cards = await page.locator(".game-card").count();
  await page.screenshot({ path: "/tmp/brain-home.png", fullPage: false });
  console.log("home cards", cards);

  // Play a choice game to completion.
  await page.evaluate(() => window.__BRAIN_GAME__.openGame("stroop", 1, 42));
  await page.waitForSelector('[data-game-id="stroop"][data-ready="true"]');
  for (let i = 0; i < 40; i += 1) {
    if (await page.locator('[data-testid="result-panel"]').isVisible().catch(() => false)) break;
    const btn = page.locator(".game-stage button:not([disabled])").first();
    if (await btn.count()) await btn.click().catch(() => {});
    await page.waitForTimeout(450);
  }
  console.log("stroop result visible", await page.locator('[data-testid="result-panel"]').isVisible());
  console.log("stroop result", (await page.locator('[data-testid="result-panel"]').innerText()).replace(/\n/g, " | "));

  // 3D sample screenshot + canvas pixels.
  await page.evaluate(() => window.__BRAIN_GAME__.openGame("mental-rotation-3d", 2, 42));
  await page.waitForSelector('[data-game-id="mental-rotation-3d"][data-ready="true"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "/tmp/brain-3d.png" });
  console.log("3d canvases", await page.locator(".game-stage canvas").count());

  // Audio sample: start button exists.
  await page.evaluate(() => window.__BRAIN_GAME__.openGame("pitch-comparison", 2, 42));
  await page.waitForSelector('[data-game-id="pitch-comparison"][data-ready="true"]');
  console.log("audio primary", await page.locator('[data-testid="primary-action"]').first().innerText().catch(() => "none"));

  // Mobile overflow checks on home + a canvas game.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  mobile.on("pageerror", (e) => errors.push(`mobile ${e}`));
  await mobile.goto(base);
  await mobile.waitForSelector(".game-card");
  const overflowHome = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await mobile.evaluate(() => window.__BRAIN_GAME__.openGame("tangram", 2, 42));
  await mobile.waitForSelector('[data-game-id="tangram"][data-ready="true"]');
  await mobile.waitForTimeout(600);
  const overflowGame = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await mobile.screenshot({ path: "/tmp/brain-mobile.png" });
  console.log("mobile overflow home/game", overflowHome, overflowGame);
  console.log("errors", JSON.stringify(errors));
} finally {
  await browser.close();
  server.close();
}
