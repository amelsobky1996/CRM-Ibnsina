// Opens every page as an admin, a manager and an employee, on desktop (menu on top and on the side) and on a phone,
// in Arabic and English. Fails if any page throws or renders nothing.
const { chromium } = require("playwright");
const { serve, openAs } = require("./serve");
const PAGES = ["home", "tasks", "timeline", "standup", "chat", "oneonone", "attendance", "teams", "org", "users", "okrs", "milestones", "projects", "performance", "insights", "weekly", "reports", "team", "review", "settings"];
(async () => {
  const port = 8890, srv = serve(port), b = await chromium.launch();
  let fails = 0;
  const runs = [
    { me: "u-admin" }, { me: "u-sal" }, { me: "u-karim" },
    { me: "u-sal", nav: "side" }, { me: "u-sal", lang: "en" },
    { me: "u-omar", viewport: { width: 390, height: 844 } },
  ];
  for (const r of runs) {
    const { ctx, page } = await openAs(b, { ...r, port });
    for (const pg of PAGES) {
      await page.goto(page.url0 + "#/" + pg); await page.waitForTimeout(700);
      const ok = await page.$eval("#view", (v) => v.textContent.trim().length > 0).catch(() => false);
      if (!ok) { fails++; console.log("EMPTY", JSON.stringify(r), pg); }
    }
    if (page.errors.length) { fails += page.errors.length; console.log("ERRORS", JSON.stringify(r), page.errors.slice(0, 5)); }
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails ? `✗ ${fails} problem(s)` : "✓ smoke: every page renders for every role");
  process.exit(fails ? 1 : 0);
})();
