// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Which browser the browser checks (tests/browser.js, tests/a11y.js) run in: --browser=chromium
// (Chrome, Edge; the default), firefox, or webkit (the engine of Safari, and of every browser on
// an iPhone). Playwright's WebKit is close to Safari but isn't Safari itself.
"use strict";
const NAMES = ["chromium", "firefox", "webkit"];
const NAME = (process.argv.find((a) => a.startsWith("--browser=")) || "--browser=chromium").slice("--browser=".length);
if (!NAMES.includes(NAME)) { console.error(`--browser must be one of ${NAMES.join(", ")}, not ${JSON.stringify(NAME)}`); process.exit(2); }

let playwright;
try { playwright = require("playwright"); } catch (e) {
  console.error(`Playwright is not installed: npm install --no-save playwright axe-core && npx playwright install ${NAME}`);
  process.exit(2);
}

// CHROME: a Chromium already on this machine, if Playwright's own isn't installed
const launch = () => playwright[NAME].launch(NAME === "chromium" && process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// A phone as this browser meets one: an iPhone for WebKit, an Android phone for Chromium. Firefox
// can't pretend to be a phone in Playwright, so it gets the screen size and touch only.
const { defaultBrowserType, ...device } = playwright.devices[NAME === "webkit" ? "iPhone 13" : "Pixel 5"];
const PHONE = NAME === "firefox" ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { ...device, viewport: { width: 390, height: 844 } };

// the folder of the built site: the first argument that isn't an option
const siteDir = (fallback) => process.argv.slice(2).find((a) => !a.startsWith("--")) || fallback;

module.exports = { NAME, launch, PHONE, siteDir };
