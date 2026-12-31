// Optional visual checks only. Use the installed Playwright browser by
// default, or CHROMIUM=/path/to/chromium. Serve exactly one local file.
const { createReadStream } = require("node:fs");
const { stat } = require("node:fs/promises");
const http = require("node:http");
const { chromium } = require("playwright");

async function openPage(file, check, { width = 960, height = 400, query = "", timeout = 90000 } = {}) {
  const size = (await stat(file)).size;
  const server = http.createServer((req, res) => {
    if (req.url.split("?")[0] !== "/") {
      res.writeHead(204);
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": size, "Cache-Control": "no-store" });
    createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => server.on("error", reject).listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || undefined,
      args: process.env.SWIFTSHADER ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [],
    });
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(timeout);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 600)); });
    await page.goto("http://127.0.0.1:" + server.address().port + "/" + query, { waitUntil: "domcontentloaded" });
    try {
      return await check(page);
    } finally {
      if (errors.length) throw Error(errors.join("\n"));
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
module.exports = { openPage };
