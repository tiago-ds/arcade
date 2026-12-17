/**
 * Renders the link preview images (1200×630) from design/og.html into
 * public/og/, one per variant: arcade.png, daily-chord.png, internal-clock.png,
 * hue-know.png, blink.png, tune-in.png, frankendoodle.png, goldfish.png, snooze.png, last-slice.png.
 *
 * Needs Chrome (set CHROME if it isn't at the default path):
 *   npm install --no-save puppeteer-core && node design/render-images.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";
const VARIANTS = ["arcade", "daily-chord", "internal-clock", "hue-know", "blink", "tune-in", "frankendoodle", "goldfish", "snooze", "last-slice"];
const at = (path) => new URL(`../${path}`, import.meta.url);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
await mkdir(at("public/og/"), { recursive: true });

for (const name of VARIANTS) {
	const tab = await browser.newPage();
	await tab.setViewport({ width: 1200, height: 630 });
	await tab.goto(`${at("design/og.html").href}#${name}`, { waitUntil: "networkidle0" });
	await tab.evaluate(() => document.fonts.ready);
	await writeFile(at(`public/og/${name}.png`), await tab.screenshot());
	await tab.close();
	console.log(`public/og/${name}.png`);
}

await browser.close();
