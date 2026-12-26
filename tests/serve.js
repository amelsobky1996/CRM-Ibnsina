// tiny static server + browser helpers shared by the tests
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), FAKE = path.join(__dirname, "fake-sb.js");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/json" };
function serve(port) {
  return http.createServer((req, res) => {
    const p = path.join(ROOT, req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0]);
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(p)] || "application/octet-stream" }); res.end(b); });
  }).listen(port);
}
// opens the app as a user against the in-memory fake backend (no network, no real data)
async function openAs(browser, { me = "u-sal", viewport = { width: 1440, height: 900 }, nav = "top", lang = "ar", port }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.addInitScript(([me, nav, lang]) => { sessionStorage.setItem("dtt.splash", "1"); localStorage.setItem("dtt.pushPrompt", "no"); localStorage.setItem("fakeMe", me); localStorage.setItem("dtt.nav", nav); localStorage.setItem("dtt.lang", lang); }, [me, nav, lang]);
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(FAKE) }));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  page.url0 = `http://localhost:${port}/`;
  return { ctx, page };
}
module.exports = { serve, openAs };
