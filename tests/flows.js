// End-to-end flows on the fake backend: approval, recurring task, written stand-up, hand-over, search.
const { chromium } = require("playwright");
const { serve, openAs } = require("./serve");
const assert = (c, m) => { if (!c) { console.log("✗", m); process.exitCode = 1; } else console.log("✓", m); };
(async () => {
  const port = 8891, srv = serve(port), b = await chromium.launch();
  const { page: p } = await openAs(b, { port });
  await p.goto(p.url0 + "#/home"); await p.waitForTimeout(1000);
  // approval: a finished task waiting on me shows on home and can be approved
  await p.evaluate(() => { const t = __db.tasks.find((x) => x.title === "Fix payment bug"); Object.assign(t, { needs_approval: true, approval_state: "pending", status: "done", status_id: "c-done", created_by: "u-sal", updated_at: new Date().toISOString() }); __rt("tasks", "UPDATE", {}); });
  await p.waitForTimeout(1300);
  const item = await p.$('.at-item:has-text("مستنية موافقتك")');
  assert(item, "pending approval shows in «محتاج منك»");
  if (item) { await item.click(); await p.waitForTimeout(500); await p.click("#ap-yes"); await p.waitForTimeout(700); }
  assert(await p.evaluate(() => __db.tasks.find((x) => x.title === "Fix payment bug").approval_state) === "approved", "approve works");
  // recurring: a weekly task makes a rule
  await p.click("#hdr-new"); await p.waitForTimeout(400);
  await p.fill("#nt input[name=title]", "Weekly report"); await p.selectOption("select[name=repeat]", "weekly"); await p.selectOption("select[name=rep_day]", "4");
  await p.click("#nt button[type=submit]"); await p.waitForTimeout(1000);
  const rec = await p.evaluate(() => __db.task_recurrences.map((r) => [r.freq, r.weekday]));
  assert(rec.length === 1 && rec[0][0] === "weekly" && rec[0][1] === 4, "recurring rule saved (weekly, Thursday)");
  // stand-up
  await p.goto(p.url0 + "#/standup"); await p.waitForTimeout(800);
  await p.fill("#su-form [name=today]", "Checkout API"); await p.click("#su-form button[type=submit]"); await p.waitForTimeout(700);
  assert(await p.evaluate(() => __db.standups.length) === 1, "stand-up saved");
  // hand-over before stopping an account
  await p.goto(p.url0 + "#/users"); await p.waitForTimeout(800);
  await p.click('[data-edit="u-omar"]'); await p.waitForTimeout(300); await p.click("#uf-active"); await p.waitForTimeout(700);
  assert(await p.$("#xf-go"), "hand-over screen shows before stopping an account");
  await p.keyboard.press("Escape");
  // search
  await p.goto(p.url0 + "#/home"); await p.waitForTimeout(600);
  await p.keyboard.press("Control+k"); await p.waitForTimeout(200); await p.keyboard.type("#101"); await p.waitForTimeout(200);
  assert((await p.$$(".cmdk-it")).length > 0, "search finds a task by number");
  assert(!p.errors.length, "no page errors" + (p.errors.length ? ": " + p.errors.join(" | ") : ""));
  await b.close(); srv.close();
})();
