// Minimal in-memory stand-in for supabase-js, for UI tests only.
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
const now = () => new Date().toISOString();
const day = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const ME = localStorage.getItem("fakeMe") || "u-sal";
const P = (id, full_name, job_title, manager_id = null, extra = {}) => ({ id, username: id, full_name, job_title, avatar_url: null, manager_id, is_admin: false, active: true, created_at: now(), gender: "female", pref_lang: null, pref_theme: null, ...extra });
const db = {
  profiles: [
    P("u-admin", "Admin", "Admin", null, { is_admin: true, gender: "male" }),
    P("u-sal", "Salsabil Ahmed", "Product Owner", "u-admin"),
    P("u-omar", "Omar Hassan", "Backend Lead", "u-sal", { gender: "male" }),
    P("u-mona", "Mona Khaled", "UI Designer", "u-sal"),
    P("u-karim", "Karim Adel", "QA Engineer", "u-admin", { gender: "male" }),
    P("u-youssef", "Youssef Ali", "Junior Backend", "u-omar", { gender: "male" }),
  ],
  projects: [{ id: "p1", name: "Pharmacy App", description: "", status: "active", created_by: "u-admin", lead_id: "u-sal", position: 0, color: "#0B6FC4", created_at: now() }],
  task_statuses: [],
  tasks: [], task_assignees: [], task_subtasks: [], task_links: [], task_comments: [], task_files: [], task_activity: [],
  task_delete_requests: [], notifications: [], messages: [], chat_groups: [], chat_group_members: [], group_messages: [],
  work_settings: [{ id: 1, weekend: [5, 6] }], holidays: [], standups: [], task_recurrences: [], onboarding_items: [{ id: 'ob1', title: 'ادخل على الحسابات', days: 0, position: 1 }, { id: 'ob2', title: 'أول اجتماع فردي', days: 5, position: 2 }], attendance: [], attendance_sessions: [], attendance_takers: [], points_awards: [], weekly_updates: [], report_periods: [], standup_settings: [],
};
[["جديدة", "#64748B", "todo"], ["قيد التنفيذ", "#0B6FC4", "in_progress"], ["مراجعة", "#7A4FD0", "review"], ["مكتملة", "#17996A", "done"], ["متوقفة", "#D13B47", "blocked"]]
  .forEach(([name, color, kind], i) => db.task_statuses.push({ id: "c-" + kind, project_id: "p1", name, color, kind, position: i, created_at: now() }));
let tno = 100;
const T = (title, status, assignees, extra = {}) => {
  const t = { id: "t" + (++tno), task_no: tno, title, description: null, status, priority: "medium", progress: 0, deadline: null, start_date: day(-2), created_by: "u-sal", created_at: now(), updated_at: now(), completed_at: null, project_id: "p1", status_id: null, mentions: [], archived_at: null, archived_by: null, archive_kind: null, ...extra };
  if (t.project_id && status !== "backlog") t.status_id = "c-" + status;
  db.tasks.push(t); assignees.forEach((u) => db.task_assignees.push({ task_id: t.id, user_id: u, assigned_by: "u-sal", assigned_at: now() }));
};
T("Design the new checkout screen", "in_progress", ["u-sal", "u-mona"], { deadline: day(3), progress: 60 });
T("Integrate shipping API", "todo", ["u-omar"], { deadline: day(-2) });
T("Review MVP requirements", "review", ["u-sal"], { progress: 90 });
T("Prepare content plan", "done", ["u-sal"], { progress: 100, completed_at: now() });
T("Dark mode for the pharmacy app", "backlog", [], { created_by: "u-karim" });
T("Loyalty points idea", "backlog", [], { priority: "low" });
T("Export orders to Excel", "backlog", [], { project_id: null });
T("Fix payment bug", "review", ["u-omar"], { progress: 95 });
T("Pharmacy onboarding flow", "blocked", ["u-sal"], {});

db.okrs = [{ id: "o1", title: "Grow pharmacy app usage", description: "Get more pharmacies ordering through the app this quarter.", kr_label: "Active pharmacies", kr_unit: "pharmacies", kr_target: 500, kr_current: 210, start_date: day(-30), end_date: day(60), created_by: "u-admin", created_at: now(), updated_at: now() }];
db.okr_members = [{ okr_id: "o1", user_id: "u-sal" }, { okr_id: "o1", user_id: "u-omar" }];
db.milestones = [
  { id: "m1", title: "Launch new checkout", description: "Faster checkout for pharmacies", due_date: day(10), okr_id: "o1", weight: 60, created_by: "u-admin", created_at: now(), updated_at: now() },
  { id: "m2", title: "Onboarding campaign", description: null, due_date: day(-3), okr_id: "o1", weight: 40, created_by: "u-admin", created_at: now(), updated_at: now() },
  { id: "m3", title: "Clean up design system", description: "Personal milestone", due_date: null, okr_id: null, weight: 0, created_by: "u-sal", created_at: now(), updated_at: now() },
];
db.milestone_members = [{ milestone_id: "m1", user_id: "u-sal" }, { milestone_id: "m1", user_id: "u-omar" }, { milestone_id: "m2", user_id: "u-sal" }, { milestone_id: "m3", user_id: "u-sal" }];
db.deliverables = [{ id: "d1", okr_id: "o1", title: "New checkout", weight: 70, position: 0, created_by: "u-admin", created_at: now() }, { id: "d2", okr_id: "o1", title: "Pharmacy onboarding", weight: 30, position: 1, created_by: "u-admin", created_at: now() }];
db.milestones[0].deliverable_id = "d1"; db.milestones[0].weight = 100; db.milestones[1].deliverable_id = "d2"; db.milestones[1].weight = 100;
(() => { const d = new Date(), q = Math.floor(d.getMonth() / 3), y = d.getFullYear(), p = (n) => String(n).padStart(2, "0"); db.okrs[0].start_date = `${y}-${p(q * 3 + 1)}-01`; db.okrs[0].end_date = `${y}-${p(q * 3 + 3)}-${p(new Date(y, q * 3 + 3, 0).getDate())}`; db.okrs[0].kr_label = ""; db.okrs[0].kr_target = 0; db.okrs[0].project_id = "p1"; })();
db.tasks[0].milestone_id = "m1";
db.teams = [{ id: "tm1", name: "Product", color: "#0B6FC4", manager_id: "u-sal", standup_days: [0, 1, 2, 3, 4], created_at: now() }, { id: "tm2", name: "QA", color: "#17996A", manager_id: "u-karim", standup_days: [0, 2], created_at: now() }, { id: "tm3", name: "Design", color: "#7A4FD0", manager_id: "u-mona", parent_id: "tm1", standup_days: [0, 1], created_at: now() }];
db.profiles.forEach((p) => { p.team_id = ({ "u-sal": "tm1", "u-omar": "tm1", "u-mona": "tm3", "u-karim": "tm2", "u-youssef": "tm1" })[p.id] || null; });
db.task_assignees.forEach((a) => { a.state = "accepted"; });
T("Regression pass on checkout", "todo", [], { created_by: "u-sal" });
{ const t = db.tasks[db.tasks.length - 1]; db.task_assignees.push({ task_id: t.id, user_id: "u-karim", state: "pending", assigned_by: "u-sal", assigned_at: now() });
  db.task_handoffs = [{ id: "h1", task_id: t.id, title: t.title, assignee_id: "u-karim", from_user: "u-sal", from_team: "tm1", to_team: "tm2", status: "pending", created_at: now() },
    { id: "h2", task_id: db.tasks[1].id, title: "Load test the API", assignee_id: "u-karim", from_user: "u-omar", from_team: "tm1", to_team: "tm2", status: "rejected", assignee_reason: "No capacity this sprint", manager_reason: "QA is fully booked until January", decided_by: "u-karim", created_at: now(), decided_at: now() }]; }
db.tasks[2].archived_at = now(); db.tasks[2].archive_kind = "deleted"; db.tasks[2].archived_by = "u-sal"; db.tasks[2].cancel_reason = "Duplicate of #1";
db.oo_series = []; db.oo_meetings = []; db.oo_agenda = []; db.oo_actions = []; db.oo_private_notes = []; db.oo_templates = []; db.tasks[1].milestone_id = "m1"; db.tasks[2].milestone_id = "m2"; db.tasks[3].milestone_id = "m1";
const channels = [];
window.__db = db;
window.__rt = (table, eventType, row) => channels.forEach((c) => c.handlers.filter((h) => !h.table || h.table === table).forEach((h) => h.cb({ eventType, new: row, old: row })));

function embed(table, row, sel) {
  const out = { ...row };
  const re = /([a-z_]+)\(([^)]*)\)/g; let m;
  while ((m = re.exec(sel || ""))) {
    const child = m[1], fk = table.replace(/s$/, "") + "_id";
    out[child] = (db[child] || []).filter((r) => r[fk] === row.id).map((r) => ({ ...r }));
  }
  return out;
}
function trigTasks(t, old) {
  if (t.status_id && (!old || t.status_id !== old.status_id)) { const c = db.task_statuses.find((x) => x.id === t.status_id); if (c) t.status = c.kind; }
  else if (t.status === "backlog") t.status_id = null;
  else if (t.project_id) { const c = db.task_statuses.find((x) => x.project_id === t.project_id && x.kind === t.status); t.status_id = c ? c.id : null; }
  if (t.status === "done") { t.progress = 100; t.completed_at = t.completed_at || now(); } else t.completed_at = null;
  if (t.status === "done" && (!old || old.status !== "done") && t.needs_approval) t.approval_state = t.created_by === ME ? "approved" : "pending";
  else if (old && old.status === "done" && t.status !== "done" && t.approval_state === old.approval_state) t.approval_state = null;
  if (old && t.status === "backlog" && old.status !== "backlog") db.task_assignees = db.task_assignees.filter((a) => a.task_id !== t.id);
  t.updated_at = now();
}
class Q {
  constructor(table) { this.t = table; this.f = []; this.op = "select"; this.sel = "*"; this._single = false; this._maybe = false; this._order = null; this._limit = null; this.opts = {}; }
  select(sel = "*", opts = {}) { if (this.op === "select") this.sel = sel; this.retSel = sel; this.opts = opts; return this; }
  insert(rows) { this.op = "insert"; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
  upsert(rows, o = {}) { const keys = (o.onConflict || "id").split(","); const list = Array.isArray(rows) ? rows : [rows]; const tab = db[this.t] || (db[this.t] = []);
    list.forEach((r) => { const i = tab.findIndex((x) => keys.every((k) => x[k] === r[k])); if (i >= 0) tab.splice(i, 1); }); return this.insert(list.map((r) => ({ updated_at: now(), ...r }))); }
  update(p) { this.op = "update"; this.patch = p; return this; }
  delete() { this.op = "delete"; return this; }
  eq(k, v) { this.f.push((r) => r[k] === v); return this; }
  neq(k, v) { this.f.push((r) => r[k] !== v); return this; }
  in(k, v) { this.f.push((r) => v.includes(r[k])); return this; }
  is(k, v) { this.f.push((r) => (r[k] ?? null) === v); return this; }
  gt(k, v) { this.f.push((r) => r[k] > v); return this; } gte(k, v) { this.f.push((r) => r[k] >= v); return this; }
  lt(k, v) { this.f.push((r) => r[k] < v); return this; } lte(k, v) { this.f.push((r) => r[k] <= v); return this; }
  not() { return this; } or() { return this; } ilike() { return this; } contains() { return this; } filter() { return this; } match(o) { Object.entries(o).forEach(([k, v]) => this.eq(k, v)); return this; }
  order(k, o = {}) { this._order = [k, o.ascending !== false]; return this; }
  limit(n) { this._limit = n; return this; } range(a, b) { this._limit = b - a + 1; return this; }
  single() { this._single = true; return this; } maybeSingle() { this._maybe = true; return this; }
  run() {
    const tab = db[this.t] || (db[this.t] = []);
    const hit = (r) => this.f.every((f) => f(r));
    let rows;
    if (this.op === "insert") {
      rows = this.rows.map((r) => {
        const x = { id: uid(), created_at: now(), ...r };
        if (this.t === "oo_meetings") { x.status ||= "scheduled"; x.answers ||= {}; x.updated_at = now(); }
        if (this.t === "oo_series") { x.active ??= true; x.duration ||= 30; }
        if (this.t === "oo_agenda" || this.t === "oo_actions") x.done ??= false;
        if (this.t === "milestones" && x.deliverable_id) x.okr_id = (db.deliverables.find((d) => d.id === x.deliverable_id) || {}).okr_id || null;
        if (this.t === "tasks") { x.task_no = ++tno; Object.assign(x, { progress: 0, mentions: [], archived_at: null, ...x }); trigTasks(x); }
        if (this.t === "task_assignees") {
          const t = db.tasks.find((k) => k.id === x.task_id);
          if (t && t.status === "backlog") return { __err: { message: "backlog_unassigned", hint: "مهام الباك لوج مش بتتسند لحد. انقلها لـ «جديدة» الأول." } };
          x.assigned_at = now();
        }
        return x;
      });
      const bad = rows.find((r) => r.__err); if (bad) return { data: null, error: bad.__err };
      tab.push(...rows);
    } else if (this.op === "update") {
      rows = tab.filter(hit);
      rows.forEach((r) => { const old = { ...r }; Object.assign(r, this.patch); if (this.t === "tasks") trigTasks(r, old);
        if (this.t === "oo_meetings") { r.updated_at = now(); if (r.status === "done" && old.status !== "done") r.completed_at = now(); }
        if (this.t === "milestones") { if (r.deliverable_id) r.okr_id = (db.deliverables.find((d) => d.id === r.deliverable_id) || {}).okr_id || null; else if (old.deliverable_id) r.okr_id = null; } });
    } else if (this.op === "delete") {
      rows = tab.filter(hit); db[this.t] = tab.filter((r) => !hit(r));
      if (this.t === "deliverables") db.milestones.forEach((m) => { if (rows.some((d) => d.id === m.deliverable_id)) { m.deliverable_id = null; m.okr_id = null; } });
    } else {
      rows = tab.filter(hit).map((r) => embed(this.t, r, this.sel));
      if (this._order) { const [k, asc] = this._order; rows.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)); }
      if (this._limit != null) rows = rows.slice(0, this._limit);
    }
    rows = (rows || []).map((r) => ({ ...r }));
    const count = rows.length;
    if (this.opts.head) return { data: null, count, error: null };
    if (this._single) return rows.length ? { data: rows[0], error: null } : { data: null, error: { message: "no rows" } };
    if (this._maybe) return { data: rows[0] || null, error: null };
    return { data: rows, count, error: null };
  }
  then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
}
const rpcs = {
  set_team_members({ p_team, p_users }) { db.profiles.forEach((p) => { if (p.team_id === p_team && !p_users.includes(p.id)) p.team_id = null; if (p_users.includes(p.id)) p.team_id = p_team; }); return { data: null }; },
  respond_handoff({ p_id, p_accept, p_reason }) { const h = db.task_handoffs.find((x) => x.id === p_id); const a = db.task_assignees.find((x) => x.task_id === h.task_id && x.user_id === h.assignee_id);
    if (p_accept) { h.status = "accepted"; a.state = "accepted"; return { data: "accepted" }; } h.status = "escalated"; h.assignee_reason = p_reason; a.state = "escalated"; return { data: "escalated" }; },
  decide_handoff({ p_id, p_accept, p_user, p_reason }) { const h = db.task_handoffs.find((x) => x.id === p_id); db.task_assignees = db.task_assignees.filter((x) => !(x.task_id === h.task_id && x.user_id === h.assignee_id));
    if (p_accept) { db.task_assignees.push({ task_id: h.task_id, user_id: p_user, state: "accepted" }); h.status = "accepted"; h.final_user = p_user; return { data: "accepted" }; } h.status = "rejected"; h.manager_reason = p_reason; return { data: "rejected" }; },
  save_team_attendance({ p_day, p_team, p_rows }) { db.attendance_sessions = (db.attendance_sessions || []).filter((x) => !(x.day === p_day && (x.team_id ?? null) === p_team)); db.attendance_sessions.push({ day: p_day, team_id: p_team, taken_by: "u-sal" }); db.attendance = (db.attendance || []).concat(p_rows.map((r) => ({ day: p_day, ...r }))); return { data: p_rows.length }; },
  oo_answer({ p_meeting, p_key, p_value }) { const m = db.oo_meetings.find((x) => x.id === p_meeting); if (!m) return { error: { message: "nf" } }; m.answers = { ...(m.answers || {}), [p_key]: p_value }; if (["mood", "workload", "clarity", "rating"].includes(p_key)) m[p_key] = p_value; return { data: null }; },
  oo_kudos() { return { data: null }; },
  oo_overview() { return { data: db.oo_meetings.map(({ id, manager_id, employee_id, scheduled_at, status, completed_at }) => ({ id, manager_id, employee_id, scheduled_at, status, completed_at })) }; },
  team_points() {
    const w = { high: 15, medium: 10, low: 6 }, td = new Date().toISOString().slice(0, 10);
    return { data: db.profiles.filter((p) => p.active).map((p) => {
      const ts = db.task_assignees.filter((a) => a.user_id === p.id).map((a) => db.tasks.find((t) => t.id === a.task_id)).filter(Boolean);
      const done = ts.filter((t) => t.status === "done"), dd = (t) => (t.completed_at || "").slice(0, 10);
      const on = done.filter((t) => t.deadline && dd(t) <= t.deadline), late = done.filter((t) => t.deadline && dd(t) > t.deadline), nd = done.filter((t) => !t.deadline);
      const over = ts.filter((t) => t.status !== "done" && t.status !== "backlog" && t.deadline && t.deadline < td).length;
      const pts = on.reduce((a, t) => a + (w[t.priority] || 10), 0) + [...late, ...nd].reduce((a, t) => a + Math.ceil((w[t.priority] || 10) / 2), 0);
      return { user_id: p.id, points: Math.max(0, pts - 2 * over), on_time: on.length, late: late.length, no_deadline: nd.length, overdue: over, done_total: done.length };
    }) };
  },
  task_rollups() {
    const out = [], live = db.tasks.filter((t) => !t.archived_at);
    const pct = (t) => t.status === "done" ? 100 : t.status === "backlog" ? 0 : (t.progress || 0);
    for (const [kind, key] of [["project", "project_id"], ["milestone", "milestone_id"]]) {
      const g = {}; live.filter((t) => t[key]).forEach((t) => (g[t[key]] ||= []).push(t));
      Object.entries(g).forEach(([ref, ts]) => out.push({ kind, ref, total: ts.length, done: ts.filter((t) => t.status === "done").length, overdue: 0,
        progress: Math.round(ts.reduce((a, t) => a + pct(t), 0) / ts.length), people: kind === "project" ? [...new Set(db.task_assignees.filter((a) => ts.some((t) => t.id === a.task_id)).map((a) => a.user_id))] : [] }));
    }
    return { data: out };
  },
  set_okr_current({ p_okr, p_value }) { const o = db.okrs.find((x) => x.id === p_okr); if (o) o.kr_current = p_value; return { data: null }; },
  set_okr_plan({ p_okr, p_deliverables, p_milestones }) {
    db.deliverables.filter((d) => d.okr_id === p_okr).forEach((d) => { if (p_deliverables[d.id] != null) d.weight = p_deliverables[d.id]; });
    db.milestones.filter((m) => m.okr_id === p_okr).forEach((m) => { if (p_milestones[m.id] != null) m.weight = p_milestones[m.id]; });
    const ds = db.deliverables.filter((d) => d.okr_id === p_okr), sum = (l) => Math.round(l.reduce((a, x) => a + Number(x.weight || 0), 0) * 100) / 100;
    if (ds.length && sum(ds) !== 100) return { data: null, error: { message: "weights_not_100", hint: "مجموع أوزان المُخرجات لازم يبقى 100%." } };
    return { data: null };
  },
  set_okr_weights({ p_okr, p_weights }) {
    const ms = db.milestones.filter((m) => m.okr_id === p_okr);
    const tot = ms.reduce((a, m) => a + Number(p_weights[m.id] || 0), 0);
    if (ms.length && tot !== 100) return { error: { message: "weights_not_100", hint: "مجموع أوزان الـ Milestones لازم يبقى 100%." } };
    ms.forEach((m) => m.weight = Number(p_weights[m.id] || 0)); return { data: null };
  },
  plan_backlog_task({ p_task, p_assignees, p_status, p_status_id }) {
    const t = db.tasks.find((x) => x.id === p_task);
    if (!t || t.status !== "backlog") return { error: { message: "not_in_backlog", hint: "المهمة دي مش في الباك لوج." } };
    if (!p_assignees?.length) return { error: { message: "pick_assignee", hint: "اختار موظف واحد على الأقل." } };
    const old = { ...t };
    if (p_status_id) t.status_id = p_status_id; else t.status = p_status || "todo";
    trigTasks(t, old);
    p_assignees.forEach((u) => db.task_assignees.push({ task_id: t.id, user_id: u, assigned_by: ME, assigned_at: now() }));
    return { data: null };
  },
  workload() { const td = new Date().toISOString().slice(0, 10); return { data: db.profiles.filter((p) => p.active).map((p) => { const ts = db.task_assignees.filter((a) => a.user_id === p.id && (!a.state || a.state === "accepted")).map((a) => db.tasks.find((t) => t.id === a.task_id)).filter((t) => t && !t.archived_at && !["done", "backlog"].includes(t.status));
    return { user_id: p.id, open_count: ts.length, overdue: ts.filter((t) => t.deadline && t.deadline < td).length, due_week: 0 }; }) }; },
  decide_approval({ p_task, p_ok, p_note }) { const t = db.tasks.find((x) => x.id === p_task); if (!t || t.approval_state !== "pending") return { error: { message: "not_pending", hint: "المهمة دي مش مستنية موافقة." } };
    if (p_ok) t.approval_state = "approved"; else { const old = { ...t }; t.status = "in_progress"; t.status_id = null; t.approval_state = "returned"; t.approval_note = p_note; trigTasks(t, old); t.approval_state = "returned"; } return { data: null }; },
  work_summary({ p_user }) { return { data: { tasks: db.task_assignees.filter((a) => a.user_id === p_user && db.tasks.find((t) => t.id === a.task_id && t.status !== "done")).length, okrs: (db.okr_members || []).filter((m) => m.user_id === p_user).length, milestones: 0, reports: db.profiles.filter((p) => p.manager_id === p_user).length, projects: 0, teams: 0, series: 0, recurring: 0 } }; },
  transfer_work({ p_from, p_to }) { let n = 0; db.task_assignees.forEach((a) => { if (a.user_id === p_from && db.tasks.find((t) => t.id === a.task_id && t.status !== "done")) { a.user_id = p_to; n++; } }); const r = db.profiles.filter((p) => p.manager_id === p_from); r.forEach((p) => p.manager_id = p_to); return { data: { tasks: n, reports: r.length } }; },
  start_onboarding({ p_user }) { (db.onboarding_items || []).forEach((it) => { const t = { id: uid(), task_no: ++tno, title: it.title, status: "todo", priority: "medium", progress: 0, created_by: ME, created_at: now(), mentions: [], archived_at: null }; db.tasks.push(t); db.task_assignees.push({ task_id: t.id, user_id: p_user, state: "accepted" }); }); return { data: (db.onboarding_items || []).length }; },
  status_flow() { return { data: [{ status: "todo", tasks: 12, avg_hours: 30.5, median_hours: 20 }, { status: "in_progress", tasks: 9, avg_hours: 70, median_hours: 52 }, { status: "review", tasks: 6, avg_hours: 120, median_hours: 96 }, { status: "blocked", tasks: 2, avg_hours: 40, median_hours: 40 }, { status: "backlog", tasks: 5, avg_hours: 300, median_hours: 200 }] }; },
  cycle_times() { return { data: [{ user_id: "u-sal", done: 6, avg_days: 3.2 }, { user_id: "u-omar", done: 4, avg_days: 5.5 }, { user_id: "u-mona", done: 2, avg_days: 1.4 }] }; },
  points_between() { return { data: [{ user_id: "u-sal", points: 85, on_time: 5, late: 2, no_deadline: 1, done_total: 8 }] }; },
  calendar_token() { return { data: "abc123def456" }; },
};
export function createClient() {
  const session = { user: { id: ME, email: ME + "@x.local" }, access_token: "x" };
  return {
    auth: {
      getSession: async () => ({ data: { session: localStorage.getItem('fakeLoggedOut') ? null : session } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async (o) => { window.__signOutScope = o?.scope; if (localStorage.getItem("fakeGone")) return { error: { status: 400, message: "refresh_token_not_found" } }; return { error: null }; },
      getUser: async () => localStorage.getItem("fakeGone") ? { data: { user: null }, error: { status: 403, code: "session_not_found", message: "Session not found" } } : { data: { user: session.user }, error: null },
      refreshSession: async () => localStorage.getItem("fakeGone") ? { data: {}, error: { status: 400, message: "Invalid Refresh Token: Refresh Token Not Found" } } : { data: { session }, error: null }, signInWithPassword: async () => ({ data: { session }, error: null }), updateUser: async () => ({ error: null }),
    },
    from: (t) => new Q(t),
    rpc: async (name, args) => { const r = rpcs[name]?.(args); return r ? { data: r.data ?? null, error: r.error || null } : { data: [], error: null }; },
    channel() { const c = { handlers: [], on(_e, o, cb) { c.handlers.push({ table: o?.table, cb }); return c; }, subscribe(cb) { cb?.("SUBSCRIBED"); return c; }, unsubscribe() {}, send() {} }; channels.push(c); return c; },
    removeChannel() {}, removeAllChannels() {},
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: "/" + p } }), createSignedUrl: async () => ({ data: { signedUrl: "#" } }), createSignedUrls: async () => ({ data: [] }), remove: async () => ({}) }) },
    functions: { invoke: async () => ({ data: null, error: null }) },
  };
}
