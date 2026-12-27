import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL_DOMAIN, VAPID_PUBLIC } from "./config.js";
import { tx, LANG, THEME, LOCALE, startTranslator, applyPrefs, setLang, setTheme } from "./i18n.js";

/* =====================================================================
   Helpers
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const MAX_FILE_MB = 50;
const STATUS = { backlog: "باك لوج", todo: "جديدة", in_progress: "قيد التنفيذ", review: "مراجعة", blocked: "متوقفة", done: "مكتملة" };
const PRIORITY = { high: "عالية", medium: "متوسطة", low: "منخفضة" };
const GENDER = { male: "ذكر", female: "أنثى" };
const genderPill = (g) => g ? `<span class="g-pill g-${g}">${g === "female" ? "♀" : "♂"} ${GENDER[g]}</span>` : `<span class="meta" style="margin:0">—</span>`;
const PROJECT_COLORS = ["#0B6FC4", "#4A5DA8", "#7A4FD0", "#C2408A", "#D6603A", "#C99100", "#17996A", "#1590A8"];

const ICONS = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  dots: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  chev: '<path d="M15 6l-6 6 6 6"/>',
  tasks: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  team: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  org: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2h12v2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.6"/><path d="M20 4v4.6h-4.6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  minimize: '<path fill="currentColor" stroke="none" d="M10.804,12.398c-.007,0-.014-.002-.021-.003-.644-.095-3.979-.462-7.259,1.539-.384,.234-.564,.697-.44,1.13,.022,.076,.462,1.578,1.452,2.915l-3.235,3.171c-.394,.387-.409,1.029-.014,1.415,.508,.497,1.169,.285,1.415,.014l3.253-3.188c1.445,1.051,3.04,1.47,3.273,1.466,.34-.005,.665-.174,.85-.473,2.142-3.453,1.589-7.01,1.564-7.16-.07-.428-.408-.761-.836-.827Z"/><path fill="currentColor" stroke="none" d="M13.196,11.602c.007,0,.014,.002,.021,.003,.644,.095,3.979,.462,7.259-1.539,.384-.234,.564-.697,.44-1.13-.022-.076-.462-1.578-1.452-2.915l3.235-3.171c.394-.387,.409-1.029,.014-1.415-.508-.497-1.169-.285-1.415-.014l-3.253,3.188c-1.445-1.051-3.04-1.47-3.273-1.466-.34,.005-.665,.174-.85,.473-2.142,3.453-1.589,7.01-1.564,7.16,.07,.428,.408,.761,.836,.827Z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  play: '<path fill="currentColor" stroke="none" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  sort: '<path d="M7 4v16M4 7l3-3 3 3M14 6h7M14 12h5M14 18h3"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  clip: '<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  inbox: '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A4.7 4.7 0 0 0 21 9.7C21 5.9 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="14.5" cy="7" r="1.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  checklist: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/><path d="M11 6h9M11 12h9M11 18h9"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
  rows: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  report: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 17v-3M12 17v-6M16 17v-2"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  meet: '<path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M2.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5M13.5 14.3c.8-.2 1.6-.3 2.5-.3 2.7 0 4.9 2 5.5 5"/>',
  chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  zoomIn: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5M8 11h6M11 8v6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5M8 11h6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  collapse: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
};
const icon = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

const fmtDate = (d) => d ? new Date(d.length === 10 ? d + "T00:00:00" : d)
  .toLocaleDateString(LOCALE(), { day: "numeric", month: "short", year: "numeric" }) : "";
const fmtDateTime = (d) => d ? new Date(d).toLocaleString(LOCALE(),
  { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysUntil = (dateStr) => Math.round((new Date(dateStr + "T00:00:00") - today()) / 86400000);
const fmtSize = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(0) + " KB" : (b / 1048576).toFixed(1) + " MB";
// working days (DB v40): weekly days off + official holidays don't count as late days
const isWorkday = (iso) => { const wc = state.workCal; const dow = new Date(iso + "T12:00:00").getDay(); return !(wc?.weekend || [5, 6]).includes(dow) && !wc?.holidays?.has(iso); };
function lateDays(due, day) {
  if (!due || !day || day <= due) return 0;
  let n = 0, d = new Date(due + "T12:00:00");
  for (let i = 0; i < 400; i++) { d.setDate(d.getDate() + 1); const iso = d.toISOString().slice(0, 10); if (iso > day) break; if (isWorkday(iso)) n++; }
  return n;
}
const isOverdue = (t) => t.status !== "done" && t.status !== "backlog" && t.deadline && daysUntil(t.deadline) < 0 && lateDays(t.deadline, cairoToday()) > 0;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function toast(msg, bad = false) {
  const el = document.createElement("div");
  el.innerHTML = `<svg viewBox="0 0 24 24">${bad ? ICONS.alert : ICONS.check}</svg><span></span>`;
  el.querySelector("span").textContent = msg;
  if (bad) el.className = "bad";
  $("#toast").append(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 220); }, 3200);
}

function countUp(root) {
  $$("[data-count]", root).forEach((el) => {
    const target = Number(el.dataset.count);
    if (reduceMotion || target === 0) { el.textContent = target; return; }
    const start = performance.now(), dur = 700;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function placeTabPill(root) {
  const tabs = $(".tabs", root);
  if (!tabs) return;
  const on = $("button.on", tabs), pill = $(".pill-bg", tabs);
  if (!on || !pill) return;
  pill.style.left = on.offsetLeft + "px";
  pill.style.width = on.offsetWidth + "px";
}

const AV_COLORS = ["#0B6FC4", "#4A5DA8", "#167F8C", "#7A4FB5", "#B5562F", "#2E7D4F", "#A63D6B", "#5B6B82"];
// Default illustrated avatars, used until the person uploads a photo.
const DEFAULT_AVATAR = {
  male: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" fill="#DCEBFA"/>
    <path d="M8 66c2-14 12-21 24-21s22 7 24 21z" fill="#2F6FB5"/>
    <path d="M27 38h10v9a5 5 0 0 1-10 0z" fill="#E6B48F"/>
    <circle cx="32" cy="28" r="12" fill="#F1C7A3"/>
    <path d="M20 28c-1-10 5-16 12.5-16S45 17 44 27c-3-5-8-7-12-7s-9 2-12 8z" fill="#3A2A22"/>
    <path d="M26 45l6 6 6-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" opacity=".85"/>
  </svg>`,
  female: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" fill="#FBE3EF"/>
    <path d="M18 33c-1-14 5-21 14-21s15 7 14 21c0 8 2 13 5 17H13c3-4 5-9 5-17z" fill="#4A2C24"/>
    <path d="M8 66c2-14 12-21 24-21s22 7 24 21z" fill="#C2408A"/>
    <path d="M27 38h10v9a5 5 0 0 1-10 0z" fill="#E6B48F"/>
    <circle cx="32" cy="28" r="11.5" fill="#F3CDAE"/>
    <path d="M20.5 29c0-9 5-14.5 11.5-14.5S43.5 20 43.5 29c-5-1-9.5-4-11.5-8-2 4-6.5 7-11.5 8z" fill="#4A2C24"/>
    <circle cx="32" cy="49" r="1.8" fill="#fff" opacity=".85"/>
  </svg>`,
};

function avatar(p, cls = "") {
  if (!p) return `<span class="av ${cls}">?</span>`;
  // data-pid powers the hover card; no title= so the browser tooltip doesn't fight it
  const id = `data-pid="${esc(p.id)}"`;
  if (p.avatar_url) return `<img class="av ${cls}" ${id} src="${esc(p.avatar_url)}" alt="${esc(p.full_name)}" loading="lazy">`;
  if (DEFAULT_AVATAR[p.gender]) return `<span class="av av-default ${cls}" ${id} role="img" aria-label="${esc(p.full_name)}">${DEFAULT_AVATAR[p.gender]}</span>`;
  const initials = p.full_name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  let h = 0; for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="av ${cls}" ${id} role="img" aria-label="${esc(p.full_name)}" style="background:${AV_COLORS[h % AV_COLORS.length]}">${esc(initials)}</span>`;
}

/* =====================================================================
   State
   ===================================================================== */
const configured = !SUPABASE_URL.startsWith("YOUR_");
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const state = {
  me: null,
  profiles: [],
  byId: new Map(),
  children: new Map(),
  tasks: [],
  projects: [],
  projById: new Map(),
  view: { tab: null, status: "all", q: "", user: null, project: "" },
  teamDirectOnly: false,
  notifs: [],
  msgs: [],
  wu: { week: null, project: null, tab: null, rows: null, loadedWeek: null, drafts: {}, fileProjects: null },
  groups: [],
  gmsgs: [],
  statuses: [],
  att: { takers: new Set(), days: [], points: new Map(), sessions: [], rows: [], awards: [], loaded: false, tab: null, day: null, draft: null, draftDay: null },
  chatDrafts: {},
  chatQ: "",
  scores: {},
  homePeriod: 30,
  reportWeek: 0,
  showArchived: false,
  animate: true,
};

const profile = (id) => state.byId.get(id);
const project = (id) => id ? state.projById.get(id) : null;

function descendants(id) {
  const out = [], stack = [...(state.children.get(id) || [])];
  while (stack.length) {
    const p = stack.shift();
    out.push(p);
    stack.push(...(state.children.get(p.id) || []));
  }
  return out;
}
function isAncestor(mgr, emp) {
  let cur = profile(emp), guard = 0;
  while (cur && cur.manager_id && guard++ < 50) {
    if (cur.manager_id === mgr) return true;
    cur = profile(cur.manager_id);
  }
  return false;
}
// teams (DB v36): every person in at most one team, each team has a manager
const teamById = (id) => (state.teams || []).find((t) => t.id === id);
const teamOf = (uid) => teamById(profile(uid)?.team_id);
const myTeam = () => teamOf(state.me.id);
// a team can sit under another (DB v37): its chain upwards, and every team below it
function teamChain(tid) { const out = []; let t = teamById(tid); while (t && out.length < 20 && !out.includes(t)) { out.push(t); t = teamById(t.parent_id); } return out; }
const subTeams = (tid) => (state.teams || []).filter((t) => t.parent_id === tid);
function teamDescendants(tid) { const out = []; const walk = (id, d) => { if (d > 20) return; subTeams(id).forEach((t) => { if (!out.includes(t)) { out.push(t); walk(t.id, d + 1); } }); }; walk(tid, 0); return out; }
// the manager of a person's team, or of any team above it
const leadsTeamOf = (uid) => !!state.me && teamChain(profile(uid)?.team_id).some((t) => t.manager_id === state.me.id);
const ledTeams = () => { const top = (state.teams || []).filter((t) => t.manager_id === state.me.id); return [...new Set([...top, ...top.flatMap((t) => teamDescendants(t.id))])]; };
const teamMembers = (tid) => state.profiles.filter((p) => p.active && p.team_id === tid);
const teamChip = (t) => t ? `<span class="team-chip" style="--tc:${esc(t.color || "#0B6FC4")}">${esc(t.name)}</span>` : "";
const isManager = () => state.me.is_admin || (state.children.get(state.me.id) || []).length > 0 || ledTeams().length > 0;
const manageable = () => state.me.is_admin ? state.profiles : descendants(state.me.id);

function canManageTask(t) {
  const me = state.me.id;
  return state.me.is_admin || t.created_by === me ||
    (t.created_by && isAncestor(me, t.created_by)) ||
    t.assignees.some((u) => isAncestor(me, u)) ||
    (t.created_by && leadsTeamOf(t.created_by)) || t.assignees.some((u) => leadsTeamOf(u));
}
// backlog tasks belong to nobody yet: their creator, managers and admins can groom and assign them
const canWorkOn = (t) => canManageTask(t) || t.assignees.includes(state.me.id);
// whose tasks can the current user open: themselves, everyone under them, everyone for admins
const canViewTasksOf = (uid) => !!state.me && (state.me.is_admin || uid === state.me.id || descendants(state.me.id).some((p) => p.id === uid) || leadsTeamOf(uid));
// must mirror the "tasks delete" RLS policy
// cancelling (DB v36 — nobody deletes): creator, their managers, the creator's / assignees' team managers, admins
const canDeleteTask = (t) => state.me.is_admin || t.created_by === state.me.id || (t.created_by && isAncestor(state.me.id, t.created_by))
  || (t.created_by && leadsTeamOf(t.created_by)) || t.assignees.some((u) => leadsTeamOf(u));
const canPurgeTask = () => !!state.me?.is_admin;
const canEditProject = (p) => state.me.is_admin || p.created_by === state.me.id || p.lead_id === state.me.id ||
  (p.created_by && isAncestor(state.me.id, p.created_by));
// must mirror the "projects delete" RLS policy
const canDeleteProject = (p) => state.me.is_admin || p.created_by === state.me.id || (p.created_by && isAncestor(state.me.id, p.created_by));

/* =====================================================================
   Data
   ===================================================================== */
async function loadProfiles() {
  const { data, error } = await sb.from("profiles").select("*").order("full_name");
  if (error) throw error;
  state.profiles = data;
  state.byId = new Map(data.map((p) => [p.id, p]));
  state.children = new Map();
  for (const p of data) {
    if (!p.manager_id) continue;
    if (!state.children.has(p.manager_id)) state.children.set(p.manager_id, []);
    state.children.get(p.manager_id).push(p);
  }
  if (state.me) state.me = profile(state.me.id) || state.me;
}

async function loadTasks() {
  const { data, error } = await sb.from("tasks")
    .select("*, task_assignees(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  // a cross-team request (DB v36) isn't an assignment until it's accepted
  const all = data.map((t) => ({ ...t, assignees: (t.task_assignees || []).filter((a) => !a.state || a.state === "accepted").map((a) => a.user_id),
    requests: (t.task_assignees || []).filter((a) => a.state && a.state !== "accepted").map((a) => ({ user_id: a.user_id, state: a.state })), mentions: t.mentions || [] }));
  // archived / deleted tasks (DB v22) live in their own list and stay out of every other view
  state.archiveReady = data.length ? "archived_at" in data[0] : state.archiveReady ?? false;
  state.tasks = all.filter((t) => !t.archived_at);
  state.archived = all.filter((t) => t.archived_at).sort((a, b) => b.archived_at.localeCompare(a.archived_at));
  await Promise.all([loadDelReqs(), loadHandoffs()]);
  // tasks.mentions ships with DB migration v20; until then the description doesn't take @mentions
  if (data.length) state.descMentions = "mentions" in data[0];
  else if (state.descMentions == null) state.descMentions = !(await sb.from("tasks").select("mentions").limit(1)).error;
  await loadLinks();
}
async function loadTeams() {
  const { data, error } = await sb.from("teams").select("*").order("name");
  state.teamsReady = !error;
  state.teams = error ? [] : data || [];
}
async function loadHandoffs() {
  const { data, error } = await sb.from("task_handoffs").select("*").order("created_at", { ascending: false }).limit(500);
  state.handoffs = error ? [] : data || [];
}
// requests waiting on me: to accept (I'm asked) or to decide (my team's manager)
const handoffsForMe = () => (state.handoffs || []).filter((h) => (h.status === "pending" && h.assignee_id === state.me.id)
  || (h.status === "escalated" && (state.me.is_admin && !teamById(h.to_team)?.manager_id || teamById(h.to_team)?.manager_id === state.me.id)));
async function loadDelReqs() {
  const { data, error } = await sb.from("task_delete_requests").select("*").eq("status", "pending");
  state.delReqs = error ? [] : data || [];
  if (!error) state.archiveReady = true;
}
// the archive lists only tasks I'm part of (admins: all); everyone can still open any task read-only
const myArchived = () => (state.archived || []).filter((t) => state.me.is_admin || canWorkOn(t) || (t.mentions || []).includes(state.me.id));
const delReqOf = (t) => (state.delReqs || []).find((r) => r.task_id === t.id);
const findTask = (id) => state.tasks.find((x) => x.id === id) || (state.archived || []).find((x) => x.id === id);
// people @mentioned in a task description (matched on "@Full Name")
function mentionIdsIn(text) {
  if (!text || !text.includes("@")) return [];
  return state.profiles.filter((p) => p.full_name && text.includes("@" + p.full_name)).map((p) => p.id);
}
const isMentioned = (t, uid = state.me.id) => (t.mentions || []).includes(uid) && !t.assignees.includes(uid);

async function loadStatuses() {
  const { data, error } = await sb.from("task_statuses").select("*").order("position");
  if (error) throw error;
  state.statuses = data || [];
}
// board columns of a project, in order
const projCols = (pid) => state.statuses.filter((c) => c.project_id === pid).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
const colById = (id) => state.statuses.find((c) => c.id === id);
// the column a task sits in (falls back to the first column of its kind)
function taskCol(t) {
  if (!t.project_id) return null;
  const c = colById(t.status_id);
  if (c && c.project_id === t.project_id) return c;
  const cols = projCols(t.project_id);
  return cols.find((x) => x.kind === t.status) || null;
}
const statusPill = (t) => {
  if (t.approval_state === "pending" && t.status === "done") return `<span class="pill appr-pill">${icon("eye", "sm")}${tx("مستنية موافقة")}</span>`;
  const c = taskCol(t);
  return c ? `<span class="pill s-col" style="--sc:${esc(c.color)}">${esc(c.name)}</span>` : `<span class="pill s-${t.status}">${STATUS[t.status]}</span>`;
};

async function loadProjects() {
  // the admin's order (projects.position) is the order everywhere
  const { data, error } = await sb.from("projects").select("*").order("position", { ascending: true }).order("created_at", { ascending: false });
  if (error) throw error;
  state.projects = data;
  state.projById = new Map(data.map((p) => [p.id, p]));
}

// sign out of THIS device only, and always land on the login screen even if the server
// says the session is already gone (it was ended from another device)
async function logout(message = "") {
  try { await dropPushForLogout(); } catch { /* ignore */ }
  try { await Promise.race([sb.auth.signOut({ scope: "local" }), new Promise((r) => setTimeout(r, 4000))]); } catch { /* ignore */ }
  try { Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
  renderLogin(message);
}
const SESSION_GONE = "انتهت الجلسة على الجهاز ده. سجّل دخول تاني.";
const sessionGone = (e) => e && (e.status === 401 || e.status === 403 || /session.?not.?found|refresh.?token|jwt|invalid claim/i.test(`${e.code || ""} ${e.message || ""}`));
// the server can end a session (logout elsewhere, password change): detect it instead of failing silently
async function checkSession() {
  if (!state.me) return true;
  const { error } = await sb.auth.getUser();
  if (error && sessionGone(error)) {
    const { error: rErr } = await sb.auth.refreshSession();
    if (!rErr) return true;
    await logout(SESSION_GONE);
    return false;
  }
  return true;
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkSession().catch(() => {}); });

async function adminCall(body, retried = false) {
  const { data, error } = await sb.functions.invoke("admin-users", { body });
  if (error && error.context?.status === 401 && !retried) {
    // the token belongs to a session the server already ended: refresh once, else sign in again
    const { error: rErr } = await sb.auth.refreshSession();
    if (!rErr) return adminCall(body, true);
    await logout(SESSION_GONE);
    throw new Error(tx(SESSION_GONE));
  }
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = j.error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
}

async function resizeImage(file, size = 320) {
  const img = await createImageBitmap(file);
  const s = Math.min(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
  return new Promise((res) => c.toBlob(res, "image/jpeg", 0.86));
}

// Crop dialog for profile photos: drag to move, zoom (slider / wheel / pinch), rotate. Resolves a square JPEG Blob or null.
function cropImage(file) {
  return new Promise(async (resolve) => {
    let img;
    try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { try { img = await createImageBitmap(file); } catch { toast(tx("الصورة دي مش مدعومة، جرّب صورة JPG أو PNG"), true); return resolve(null); } }
    const root = document.createElement("div");
    root.className = "overlay confirm-layer";
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", tx("ظبط الصورة"));
    root.innerHTML = `<div class="modal confirm crop-modal">
        <h2>${tx("ظبط الصورة")}</h2>
        <p class="crop-hint">${tx("اسحب الصورة عشان تحركها، وكبّر أو صغّر لحد ما وشك يبقى في نص الدايرة")}</p>
        <div class="crop-stage" tabindex="0" aria-label="${tx("اسحب الصورة عشان تحركها")}"><canvas></canvas><div class="crop-ring" aria-hidden="true"></div></div>
        <div class="crop-tools">
          <button type="button" class="icon-btn" data-z="-" aria-label="${tx("تصغير")}">${icon("minus", "sm")}</button>
          <input type="range" min="1" max="4" step="0.01" value="1" aria-label="${tx("تكبير")}">
          <button type="button" class="icon-btn" data-z="+" aria-label="${tx("تكبير")}">${icon("plus", "sm")}</button>
          <button type="button" class="icon-btn" data-rot aria-label="${tx("لف الصورة")}" title="${tx("لف الصورة")}">${icon("rotate", "sm")}</button>
        </div>
        <div class="modal-foot"><button type="button" class="btn ghost" data-no>${tx("إلغاء")}</button><button type="button" class="btn primary" data-yes>${icon("check", "sm")}<span>${tx("حفظ الصورة")}</span></button></div>
      </div>`;
    document.body.append(root);
    const stage = $(".crop-stage", root), cv = $("canvas", stage), ctx = cv.getContext("2d"), zr = $("input[type=range]", root);
    let V = 0, dpr = 1, z = 1, rot = 0, ox = 0, oy = 0;
    const dims = () => (rot % 180 ? [img.height, img.width] : [img.width, img.height]);
    const base = () => { const [w, h] = dims(); return V / Math.min(w, h); };
    const clamp = () => {
      const [w, h] = dims(), k = base() * z;
      const mx = Math.max(0, (w * k - V) / 2), my = Math.max(0, (h * k - V) / 2);
      ox = Math.min(mx, Math.max(-mx, ox)); oy = Math.min(my, Math.max(-my, oy));
    };
    const paint = (c, size, scale) => {
      c.save(); c.fillStyle = "#fff"; c.fillRect(0, 0, size, size);
      c.translate(size / 2 + ox * scale, size / 2 + oy * scale); c.rotate(rot * Math.PI / 180);
      const k = base() * z * scale; c.scale(k, k);
      c.imageSmoothingQuality = "high";
      c.drawImage(img, -img.width / 2, -img.height / 2); c.restore();
    };
    const draw = () => { clamp(); paint(ctx, cv.width, dpr); };
    const fit = () => {
      V = stage.clientWidth; dpr = Math.min(3, devicePixelRatio || 1);
      cv.width = cv.height = Math.round(V * dpr); draw();
    };
    const setZoom = (nz, cx = 0, cy = 0) => {
      nz = Math.min(4, Math.max(1, nz));
      // keep the point under the cursor / fingers still
      ox = cx - (cx - ox) * nz / z; oy = cy - (cy - oy) * nz / z;
      z = nz; zr.value = z; draw();
    };
    requestAnimationFrame(fit);
    const onResize = () => fit(); addEventListener("resize", onResize);
    const pts = new Map(); let pinch = null;
    const local = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - V / 2, e.clientY - r.top - V / 2]; };
    stage.addEventListener("pointerdown", (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); stage.classList.add("grab"); });
    stage.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { ox += e.clientX - prev[0]; oy += e.clientY - prev[1]; draw(); return; }
      const [a, b] = [...pts.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = stage.getBoundingClientRect(), cx = (a[0] + b[0]) / 2 - r.left - V / 2, cy = (a[1] + b[1]) / 2 - r.top - V / 2;
      if (pinch) setZoom(pinch.z * dist / pinch.d, cx, cy); else pinch = { d: dist, z };
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) stage.classList.remove("grab"); };
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
    stage.addEventListener("wheel", (e) => { e.preventDefault(); const [cx, cy] = local(e); setZoom(z * Math.exp(-e.deltaY * 0.0015), cx, cy); }, { passive: false });
    stage.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 30 : 8, m = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (m) { e.preventDefault(); ox += m[0]; oy += m[1]; draw(); }
      else if (e.key === "+" || e.key === "=") setZoom(z + 0.1); else if (e.key === "-") setZoom(z - 0.1);
    });
    zr.oninput = () => setZoom(Number(zr.value));
    $$("[data-z]", root).forEach((b) => b.onclick = () => setZoom(z + (b.dataset.z === "+" ? 0.25 : -0.25)));
    $("[data-rot]", root).onclick = () => { rot = (rot + 90) % 360; [ox, oy] = [-oy, ox]; draw(); };
    const done = (v) => {
      removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true);
      root.classList.add("closing"); setTimeout(() => root.remove(), reduceMotion ? 0 : 180);
      img.close?.(); resolve(v);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); done(null); } else if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); $("[data-yes]", root).click(); } };
    document.addEventListener("keydown", onKey, true);
    root.addEventListener("mousedown", (e) => { if (e.target === root) done(null); });
    $("[data-no]", root).onclick = () => done(null);
    $("[data-yes]", root).onclick = () => {
      const OUT = 480, oc = document.createElement("canvas"); oc.width = oc.height = OUT;
      paint(oc.getContext("2d"), OUT, OUT / V);
      oc.toBlob((b) => done(b), "image/jpeg", 0.9);
    };
    setTimeout(() => stage.focus(), 80);
  });
}
// pick a photo, then crop it; calls back with the cropped Blob
const pickPhoto = (cb) => pickFile("image/*", async (file) => { const b = await cropImage(file); if (b) cb(b); });

async function uploadAvatar(userId, file) {
  const blob = await resizeImage(file);
  const path = `${userId}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = sb.storage.from("avatars").getPublicUrl(path);
  const { error: e2 } = await sb.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", userId);
  if (e2) throw e2;
}

const friendly = (e) => {
  const m = e?.message || String(e);
  if (/row-level security/i.test(m)) return "مش مسموح لك تعمل الخطوة دي";
  if (/exceeded the maximum allowed size|Payload too large/i.test(m)) return tx("الملف أكبر من {mb} ميجا", { mb: MAX_FILE_MB });
  return m;
};

/* =====================================================================
   Boot / Auth
   ===================================================================== */
// Splash: ~4s of animation then ~2s holding the final frame (6s from page load (or until the app is ready, whichever is later)
const SPLASH_MS = reduceMotion ? 2500 : 6000;
let splashReady = false;
function dismissSplash() {
  const el = document.getElementById("splash");
  if (!el || el.classList.contains("sp-out")) return;
  const wait = Math.max(0, SPLASH_MS - performance.now());
  setTimeout(() => { el.classList.add("sp-out"); setTimeout(() => el.remove(), 600); }, wait);
}
function splashDone() { if (!splashReady) { splashReady = true; dismissSplash(); } }

async function init() {
  applyPrefs();
  startTranslator();
  setTimeout(splashDone, 12000); // safety net if the network is slow
  if (!configured) return renderSetup();
  const { data: { session } } = await sb.auth.getSession();
  sb.auth.onAuthStateChange((evt) => { if (evt === "SIGNED_OUT") renderLogin(); });
  if (!session) return renderLogin();
  await boot(session.user.id);
}

async function boot(userId) {
  try {
    state.me = { id: userId };
    await loadProfiles();
    state.me = profile(userId);
    if (!state.me) throw new Error("لا يوجد ملف موظف مرتبط بهذا الحساب");
    if (!state.me.active) return logout("الحساب ده موقوف. كلّم مديرك.");
    syncPrefsFromProfile();
    await Promise.all([loadTasks(), loadProjects(), loadStatuses(), loadNotifs(), loadMessages(), loadAttMeta(), loadGroups().catch((e) => console.error(e)), loadPlans().catch((e) => console.error(e)), loadOO().catch((e) => console.error(e)), loadTeams(), loadV38().catch((e) => console.error(e)), loadWorkCal().catch(() => {})]);
    renderShell();
    subscribe();
    syncPush();
    checkSession().catch(() => {});
  } catch (e) {
    console.error(e);
    renderLogin(friendly(e));
  }
}

let channel, reloadTimer;
// Realtime is split into independent channels so one failing feed can never silence the others
// (e.g. chat). Every channel reconnects by itself, and the app catches up whenever it comes back
// to the foreground or the network returns.
let chans = [], rtRetry = {}, rtWanted = false;
function rtChannel(name, bind) {
  const make = () => {
    const ch = sb.channel(`${name}-${state.me.id}-${Date.now()}`);
    bind(ch);
    ch._dttName = name;
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") { rtRetry[name] = 0; return; }
      if (!rtWanted || !["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) return;
      if (status === "CLOSED" && !chans.includes(ch)) return; // we closed it on purpose
      const n = (rtRetry[name] = (rtRetry[name] || 0) + 1);
      setTimeout(() => {
        if (!rtWanted || !chans.includes(ch)) return;
        chans = chans.filter((c) => c !== ch);
        sb.removeChannel(ch);
        chans.push(make());
      }, Math.min(30000, 1000 * 2 ** Math.min(n, 5)));
    });
    return ch;
  };
  chans.push(make());
}
function unsubscribeAll() {
  rtWanted = false;
  const old = chans; chans = [];
  old.forEach((c) => sb.removeChannel(c));
  channel = null;
}
// re-sync after the app was in the background / offline (sockets often die there on phones)
async function catchUp() {
  if (!state.me) return;
  const dead = chans.filter((c) => c.state !== "joined");
  if (dead.length) {
    chans = chans.filter((c) => c.state === "joined");
    dead.forEach((c) => sb.removeChannel(c));
    const names = new Set(dead.map((c) => c._dttName));
    RT_FEEDS.filter(([n]) => names.has(n)).forEach(([n, bind]) => rtChannel(n, bind));
  }
  try {
    coreReload();
    await Promise.all([loadMessages(), loadNotifs(), loadGroups().catch((e) => console.error(e))]);
    renderBell(); renderChatBadges();
    const r = currentRoute();
    if (r.page === "chat") {
      fillConvs(r.params.get("with"), r.params.get("group"));
      if (r.params.get("with")) { fillThread(r.params.get("with")); markThreadRead(r.params.get("with")); }
      if (r.params.get("group") && groupById(r.params.get("group"))) { fillGroupThread(r.params.get("group")); markGroupRead(r.params.get("group")); }
    }
  } catch (e) { console.error(e); }
}
let RT_FEEDS = [];
document.addEventListener("visibilitychange", () => { if (!document.hidden) catchUp(); });
addEventListener("online", () => catchUp());
addEventListener("focus", () => { if (chans.some((c) => c.state !== "joined")) catchUp(); });
// Reload tasks/projects/people and repaint. Never dropped: with a form or task drawer open the
// data still refreshes, and the page repaints as soon as that window closes.
let coreRepaintPending = false;
const coreDataSig = () => JSON.stringify([
  state.tasks.map((t) => [t.id, t.updated_at, t.approval_state, t.assignees.join(","), (state.links || []).length]),
  (state.archived || []).map((t) => [t.id, t.updated_at]),
  (state.delReqs || []).map((r) => r.id),
  state.projects.map((p) => [p.id, p.updated_at || p.name, p.status, p.lead_id, p.position]),
  state.statuses.map((c) => [c.id, c.name, c.color, c.position]),
  state.profiles.map((p) => [p.id, p.updated_at || p.full_name, p.avatar_url]),
  (state.okrs || []).map((o) => [o.id, o.updated_at, o.members.join(",")]),
  (state.milestones || []).map((m) => [m.id, m.updated_at, m.members.join(",")]),
  (state.deliverables || []).map((d) => [d.id, d.updated_at, d.weight]),
  ooSig(),
  (state.teams || []).map((t) => [t.id, t.name, t.color, t.manager_id, (t.standup_days || []).join(",")]),
  (state.handoffs || []).map((h) => [h.id, h.status]),
  state.tasks.map((t) => (t.requests || []).map((r) => r.user_id + r.state).join(",")),
]);
function coreReload(force = false) {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    if (!state.me) return;
    const before = coreDataSig();
    try { await Promise.all([loadProfiles(), loadTasks(), loadProjects(), loadStatuses(), loadPlans().catch(() => {}), loadOO().catch(() => {}), loadTeams(), V38() ? loadRecurrences().catch(() => {}) : null]); }
    catch (e) { console.error(e); return; }
    tasksSig = null;
    if (coreDataSig() === before && !force) return; // nothing changed: don't disturb the page
    if (currentRoute().page === "chat") { renderNav(); return; }
    if ($("#modal-root").innerHTML) { coreRepaintPending = true; renderNav(); return; }
    state.animate = false; route();
  }, 400);
}
function flushCoreRepaint() {
  if (!coreRepaintPending || $("#modal-root").innerHTML || !state.me) return;
  coreRepaintPending = false;
  if (currentRoute().page !== "chat") { state.animate = false; route(); }
}
// Safety net for missed realtime events (phone asleep, flaky network, RLS-filtered inserts):
// a tiny "what changed" probe on the tasks I can see; reload only when it differs.
let tasksSig = null;
async function probeTasks() {
  if (!state.me || document.hidden) return;
  const { data, count, error } = await sb.from("tasks").select("id, updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1);
  if (error) return;
  const { count: ac } = await sb.from("task_assignees").select("task_id", { count: "exact", head: true });
  const sig = `${count}|${data?.[0]?.updated_at || ""}|${ac ?? ""}`;
  if (tasksSig !== null && sig !== tasksSig) coreReload();
  tasksSig = sig;
}
setInterval(probeTasks, 20000);

// safety net: if the chat feed is down, poll for new messages
setInterval(() => {
  if (!state.me || document.hidden) return;
  const chat = chans.find((c) => c._dttName === "chat");
  if (!chat || chat.state !== "joined") catchUp();
}, 15000);

function subscribe() {
  unsubscribeAll();
  rtWanted = true;
  const reload = () => coreReload();
  const attRefresh = async () => {
    try {
      await loadAttMeta();
      if (state.att.loaded) await loadAttData();
      const pg = currentRoute().page;
      if ((pg === "home" || (pg === "attendance" && state.att.tab !== "take")) && !$("#modal-root").innerHTML) { state.animate = false; route(); }
    } catch (e) { console.error(e); }
  };
  const attReload = () => debounced(attRefresh, 600);
  const me = state.me.id;
  RT_FEEDS = [
    ["chat", (ch) => {
      for (const col of ["recipient_id", "sender_id"])
        ch.on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `${col}=eq.${me}` }, (pl) => onMessageRealtime(pl.eventType, pl.new));
    }],
    ["groups", (ch) => {
      for (const table of ["group_messages", "chat_group_members", "chat_groups"])
        ch.on("postgres_changes", { event: "*", schema: "public", table }, (pl) => onGroupRealtime(table, pl.eventType, pl.new, pl.old));
    }],
    ["notifs", (ch) => {
      ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me}` }, async (payload) => {
        if (["assigned", "completed", "comment", "mention", "delete_request", "delete_decision", "okr", "milestone", "one_on_one"].includes(payload.new?.type)) coreReload();
        await loadNotifs();
        renderBell(true);
        const n = payload.new && state.notifs.find((x) => x.id === payload.new.id);
        if (n) { const tmp = document.createElement("div"); tmp.innerHTML = notifText(n); toast(tmp.textContent); }
      });
      ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${me}` }, async () => { await loadNotifs(); renderBell(); });
    }],
    ["core", (ch) => {
      for (const table of ["tasks", "task_assignees", "task_links", "profiles", "projects", "task_statuses", "task_delete_requests", ...(state.plansReady ? ["milestones", "milestone_members", "okrs", "okr_members", "deliverables"] : []), ...(state.oo?.ready ? ["oo_meetings", "oo_agenda", "oo_actions", "oo_series"] : []), ...(state.teamsReady ? ["teams", "task_handoffs"] : [])])
        ch.on("postgres_changes", { event: "*", schema: "public", table }, reload);
    }],
    ...(V38() ? [["standups", (ch) => {
      ch.on("postgres_changes", { event: "*", schema: "public", table: "standups" }, () => debounced(suRealtime, 500));
    }]] : []),
    ["att", (ch) => {
      for (const table of ["attendance_sessions", "points_awards", "attendance_takers", "standup_settings"])
        ch.on("postgres_changes", { event: "*", schema: "public", table }, attReload);
    }],
    ["weekly", (ch) => {
      ch.on("postgres_changes", { event: "*", schema: "public", table: "weekly_updates" }, () => debounced(weeklyRefresh, 600));
      ch.on("postgres_changes", { event: "*", schema: "public", table: "report_periods" }, () => debounced(periodsRefresh, 400));
    }],
  ];
  RT_FEEDS.forEach(([n, bind]) => rtChannel(n, bind));
  channel = chans[0];
}

function renderSetup() {
  splashDone();
  $("#root").innerHTML = `
    <div class="setup">
      <h2>محتاج إعداد Supabase</h2>
      <p>افتح <code>js/config.js</code> وحط <code>SUPABASE_URL</code> و <code>SUPABASE_ANON_KEY</code> بتوع مشروعك، وبعدها اعمل refresh.</p>
    </div>`;
}

function renderLogin(message = "") {
  splashDone();
  unsubscribeAll();
  state.me = null;
  $("#modal-root").innerHTML = "";
  const rays = Array.from({ length: 14 }, (_, i) =>
    `<i style="transform:rotate(${i * 360 / 14}deg);animation-delay:${(i * .6).toFixed(1)}s"></i>`).join("");
  $("#root").innerHTML = `
    <div class="login">
      <section class="login-art brand-bg">
        <div class="rays" aria-hidden="true">${rays}</div>
        <img src="assets/logo-white.png" alt="Ibnsina Pharma">
        <div class="copy">
          <h1>Digital Team Tasks Tracker</h1>
          <p>المشاريع والمهام والمواعيد والملفات في مكان واحد، وكل مدير شايف أداء فريقه أول بأول.</p>
        </div>
      </section>
      <section class="login-form">
        <button type="button" class="lang-switch" id="lang-switch">${icon("globe", "sm")}<span>${LANG === "en" ? "العربية" : "English"}</span></button>
        <form id="login" novalidate>
          <h2>تسجيل الدخول</h2>
          <p class="sub">استخدم اسم المستخدم وكلمة السر اللي اداهولك مديرك.</p>
          <label class="field"><span>اسم المستخدم</span>
            <input class="input" name="username" dir="ltr" autocomplete="username" autocapitalize="none" required></label>
          <label class="field"><span>كلمة السر</span>
            <input class="input" name="password" type="password" dir="ltr" autocomplete="current-password" required></label>
          <p class="err" id="login-err">${esc(message)}</p>
          <button class="btn primary block" type="submit">دخول</button>
        </form>
      </section>
    </div>`;
  $("#lang-switch").onclick = () => { setLang(LANG === "en" ? "ar" : "en"); renderLogin(); };
  $("#login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const username = String(f.get("username")).trim().toLowerCase();
    const password = String(f.get("password"));
    const btn = e.target.querySelector("button");
    const err = $("#login-err");
    err.textContent = "";
    if (!username || !password) { err.textContent = "اكتب اسم المستخدم وكلمة السر"; return; }
    btn.disabled = true; btn.innerHTML = `<span class="spinner" style="width:18px;height:18px;border-width:2px;border-color:rgba(255,255,255,.4);border-top-color:#fff"></span>`;
    const { data, error } = await sb.auth.signInWithPassword({ email: `${username}@${EMAIL_DOMAIN}`, password });
    if (error) {
      btn.disabled = false; btn.textContent = "دخول";
      requestAnimationFrame(() => {
        err.textContent = /banned/i.test(error.message) ? "الحساب ده موقوف. كلّم مديرك." : "اسم المستخدم أو كلمة السر غير صحيحة";
      });
      return;
    }
    await boot(data.user.id);
  });
}

/* =====================================================================
   Shell + routing
   ===================================================================== */
/* ---------- Messenger-style chat heads above the floating button ---------- */
const chatHeads = []; // newest first: { key, kind, id, count, text }
let peekTimer = 0;
function chatHeadPush(kind, id, text, from, quiet = false) {
  const key = kind + ":" + id;
  let h = chatHeads.find((x) => x.key === key);
  const isNew = !h;
  if (h) { if (!quiet) { h.count++; h.text = text; } chatHeads.splice(chatHeads.indexOf(h), 1); }
  else h = { key, kind, id, count: quiet ? 0 : 1, text };
  h.from = from;
  chatHeads.unshift(h);
  while (chatHeads.length > 4) chatHeads.pop();
  if (!quiet) navigator.vibrate?.(25);
  renderChatHeads(key, isNew, quiet);
}
// chat page → back to where you were, with this conversation waiting as a bubble
function wireMinimize(pane) {
  const b = $(".thread-min", pane); if (!b) return;
  b.onclick = () => {
    const [kind, id] = b.dataset.min.split(":");
    const last = kind === "g" ? groupMsgs(id).filter((m) => !m.deleted_at).slice(-1)[0] : visibleMsgs().filter((m) => partnerOf(m) === id && !m.deleted_at).slice(-1)[0];
    const text = last ? (kind === "g" ? `${profile(last.sender_id)?.full_name?.split(" ")[0] || ""}: ` : "") + msgPreviewText(last) : "";
    const back = state.lastNonChat && !state.lastNonChat.startsWith("#/chat") ? state.lastNonChat : "#/home";
    location.hash = back;
    setTimeout(() => chatHeadPush(kind, id, text, null, true), 60);
  };
}
function chatHeadRemove(key, animate = true) {
  const i = chatHeads.findIndex((x) => x.key === key);
  if (i < 0) return;
  chatHeads.splice(i, 1);
  const el = $(`#chat-heads [data-key="${CSS.escape(key)}"]`);
  if (el && animate && !reduceMotion) { el.classList.add("leaving"); setTimeout(() => el.remove(), 260); }
  else el?.remove();
}
function chatHeadHtml(h) {
  const g = h.kind === "g" ? groupById(h.id) : null, p = h.kind === "u" ? profile(h.id) : null;
  const name = g ? g.name : p?.full_name || tx("رسالة جديدة");
  return `<div class="ch-head" data-key="${esc(h.key)}" role="button" tabindex="0" aria-label="${esc(tx("رسالة من {name}", { name }))}">
      <span class="ch-av">${g ? groupAvatar(g) : avatar(p, "lg")}</span>
      <span class="ch-badge" ${h.count > 1 ? "" : "hidden"}>${h.count > 99 ? "99+" : h.count}</span>
      <button type="button" class="ch-x" aria-label="${tx("إغلاق")}">${icon("close", "sm")}</button>
      <span class="ch-peek"><b>${esc(name)}</b><span dir="auto">${esc(h.text.length > 90 ? h.text.slice(0, 90) + "…" : h.text)}</span></span>
    </div>`;
}
function renderChatHeads(changedKey, isNew, quiet = false) {
  const box = $("#chat-heads"); if (!box) return;
  // keep existing nodes (their animations), add/update/reorder
  for (const h of chatHeads) {
    let el = $(`[data-key="${CSS.escape(h.key)}"]`, box);
    if (!el) {
      const t = document.createElement("template"); t.innerHTML = chatHeadHtml(h).trim(); el = t.content.firstChild;
      wireChatHead(el, h.key);
      if (h.key === changedKey && isNew) el.classList.add("entering");
    } else if (h.key === changedKey) {
      $(".ch-peek span", el).textContent = h.text.length > 90 ? h.text.slice(0, 90) + "…" : h.text;
      const b = $(".ch-badge", el); b.hidden = h.count < 2; b.textContent = h.count > 99 ? "99+" : h.count;
      el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
    }
    box.append(el); // order: newest last in DOM = closest to the button
  }
  $$(".ch-head", box).forEach((el) => { if (!chatHeads.some((h) => h.key === el.dataset.key)) el.remove(); });
  [...box.children].reverse().forEach((el, i) => el.style.setProperty("--i", i));
  syncHeadsActive();
  // preview bubble on the newest head for a few seconds
  $$(".ch-head.peek", box).forEach((el) => el.classList.remove("peek"));
  const el = !quiet && changedKey && $(`[data-key="${CSS.escape(changedKey)}"]`, box);
  if (el) { el.classList.add("peek"); clearTimeout(peekTimer); peekTimer = setTimeout(() => el.classList.remove("peek"), 5200); }
}
/* a small chat window that opens beside the heads (Messenger style) */
let miniKey = null;
const miniOpenWith = () => (miniKey?.startsWith("u:") ? miniKey.slice(2) : null);
const miniOpenGroup = () => (miniKey?.startsWith("g:") ? miniKey.slice(2) : null);
function syncHeadsActive() {
  $$("#chat-heads .ch-head").forEach((el) => {
    const on = el.dataset.key === miniKey;
    el.classList.toggle("active", on);
    if (on) { el.classList.remove("peek"); const b = $(".ch-badge", el); if (b) b.hidden = true; }
  });
}
function openMiniChat(key) {
  if (miniKey === key) return closeMiniChat();
  const [kind, id] = key.split(":");
  const p = kind === "u" ? profile(id) : null, g = kind === "g" ? groupById(id) : null;
  if (!p && !g) return openChatHead(key);
  let box = $("#mini-chat");
  if (!box) {
    box = document.createElement("div");
    box.id = "mini-chat"; box.className = "mini-chat"; box.setAttribute("role", "dialog");
    document.body.append(box);
  }
  box.setAttribute("aria-label", p ? p.full_name : g.name);
  box.innerHTML = `<div id="chat-pane" class="mini-pane"></div>`;
  miniKey = key;
  const h = chatHeads.find((x) => x.key === key); if (h) h.count = 0;
  box.classList.remove("closing"); void box.offsetWidth; box.classList.add("open");
  if (p) renderThread(p); else renderGroupThread(g);
  if (g && groupLeft(g)) { const n = $(".g-left-note #g-forget", box); n?.remove(); }
  const head = $(".thread-head", box);
  head.insertAdjacentHTML("beforeend", `
    <a class="icon-btn mini-full" href="${g ? `#/chat?group=${id}` : `#/chat?with=${id}`}" title="${tx("فتح في المحادثات")}" aria-label="${tx("فتح في المحادثات")}">${icon("expand", "sm")}</a>
    <button type="button" class="icon-btn mini-x" title="${tx("إغلاق")}" aria-label="${tx("إغلاق")}">${icon("close", "sm")}</button>`);
  $(".mini-x", box).onclick = closeMiniChat;
  $(".mini-full", box).onclick = () => { closeMiniChat(false); chatHeadRemove(key); };
  syncHeadsActive();
}
function closeMiniChat(animate = true) {
  const box = $("#mini-chat");
  if (!box || !miniKey) return;
  miniKey = null;
  box.classList.remove("open");
  if (animate && !reduceMotion) { box.classList.add("closing"); setTimeout(() => { if (!miniKey) { box.classList.remove("closing"); box.innerHTML = ""; } }, 240); }
  else box.innerHTML = "";
  syncHeadsActive();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && miniKey && !$("#modal-root .overlay") && !$(".img-viewer")) closeMiniChat();
});

function openChatHead(key) {
  const [kind, id] = key.split(":");
  chatHeadRemove(key);
  location.hash = kind === "g" ? `#/chat?group=${id}` : `#/chat?with=${id}`;
}
// tap opens the chat; drag it to the ✕ at the bottom to dismiss (like Messenger)
function wireChatHead(el, key) {
  $(".ch-x", el).onclick = (e) => { e.stopPropagation(); if (miniKey === key) closeMiniChat(); chatHeadRemove(key); };
  el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMiniChat(key); } };
  el.addEventListener("dragstart", (e) => e.preventDefault());
  let sx = 0, sy = 0, drag = false, down = false;
  const trash = () => $("#ch-trash");
  const overTrash = (x, y) => { const r = trash().getBoundingClientRect(); return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < 70; };
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".ch-x")) return;
    down = true; drag = false; sx = e.clientX; sy = e.clientY; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!drag && Math.hypot(dx, dy) > 8) { drag = true; el.classList.add("dragging"); el.classList.remove("peek"); document.body.classList.add("ch-dragging"); }
    if (drag) {
      el.style.translate = `${dx}px ${dy}px`;
      trash().classList.toggle("hot", overTrash(e.clientX, e.clientY));
    }
  });
  const end = (e) => {
    if (!down) return; down = false;
    document.body.classList.remove("ch-dragging");
    if (!drag) { openMiniChat(key); return; }
    el.classList.remove("dragging");
    const hit = overTrash(e.clientX, e.clientY);
    trash().classList.remove("hot");
    if (hit) { el.classList.add("trashed"); setTimeout(() => chatHeadRemove(key, false), 220); }
    else { el.classList.add("springback"); el.style.translate = ""; setTimeout(() => el.classList.remove("springback"), 450); }
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// Floating "new task" button: ripple + spin, then the new-task dialog. "N" opens it from anywhere.
function wireFab() {
  const fab = $("#fab"); if (!fab) return;
  fab.onclick = (e) => {
    const r = fab.getBoundingClientRect(), d = Math.max(r.width, r.height);
    const rip = document.createElement("span");
    rip.className = "fab-ripple";
    const x = (e.clientX || r.left + r.width / 2) - r.left - d / 2, y = (e.clientY || r.top + r.height / 2) - r.top - d / 2;
    rip.style.cssText = `width:${d}px;height:${d}px;left:${x}px;top:${y}px`;
    fab.append(rip); setTimeout(() => rip.remove(), 650);
    fab.classList.remove("pop"); void fab.offsetWidth; fab.classList.add("pop");
    setTimeout(() => openNewTask(), reduceMotion ? 0 : 160);
  };
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "n" && e.key !== "N" && e.key !== "ى") return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const t = e.target;
  if (t.closest?.("input, textarea, select, [contenteditable]") || $("#modal-root .overlay") || $(".overlay.confirm-layer")) return;
  if (!state.me || !$("#fab")) return;
  e.preventDefault(); $("#fab").click();
});

function renderShell() {
  splashDone();
  applyNavLayout(navPref());
  $("#root").innerHTML = `
    <div class="app">
      <header class="hdr" id="hdr">
        <a class="hdr-brand" href="#/home" title="${tx("الرئيسية")}" aria-label="${tx("الرئيسية")}">
          <img class="hdr-logo" src="assets/logo-white.png" alt="Ibnsina Pharma">
          <span class="hdr-product">Digital Team<br>Tasks Tracker</span>
        </a>
        <nav class="tnav" id="nav" aria-label="${tx("القائمة الرئيسية")}"></nav>
        <button type="button" class="hsearch" id="hsearch" aria-label="${tx("بحث")}">${icon("search", "sm")}<span>${tx("دوّر على أي حاجة…")}</span><kbd>Ctrl K</kbd></button>
        <div class="hdr-tools" id="side-me"></div>
      </header>
      <div class="bday" id="bday" hidden role="status"></div>
      <main class="main" id="view"></main>
      <nav class="tabbar" id="tabbar" aria-label="${tx("القائمة الرئيسية")}"></nav>
    </div>
    <div class="chat-heads" id="chat-heads" aria-live="polite"></div>
    <div class="ch-trash" id="ch-trash" aria-hidden="true">${icon("close")}</div>
    <button class="fab" id="fab" type="button" aria-label="${tx("مهمة جديدة")}" title="${tx("مهمة جديدة")} (N)">
      <span class="fab-ic">${icon("plus")}</span><span class="fab-label">${tx("مهمة جديدة")}</span><kbd class="fab-key">N</kbd>
    </button>`;
  wireFab();
  $("#hsearch").onclick = () => openSearch();
  window.onhashchange = () => { state.animate = true; route(); };
  window.onresize = () => { placeTabPill(document); sizeBoard(); sizeChat(); applyNavLayout(navPref()); };
  state.animate = true;
  route();
}

function navModel() {
  const myOpen = state.tasks.filter((t) => t.assignees.includes(state.me.id) && t.status !== "done" && t.status !== "backlog").length;
  const mgr = isManager();
  const it = (k, l, ic, n, d = "") => ({ k, l, ic, n, d });
  return [
    it("home", "الرئيسية", "home"),
    it("tasks", "المهام", "tasks", myOpen),
    it("timeline", "الجدول الزمني", "calendar"),
    { g: "team", l: "الفريق", ic: "users", items: [
      V38() && it("standup", "الاستاند أب", "mic", 0, "تحديثات الفريق اليومية"),
      it("chat", "المحادثات", "chat", "chat", "رسايل فردية وجروبات"),
      it("oneonone", "الاجتماعات الفردية", "meet", 0, "One-to-One"),
      it("attendance", "الحضور والنقاط", "trophy", 0, "الغياب ونقاط الدورة"),
      state.teamsReady && it("teams", "التيمات", "team", 0, "كل تيم بمديره وأعضائه"),
      it("org", "الهيكل التنظيمي", "org", 0, "مين تبع مين"),
      mgr && it("users", "الموظفين", "users", 0, "الحسابات والصلاحيات")].filter(Boolean) },
    { g: "plan", l: "التخطيط", ic: "target", items: [
      state.plansReady && it("okrs", "الأهداف", "target", 0, "أهداف ربع سنوية"),
      state.plansReady && it("milestones", "الأهداف المرحلية", "flag", 0, "محطات الشغل الكبيرة"),
      it("projects", "المشاريع", "projects", 0, "كل المشاريع وتقدمها")].filter(Boolean) },
    { g: "reports", l: "التقارير", ic: "chart", items: [
      it("performance", "الأداء", "chart", 0, "ترتيب النقاط"),
      V38() && it("insights", "فين الشغل بيقف", "clock", 0, "الوقت في كل حالة"),
      it("weekly", "التقرير الأسبوعي", "report", 0, "تحديثات كل مشروع"),
      mgr && it("reports", "تقرير الفريق", "download", 0, "المسلّم والمتأخر"),
      mgr && it("team", "أداء الفريق", "users", 0, "مهام كل موظف تحتك"),
      V38() && it("review", "التقييم الربع سنوي", "checklist", 0, "صفحة لكل موظف كل ربع")].filter(Boolean) },
  ];
}

function renderNav() {
  if (!$("#nav")) return;
  const r = currentRoute(), model = navModel(), side = document.body.classList.contains("nav-side");
  const badge = (n) => n === "chat" ? `<span class="count chat-count" data-chat-badge hidden></span>` : n ? `<span class="count">${n}</span>` : "";
  const link = (x, cls = "") => `<a href="#/${x.k}" class="${cls} ${r.page === x.k ? "on" : ""}" ${r.page === x.k ? 'aria-current="page"' : ""}>${icon(x.ic)}<span>${tx(x.l)}</span>${badge(x.n)}</a>`;
  $("#nav").innerHTML = model.map((x) => {
    if (!x.items) return link(x, "tn");
    if (!x.items.length) return "";
    const on = x.items.some((i) => i.k === r.page), chat = x.items.some((i) => i.n === "chat");
    if (side) return `<div class="sn-group"><h6>${tx(x.l)}</h6>${x.items.map((i) => link(i, "tn")).join("")}</div>`;
    return `<div class="tg ${on ? "on" : ""}"><button type="button" class="tn tg-btn ${on ? "on" : ""}" aria-haspopup="menu" aria-expanded="false" data-tg="${x.g}">${icon(x.ic)}<span>${tx(x.l)}</span>${chat ? `<span class="count chat-count" data-chat-badge hidden></span>` : ""}<span class="tg-cv">${icon("chev", "sm")}</span></button>
      <div class="tmenu" role="menu" hidden>${x.items.map((i) => `<a role="menuitem" href="#/${i.k}" class="${r.page === i.k ? "on" : ""}"><span class="tm-ic">${icon(i.ic)}</span><span class="tm-t"><b>${tx(i.l)}</b>${i.d ? `<small>${tx(i.d)}</small>` : ""}</span>${badge(i.n)}</a>`).join("")}</div></div>`;
  }).join("");
  $$(".tg-btn", $("#nav")).forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const menu = b.nextElementSibling, open = menu.hidden;
    closeNavMenus(); menu.hidden = !open; b.setAttribute("aria-expanded", String(open));
    if (open) $("a", menu)?.focus({ preventScroll: true });
  });
  $$(".tmenu a", $("#nav")).forEach((a) => a.onclick = () => closeNavMenus());
  // mobile tab bar: four destinations + "More" sheet for the rest
  const flat = model.flatMap((x) => x.items || [x]);
  const PRIMARY = ["home", "tasks", V38() ? "standup" : "projects", "chat"];
  const primary = PRIMARY.map((k) => flat.find((x) => x.k === k)).filter(Boolean), rest = flat.filter((x) => !PRIMARY.includes(x.k));
  const inMore = rest.some((x) => x.k === r.page) || r.page === "settings";
  $("#tabbar").innerHTML = primary.map((x) =>
    `<a href="#/${x.k}" class="tb ${r.page === x.k ? "on" : ""}" ${r.page === x.k ? 'aria-current="page"' : ""}><span class="tb-ic">${icon(x.ic)}${x.n === "chat" ? `<span class="tb-badge" data-chat-badge hidden></span>` : x.n ? `<span class="tb-badge">${x.n > 9 ? "9+" : x.n}</span>` : ""}</span><span class="tb-lbl">${tx(x.l)}</span></a>`).join("") +
    `<button class="tb ${inMore ? "on" : ""}" id="tb-more" aria-haspopup="dialog"><span class="tb-ic">${icon("grid")}</span><span class="tb-lbl">${tx("المزيد")}</span></button>`;
  $("#tb-more").onclick = () => openMoreSheet(rest);
  renderChatBadges();
  const me = state.me;
  $("#side-me").innerHTML = `
    <button type="button" class="btn hdr-new" id="hdr-new">${icon("plus", "sm")}<span>${tx("مهمة")}</span></button>
    <span id="bell-slot" class="bell-solo"></span>
    <div class="acct">
      <button class="acct-btn" id="acct-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="acct-menu" title="${esc(me.full_name)}">
        ${avatar(me)}
        <span class="who"><b>${esc(me.full_name)}</b><small>${esc(me.job_title || "")}</small></span>
        <span class="acct-chev">${icon("chev", "sm")}</span>
      </button>
      <div class="acct-menu" id="acct-menu" role="menu" hidden>
        <div class="acct-head">${avatar(me)}<div><b>${esc(me.full_name)}</b><small>${esc(me.job_title || "")}</small></div></div>
        <button role="menuitem" data-acct="settings">${icon("settings")}<span>${tx("الإعدادات")}</span></button>
        <button role="menuitem" data-acct="nav">${icon("rows")}<span>${tx("القايمة")}</span><em>${side ? tx("على الجنب") : tx("فوق")}</em><span class="acct-switch">${icon("rotate", "sm")}</span></button>
        <button role="menuitem" data-acct="photo">${icon("camera")}<span>${tx("تغيير الصورة الشخصية")}</span></button>
        <button role="menuitem" data-acct="lang">${icon("globe")}<span>${tx("اللغة")}</span><em>${LANG === "en" ? "English" : "العربية"}</em><span class="acct-switch">${LANG === "en" ? "ع" : "EN"}</span></button>
        <button role="menuitem" data-acct="pass">${icon("lock")}<span>${tx("تغيير كلمة السر")}</span></button>
        <hr>
        <button role="menuitem" data-acct="logout" class="danger">${icon("logout")}<span>${tx("تسجيل الخروج")}</span></button>
      </div>
    </div>`;
  $("#hdr-new").onclick = () => openNewTask();
  renderBell();
  renderBirthday();
  const acctBtn = $("#acct-btn"), acctMenu = $("#acct-menu");
  const closeAcct = () => { acctMenu.hidden = true; acctBtn.setAttribute("aria-expanded", "false"); };
  acctBtn.onclick = (e) => {
    e.stopPropagation();
    const open = acctMenu.hidden;
    $("#notif-panel") && toggleNotifPanel();
    closeNavMenus();
    acctMenu.hidden = !open; acctBtn.setAttribute("aria-expanded", String(open));
    if (open) $("[role=menuitem]", acctMenu)?.focus();
  };
  acctMenu.onkeydown = (e) => {
    const items = $$("[role=menuitem]", acctMenu), i = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.stopPropagation(); closeAcct(); acctBtn.focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
  };
  $$("[data-acct]", acctMenu).forEach((b) => b.onclick = async () => {
    closeAcct();
    switch (b.dataset.acct) {
      case "settings": location.hash = "#/settings"; return;
      case "nav": return setNavPref(side ? "top" : "side");
      case "photo": return changeMyPhoto();
      case "lang": setLang(LANG === "en" ? "ar" : "en"); savePrefs(); state.animate = false; return renderShell();
      case "pass": return openPasswordModal(me);
      case "logout": return logout();
    }
  });
}
function setNavPref(v) {
  localStorage.setItem("dtt.nav", v);
  if (state.me) state.me.pref_nav = v;
  if (V38()) sb.from("profiles").update({ pref_nav: v }).eq("id", state.me.id).then(() => {});
  state.animate = false; renderShell();
  toast(v === "side" ? tx("القايمة بقت على الجنب") : tx("القايمة بقت فوق"));
}
function closeNavMenus() { $$("#nav .tmenu").forEach((m) => { m.hidden = true; m.previousElementSibling?.setAttribute("aria-expanded", "false"); }); }
function changeMyPhoto() {
  const me = state.me;
  pickPhoto(async (file) => {
    try { await uploadAvatar(me.id, file); await loadProfiles(); state.animate = false; renderShell(); toast("اتغيرت الصورة"); }
    catch (e) { toast(friendly(e), true); }
  });
}
document.addEventListener("click", (e) => {
  const m = $("#acct-menu");
  if (m && !m.hidden && !e.target.closest(".acct")) { m.hidden = true; $("#acct-btn")?.setAttribute("aria-expanded", "false"); }
  if (!e.target.closest?.(".tg")) closeNavMenus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $$("#nav .tmenu:not([hidden])").length) { const b = $("#nav .tmenu:not([hidden])").previousElementSibling; closeNavMenus(); b?.focus(); }
  const menu = document.activeElement?.closest?.(".tmenu");
  if (menu && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); const items = $$("a", menu), i = items.indexOf(document.activeElement); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
});
addEventListener("scroll", () => $(".hdr")?.classList.toggle("scrolled", scrollY > 6), { passive: true });

function openMoreSheet(rest) {
  const me = state.me, r = currentRoute();
  const ov = openModal(`
    <div class="sheet-grab" aria-hidden="true"></div>
    <div class="sheet-me">
      ${avatar(me)}
      <div class="who"><b>${esc(me.full_name)}</b><small>${esc(me.job_title || "")}</small></div>
    </div>
    <div class="sheet-list">
      ${rest.map((x) => `<a href="#/${x.k}" class="sheet-item ${r.page === x.k ? "on" : ""}"><span class="si-ic">${icon(x.ic)}</span><span>${tx(x.l)}</span>${x.n === "chat" ? `<span class="tb-badge" data-chat-badge hidden></span>` : ""}${icon("chev", "sm")}</a>`).join("")}
      <a href="#/settings" class="sheet-item ${r.page === "settings" ? "on" : ""}"><span class="si-ic">${icon("settings")}</span><span>${tx("الإعدادات")}</span>${icon("chev", "sm")}</a>
    </div>
    <div class="sheet-list">
      <button class="sheet-item" data-act="search"><span class="si-ic">${icon("search")}</span><span>${tx("بحث")}</span>${icon("chev", "sm")}</button>
      <button class="sheet-item" data-act="photo"><span class="si-ic">${icon("camera")}</span><span>${tx("تغيير صورتي")}</span>${icon("chev", "sm")}</button>
      <button class="sheet-item" data-act="pass"><span class="si-ic">${icon("lock")}</span><span>${tx("تغيير كلمة السر")}</span>${icon("chev", "sm")}</button>
      <button class="sheet-item danger" data-act="out"><span class="si-ic">${icon("logout")}</span><span>${tx("تسجيل الخروج")}</span></button>
    </div>`, { label: tx("المزيد") });
  ov.classList.add("sheet");
  renderChatBadges();
  $$(".sheet-list a", ov).forEach((a) => a.addEventListener("click", () => closeModal()));
  $('[data-act="search"]', ov).onclick = () => { closeModal(); setTimeout(openSearch, 200); };
  $('[data-act="photo"]', ov).onclick = () => { closeModal(); changeMyPhoto(); };
  $('[data-act="pass"]', ov).onclick = () => { closeModal(); setTimeout(() => openPasswordModal(me), 220); };
  $('[data-act="out"]', ov).onclick = () => { closeModal(); logout(); };
}

function currentRoute() {
  const h = location.hash.replace(/^#\/?/, "");
  const [page, qs] = h.split("?");
  return { page: page || "home", params: new URLSearchParams(qs || "") };
}

function route() {
  if (!state.me || !$("#view")) return;
  const { page, params } = currentRoute();
  document.body.dataset.page = page;
  if (page !== "chat") state.lastNonChat = location.hash;
  if (page === "chat") closeMiniChat(false);
  if (page === "chat") { const w = params.get("with"), g = params.get("group"); if (w) chatHeadRemove("u:" + w); if (g) chatHeadRemove("g:" + g); }
  renderNav();
  const view = $("#view");
  if (page !== "chat") document.body.classList.remove("chat-thread");
  if (page === "settings") renderSettings();
  else if (page === "chat") renderChat();
  else if (page === "attendance") renderAttendance();
  else if (page === "weekly") renderWeekly();
  else if (page === "home") renderHome();
  else if (page === "performance") renderPerformance();
  else if (page === "oneonone") renderOneOnOne();
  else if (page === "teams") renderTeams();
  else if (page === "reports" && isManager()) renderReports();
  else if (page === "projects") renderProjects();
  else if (page === "milestones") renderMilestones();
  else if (page === "okrs") renderOkrs();
  else if (page === "team" && isManager()) renderTeam();
  else if (page === "org") renderOrg();
  else if (page === "users" && isManager()) renderUsers();
  else if (page === "timeline") renderTimeline();
  else if (page === "standup") renderStandup();
  else if (page === "insights") renderInsights();
  else if (page === "review") renderReview();
  else if (page !== "tasks") { location.replace("#/home"); return; }
  else {
    if (location.hash !== state.lastHash) {
      state.lastHash = location.hash;
      state.view.user = params.get("user") || null;
      state.view.project = params.get("project") || "";
      if (state.view.user || state.view.project) { state.view.tab = "all"; state.view.status = "all"; }
    }
    renderTasks();
    const openId = params.get("task");
    if (openId) {
      history.replaceState(null, "", "#/tasks");
      state.lastHash = "#/tasks";
      if (state.tasks.some((t) => t.id === openId)) setTimeout(() => openTask(openId), 60);
      else toast("المهمة دي مبقتش موجودة", true);
    }
  }
  if (state.animate) {
    view.classList.remove("enter"); void view.offsetWidth; view.classList.add("enter");
    countUp(view);
    window.scrollTo({ top: 0 });
  } else {
    view.classList.remove("enter");
    $$("[data-count]", view).forEach((el) => { el.textContent = el.dataset.count; });
  }
  requestAnimationFrame(() => {
    placeTabPill(view);
    $$(".ring .fg", view).forEach((c) => { c.style.strokeDashoffset = c.dataset.off; });
  });
  state.animate = false;
}

/* =====================================================================
   Tasks view
   ===================================================================== */
function tasksForTab(tab) {
  const me = state.me.id;
  const team = new Set(descendants(me).map((p) => p.id));
  switch (tab) {
    case "mine":    return state.tasks.filter((t) => t.assignees.includes(me) || (t.mentions || []).includes(me));
    case "created": return state.tasks.filter((t) => t.created_by === me);
    case "team":    return state.tasks.filter((t) => t.assignees.some((u) => team.has(u)));
    case "archived": return myArchived().filter((t) => t.archive_kind !== "deleted");
    case "cancelled": return myArchived().filter((t) => t.archive_kind === "deleted");
    default:        return state.tasks;
  }
}

function sortTasks(list) {
  return [...list].sort((a, b) => {
    const ad = a.status === "done", bd = b.status === "done";
    if (ad !== bd) return ad ? 1 : -1;
    if (ad) return (b.completed_at || "").localeCompare(a.completed_at || "");
    if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

function deadlineCell(t) {
  if (!t.deadline) return `<span class="t-deadline">${icon("calendar", "sm")}بدون موعد</span>`;
  if (t.status === "done") return `<span class="t-deadline">${icon("calendar", "sm")}${fmtDate(t.deadline)}</span>`;
  const d = daysUntil(t.deadline), late = d < 0 ? lateDays(t.deadline, cairoToday()) : 0;
  const cls = late ? "overdue" : d <= 2 ? "soon" : "";
  const label = late ? tx("متأخرة {n} يوم", { n: late }) : d < 0 ? tx("كان {d} (إجازة)", { d: fmtDate(t.deadline) }) : d === 0 ? "النهارده" : d === 1 ? "بكرة" : fmtDate(t.deadline);
  return `<span class="t-deadline ${cls}" title="${fmtDate(t.deadline)}">${icon(late ? "flame" : "calendar", "sm")}${label}</span>`;
}

const progressCell = (t) =>
  `<span class="progress t-progress"><span class="bar ${t.status === "done" ? "done" : ""}"><i style="width:${t.progress}%"></i></span><span class="num">${t.progress}%</span></span>`;

function avatarsCell(ids) {
  const ps = ids.map(profile).filter(Boolean);
  return `<span class="avatars">${ps.slice(0, 4).map((p) => avatar(p)).join("")}${ps.length > 4 ? `<span class="more">+${ps.length - 4}</span>` : ""}</span>`;
}

const projChip = (p) => p ? `<span class="proj-chip" style="--c:${esc(p.color)}"><i></i><span>${esc(p.name)}</span></span>` : "";

function projectOptions(selected, { includeArchivedId = null, emptyLabel = "بدون مشروع" } = {}) {
  const list = state.projects.filter((p) => p.status === "active" || p.id === includeArchivedId);
  return `<option value="">${emptyLabel}</option>` +
    list.map((p) => `<option value="${p.id}" ${p.id === selected ? "selected" : ""}>${esc(p.name)}${p.status === "archived" ? " " + tx("(مؤرشف)") : ""}</option>`).join("");
}

function renderTasks() {
  const v = state.view;
  const tabs = [["mine", "مسندة لي"], ["created", "أنشأتها"]];
  if (isManager()) tabs.push(["team", "مهام فريقي"]);
  tabs.push(["all", tx("كل مهام الموظفين")]);
  // admins land on everyone's tasks; everybody else on their own
  const defTab = state.me.is_admin ? "all" : "mine";
  const arch = (v.tab === "archived" || v.tab === "cancelled") && state.archiveReady;
  const cancelled = v.tab === "cancelled";
  // requests between teams (DB v36): waiting / handled, and the refused ones
  const hoMode = (v.tab === "requests" || v.tab === "rejected") && state.teamsReady;
  const hoList = hoMode ? (state.handoffs || []).filter((h) => v.tab === "rejected" ? h.status === "rejected" : h.status !== "rejected" && h.status !== "withdrawn") : [];
  if (!tabs.some(([k]) => k === v.tab) && !arch && !hoMode) v.tab = defTab;
  if (v.project && !project(v.project)) v.project = "";

  let base = tasksForTab(v.tab);
  if (v.user) base = base.filter((t) => t.assignees.includes(v.user));
  if (v.project) base = base.filter((t) => t.project_id === v.project);

  const open = base.filter((t) => t.status !== "done" && t.status !== "backlog");
  const stats = {
    open: open.length,
    overdue: base.filter(isOverdue).length,
    week: open.filter((t) => t.deadline && daysUntil(t.deadline) >= 0 && daysUntil(t.deadline) <= 7).length,
    done: base.filter((t) => t.status === "done").length,
  };

  let list = base;
  if (v.status === "overdue") list = list.filter(isOverdue);
  else if (v.status === "week") list = list.filter((t) => t.status !== "done" && t.deadline && daysUntil(t.deadline) >= 0 && daysUntil(t.deadline) <= 7);
  else if (v.status === "open") list = list.filter((t) => t.status !== "done" && t.status !== "backlog");
  else if (v.status !== "all") list = list.filter((t) => t.status === v.status);
  if (v.q) {
    const q = v.q.toLowerCase().trim(), qn = q.replace(/^#/, "");
    list = list.filter((t) => (/^\d+$/.test(qn) && String(t.task_no) === qn) || t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q));
  }
  list = sortTasks(list);
  const board = getView() === "board" && !arch && !hoMode;
  let backlog = tasksForTab("all").filter((t) => t.status === "backlog" && (!v.project || t.project_id === v.project));
  if (v.q) { const q = v.q.toLowerCase().trim(), qn = q.replace(/^#/, ""); backlog = backlog.filter((t) => (/^\d+$/.test(qn) && String(t.task_no) === qn) || t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q)); }
  const filterUser = v.user && profile(v.user);
  const filterProj = project(v.project);
  const firstName = state.me.full_name.split(" ")[0];
  const myOpen = tasksForTab("mine").filter((t) => t.status !== "done").length;

  const STAT_LABELS = { open: tx("مفتوحة"), overdue: tx("متأخرة"), week: tx("خلال 7 أيام"), done: tx("مكتملة") };
  const statCard = (key, label, ic, tone, n) =>
    `<button class="stat ${tone} ${v.status === key ? "on" : ""}" data-st="${key}" aria-pressed="${v.status === key}">
       <div class="ico">${icon(ic)}</div><b data-count="${n}">${n}</b><span>${label}</span></button>`;

  $("#view").innerHTML = `
    <div class="page-head ${board ? "ph-board" : ""}">
      <div><h1>${filterProj ? esc(filterProj.name) : "المهام"}</h1>
        <p>${filterProj ? esc(filterProj.description || "مهام المشروع") : tx("أهلاً {name}، عندك {n} مهمة مفتوحة.", { name: esc(firstName), n: myOpen })}</p>
        ${filterProj ? `<div class="proj-lead-line">${profile(filterProj.lead_id) ? `${avatar(profile(filterProj.lead_id), "sm")}<span>${tx("المسؤول: {name}", { name: esc(profile(filterProj.lead_id).full_name) })}</span>` : "<span>بدون مسؤول</span>"}</div>` : ""}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${filterProj && canEditProject(filterProj) ? `<button class="btn ghost" id="edit-cur-proj">${icon("edit")}تعديل المشروع</button>` : ""}
        ${V38() ? `<button class="btn ghost" id="rec-btn" title="${tx("المهام المتكررة")}">${icon("rotate")}<span>${tx("المتكررة")}</span>${(state.recurs || []).filter((r) => r.active).length ? `<em class="rec-n">${(state.recurs || []).filter((r) => r.active).length}</em>` : ""}</button>` : ""}
        <div class="tf">
          <button class="btn tf-btn ${v.status !== "all" || v.user || arch || hoMode ? "active" : ""} ${arch || hoMode ? "tf-arch-on" : ""}" id="tf-btn" aria-haspopup="dialog" aria-expanded="false">${icon("filter")}<span>${tx("فلتر")}</span><em>${filterUser ? esc(filterUser.full_name.split(" ")[0]) : ({ archived: tx("المهام المؤرشفة"), cancelled: tx("المهام الملغية"), requests: tx("طلبات بين التيمات"), rejected: tx("المهام المرفوضة") })[v.tab] || tabs.find(([k]) => k === v.tab)?.[1] || ""}${STAT_LABELS[v.status] ? " · " + STAT_LABELS[v.status] : ""}</em></button>
          <div class="tf-pop" id="tf-pop" role="dialog" aria-label="${tx("فلتر")}" hidden>
            <h4>${tx("المهام")}</h4>
            <div class="tf-opts">${tabs.map(([k, l]) => `<button class="tf-opt ${v.tab === k ? "on" : ""}" data-ftab="${k}"><span>${l}</span><b>${tasksForTab(k).length}</b></button>`).join("")}</div>
            ${state.archiveReady ? `<button class="tf-opt tf-arch ${v.tab === "archived" ? "on" : ""}" data-ftab="archived">${icon("archive", "sm")}<span>${tx("المهام المؤرشفة")}</span><b>${tasksForTab("archived").length}</b></button>
              <button class="tf-opt tf-arch ${cancelled ? "on" : ""}" data-ftab="cancelled">${icon("ban", "sm")}<span>${tx("المهام الملغية")}</span><b>${tasksForTab("cancelled").length}</b></button>` : ""}
            ${state.teamsReady ? `<button class="tf-opt tf-arch ${v.tab === "requests" ? "on" : ""}" data-ftab="requests">${icon("inbox", "sm")}<span>${tx("طلبات بين التيمات")}</span><b>${(state.handoffs || []).filter((h) => h.status === "pending" || h.status === "escalated").length}</b></button>
              <button class="tf-opt tf-arch ${v.tab === "rejected" ? "on" : ""}" data-ftab="rejected">${icon("close", "sm")}<span>${tx("المهام المرفوضة")}</span><b>${(state.handoffs || []).filter((h) => h.status === "rejected").length}</b></button>` : ""}
            <h4>${tx("الحالة")}</h4>
            <div class="tf-stats">
              ${[["open", "مفتوحة", "inbox", "", stats.open], ["overdue", "متأخرة", "flame", "t-bad", stats.overdue], ["week", "خلال 7 أيام", "clock", "t-warn", stats.week], ["done", "مكتملة", "check", "t-ok", stats.done]]
                .map(([k, l, ic, tone, n]) => `<button class="tf-stat ${tone} ${v.status === k ? "on" : ""}" data-fst="${k}" aria-pressed="${v.status === k}"><span class="ico">${icon(ic, "sm")}</span><b>${n}</b><span>${l}</span></button>`).join("")}
            </div>
            <h4>${tx("الموظف")}</h4>
            <select class="input" id="tf-user" aria-label="${tx("الموظف")}" ${state.profiles.some((p) => p.active && p.id !== state.me.id && canViewTasksOf(p.id)) ? "" : "hidden"}><option value="">${tx("كل الموظفين")}</option>${state.profiles.filter((p) => p.active && p.id !== state.me.id && canViewTasksOf(p.id)).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar")).map((p) => `<option value="${p.id}" ${v.user === p.id ? "selected" : ""}>${esc(p.full_name)}</option>`).join("")}</select>
            ${v.status !== "all" || v.tab !== defTab || v.user ? `<button class="tf-reset" id="tf-reset">${icon("close", "sm")}${tx("مسح الفلتر")}</button>` : ""}
          </div>
        </div>
        <button class="btn primary new-task-btn" id="new-task"><span class="nt-plus">${icon("plus")}</span>مهمة جديدة</button>
      </div>
    </div>
    ${filterUser ? `<div><span class="filter-tag">${tx("مهام {name}", { name: esc(filterUser.full_name) })} <button id="clear-user" aria-label="إلغاء الفلتر">×</button></span></div>` : ""}
    ${hoMode ? `<div class="arch-banner ${v.tab === "rejected" ? "del" : ""}">${icon(v.tab === "rejected" ? "close" : "inbox")}<div><b>${v.tab === "rejected" ? tx("المهام المرفوضة") : tx("طلبات بين التيمات")}</b><span>${v.tab === "rejected" ? tx("مهام اتبعتت لتيم تاني ومدير التيم رفضها، ومعاها سبب الرفض.") : tx("المهام اللي اتبعتت من تيم لتيم تاني: مستنية رد، أو عند مدير التيم، أو اتقبلت.")}</span></div><button class="btn sm" id="arch-back">${icon("close", "sm")}${tx("رجوع للمهام")}</button></div>` : ""}
    ${arch ? `<div class="arch-banner ${cancelled ? "del" : ""}">${icon(cancelled ? "ban" : "archive")}<div><b>${cancelled ? tx("المهام الملغية") : tx("المهام المؤرشفة")}</b><span>${cancelled ? tx("المهام اللي اتلغت ومعاها سبب الإلغاء. تقدر ترجعها تاني.") : tx("المهام اللي اتأرشفت. تقدر ترجعها تاني في أي وقت.")}</span></div><button class="btn sm" id="arch-back">${icon("close", "sm")}${tx("رجوع للمهام")}</button></div>` : ""}
    <div class="toolbar ${board ? "tb-board" : ""}">
      <div class="view-toggle" ${arch || hoMode ? "hidden" : ""} role="group" aria-label="طريقة العرض">
        <button class="${board ? "" : "on"}" data-view="list" aria-pressed="${!board}" title="قائمة">${icon("rows", "sm")}<span>قائمة</span></button>
        <button class="${board ? "on" : ""}" data-view="board" aria-pressed="${board}" title="كانبان">${icon("board", "sm")}<span>كانبان</span></button>
      </div>
      ${board ? "" : `<div class="chips">
        <button class="chip ${v.status === "all" ? "on" : ""}" data-st="all">الكل</button>
        ${Object.entries(STATUS).map(([k, l]) => `<button class="chip ${v.status === k ? "on" : ""}" data-st="${k}">${l}</button>`).join("")}
      </div>`}
      <span class="grow"></span>
      <select class="input" id="proj-filter" aria-label="المشروع">${projectOptions(v.project, { includeArchivedId: v.project, emptyLabel: "كل المشاريع" })}</select>
      <div class="input-icon search">${icon("search", "sm")}<input class="input" id="q" type="search" placeholder="${tx("ابحث بالاسم أو رقم المهمة")}" value="${esc(v.q)}"></div>
    </div>
    ${hoMode ? `<div class="ho-list ${state.animate ? "stagger" : ""}">${hoList.map((h) => handoffCardHtml(h)).join("") || `<div class="empty"><div class="ill">${icon(v.tab === "rejected" ? "close" : "inbox")}</div><b>${v.tab === "rejected" ? tx("مفيش مهام مرفوضة") : tx("مفيش طلبات بين التيمات")}</b></div>`}</div>` : board ? boardHtml(list, sortTasks(backlog)) : `<div class="list ${arch ? "list-arch" : ""} ${state.animate ? "stagger" : ""}">
      ${list.length ? `<div class="list-head"><span>الحالة</span><span>المهمة</span><span>المسؤولين</span><span>الموعد</span><span>الإنجاز</span><span></span></div>` : ""}
      ${list.map((t, i) => {
        const p = project(t.project_id);
        return `
        <div class="task-row ${t.status === "done" ? "done" : ""}" role="button" tabindex="0" data-id="${t.id}" aria-label="${esc(t.title)}" style="--i:${Math.min(i, 14)};${p ? `--c:${esc(p.color)}` : ""}">
          ${statusPill(t)}
          <span class="t-title"><b>${tnoHtml(t)}${esc(t.title)}</b>${arch ? archBadge(t) : ""}${arch && t.cancel_reason ? `<span class="cancel-why" dir="auto">${icon("ban", "sm")}${esc(t.cancel_reason)}</span>` : ""}${(t.requests || []).length ? `<span class="req-chip">${icon("clock", "sm")}${tx("مستنية قبول {name}", { name: esc(profile(t.requests[0].user_id)?.full_name || "") })}</span>` : ""}${isMentioned(t) ? `<span class="kb-mention">${icon("at", "sm")}${tx("عملولك منشن")}</span>` : ""}${msChipHtml(t)}${linkChipsHtml(t)}
            <small>${p ? projChip(p) : ""}<span class="prio prio-${t.priority}">● ${PRIORITY[t.priority]}</span><span ${t.created_by ? `data-pid="${esc(t.created_by)}"` : ""}>${tx("من {name}", { name: esc(profile(t.created_by)?.full_name || "—") })}</span></small></span>
          ${avatarsCell(t.assignees)}
          ${deadlineCell(t)}
          ${progressCell(t)}
          <span class="row-actions">${arch ? archRowActions(t) : canWorkOn(t) ? `${delReqOf(t) ? `<span class="req-dot" title="${tx("فيه طلب إلغاء مستني موافقة")}">${icon("clock", "sm")}</span>` : ""}${state.archiveReady ? `<button class="row-arch" data-arch="${t.id}" title="${tx("أرشفة")}" aria-label="${tx("أرشفة")}">${icon("archive", "sm")}</button>` : ""}<button class="row-del" data-del="${t.id}" title="${tx("إلغاء المهمة")}" aria-label="${tx("إلغاء المهمة {title}", { title: esc(t.title) })}">${icon("ban", "sm")}</button>` : ""}</span>
        </div>`;
      }).join("") || `<div class="empty"><div class="ill">${icon("tasks")}</div><b>${arch ? (cancelled ? tx("مفيش مهام ملغية") : tx("مفيش مهام مؤرشفة")) : "مفيش مهام هنا"}</b>${arch ? (cancelled ? tx("لما تلغي مهمة هتلاقيها هنا مع سبب الإلغاء.") : tx("لما تأرشف مهمة هتلاقيها هنا.")) : v.tab === "mine" && v.status === "all" && !v.project ? "أي مهمة تتسند لك هتظهر في القائمة دي." : "غيّر الفلتر أو أضف مهمة جديدة."}</div>`}
    </div>`}`;

  $("#new-task").onclick = () => openNewTask();
  // filter popover: which tasks (mine / created / team / all) + status shortcuts with counts
  const tfBtn = $("#tf-btn"), tfPop = $("#tf-pop");
  const tfClose = () => { tfPop.hidden = true; tfBtn.setAttribute("aria-expanded", "false"); };
  tfBtn.onclick = (e) => { e.stopPropagation(); const open = tfPop.hidden; tfPop.hidden = !open; tfBtn.setAttribute("aria-expanded", String(open)); };
  tfPop.onclick = (e) => e.stopPropagation();
  tfPop.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); tfClose(); tfBtn.focus(); } };
  document.addEventListener("click", tfClose, { once: true });
  $$("[data-ftab]", tfPop).forEach((b) => b.onclick = () => { v.tab = b.dataset.ftab; state.animate = true; renderTasks(); afterRender(); $("#tf-btn")?.click(); });
  $$("[data-fst]", tfPop).forEach((b) => b.onclick = () => { v.status = v.status === b.dataset.fst ? "all" : b.dataset.fst; state.animate = true; renderTasks(); afterRender(); $("#tf-btn")?.click(); });
  const tfr = $("#tf-reset"); if (tfr) tfr.onclick = () => { v.tab = defTab; v.status = "all"; if (v.user) { location.hash = "#/tasks" + (v.project ? `?project=${v.project}` : ""); return; } state.animate = true; renderTasks(); afterRender(); };
  const tfu = $("#tf-user"); if (tfu) tfu.onchange = () => {
    if (tfu.value) v.tab = "all";
    const qs = new URLSearchParams();
    if (tfu.value) qs.set("user", tfu.value);
    if (v.project) qs.set("project", v.project);
    location.hash = "#/tasks" + (qs.toString() ? "?" + qs : "");
  };
  const ecp = $("#edit-cur-proj"); if (ecp) ecp.onclick = () => openProjectModal(filterProj);
  const rcb = $("#rec-btn"); if (rcb) rcb.onclick = () => openRecurrences();
  $$("[data-view]").forEach((b) => b.onclick = () => {
    if (b.dataset.view === getView()) return;
    setView(b.dataset.view);
    if (b.dataset.view === "board" && STATUS[v.status]) v.status = "all";
    state.animate = true; renderTasks(); afterRender();
  });
  if (board) wireBoard();
  if (hoMode) wireHandoffs($("#view"), () => {});
  $$("[data-tab]").forEach((b) => b.onclick = () => {
    v.tab = b.dataset.tab;
    $$("[data-tab]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); });
    placeTabPill($("#view"));
    setTimeout(() => { state.animate = true; renderTasks(); afterRender(); }, 180);
  });
  $$("[data-st]").forEach((b) => b.onclick = () => {
    v.status = v.status === b.dataset.st && b.classList.contains("stat") ? "all" : b.dataset.st;
    state.animate = true; renderTasks(); afterRender();
  });
  $$(".task-row").forEach((r) => {
    r.onclick = (e) => { if (!e.target.closest(".row-actions button")) openTask(r.dataset.id); };
    r.onkeydown = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === r) { e.preventDefault(); openTask(r.dataset.id); } };
  });
  $$("[data-del]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const t = state.tasks.find((x) => x.id === b.dataset.del);
    if (t) deleteTask(t, b.closest(".task-row"));
  });
  $$("[data-arch]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const t = state.tasks.find((x) => x.id === b.dataset.arch);
    if (t) archiveTask(t, b.closest(".task-row"));
  });
  $$("[data-restore]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const t = findTask(b.dataset.restore); if (t) restoreTask(t, b.closest(".task-row")); });
  $$("[data-purge]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const t = findTask(b.dataset.purge); if (t) purgeTask(t, b.closest(".task-row")); });
  const ab = $("#arch-back"); if (ab) ab.onclick = () => { v.tab = defTab; state.animate = true; renderTasks(); afterRender(); };
  $("#proj-filter").onchange = (e) => {
    const qs = new URLSearchParams();
    if (v.user) qs.set("user", v.user);
    if (e.target.value) qs.set("project", e.target.value);
    location.hash = "#/tasks" + (qs.toString() ? "?" + qs : "");
  };
  const q = $("#q");
  q.oninput = () => {
    v.q = q.value; clearTimeout(q._t);
    q._t = setTimeout(() => { renderTasks(); afterRender(); const n = $("#q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
  };
  const cu = $("#clear-user");
  if (cu) cu.onclick = () => { location.hash = "#/tasks" + (v.project ? `?project=${v.project}` : ""); };
}

function afterRender() {
  const view = $("#view");
  $$("[data-count]", view).forEach((el) => { el.textContent = el.dataset.count; });
  requestAnimationFrame(() => placeTabPill(view));
  state.animate = false;
}

/* =====================================================================
   Modals
   ===================================================================== */
function closeModal() {
  const ov = $("#modal-root .overlay");
  if (!ov) return;
  const oc = ov._onClose; ov._onClose = null; oc?.();
  cleanupDrawer();
  document.body.style.overflow = "";
  if (reduceMotion) { $("#modal-root").innerHTML = ""; flushCoreRepaint(); return; }
  ov.classList.add("closing");
  setTimeout(() => { if (ov.isConnected) $("#modal-root").innerHTML = ""; flushCoreRepaint(); }, 200);
}
function openModal(html, { drawer = false, label = "", wide = false, onClose = null } = {}) {
  cleanupDrawer();
  $("#modal-root").innerHTML = `<div class="overlay ${drawer ? "drawer" : ""}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${drawer ? `<div class="panel">${html}</div>` : `<div class="modal ${wide ? "wide" : ""}">${html}</div>`}</div>`;
  document.body.style.overflow = "hidden";
  const ov = $("#modal-root .overlay");
  ov._onClose = onClose;
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closeModal(); });
  setTimeout(() => $("input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])", ov)?.focus(), 60);
  return ov;
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#modal-root").innerHTML) closeModal(); });

function pickFile(accept, cb, multiple = false) {
  const i = document.createElement("input");
  i.type = "file"; i.accept = accept; i.multiple = multiple;
  i.onchange = () => i.files.length && cb(multiple ? [...i.files] : i.files[0]);
  i.click();
}

function peoplePicker(selected, only = null) {
  const sel = new Set(selected);
  const people = state.profiles.filter((p) => p.active && (!only || only.includes(p.id)));
  const me = state.me.id;
  people.sort((a, b) => (b.id === me) - (a.id === me) || a.full_name.localeCompare(b.full_name, "ar"));
  return `
    <div class="pdd" data-pdd>
      <button type="button" class="pdd-trigger input" aria-haspopup="listbox" aria-expanded="false">
        <span class="pdd-sel" data-pdd-sel></span>
        <span class="pdd-caret"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span>
      </button>
      <div class="pdd-menu" hidden>
        <div class="pick-tools">
          <div class="input-icon people-search">${icon("search", "sm")}<input class="input" type="search" placeholder="${tx("ابحث باسم الموظف")}" data-people-search autocomplete="off"></div>
          <span class="pick-count" data-pick-count></span>
        </div>
        <div class="pick-grid pdd-list" role="listbox" aria-multiselectable="true">
          ${people.map((p) => `
            <label class="pick-p" data-name="${esc(p.full_name.toLowerCase())}">
              <input type="checkbox" name="assignee" value="${p.id}" ${sel.has(p.id) ? "checked" : ""}>
              ${avatar(p)}<span class="tp-name"><b>${esc(p.full_name)}${p.id === me ? " " + tx("(أنا)") : ""}</b><small>${esc(p.job_title || "")}</small>${wlChip(p.id)}</span>
              <span class="pick-mark">${icon("check", "sm")}</span>
            </label>`).join("")}
          <p class="pdd-empty" hidden>${tx("مفيش موظف بالاسم ده")}</p>
        </div>
      </div>
    </div>`;
}
function wirePeopleSearch(root) {
  const s = $("[data-people-search]", root);
  if (!s) return;
  const filter = () => {
    const q = s.value.trim().toLowerCase();
    $$(".pick-grid label, .people-pick label", root).forEach((l) => l.hidden = q && !l.dataset.name.includes(q));
    const em = $(".pdd-empty", root);
    if (em) em.hidden = !!$$(".pick-grid label", root).find((l) => !l.hidden) || !q;
  };
  s.oninput = filter;
  const cnt = $("[data-pick-count]", root), grid = $(".pick-grid", root);
  if (!cnt || !grid) return;
  const count = () => { const n = $$(".pick-grid input:checked", root).length; cnt.textContent = n ? tx("اخترت {n}", { n }) : tx("مختارتش حد لسه"); cnt.classList.toggle("none", !n); };
  grid.addEventListener("change", count); count();
  // dropdown: the trigger shows the picked people (photo + name), the menu holds the search and the list
  const dd = $("[data-pdd]", root);
  if (!dd) return;
  const btn = $(".pdd-trigger", dd), menu = $(".pdd-menu", dd), selBox = $("[data-pdd-sel]", dd);
  const byId = (id) => state.profiles.find((p) => p.id === id);
  const paint = () => {
    const ids = $$("input:checked", grid).map((i) => i.value);
    selBox.innerHTML = ids.length
      ? ids.map((id) => { const p = byId(id); return p ? `<span class="pdd-chip" data-id="${id}">${avatar(p, "sm")}<b>${esc(p.full_name)}</b><i role="button" tabindex="-1" aria-label="${tx("شيل")}" data-unpick="${id}">${icon("close", "sm")}</i></span>` : ""; }).join("")
      : `<span class="pdd-ph">${tx("اختار الموظف المسؤول…")}</span>`;
  };
  const open = (v) => {
    menu.hidden = !v; btn.setAttribute("aria-expanded", v); dd.classList.toggle("open", v);
    if (!v) return;
    // open upwards when there isn't room below on screen
    dd.classList.remove("up");
    const r = btn.getBoundingClientRect();
    const inline = matchMedia("(max-width: 720px)").matches;
    if (!inline && innerHeight - r.bottom < 340 && r.top > innerHeight - r.bottom) dd.classList.add("up");
    if (inline) setTimeout(() => menu.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
    s.value = ""; filter();
    if (matchMedia("(hover: hover)").matches) setTimeout(() => s.focus(), 0);
  };
  btn.onclick = (e) => {
    const x = e.target.closest("[data-unpick]");
    if (x) { const i = $(`input[value="${x.dataset.unpick}"]`, grid); if (i) { i.checked = false; i.dispatchEvent(new Event("change", { bubbles: true })); } return; }
    open(menu.hidden);
  };
  grid.addEventListener("change", paint); paint();
  const outside = (e) => { if (!dd.isConnected) return document.removeEventListener("pointerdown", outside, true); if (!dd.contains(e.target)) open(false); };
  document.addEventListener("pointerdown", outside, true);
  dd.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
}

function checkFileSize(file) {
  if (file.size > MAX_FILE_MB * 1048576) throw new Error(tx("{file}: الحد الأقصى {mb} ميجا للملف", { file: file.name, mb: MAX_FILE_MB }));
}

/* ---------- New task ---------- */
// end date can't be before the start date
function wireDateRange(root) {
  const st = $("input[name=start_date]", root), en = $("input[name=deadline]", root);
  if (!st || !en) return;
  const sync = () => { en.min = st.value || ""; if (st.value && en.value && en.value < st.value) en.value = st.value; };
  st.addEventListener("change", sync); sync();
}
// "reached 100%: move it to the done column?"
async function askMoveToDone() {
  return confirmDialog({ title: tx("المهمة وصلت 100%"), body: tx("تنقلها لخانة المكتملة؟"), ok: tx("أيوه، انقلها"), cancel: "لأ، سيبها مكانها", danger: false, ic: "check" });
}
function openNewTask(status = "todo", colId = null, opts = {}) {
  const col = colId && colById(colId);
  const ov = openModal(`
    <h2>مهمة جديدة${col ? ` <span class="pill s-col" style="--sc:${esc(col.color)}">${esc(col.name)}</span>` : status !== "todo" && status !== "backlog" && STATUS[status] ? ` <span class="pill s-${status}">${STATUS[status]}</span>` : ""}</h2>
    <form id="nt">
      <label class="field"><span>عنوان المهمة</span><input class="input" name="title" maxlength="200" required></label>
      <label class="field mention-host"><span>التفاصيل${state.descMentions ? ` <em class="hint-inline">${tx("اكتب @ عشان تعمل منشن لحد")}</em>` : ""}</span><textarea class="input" name="description" rows="3"></textarea></label>
      <div class="row4">
        <label class="field"><span>المشروع</span><select class="input" name="project_id">${projectOptions(opts.milestone ? (planPath(msById(opts.milestone)).o?.project_id || state.view.project) : state.view.project)}</select></label>
        <label class="field"><span>الأولوية</span>
          <select class="input" name="priority">${Object.entries(PRIORITY).map(([k, l]) => `<option value="${k}" ${k === "medium" ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>${tx("تاريخ البداية")}</span><input class="input" type="date" name="start_date" value="${cairoToday()}"></label>
        <label class="field"><span>${tx("تاريخ النهاية")}</span><input class="input" type="date" name="deadline" min="${cairoToday()}"></label>
      </div>
      ${state.plansReady ? `<label class="field"><span>${tx("الهدف المرحلي")} <em class="hint-inline">${tx("اختياري")}</em></span><select class="input" name="milestone_id">${msOptions(opts.milestone || "")}</select></label>` : ""}
      ${repeatFieldsHtml()}
      <div class="field nt-assign"><span class="nt-as-head">${tx("إسناد إلى")}<label class="bl-toggle"><input type="checkbox" name="to_backlog" ${status === "backlog" ? "checked" : ""}><i></i>${tx("حطها في الباك لوج من غير إسناد")}</label></span>
        <div class="nt-as-pick" ${status === "backlog" ? "hidden" : ""}>${peoplePicker([state.me.id])}</div>
        <p class="bl-note nt-bl-note" ${status === "backlog" ? "" : "hidden"}>${icon("inbox", "sm")}<span>${tx("المهمة هتستنى في الباك لوج. لما تتنقل لـ «جديدة» تقدر تسندها لأي موظف.")}</span></p></div>
      <div class="field" id="nt-steps"><span>${tx("الخطوات (اختياري)")}</span>
        <div class="subtasks ns-list"></div>
        <div class="sub-add"><input class="input" id="ns-new" placeholder="أضف خطوة واضغط Enter" maxlength="300" aria-label="خطوة جديدة"><button type="button" class="btn sm" id="ns-add">${icon("plus", "sm")}إضافة</button></div>
      </div>
      ${state.linksReady && state.tasks.length ? `<div class="field" id="nt-links"><span>${tx("ربط بمهمة تانية (اختياري)")}</span><div class="link-list"></div>${linkAddHtml()}</div>` : ""}
      <label class="dropzone">${icon("clip", "sm")}<span id="nt-files">${tx("إرفاق ملفات (اختياري، حتى {mb} ميجا للملف)", { mb: MAX_FILE_MB })}</span><input type="file" multiple name="files"></label>
      <div id="nt-progress"></div>
      <p class="err" id="nt-err"></p>
      <div class="modal-foot">
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn primary" type="submit">إنشاء المهمة</button>
      </div>
    </form>`, { label: "مهمة جديدة", wide: true });
  wirePeopleSearch(ov);
  wireRepeatFields(ov);
  if (opts.repeat && $("select[name=repeat]", ov)) { $("select[name=repeat]", ov).value = opts.repeat; $("select[name=repeat]", ov).onchange(); }
  loadWorkload().then(() => $$(".pick-p", ov).forEach((l) => { const id = $("input", l)?.value, old = $(".wl", l); if (!id || !state.workload?.get(id)) return; const n = document.createElement("span"); n.innerHTML = wlChip(id); old ? old.replaceWith(n.firstChild) : $(".tp-name", l)?.append(n.firstChild); }));
  const blt = $("[name=to_backlog]", ov);
  if (blt) blt.onchange = () => { $(".nt-as-pick", ov).hidden = blt.checked; $(".nt-bl-note", ov).hidden = !blt.checked; };
  $("[data-close]", ov).onclick = closeModal;
  wireDateRange(ov);
  if (state.descMentions) wireMentions($("textarea[name=description]", ov), $(".mention-host", ov), descMentionPeople());
  // steps written before the task exists: add, rename, drag to reorder; saved right after it's created
  const pendingSteps = [];
  const nsBox = $(".ns-list", ov), nsIn = $("#ns-new", ov);
  const drawSteps = () => {
    nsBox.innerHTML = pendingSteps.map((x, i) => `
      <div class="sub" data-id="${i}">
        ${pendingSteps.length > 1 ? `<span class="ns-grip sub-grip" aria-hidden="true">${icon("grip", "sm")}</span>` : ""}
        <span class="ns-no">${i + 1}</span>
        <span class="ns-title">${esc(x)}</span>
        <button type="button" class="sub-edit" data-nsedit="${i}" aria-label="${tx("تعديل الخطوة")}" title="${tx("تعديل الخطوة")}">${icon("edit", "sm")}</button>
        <button type="button" class="sub-del" data-nsdel="${i}" aria-label="حذف الخطوة">${icon("close", "sm")}</button>
      </div>`).join("");
    $$("[data-nsedit]", nsBox).forEach((b) => b.onclick = async () => {
      const i = +b.dataset.nsedit;
      const v = await promptDialog({ title: tx("تعديل الخطوة"), label: tx("نص الخطوة"), value: pendingSteps[i] });
      if (v != null) { pendingSteps[i] = v; drawSteps(); }
    });
    $$("[data-nsdel]", nsBox).forEach((b) => b.onclick = () => { pendingSteps.splice(+b.dataset.nsdel, 1); drawSteps(); });
  };
  wireDragList(nsBox, ".sub", (order) => { const copy = order.map((i) => pendingSteps[+i]); pendingSteps.splice(0, pendingSteps.length, ...copy); drawSteps(); });
  const addStep = () => { const v = nsIn.value.trim(); if (!v) return; pendingSteps.push(v); nsIn.value = ""; drawSteps(); nsIn.focus(); };
  nsIn.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } };
  $("#ns-add", ov).onclick = addStep;
  // links picked before the task exists; saved right after it's created
  const pendingLinks = [];
  const ntl = $("#nt-links", ov);
  const drawPending = () => {
    if (!ntl) return;
    $(".link-list", ntl).innerHTML = pendingLinks.map((x, i) => { const o = taskLite(x.otherId); return `<div class="link-row"><span class="link-kind k-${x.kind}">${icon(LINK_KINDS[x.kind].ic, "sm")}${tx(LINK_KINDS[x.kind].out)}</span><span class="link-open">${tnoHtml(o)}<span>${esc(o?.title || "")}</span></span><button type="button" class="sub-del" data-prm="${i}" aria-label="${tx("فك الربط")}">${icon("close", "sm")}</button></div>`; }).join("");
    $$("[data-prm]", ntl).forEach((b) => b.onclick = () => { pendingLinks.splice(+b.dataset.prm, 1); drawPending(); });
    wireTaskPicker($(".link-add", ntl), { exclude: new Set(pendingLinks.map((x) => x.otherId)), onPick: (otherId) => { pendingLinks.push({ otherId, kind: $("select[name=link_kind]", ntl).value }); drawPending(); } });
  };
  drawPending();
  const fileInput = $("#nt input[name=files]");
  fileInput.onchange = () => {
    $("#nt-files").textContent = fileInput.files.length ? [...fileInput.files].map((f) => f.name).join("، ") : tx("إرفاق ملفات (اختياري، حتى {mb} ميجا للملف)", { mb: MAX_FILE_MB });
  };
  const err = (m) => { $("#nt-err").textContent = ""; requestAnimationFrame(() => $("#nt-err").textContent = m); };
  $("#nt").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const title = String(f.get("title")).trim();
    const toBacklog = f.has("to_backlog");
    const assignees = toBacklog ? [] : f.getAll("assignee");
    if (!title) return err("اكتب عنوان المهمة");
    if (!toBacklog && !assignees.length) return err("اختار شخص واحد على الأقل");
    if (f.get("repeat") && toBacklog) return err(tx("المهمة المتكررة لازم تتسند لحد، مش الباك لوج"));
    if (f.get("start_date") && f.get("deadline") && f.get("deadline") < f.get("start_date")) return err(tx("تاريخ النهاية لازم يكون بعد تاريخ البداية أو في نفس اليوم"));
    try { [...fileInput.files].forEach(checkFileSize); } catch (ex) { return err(ex.message); }
    const btn = e.submitter; btn.disabled = true; btn.textContent = "جاري الحفظ…";
    try {
      const { data: task, error } = await sb.from("tasks").insert({
        title,
        description: String(f.get("description")).trim() || null,
        ...(state.descMentions ? { mentions: mentionIdsIn(String(f.get("description"))) } : {}),
        start_date: f.get("start_date") || null,
        deadline: f.get("deadline") || null,
        priority: f.get("priority"),
        project_id: f.get("project_id") || null,
        ...(state.plansReady ? { milestone_id: f.get("milestone_id") || null } : {}),
        status: toBacklog ? "backlog" : STATUS[status] && status !== "backlog" ? status : "todo",
        ...(V38() ? { needs_approval: f.has("needs_approval") } : {}),
        ...(!toBacklog && col && (f.get("project_id") || null) === col.project_id ? { status_id: col.id } : {}),
        created_by: state.me.id,
      }).select().single();
      if (error) throw error;
      if (assignees.length) { const { error: e2 } = await sb.from("task_assignees").insert(assignees.map((u) => ({ task_id: task.id, user_id: u }))); if (e2) throw e2; }
      if (V38() && f.get("repeat")) { try { await saveRecurrence(f, assignees); } catch (e5) { toast(friendly(e5), true); } }
      const steps = pendingSteps.map((x) => x.trim()).filter(Boolean);
      if (steps.length) {
        const { error: e4 } = await sb.from("task_subtasks").insert(steps.map((title, i) => ({ task_id: task.id, title, position: i })));
        if (e4) toast(friendly(e4), true);
      }
      if (pendingLinks.length) {
        const { error: e3 } = await sb.from("task_links").insert(pendingLinks.map((x) => ({ task_id: task.id, other_id: x.otherId, kind: x.kind })));
        if (e3) toast(friendly(e3), true);
      }
      if (fileInput.files.length) {
        $("#nt-progress").innerHTML = `<div class="upload-bar"><i></i></div>`;
        for (const file of fileInput.files) await uploadTaskFile(task.id, file);
      }
      await loadTasks();
      closeModal(); state.animate = true; route();
      toast(f.get("repeat") ? tx("اتعملت المهمة وهتتكرر {r}", { r: repeatText({ freq: f.get("repeat"), weekday: Number(f.get("rep_day")), monthday: Number(f.get("rep_day")) }) }) : task.task_no ? tx("اتعملت المهمة #{n}", { n: task.task_no }) : "اتعملت المهمة");
    } catch (ex) {
      err(friendly(ex));
      $("#nt-progress").innerHTML = "";
      btn.disabled = false; btn.textContent = "إنشاء المهمة";
    }
  };
}

/* ---------- Files ---------- */
async function uploadTaskFile(taskId, file) {
  checkFileSize(file);
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const path = `${taskId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from("task-files").upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  const { error: e2 } = await sb.from("task_files").insert({
    task_id: taskId, file_name: file.name, storage_path: path,
    size_bytes: file.size, mime_type: file.type || null, uploaded_by: state.me.id,
  });
  if (e2) { await sb.storage.from("task-files").remove([path]); throw e2; }
}

async function renderFiles(taskId, box) {
  const { data, error } = await sb.from("task_files").select("*").eq("task_id", taskId).order("created_at", { ascending: false });
  if (error) { box.innerHTML = `<p class="err">${esc(friendly(error))}</p>`; return; }
  box.innerHTML = data.length ? `<div class="files">${data.map((f) => `
    <div class="file">
      <span class="ext">${esc((f.file_name.split(".").pop() || "").slice(0, 4))}</span>
      <span class="info"><b title="${esc(f.file_name)}">${esc(f.file_name)}</b>
        <small>${esc(profile(f.uploaded_by)?.full_name || "—")} · ${fmtDateTime(f.created_at)}${f.size_bytes ? " · " + fmtSize(f.size_bytes) : ""}</small></span>
      <button class="btn sm" data-dl="${f.id}">تحميل</button>
      ${f.uploaded_by === state.me.id || state.me.is_admin ? `<button class="btn sm ghost danger" data-rm="${f.id}" aria-label="حذف الملف">حذف</button>` : ""}
    </div>`).join("")}</div>` : `<p class="meta" style="margin:0">مفيش ملفات مرفقة لسه.</p>`;
  $$("[data-dl]", box).forEach((b) => b.onclick = async () => {
    const f = data.find((x) => x.id === b.dataset.dl);
    const { data: s, error: e } = await sb.storage.from("task-files").createSignedUrl(f.storage_path, 120, { download: f.file_name });
    if (e) return toast(friendly(e), true);
    window.open(s.signedUrl, "_blank", "noopener");
  });
  $$("[data-rm]", box).forEach((b) => b.onclick = async () => {
    const f = data.find((x) => x.id === b.dataset.rm);
    if (!confirm(tx("حذف «{name}»؟", { name: f.file_name }))) return;
    await sb.storage.from("task-files").remove([f.storage_path]);
    const { error: e } = await sb.from("task_files").delete().eq("id", f.id);
    if (e) return toast(friendly(e), true);
    toast("اتحذف الملف"); renderFiles(taskId, box);
  });
}

/* ---------- Task drawer ---------- */
/* ---------- @mentions in comments ---------- */
// people who can open this task: its people, their managers up the chain, and admins
function mentionCandidates(t) {
  const ids = new Set([t.created_by, ...t.assignees, ...(t.mentions || [])].filter(Boolean));
  for (const id of [...ids]) { let p = profile(id); const seen = new Set(); while (p?.manager_id && !seen.has(p.manager_id)) { seen.add(p.manager_id); ids.add(p.manager_id); p = profile(p.manager_id); } }
  state.profiles.forEach((p) => { if (p.is_admin) ids.add(p.id); });
  ids.delete(state.me.id);
  return [...ids].map(profile).filter((p) => p && p.active).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
}
// anyone active can be @mentioned in a description; that also lets them open the task
const descMentionPeople = () => state.profiles.filter((p) => p.active && p.id !== state.me.id).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
function commentHtml(c) {
  let html = esc(c.body);
  const names = (c.mentions || []).map(profile).filter(Boolean).sort((a, b) => b.full_name.length - a.full_name.length);
  for (const p of names) {
    const tag = "@" + esc(p.full_name);
    html = html.split(tag).join(`<span class="mention ${p.id === state.me.id ? "me" : ""}" data-pid="${p.id}">${tag}</span>`);
  }
  return html;
}
function wireMentions(ta, host, people) {
  const chosen = new Map(); // id -> name
  const box = document.createElement("div");
  box.className = "mention-box"; box.hidden = true; box.setAttribute("role", "listbox");
  host.appendChild(box);
  let items = [], idx = 0, tokenStart = -1;
  const close = () => { box.hidden = true; items = []; tokenStart = -1; };
  const update = () => {
    const pos = ta.selectionStart, before = ta.value.slice(0, pos);
    const m = before.match(/(^|\s)@([^\s@]{0,24}(?:\s[^\s@]{0,24})?)$/);
    if (!m) return close();
    const q = m[2].trim().toLowerCase();
    items = people.filter((p) => !q || p.full_name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || p.full_name.toLowerCase().startsWith(q) || (p.username || "").toLowerCase().startsWith(q)).slice(0, 6);
    if (!items.length) return close();
    tokenStart = pos - m[2].length - 1;
    idx = Math.min(idx, items.length - 1);
    box.innerHTML = `<div class="mb-head">${tx("منشن لحد")}</div>` + items.map((p, i) => `<button type="button" role="option" class="mb-item ${i === idx ? "on" : ""}" data-i="${i}">${avatar(p, "sm")}<span><b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")}</small></span></button>`).join("");
    box.hidden = false;
    $$(".mb-item", box).forEach((b) => b.onmousedown = (e) => { e.preventDefault(); pick(Number(b.dataset.i)); });
  };
  const pick = (i) => {
    const p = items[i]; if (!p || tokenStart < 0) return;
    const pos = ta.selectionStart, ins = "@" + p.full_name + " ";
    ta.value = ta.value.slice(0, tokenStart) + ins + ta.value.slice(pos);
    const caret = tokenStart + ins.length;
    ta.setSelectionRange(caret, caret);
    chosen.set(p.id, p.full_name);
    close(); ta.focus();
    ta.dispatchEvent(new Event("input"));
  };
  ta.addEventListener("input", () => { idx = 0; update(); });
  ta.addEventListener("click", update);
  ta.addEventListener("blur", () => setTimeout(close, 150));
  ta.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "ArrowDown") { e.preventDefault(); idx = (idx + 1) % items.length; update(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; update(); }
    else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(idx); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  });
  return {
    ids: (body) => [...chosen].filter(([, name]) => body.includes("@" + name)).map(([id]) => id),
    reset: () => { chosen.clear(); close(); },
  };
}

function statusOptions(pid, selected) {
  const cols = pid ? projCols(pid) : [];
  return cols.length
    ? `<option value="backlog" ${selected === "backlog" ? "selected" : ""}>${tx(STATUS.backlog)}</option>` + cols.map((c) => `<option value="${c.id}" ${c.id === selected ? "selected" : ""}>${esc(c.name)}</option>`).join("")
    : Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${selected === k ? "selected" : ""}>${l}</option>`).join("");
}
function openTask(id) {
  const t = findTask(id);
  if (!t) return toast("المهمة مش موجودة", true);
  // archived / deleted tasks open read-only; anyone working on a task (assignees too) can edit its details
  const archived = !!t.archived_at;
  const manage = !archived && canManageTask(t), work = !archived && canWorkOn(t), edit = work;
  const req = !archived && delReqOf(t);
  // colleagues who aren't on the task see it read-only (no comments / files)
  const engage = !archived && (work || isMentioned(t));
  const creator = profile(t.created_by);
  const dropText = tx("اسحب الملفات هنا أو اضغط للاختيار (حتى {mb} ميجا)", { mb: MAX_FILE_MB });
  const ov = openModal(`
    <div class="panel-top">
      <span class="pt-left">${statusPill(t)}${t.task_no ? `<button type="button" class="tno tno-copy" id="copy-tno" title="${tx("نسخ رقم المهمة")}" dir="ltr">#${t.task_no}</button>` : ""}</span>
      <button class="icon-btn" data-close aria-label="إغلاق" style="color:var(--ink-2)">${icon("close")}</button>
    </div>
    <div id="blocked-banner"></div>
    ${!archived && !engage ? `<div class="view-note">${icon("eye", "sm")}<span>${tx("بتشوف المهمة دي للعرض بس، التعديل والتعليقات للمسؤولين عنها")}</span></div>` : ""}
    ${archived ? `<div class="arch-note ${t.archive_kind === "deleted" ? "del" : ""}">${icon(t.archive_kind === "deleted" ? "ban" : "archive")}
      <div><b>${t.archive_kind === "deleted" ? tx("المهمة دي ملغية") : tx("المهمة دي مؤرشفة")}</b><span>${tx("{name} · {when}", { name: esc(profile(t.archived_by)?.full_name || "—"), when: fmtDateTime(t.archived_at) })}${t.cancel_reason ? ` · ${tx("السبب")}: <bdi>${esc(t.cancel_reason)}</bdi>` : ""}</span></div>
      ${canRestoreTask(t) ? `<button type="button" class="btn sm" id="td-restore">${icon("restore", "sm")}${tx("استرجاع")}</button>` : ""}</div>` : ""}
    ${req ? `<div class="req-note">${icon("ban")}
      <div><b>${req.requested_by === state.me.id ? tx("طلبت إلغاء المهمة دي") : tx("{name} طالب يلغي المهمة دي", { name: esc(profile(req.requested_by)?.full_name || "—") })}</b>
      <span>${req.reason ? esc(req.reason) + " · " : ""}${canDeleteTask(t) ? tx("وافق أو ارفض") : tx("مستني موافقة {name}", { name: esc(profile(t.created_by)?.full_name || tx("الأدمن")) })}</span></div>
      <div class="req-acts">${canDeleteTask(t) ? `<button type="button" class="btn sm ghost" id="req-no">${icon("close", "sm")}${tx("رفض")}</button><button type="button" class="btn sm btn-danger" id="req-yes">${icon("check", "sm")}${tx("موافقة")}</button>`
        : req.requested_by === state.me.id ? `<button type="button" class="btn sm ghost" id="req-cancel">${tx("إلغاء الطلب")}</button>` : ""}</div></div>` : ""}
    ${(() => { const hs = (state.handoffs || []).filter((h) => h.task_id === t.id && (h.status === "pending" || h.status === "escalated"));
      return hs.map((h) => `<div class="req-note ho-note">${icon("inbox")}<div><b>${h.status === "pending" ? tx("طلب من {a} ({team}) لـ {b}", { a: esc(profile(h.from_user)?.full_name || ""), team: esc(teamById(h.from_team)?.name || tx("من غير تيم")), b: esc(profile(h.assignee_id)?.full_name || "") }) : tx("{b} رفضها، ومستنية قرار مدير التيم", { b: esc(profile(h.assignee_id)?.full_name || "") })}</b>
        <span>${h.assignee_reason ? esc(h.assignee_reason) : h.assignee_id === state.me.id ? tx("لو قبلتها هتنزل في مهامك. لو رفضتها هتروح لمدير تيمك.") : ""}</span></div>
        <div class="req-acts">${h.status === "pending" && h.assignee_id === state.me.id ? `<button type="button" class="btn sm ghost" data-ho-refuse="${h.id}">${icon("close", "sm")}${tx("رفض")}</button><button type="button" class="btn sm primary" data-ho-accept="${h.id}">${icon("check", "sm")}${tx("قبول")}</button>`
          : handoffsForMe().includes(h) ? `<button type="button" class="btn sm primary" data-ho-decide="${h.id}">${icon("flag", "sm")}${tx("قرارك")}</button>` : ""}</div></div>`).join(""); })()}
    ${approvalBanner(t)}
    <form id="td">
      <input class="title-input" name="title" value="${esc(t.title)}" ${edit ? "" : "disabled"} aria-label="عنوان المهمة" maxlength="200">
      <div class="meta">${tx("أنشأها {name} · {date}", { name: esc(creator?.full_name || "—"), date: fmtDateTime(t.created_at) })}${t.completed_at ? " · " + tx("اكتملت {date}", { date: fmtDateTime(t.completed_at) }) : ""}</div>

      <div class="${state.plansReady ? "row2" : ""}"><label class="field"><span>المشروع</span>
        <select class="input" name="project_id" ${edit ? "" : "disabled"}>${projectOptions(t.project_id, { includeArchivedId: t.project_id })}</select></label>
      ${state.plansReady ? `<label class="field"><span>${tx("الهدف المرحلي")}</span><select class="input" name="milestone_id" ${work ? "" : "disabled"}>${msOptions(t.milestone_id || "")}</select></label>` : ""}</div>
      ${state.plansReady && t.milestone_id && msById(t.milestone_id) ? planCrumbHtml(msById(t.milestone_id)) : ""}
      <div class="row2">
        <label class="field"><span>الحالة</span>
          <select class="input" name="status" ${work ? "" : "disabled"}>${statusOptions(t.project_id, t.status === "backlog" ? "backlog" : taskCol(t)?.id || t.status)}</select></label>
        <label class="field"><span>الأولوية</span>
          <select class="input" name="priority" ${edit ? "" : "disabled"}>${Object.entries(PRIORITY).map(([k, l]) => `<option value="${k}" ${t.priority === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div class="row2">
        <label class="field"><span>${tx("تاريخ البداية")}</span><input class="input" type="date" name="start_date" value="${t.start_date || ""}" ${edit ? "" : "disabled"}></label>
        <label class="field"><span>${tx("تاريخ النهاية")}</span><input class="input" type="date" name="deadline" value="${t.deadline || ""}" ${edit ? "" : "disabled"}></label>
      </div>
      <div class="row2">
        <div class="field" style="grid-column:1/-1"><span>نسبة الإنجاز</span>
          <div class="range-row"><input type="range" name="progress" min="0" max="100" step="5" value="${t.progress}" ${work ? "" : "disabled"} aria-label="نسبة الإنجاز"><output id="pv">${t.progress}%</output></div>
          <small class="hint" id="pv-hint" hidden>بتتحسب تلقائيًا من الخطوات</small></div>
      </div>
      ${V38() && (t.needs_approval || canApprove(t)) ? `<label class="bl-toggle appr-toggle"><input type="checkbox" name="needs_approval" ${t.needs_approval ? "checked" : ""} ${edit && canApprove(t) ? "" : "disabled"}><i></i>${tx("محتاجة موافقة {name} قبل ما تتقفل", { name: esc(profile(t.created_by)?.full_name || "") })}</label>` : ""}
      <label class="field mention-host"><span>التفاصيل${edit && state.descMentions ? ` <em class="hint-inline">${tx("اكتب @ عشان تعمل منشن لحد")}</em>` : ""}</span><textarea class="input" name="description" ${edit ? "" : "disabled"}>${esc(t.description || "")}</textarea>
        ${(t.mentions || []).length ? `<div class="desc-mentions">${icon("at", "sm")}<span>${tx("اتعمل منشن لـ")}</span>${t.mentions.map(profile).filter(Boolean).map((p) => `<span class="dm-chip ${p.id === state.me.id ? "me" : ""}" data-person="${p.id}">${avatar(p, "sm")}${esc(p.full_name)}</span>`).join("")}</div>` : ""}
      </label>

      <div class="section">
        <h3>${icon("users", "sm")}المسؤولين عن المهمة</h3>
        ${t.status === "backlog" ? `<div class="bl-note">${icon("inbox", "sm")}<span>${tx("المهمة في الباك لوج ومش مسندة لحد. لما تتنقل لـ «جديدة» تتسند لأي موظف.")}</span>${work ? `<button type="button" class="btn sm primary" id="bl-plan">${icon("users", "sm")}${tx("إسناد ونقل لـ «جديدة»")}</button>` : ""}</div>` : ""}
        <div class="assignee-list">${t.assignees.map((u) => profile(u)).filter(Boolean).map((p) => `<span class="tag">${avatar(p, "sm")}${esc(p.full_name)}</span>`).join("")}</div>
        ${manage && t.status !== "backlog" ? `<button type="button" class="btn sm" id="edit-as" style="margin-top:10px">${icon("edit", "sm")}تعديل المسؤولين</button><div id="as-edit" hidden style="margin-top:10px">${peoplePicker(t.assignees)}</div>` : ""}
      </div>

      ${work ? `<p class="err" id="td-err" style="margin-top:16px"></p>` : ""}
    </form>

    ${state.linksReady ? `<div class="section" id="links-box">
      <h3>${icon("link", "sm")}${tx("المهام المرتبطة")} <span class="sub-count" id="links-count"></span></h3>
      <div class="link-list"></div>
      ${work ? linkAddHtml() : ""}
    </div>` : ""}

    <div class="section">
      <h3>${icon("checklist", "sm")}الخطوات <span class="sub-count" id="sub-count"></span></h3>
      <div class="sub-bar" id="sub-bar" hidden><i></i></div>
      <div id="sub-list" class="subtasks"><div class="spinner" style="margin:10px auto"></div></div>
      ${work ? `<div class="sub-add"><input class="input" id="sub-new" placeholder="أضف خطوة واضغط Enter" maxlength="300" aria-label="خطوة جديدة"><button type="button" class="btn sm" id="sub-add-btn">${icon("plus", "sm")}إضافة</button></div>` : ""}
    </div>

    <div class="section">
      <h3>${icon("clip", "sm")}الملفات</h3>
      <div id="files-box"><div class="spinner" style="margin:10px auto"></div></div>
      ${work ? `<label class="dropzone" id="drop">${icon("clip", "sm")}<span>${dropText}</span><input type="file" multiple></label><div id="up-progress"></div>` : ""}
    </div>

    <div class="section">
      <div class="seg-tabs" role="tablist">
        <button type="button" class="on" role="tab" aria-selected="true" data-dtab="comments">${icon("chat", "sm")}<span>التعليقات</span><span class="n" id="c-count"></span></button>
        <button type="button" role="tab" aria-selected="false" data-dtab="activity">${icon("history", "sm")}<span>سجل النشاط</span></button>
      </div>
      <div id="dtab-comments">
        <div id="c-list" class="comments"><div class="spinner" style="margin:10px auto"></div></div>
        ${engage ? `<form id="c-form" class="c-form">
          ${avatar(state.me, "sm")}
          <textarea class="input" name="body" rows="2" maxlength="4000" placeholder="اكتب تعليق…" aria-label="اكتب تعليق…"></textarea>
          <button class="btn primary sm" type="submit" aria-label="إرسال">${icon("send", "sm")}</button>
        </form>` : ""}
      </div>
      <div id="dtab-activity" hidden><div id="a-list" class="timeline"></div></div>
    </div>
    ${work || (archived && canPurgeTask()) ? `<div class="drawer-foot">
      ${archived ? `<button type="button" class="btn danger ghost" id="purge-task">${icon("trash", "sm")}<span>${tx("حذف نهائي")}</span></button>`
        : `<button type="button" class="btn danger ghost" id="del-task">${icon("ban", "sm")}<span>${canDeleteTask(t) || !state.archiveReady ? tx("إلغاء المهمة") : tx("طلب إلغاء")}</span></button>
           ${state.archiveReady ? `<button type="button" class="btn ghost" id="arch-task">${icon("archive", "sm")}<span>${tx("أرشفة")}</span></button>` : ""}`}
      <span class="spacer"></span>
      ${work ? `<button class="btn primary" type="submit" form="td">${icon("check", "sm")}<span>حفظ التغييرات</span></button>` : ""}
    </div>` : ""}`, { drawer: true, label: t.title });

  $("[data-close]", ov).onclick = closeModal;
  wirePeopleSearch(ov);
  wireDateRange(ov);
  if (edit && state.descMentions) wireMentions($("textarea[name=description]", ov), $(".mention-host", ov), descMentionPeople());
  const range = $("input[name=progress]", ov), status = $("select[name=status]", ov);
  range.oninput = () => { $("#pv", ov).textContent = range.value + "%"; };
  const kindOf = (v) => colById(v)?.kind || v;
  // reaching 100% asks whether to move the task to the done column (once per drawer)
  let askedDone = false;
  const offerDone = async () => {
    if (askedDone || !ov.isConnected || kindOf(status.value) === "done") return;
    askedDone = true;
    if (!(await askMoveToDone()) || !ov.isConnected) return;
    const pid = $("select[name=project_id]", ov)?.value || t.project_id;
    const doneCol = pid && projCols(pid).find((c) => c.kind === "done");
    const prev = status.value;
    status.value = doneCol ? doneCol.id : "done";
    if (!status.value) { status.value = prev; return toast(tx("مفيش عمود للمهام المكتملة في المشروع ده"), true); }
    range.value = 100; $("#pv", ov).textContent = "100%";
    const sub = $('button[type=submit][form="td"]', ov);
    $("#td", ov).requestSubmit(sub || undefined);
  };
  range.addEventListener("change", () => { if (Number(range.value) === 100) offerDone(); else askedDone = false; });
  ov._offerDone = offerDone;
  status.onchange = () => { if (kindOf(status.value) === "done") { range.value = 100; $("#pv", ov).textContent = "100%"; } };
  const projSel = $("select[name=project_id]", ov);
  if (projSel) projSel.onchange = () => {
    // a different project has different columns: keep the same kind where possible
    const k = kindOf(status.value), pid = projSel.value || null;
    const match = pid && projCols(pid).find((c) => c.kind === k);
    status.innerHTML = statusOptions(pid, match ? match.id : k);
  };
  const blp = $("#bl-plan", ov);
  if (blp) blp.onclick = () => { closeModal(); planBacklog(t.id, t.project_id ? (projCols(t.project_id).find((c) => c.kind === "todo") || projCols(t.project_id)[0])?.id || "todo" : "todo"); };
  const ea = $("#edit-as", ov);
  if (ea) ea.onclick = () => { $("#as-edit", ov).hidden = false; ea.hidden = true; };

  const filesBox = $("#files-box", ov);
  renderFiles(t.id, filesBox);
  const drop = $("#drop", ov);
  if (drop) {
    const input = $("input", drop);
    const handle = async (files) => {
      if (!files.length) return;
      $("#up-progress", ov).innerHTML = `<div class="upload-bar"><i></i></div>`;
      try { for (const f of files) await uploadTaskFile(t.id, f); toast(files.length > 1 ? "اترفعت الملفات" : "اترفع الملف"); }
      catch (e) { toast(friendly(e), true); }
      $("#up-progress", ov).innerHTML = "";
      input.value = "";
      renderFiles(t.id, filesBox);
    };
    input.onchange = () => handle([...input.files]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); handle([...e.dataTransfer.files]); };
  }

  const del = $("#del-task", ov);
  if (del) del.onclick = () => deleteTask(t);
  const arb = $("#arch-task", ov); if (arb) arb.onclick = () => archiveTask(t);
  const pur = $("#purge-task", ov); if (pur) pur.onclick = () => purgeTask(t);
  wireHandoffs(ov);
  const rst = $("#td-restore", ov); if (rst) rst.onclick = () => restoreTask(t);
  if (req) {
    const y = $("#req-yes", ov), n = $("#req-no", ov), c = $("#req-cancel", ov);
    if (y) y.onclick = () => decideDelReq(req, true);
    if (n) n.onclick = () => decideDelReq(req, false);
    if (c) c.onclick = () => cancelDelReq(req);
  }

  const apy = $("#ap-yes", ov), apn = $("#ap-no", ov);
  if (apy) apy.onclick = () => decideApproval(t, true);
  if (apn) apn.onclick = () => decideApproval(t, false);
  wireDrawerExtras(t, ov, work);
  wireTaskLinks(t, ov, work);
  const ct = $("#copy-tno", ov);
  if (ct) ct.onclick = () => { navigator.clipboard?.writeText("#" + t.task_no).then(() => toast(tx("اتنسخ رقم المهمة")), () => {}); };

  const form = $("#td", ov);
  if (!work) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const tdErr = (m) => { $("#td-err", ov).textContent = ""; requestAnimationFrame(() => $("#td-err", ov).textContent = m); };
    const sv = String(f.get("status") || "");
    const leaving = t.status === "backlog" && sv !== "backlog", entering = t.status !== "backlog" && sv === "backlog";
    if (entering && t.assignees.length && !(await confirmDialog({ title: tx("ترجّع #{n} للباك لوج؟", { n: t.task_no }), body: tx("هتتشال من عند المسؤولين عنها ({n})، وتتسند تاني لما تطلع من الباك لوج.", { n: t.assignees.length }), ok: tx("رجّعها"), ic: "inbox", danger: false }))) return;
    // leaving the backlog goes through the assign step; the other fields are saved first
    const patch = leaving ? {} : colById(sv) ? { status_id: sv } : { status: sv };
    if (!range.disabled) patch.progress = Number(f.get("progress"));
    if (state.plansReady && f.has("milestone_id")) patch.milestone_id = f.get("milestone_id") || null;
    if (edit) {
      patch.title = String(f.get("title")).trim();
      patch.description = String(f.get("description")).trim() || null;
      if (state.descMentions) patch.mentions = mentionIdsIn(patch.description || "");
      patch.deadline = f.get("deadline") || null;
      patch.start_date = f.get("start_date") || null;
      if (patch.start_date && patch.deadline && patch.deadline < patch.start_date) return tdErr(tx("تاريخ النهاية لازم يكون بعد تاريخ البداية أو في نفس اليوم"));
      patch.priority = f.get("priority");
      patch.project_id = f.get("project_id") || null;
      if (V38() && canApprove(t) && $("input[name=needs_approval]", ov) && !$("input[name=needs_approval]", ov).disabled) patch.needs_approval = f.has("needs_approval");
      if (!patch.title) return tdErr("العنوان مطلوب");
    }
    const btn = e.submitter; btn.disabled = true;
    try {
      if (Object.keys(patch).length) { const { error } = await sb.from("tasks").update(patch).eq("id", t.id); if (error) throw error; }
      if (leaving) { closeModal(); await loadTasks(); route(); planBacklog(t.id, sv); return; }
      if (manage && !entering && $("#as-edit", ov) && !$("#as-edit", ov).hidden) {
        const next = new Set(f.getAll("assignee"));
        if (!next.size) throw new Error("لازم يفضل شخص واحد مسؤول على الأقل");
        const add = [...next].filter((u) => !t.assignees.includes(u));
        const rm = t.assignees.filter((u) => !next.has(u));
        if (add.length) { const { error: ea2 } = await sb.from("task_assignees").insert(add.map((u) => ({ task_id: t.id, user_id: u }))); if (ea2) throw ea2; }
        if (rm.length) { const { error: er } = await sb.from("task_assignees").delete().eq("task_id", t.id).in("user_id", rm); if (er) throw er; }
      }
      await loadTasks(); closeModal(); route();
      const fresh = findTask(t.id);
      toast(kindOf(sv) === "done" && t.status !== "done" ? (blockedWarn(t) || (fresh?.approval_state === "pending" ? tx("اتسلمت، ومستنية موافقة {name}", { name: profile(t.created_by)?.full_name || "" }) : "برافو! المهمة اكتملت")) : "اتحفظت التغييرات", kindOf(sv) === "done" && t.status !== "done" && !!blockedWarn(t));
    } catch (ex) {
      tdErr(friendly(ex)); btn.disabled = false;
    }
  };
}

/* ---------- Confirm + delete ---------- */
// Small "edit this text" popup that stacks above the task drawer / modals; resolves with the text or null
function promptDialog({ title, value = "", label = "", ok = "حفظ", max = 300, optional = false, ic = "edit", placeholder = "", danger = false, no = "إلغاء" }) {
  return new Promise((resolve) => {
    const root = document.createElement("div");
    root.className = "overlay confirm-layer";
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
    root.innerHTML = `<form class="modal confirm prompt">
        <div class="confirm-ico ${danger ? "bad" : ""}">${icon(ic)}</div>
        <h2></h2>
        <label class="field"><span></span><textarea class="input" rows="3" maxlength="${max}" ${optional ? "" : "required"}></textarea></label>
        <p class="err"></p>
        <div class="modal-foot"><button type="button" class="btn ghost" data-no>${tx(no)}</button><button type="submit" class="btn ${danger ? "btn-danger" : "primary"}" data-yes>${icon("check", "sm")}<span></span></button></div>
      </form>`;
    $("h2", root).textContent = title;
    $(".field > span", root).textContent = label;
    $("[data-yes] span", root).textContent = tx(ok);
    const ta = $("textarea", root); ta.value = value; if (placeholder) ta.placeholder = placeholder;
    document.body.append(root);
    const done = (v) => {
      document.removeEventListener("keydown", onKey, true);
      root.classList.add("closing");
      setTimeout(() => root.remove(), reduceMotion ? 0 : 180);
      resolve(v);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); done(null); } };
    document.addEventListener("keydown", onKey, true);
    root.addEventListener("mousedown", (e) => { if (e.target === root) done(null); });
    $("[data-no]", root).onclick = () => done(null);
    // Enter saves, Shift+Enter makes a new line
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("form", root).requestSubmit(); } });
    $("form", root).onsubmit = (e) => {
      e.preventDefault();
      const v = ta.value.trim();
      if (!v && !optional) { $(".err", root).textContent = tx("اكتب نص الخطوة"); ta.focus(); return; }
      done(v);
    };
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
  });
}
function confirmDialog({ title, body = "", ok = "تأكيد", cancel = "إلغاء", danger = true, ic = null }) {
  return new Promise((resolve) => {
    const root = document.createElement("div");
    root.className = "overlay confirm-layer";
    root.setAttribute("role", "alertdialog");
    root.setAttribute("aria-modal", "true");
    root.innerHTML = `<div class="modal confirm">
        <div class="confirm-ico ${danger ? "bad" : ic === "check" ? "good" : ""}">${icon(ic || (danger ? "trash" : "alert"))}</div>
        <h2></h2><p></p>
        <div class="modal-foot"><button class="btn ghost" data-no>${tx(cancel)}</button><button class="btn ${danger ? "btn-danger" : "primary"}" data-yes></button></div>
      </div>`;
    $("h2", root).textContent = title;
    $("p", root).textContent = body;
    $("[data-yes]", root).textContent = ok;
    document.body.append(root);
    const done = (v) => {
      document.removeEventListener("keydown", onKey, true);
      root.classList.add("closing");
      setTimeout(() => root.remove(), reduceMotion ? 0 : 180);
      resolve(v);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
    document.addEventListener("keydown", onKey, true);
    root.addEventListener("mousedown", (e) => { if (e.target === root) done(false); });
    $("[data-no]", root).onclick = () => done(false);
    $("[data-yes]", root).onclick = () => done(true);
    setTimeout(() => $("[data-no]", root).focus(), 50);
  });
}

// Delete = move to the archive as "deleted". The creator / their managers / admins do it directly;
// an assignee sends a request to whoever assigned the task (DB v22). Without v22: the old hard delete.
async function deleteTask(t, rowEl = null) {
  if (!state.archiveReady) return purgeTask(t, rowEl);
  // nobody deletes a task (DB v36): it's cancelled with a reason, or a cancel request goes to whoever assigned it
  if (canDeleteTask(t)) {
    const reason = await promptDialog({ title: tx("إلغاء المهمة"), ic: "ban", danger: true, max: 500, ok: tx("ألغِ المهمة"), no: "رجوع",
      label: tx("«{title}» هتتنقل لقايمة المهام الملغية، وتقدر ترجعها بعدين. سبب الإلغاء:", { title: t.title }), placeholder: tx("مثلًا: مكررة أو مبقتش مطلوبة") });
    if (reason === null) return;
    if (!reason.trim()) return toast(tx("لازم تكتب سبب الإلغاء"), true);
    return runArchive(t, "deleted", reason, rowEl);
  }
  const pending = delReqOf(t);
  if (pending) return toast(pending.requested_by === state.me.id ? tx("طلب الإلغاء بتاعك لسه مستني الموافقة") : tx("فيه طلب إلغاء للمهمة دي مستني الموافقة"));
  const boss = profile(t.created_by);
  const reason = await promptDialog({
    title: tx("طلب إلغاء المهمة"), ic: "ban", danger: true, max: 500, ok: "ابعت الطلب", no: "رجوع",
    label: tx("المهمة دي أسندها لك {name}، فهيوصله إشعار يوافق على الإلغاء أو يرفض. سبب الإلغاء:", { name: boss?.full_name || tx("الأدمن") }),
    placeholder: tx("مثلًا: مكررة أو مبقتش مطلوبة"),
  });
  if (reason === null) return;
  if (!reason.trim()) return toast(tx("لازم تكتب سبب الإلغاء"), true);
  return runArchive(t, "deleted", reason, rowEl);
}
async function archiveTask(t, rowEl = null) {
  const ok = await confirmDialog({ title: tx("أرشفة المهمة؟"), body: tx("«{title}» هتختفي من المهام وتتنقل للمهام المؤرشفة، وتقدر ترجعها في أي وقت.", { title: t.title }), ok: tx("أرشفة"), ic: "archive", danger: false });
  if (!ok) return;
  return runArchive(t, "archived", null, rowEl);
}
async function runArchive(t, kind, reason, rowEl) {
  rowEl?.classList.add("removing");
  const { data, error } = await sb.rpc("archive_task", { p_task: t.id, p_kind: kind, p_reason: reason || null });
  if (error) { rowEl?.classList.remove("removing"); return toast(friendly(error), true); }
  if (data === "requested") {
    rowEl?.classList.remove("removing");
    await loadTasks(); if (!$("#modal-root .overlay")) { state.animate = false; route(); } else { closeModal(); route(); }
    return toast(tx("اتبعت طلب الإلغاء لـ {name}", { name: profile(t.created_by)?.full_name || tx("الأدمن") }));
  }
  if (rowEl && !reduceMotion) await new Promise((r) => setTimeout(r, 280));
  await loadTasks();
  if ($("#modal-root .overlay")) closeModal();
  state.animate = false; route();
  toast(kind === "deleted" ? tx("اتلغت المهمة واتنقلت للمهام الملغية") : tx("اتأرشفت المهمة"));
}
const canRestoreTask = (t) => canDeleteTask(t) || (t.archive_kind === "archived" && canWorkOn(t));
async function restoreTask(t, rowEl = null) {
  rowEl?.classList.add("removing");
  const { error } = await sb.rpc("restore_task", { p_task: t.id });
  if (error) { rowEl?.classList.remove("removing"); return toast(friendly(error), true); }
  if (rowEl && !reduceMotion) await new Promise((r) => setTimeout(r, 280));
  await loadTasks();
  if ($("#modal-root .overlay")) closeModal();
  state.animate = false; route();
  toast(tx("رجعت المهمة للمهام"));
}
// gone for good (files included). Only the creator / their managers / admins.
async function purgeTask(t, rowEl = null) {
  const ok = await confirmDialog({ title: tx("حذف نهائي؟"), body: tx("«{title}» هتتحذف نهائيًا مع كل ملفاتها وتعليقاتها، ومش هتقدر ترجعها.", { title: t.title }), ok: tx("حذف نهائي") });
  if (!ok) return;
  rowEl?.classList.add("removing");
  try {
    const { data: files } = await sb.from("task_files").select("storage_path").eq("task_id", t.id);
    const { data: gone, error } = await sb.from("tasks").delete().eq("id", t.id).select("id");
    if (error) throw error;
    if (!gone?.length) throw new Error(tx("الحذف النهائي للأدمن بس"));
    if (files?.length) await sb.storage.from("task-files").remove(files.map((f) => f.storage_path));
  } catch (e) {
    rowEl?.classList.remove("removing");
    return toast(friendly(e), true);
  }
  if (rowEl && !reduceMotion) await new Promise((r) => setTimeout(r, 280));
  state.tasks = state.tasks.filter((x) => x.id !== t.id);
  state.archived = (state.archived || []).filter((x) => x.id !== t.id);
  if ($("#modal-root .overlay")) closeModal();
  route();
  toast("اتحذفت المهمة");
}
async function decideDelReq(r, approve) {
  if (approve && !(await confirmDialog({ title: tx("توافق على الإلغاء؟"), body: tx("المهمة هتتنقل للمهام الملغية مع سبب الطلب، وتقدر ترجعها بعدين."), ok: tx("موافق، ألغيها") }))) return;
  const { error } = await sb.rpc("decide_delete_request", { p_req: r.id, p_approve: approve });
  if (error) return toast(friendly(error), true);
  await loadTasks();
  if ($("#modal-root .overlay")) closeModal();
  state.animate = false; route();
  toast(approve ? tx("اتلغت المهمة واتنقلت للمهام الملغية") : tx("اترفض طلب الإلغاء"));
}
async function cancelDelReq(r) {
  const { error } = await sb.rpc("cancel_delete_request", { p_req: r.id });
  if (error) return toast(friendly(error), true);
  await loadTasks();
  if ($("#modal-root .overlay")) closeModal();
  state.animate = false; route();
  toast(tx("اتسحب طلب الإلغاء"));
}
const archBadge = (t) => `<span class="arch-badge ${t.archive_kind === "deleted" ? "del" : ""}">${icon(t.archive_kind === "deleted" ? "ban" : "archive", "sm")}${t.archive_kind === "deleted" ? tx("ملغية") : tx("مؤرشفة")}<em>${tx("{name} · {when}", { name: esc(profile(t.archived_by)?.full_name || "—"), when: timeAgo(t.archived_at) })}</em></span>`;
const archRowActions = (t) =>
  `${canRestoreTask(t) ? `<button class="row-restore" data-restore="${t.id}" title="${tx("استرجاع")}" aria-label="${tx("استرجاع")}">${icon("restore", "sm")}<span>${tx("استرجاع")}</span></button>` : ""}` +
  `${canPurgeTask() ? `<button class="row-del" data-purge="${t.id}" title="${tx("حذف نهائي")}" aria-label="${tx("حذف نهائي")}">${icon("trash", "sm")}</button>` : ""}`;

/* =====================================================================
   Projects
   ===================================================================== */
function projectStats(pid) {
  if (state.rollups) {
    const r = state.rollups.project.get(pid) || { total: 0, done: 0, overdue: 0, progress: 0, people: [] };
    return { total: r.total, done: r.done, open: r.total - r.done, overdue: r.overdue, progress: r.progress, people: r.people };
  }
  const ts = state.tasks.filter((t) => t.project_id === pid);
  const done = ts.filter((t) => t.status === "done").length;
  const progress = ts.length ? Math.round(ts.reduce((s, t) => s + (t.status === "done" ? 100 : t.progress), 0) / ts.length) : 0;
  const people = new Set(ts.flatMap((t) => t.assignees));
  return { total: ts.length, done, open: ts.length - done, overdue: ts.filter(isOverdue).length, progress, people: [...people] };
}

function ring(pct, color) {
  const r = 25, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
  return `<div class="ring" style="--c:${esc(color)}"><svg viewBox="0 0 58 58" aria-hidden="true">
    <circle class="bg" cx="29" cy="29" r="${r}"/>
    <circle class="fg" cx="29" cy="29" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${state.animate ? c.toFixed(1) : off.toFixed(1)}" data-off="${off.toFixed(1)}"/>
  </svg><b>${pct}%</b></div>`;
}

function renderProjects() {
  const all = state.projects;
  // projects per team (DB v36): defaults to my team, "all" shows everything
  const teamsOn = state.teamsReady && state.teams.length;
  if (teamsOn && state.projTeam === undefined) state.projTeam = myTeam() && all.some((p) => p.team_id === myTeam().id) ? myTeam().id : "";
  const inTeam = (p) => !teamsOn || !state.projTeam || (state.projTeam === "none" ? !p.team_id : p.team_id === state.projTeam);
  const active = all.filter((p) => p.status === "active" && inTeam(p));
  const archived = all.filter((p) => p.status === "archived" && inTeam(p));
  const shown = state.showArchived ? all.filter(inTeam) : active;
  const canCreate = isManager();

  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>المشاريع</h1><p>${tx("{n} مشروع نشط", { n: active.length })}${archived.length ? " · " + tx("{n} مؤرشف", { n: archived.length }) : ""}</p></div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        ${teamsOn ? `<select class="input sm" id="proj-team" aria-label="${tx("التيم")}"><option value="">${tx("كل التيمات")}</option>${state.teams.map((t) => `<option value="${t.id}" ${state.projTeam === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}<option value="none" ${state.projTeam === "none" ? "selected" : ""}>${tx("من غير تيم")}</option></select>` : ""}
        ${archived.length ? `<label class="check" style="margin:0"><input type="checkbox" id="show-arch" ${state.showArchived ? "checked" : ""}> إظهار المؤرشفة</label>` : ""}
        ${state.me.is_admin && all.length > 1 ? `<button class="btn" id="order-proj">${icon("sort")}${tx("ترتيب المشاريع")}</button>` : ""}
        ${canCreate ? `<button class="btn primary" id="new-proj">${icon("plus")}مشروع جديد</button>` : ""}
      </div>
    </div>
    ${shown.length ? `<div class="proj-grid ${state.animate ? "stagger" : ""}">
      ${shown.map((p, i) => {
        const s = projectStats(p.id);
        const lead = profile(p.lead_id);
        const ppl = s.people.map(profile).filter(Boolean);
        return `
        <div class="proj-card ${p.status === "archived" ? "archived" : ""}" style="--c:${esc(p.color)};--i:${Math.min(i, 12)}" data-proj="${p.id}" tabindex="0" role="link" aria-label="${esc(p.name)}">
          ${canEditProject(p) ? `<button class="proj-edit" data-edit-proj="${p.id}" title="تعديل المشروع" aria-label="تعديل المشروع">${icon("edit", "sm")}<span>تعديل</span></button>` : ""}
          <div class="proj-top">
            ${ring(s.progress, p.color)}
            <div class="grow"><h3><span class="proj-no">${String(all.indexOf(p) + 1).padStart(2, "0")}</span>${esc(p.name)}</h3>${teamsOn && p.team_id ? teamChip(teamById(p.team_id)) : ""}<p>${esc(p.description || (p.status === "archived" ? "مشروع مؤرشف" : "بدون وصف"))}</p></div>
          </div>
          <div class="proj-meta">
            <span>${icon("inbox", "sm")}${tx("{n} مفتوحة", { n: s.open })}</span>
            <span>${icon("check", "sm")}${tx("{n} مكتملة", { n: s.done })}</span>
            ${s.overdue ? `<span class="bad">${icon("flame", "sm")}${tx("{n} متأخرة", { n: s.overdue })}</span>` : ""}
          </div>
          <div class="proj-foot">
            <span>${lead ? tx("المسؤول: {name}", { name: esc(lead.full_name) }) : "بدون مسؤول"}</span>
            <span class="avatars">${ppl.slice(0, 5).map((x) => avatar(x, "sm")).join("")}${ppl.length > 5 ? `<span class="more">+${ppl.length - 5}</span>` : ""}</span>
          </div>
        </div>`;
      }).join("")}
    </div>` : `<div class="empty"><div class="ill">${icon("projects")}</div><b>مفيش مشاريع لسه</b>${canCreate ? 'اضغط "مشروع جديد" وابدأ تنظم مهام الفريق.' : "المدير هو اللي بيضيف المشاريع."}</div>`}`;

  const np = $("#new-proj"); if (np) np.onclick = () => openProjectModal();
  const pt = $("#proj-team"); if (pt) pt.onchange = () => { state.projTeam = pt.value; state.animate = true; renderProjects(); };
  const op = $("#order-proj"); if (op) op.onclick = openProjectOrder;
  const sa = $("#show-arch"); if (sa) sa.onchange = (e) => { state.showArchived = e.target.checked; state.animate = true; route(); };
  $$("[data-proj]").forEach((c) => {
    const go = () => { location.hash = `#/tasks?project=${c.dataset.proj}`; };
    c.onclick = (e) => { if (!e.target.closest("[data-edit-proj]")) go(); };
    c.onkeydown = (e) => { if (e.key === "Enter" && e.target === c) go(); };
  });
  $$("[data-edit-proj]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); openProjectModal(project(b.dataset.editProj)); });
}

// Drag rows by their grip to reorder them; onDrop gets the new order of row ids (data-sub / data-id)
function wireDragList(box, rowSel, onDrop) {
  box.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest(".sub-grip, .ns-grip"); if (!grip || !box.contains(grip)) return;
    const row = grip.closest(rowSel); if (!row) return;
    e.preventDefault();
    row.classList.add("dragging"); row.setPointerCapture(e.pointerId);
    let lastY = e.clientY;
    const onMove = (ev) => {
      const dy = ev.clientY - lastY; row.style.transform = `translateY(${dy}px)`;
      const sib = dy < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!sib || !sib.matches(rowSel)) return;
      const sr = sib.getBoundingClientRect(), rr = row.getBoundingClientRect();
      if ((dy < 0 && rr.top < sr.top + sr.height / 2) || (dy > 0 && rr.bottom > sr.top + sr.height / 2)) {
        dy < 0 ? sib.before(row) : sib.after(row);
        lastY = ev.clientY; row.style.transform = "";
      }
    };
    const onUp = () => {
      row.removeEventListener("pointermove", onMove); row.classList.remove("dragging"); row.style.transform = "";
      onDrop($$(rowSel, box).map((r) => r.dataset.sub || r.dataset.id));
    };
    row.addEventListener("pointermove", onMove);
    row.addEventListener("pointerup", onUp, { once: true });
    row.addEventListener("pointercancel", onUp, { once: true });
  });
}

// Admin: drag (or use the arrows) to set the project order; it's used on every page
function openProjectOrder() {
  let list = [...state.projects];
  const ov = openModal(`
    <h2>${tx("ترتيب المشاريع")}</h2>
    <p class="meta" style="margin:-4px 0 14px">${tx("اسحب المشروع أو استخدم الأسهم. الترتيب ده هيظهر بيه في كل السستم: المهام، والتقرير الأسبوعي، والملفات.")}</p>
    <ol class="po-list" id="po-list"></ol>
    <p class="err" id="po-err"></p>
    <div class="modal-foot"><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>إلغاء</button>
      <button type="button" class="btn primary" id="po-save">${icon("check", "sm")}${tx("حفظ الترتيب")}</button>
    </div>`, { label: tx("ترتيب المشاريع") });
  const box = $("#po-list", ov);
  const draw = (focusId) => {
    box.innerHTML = list.map((p, i) => `
      <li class="po-row ${p.status === "archived" ? "archived" : ""}" data-id="${p.id}" style="--c:${esc(p.color || "#0B6FC4")}">
        <span class="po-grip" aria-hidden="true">${icon("grip", "sm")}</span>
        <b class="po-no">${String(i + 1).padStart(2, "0")}</b>
        <i class="po-dot"></i>
        <span class="po-name">${esc(p.name)}${p.status === "archived" ? ` <small>${tx("(مؤرشف)")}</small>` : ""}</span>
        <button type="button" class="icon-btn" data-up="${i}" ${i ? "" : "disabled"} aria-label="${tx("لفوق")}">${icon("chev", "sm")}</button>
        <button type="button" class="icon-btn po-down" data-down="${i}" ${i < list.length - 1 ? "" : "disabled"} aria-label="${tx("لتحت")}">${icon("chev", "sm")}</button>
      </li>`).join("");
    const move = (i, d) => { const [x] = list.splice(i, 1); list.splice(i + d, 0, x); draw(x.id); };
    $$("[data-up]", box).forEach((b) => b.onclick = () => move(+b.dataset.up, -1));
    $$("[data-down]", box).forEach((b) => b.onclick = () => move(+b.dataset.down, 1));
    if (focusId) { const r = $(`[data-id="${focusId}"]`, box); r?.classList.add("moved"); r?.scrollIntoView({ block: "nearest" }); }
  };
  // pointer drag on the grip: swap with neighbours as the row passes their middle
  box.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest(".po-grip"); if (!grip) return;
    const row = grip.closest(".po-row"); e.preventDefault();
    row.classList.add("dragging"); row.setPointerCapture(e.pointerId);
    let lastY = e.clientY;
    const onMove = (ev) => {
      const dy = ev.clientY - lastY; row.style.transform = `translateY(${dy}px)`;
      const sib = dy < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!sib) return;
      const sr = sib.getBoundingClientRect(), rr = row.getBoundingClientRect();
      if ((dy < 0 && rr.top < sr.top + sr.height / 2) || (dy > 0 && rr.bottom > sr.top + sr.height / 2)) {
        dy < 0 ? sib.before(row) : sib.after(row);
        lastY = ev.clientY; row.style.transform = "";
        $$(".po-row", box).forEach((r, i) => { $(".po-no", r).textContent = String(i + 1).padStart(2, "0"); });
      }
    };
    const onUp = () => {
      row.removeEventListener("pointermove", onMove); row.classList.remove("dragging"); row.style.transform = "";
      const ids = $$(".po-row", box).map((r) => r.dataset.id);
      list = ids.map((id) => list.find((p) => p.id === id)); draw(row.dataset.id);
    };
    row.addEventListener("pointermove", onMove);
    row.addEventListener("pointerup", onUp, { once: true });
    row.addEventListener("pointercancel", onUp, { once: true });
  });
  draw();
  $("[data-close]", ov).onclick = closeModal;
  $("#po-save", ov).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    const { error } = await sb.rpc("reorder_projects", { p_ids: list.map((p) => p.id) });
    if (error) { b.disabled = false; $("#po-err", ov).textContent = friendly(error); return; }
    await loadProjects(); closeModal(); state.animate = true; route(); toast(tx("اتحفظ ترتيب المشاريع"));
  };
}

function openProjectModal(p = null) {
  const isNew = !p;
  const color = p?.color || PROJECT_COLORS[state.projects.length % PROJECT_COLORS.length];
  const leads = state.profiles.filter((x) => x.active);
  const ov = openModal(`
    <h2>${isNew ? "مشروع جديد" : "تعديل المشروع"}</h2>
    <form id="pf2">
      <label class="field"><span>اسم المشروع</span><input class="input" name="name" maxlength="120" value="${esc(p?.name || "")}" required></label>
      <label class="field"><span>الوصف</span><textarea class="input" name="description" style="min-height:80px">${esc(p?.description || "")}</textarea></label>
      <label class="field"><span>المسؤول عن المشروع</span>
        <select class="input" name="lead_id"><option value="">بدون</option>
          ${leads.map((x) => `<option value="${x.id}" ${x.id === (p ? p.lead_id : state.me.id) ? "selected" : ""}>${esc(x.full_name)}${x.job_title ? " — " + esc(x.job_title) : ""}</option>`).join("")}
        </select></label>
      ${state.teamsReady && state.teams.length ? `<label class="field"><span>${tx("التيم")}</span><select class="input" name="team_id"><option value="">${tx("من غير تيم")}</option>${state.teams.map((t) => `<option value="${t.id}" ${(p ? p.team_id : myTeam()?.id) === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` : ""}
      <div class="field"><span>اللون</span>
        <div class="swatches" role="radiogroup" aria-label="لون المشروع">
          ${PROJECT_COLORS.map((c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${c === color ? "checked" : ""} aria-label="${c}"><span></span></label>`).join("")}
        </div></div>
      ${!isNew ? `<label class="check"><input type="checkbox" name="archived" ${p.status === "archived" ? "checked" : ""}> مشروع مؤرشف (مش هيظهر في اختيارات المهام الجديدة)</label>` : ""}
      <p class="err" id="pf2-err"></p>
      <div class="modal-foot">
        ${!isNew && canDeleteProject(p) ? `<button type="button" class="btn danger ghost" id="del-proj">حذف المشروع</button>` : ""}<span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn primary" type="submit">${isNew ? "إنشاء المشروع" : "حفظ"}</button>
      </div>
    </form>`, { label: isNew ? "مشروع جديد" : "تعديل المشروع" });
  $("[data-close]", ov).onclick = closeModal;
  const err = (m) => { $("#pf2-err").textContent = ""; requestAnimationFrame(() => $("#pf2-err").textContent = m); };
  $("#pf2").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const row = {
      name: String(f.get("name")).trim(),
      description: String(f.get("description")).trim() || null,
      lead_id: f.get("lead_id") || null,
      color: f.get("color") || color,
    };
    if (f.has("team_id")) row.team_id = f.get("team_id") || null;
    if (!row.name) return err("اكتب اسم المشروع");
    if (!isNew) row.status = f.has("archived") ? "archived" : "active";
    const btn = e.submitter; btn.disabled = true;
    try {
      const { error } = isNew
        ? await sb.from("projects").insert({ ...row, created_by: state.me.id })
        : await sb.from("projects").update(row).eq("id", p.id);
      if (error) throw error;
      await loadProjects(); closeModal(); state.animate = true; route();
      toast(isNew ? "اتعمل المشروع" : "اتحفظ المشروع");
    } catch (ex) { err(friendly(ex)); btn.disabled = false; }
  };
  const del = $("#del-proj", ov);
  if (del) del.onclick = async () => {
    const n = state.tasks.filter((t) => t.project_id === p.id).length;
    const ok = await confirmDialog({ title: tx("حذف مشروع «{name}»؟", { name: p.name }), body: n ? tx("المهام ({n}) مش هتتحذف، هتفضل من غير مشروع.", { n }) : "", ok: "حذف" });
    if (!ok) return;
    const { data, error } = await sb.from("projects").delete().eq("id", p.id).select("id");
    if (error) return err(friendly(error));
    if (!data?.length) return err("مش مسموح لك تحذف المشروع ده");
    await Promise.all([loadProjects(), loadTasks()]);
    closeModal(); state.animate = true; route(); toast("اتحذف المشروع");
  };
}

/* =====================================================================
   Preferences sync (language + theme follow the account)
   ===================================================================== */
function syncPrefsFromProfile() {
  const me = state.me;
  if (me.pref_lang && me.pref_lang !== LANG) setLang(me.pref_lang);
  if (me.pref_theme && me.pref_theme !== THEME) setTheme(me.pref_theme);
  if (!me.pref_lang || !me.pref_theme) savePrefs();
}
function savePrefs() {
  if (!state.me) return;
  sb.from("profiles").update({ pref_lang: LANG, pref_theme: THEME }).eq("id", state.me.id)
    .then(({ error }) => { if (!error) { state.me.pref_lang = LANG; state.me.pref_theme = THEME; } });
}

function timeAgo(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return tx("دلوقتي");
  if (s < 3600) return tx("من {n} دقيقة", { n: Math.floor(s / 60) });
  if (s < 86400) return tx("من {n} ساعة", { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return tx("من {n} يوم", { n: Math.floor(s / 86400) });
  return fmtDate(d);
}
const debounced = (() => { const timers = new Map(); return (fn, ms = 250) => { clearTimeout(timers.get(fn)); timers.set(fn, setTimeout(fn, ms)); }; })();

/* =====================================================================
   Notifications
   ===================================================================== */
async function loadNotifs() {
  const { data, error } = await sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(60);
  if (!error) state.notifs = data || [];
}
const unreadCount = () => state.notifs.filter((n) => !n.read_at).length;

function notifText(n) {
  const actor = `<b>${esc(profile(n.actor_id)?.full_name || tx("حد من الفريق"))}</b>`;
  const title = `<b>«${esc(n.data?.title || "")}»</b>`;
  switch (n.type) {
    case "assigned": return tx("{actor} أسند لك مهمة {title}", { actor, title });
    case "comment": return tx("{actor} علّق على {title}", { actor, title });
    case "completed": return tx("{actor} خلّص مهمة {title}", { actor, title });
    case "due_soon": return tx("موعد تسليم {title} بكرة", { title });
    case "mention": return tx("{actor} عمل لك منشن في {title}", { actor, title });
    case "delete_request": return tx("{actor} طالب يلغي {title} — وافق أو ارفض", { actor, title }) + (n.data?.reason ? ` — ${esc(n.data.reason)}` : "");
    case "okr": return tx("{actor} حط لك هدف جديد {title}", { actor, title });
    case "kudos": return tx("{actor} شكرك", { actor }) + (n.data?.reason ? ` — ${esc(n.data.reason)}` : "");
    case "one_on_one": { const at = n.data?.at ? `<b>${esc(new Date(n.data.at).toLocaleString(LOCALE(), { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }))}</b>` : "";
      switch (n.data?.kind) {
        case "scheduled": return tx("{actor} حدد معاك اجتماع فردي، أول مرة {at}", { actor, at });
        case "done": return tx("خلص الاجتماع الفردي مع {actor} — {n} نقطة متفق عليها", { actor, n: `<b>${esc(n.data?.actions ?? 0)}</b>` });
        case "day": return tx("اجتماعك الفردي مع {actor} {at} — ضيف نقطك", { actor, at });
        case "hour": return tx("اجتماعك الفردي مع {actor} كمان أقل من ساعة", { actor });
        case "moved": return tx("{actor} غيّر ميعاد الاجتماع الفردي لـ {at}", { actor, at });
        case "cancelled": return tx("{actor} لغى الاجتماع الفردي بتاع {at}", { actor, at });
        default: return tx("اجتماع فردي");
      } }
    case "milestone": return tx("{actor} ضافك على الهدف المرحلي {title}", { actor, title });
    case "delete_decision": return n.data?.approved ? tx("{actor} وافق على إلغاء {title}", { actor, title }) : tx("{actor} رفض إلغاء {title}", { actor, title });
    case "handoff": { const k = n.data?.kind, who = n.data?.user_id ? `<b>${esc(profile(n.data.user_id)?.full_name || "")}</b>` : "", why = n.data?.reason ? ` — ${esc(n.data.reason)}` : "";
      return k === "request" ? tx("{actor} من تيم تاني عايز يسندلك {title} — اقبل أو ارفض", { actor, title })
        : k === "accepted" ? tx("{title} اتقبلت، وهتبقى مع {who}", { title, who: who || actor })
        : k === "escalated" ? tx("{actor} رفض {title} — محتاج قرارك", { actor, title }) + why
        : k === "rejected" ? tx("{actor} رفض {title}", { actor, title }) + why
        : k === "moved" ? tx("{actor} حوّل {title} لـ {who}", { actor, title, who }) : title; }
    case "absent": return tx("اتسجلت غايب عن استاند أب {day} ({pts} نقاط)", { day: `<b>${esc(n.data?.day ? fmtDayShort(n.data.day) : "")}</b>`, pts: PTS.absent });
    case "thanks": return tx("{actor} اداك {pts} نقطة شكر", { actor, pts: `<b>+${esc(n.data?.points ?? "")}</b>` }) + (n.data?.reason ? ` — ${esc(n.data.reason)}` : "");
    case "approval": return n.data?.kind === "request" ? tx("{actor} خلّص {title} — وافق أو رجّعها", { actor, title })
      : n.data?.kind === "approved" ? tx("{actor} وافق على تسليم {title}", { actor, title })
      : tx("{actor} رجّع {title}", { actor, title }) + (n.data?.note ? ` — ${esc(n.data.note)}` : "");
    case "escalation": return tx("{title} عند {who} متأخرة {n} يوم", { title, who: actor, n: `<b>${esc(n.data?.days ?? 2)}</b>` });
    case "unblocked": return tx("{b} خلصت — تقدر تبدأ {title}", { b: `<b>«${esc(n.data?.blocker || "")}»</b>`, title });
    case "digest": return tx("فريقك الأسبوع ده: {d} اتسلمت، {l} متأخرة، {b} حاجة معطلاهم", { d: `<b>${esc(n.data?.done ?? 0)}</b>`, l: `<b>${esc(n.data?.late ?? 0)}</b>`, b: `<b>${esc(n.data?.blockers ?? 0)}</b>` });
    case "blocker": return tx("{actor} عنده حاجة معطلاه", { actor }) + (n.data?.excerpt ? ` — ${esc(n.data.excerpt)}` : "");
    case "birthday": return tx("النهارده عيد ميلاد {name} 🎂 قوله كل سنة وانت طيب!", { name: `<b>${esc(n.data?.name || "")}</b>` });
    default: return title;
  }
}

function renderBell(ring = false) {
  const slot = $("#bell-slot");
  if (!slot) return;
  const n = unreadCount();
  slot.innerHTML = `<button class="icon-btn bell ${ring ? "ring" : ""}" id="bell" title="الإشعارات" aria-label="الإشعارات" aria-haspopup="dialog">${icon("bell")}${n ? `<span class="badge">${n > 9 ? "9+" : n}</span>` : ""}</button>`;
  $("#bell").onclick = (e) => { e.stopPropagation(); toggleNotifPanel(); };
  if ($("#notif-panel")) toggleNotifPanel(true);
}

function toggleNotifPanel(refresh = false) {
  let panel = $("#notif-panel");
  if (panel && !refresh) { panel.classList.add("closing"); setTimeout(() => panel.remove(), reduceMotion ? 0 : 160); return; }
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "notif-panel"; panel.className = "notif-panel";
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "الإشعارات");
    document.body.append(panel);
  }
  const items = state.notifs;
  panel.innerHTML = `
    <div class="np-head"><b>الإشعارات</b>${unreadCount() ? `<button class="btn ghost sm" id="np-read">تحديد الكل كمقروء</button>` : ""}</div>
    <div class="np-list">${items.length ? items.map((n) => {
      const actor = profile(n.actor_id);
      return `<button class="np-item ${n.read_at ? "" : "unread"}" data-n="${n.id}">
        <span class="np-ico t-${n.type}">${actor ? avatar(actor, "sm") : icon(n.type === "due_soon" ? "clock" : n.type === "absent" ? "calendar" : n.type === "thanks" ? "trophy" : n.type === "okr" ? "target" : n.type === "milestone" ? "flag" : n.type === "one_on_one" ? "meet" : n.type === "kudos" ? "trophy" : n.type === "digest" ? "chart" : n.type === "escalation" ? "flame" : "bell", "sm")}</span>
        <span class="np-body"><span class="np-text">${notifText(n)}</span>
          ${n.type === "comment" && n.data?.excerpt ? `<span class="np-ex">${esc(n.data.excerpt)}</span>` : ""}
          <small>${timeAgo(n.created_at)}</small></span>
      </button>`;
    }).join("") : `<div class="np-empty">${icon("bell")}<b>مفيش إشعارات</b><span>هتوصلك هنا لما حد يسند لك مهمة أو يعلّق عليها أو موعد يقرّب.</span></div>`}</div>`;
  const rd = $("#np-read", panel);
  if (rd) rd.onclick = async (e) => {
    e.stopPropagation();
    const now = new Date().toISOString();
    state.notifs.forEach((n) => { n.read_at = n.read_at || now; });
    renderBell();
    await sb.from("notifications").update({ read_at: now }).eq("user_id", state.me.id).is("read_at", null);
  };
  $$("[data-n]", panel).forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    const n = state.notifs.find((x) => x.id === b.dataset.n);
    toggleNotifPanel();
    if (n && !n.read_at) {
      n.read_at = new Date().toISOString(); renderBell();
      sb.from("notifications").update({ read_at: n.read_at }).eq("id", n.id).then(() => {});
    }
    if (n && n.type === "one_on_one") { location.hash = "#/oneonone?m=" + (n.data?.meeting_id || ""); if (currentRoute().page === "oneonone") renderOneOnOne(); }
    else if (n && n.type === "kudos") { /* nothing to open */ }
    else if (n && n.type === "digest") { location.hash = "#/team"; }
    else if (n && n.type === "birthday" && n.data?.user_id) { location.hash = `#/chat?with=${n.data.user_id}`; }
    else if (n && n.type === "blocker") { state.suDay = n.data?.day || cairoToday(); location.hash = "#/standup"; if (currentRoute().page === "standup") route(); }
    else if (n && n.type === "okr") { state.okrTab = "mine"; state.okrQ = ""; location.hash = "#/okrs"; if (currentRoute().page === "okrs") route(); }
    else if (n && n.type === "milestone") { if (msById(n.data?.milestone_id)) openMilestone(n.data.milestone_id); else location.hash = "#/milestones"; }
    else if (n && (n.type === "absent" || n.type === "thanks")) { state.att.tab = "me"; location.hash = "#/attendance"; if (currentRoute().page === "attendance") route(); }
    else if (n?.task_id && findTask(n.task_id)) openTask(n.task_id);
    else toast("المهمة دي مبقتش موجودة", true);
  });
}
document.addEventListener("click", (e) => {
  const p = $("#notif-panel");
  if (p && !p.contains(e.target) && !e.target.closest("#bell")) toggleNotifPanel();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#notif-panel")) toggleNotifPanel(); });

/* =====================================================================
   Task drawer extras: checklist, comments, activity (live)
   ===================================================================== */
let drawerCh = null, drawerDirty = false;
function cleanupDrawer() {
  if (drawerCh) { sb.removeChannel(drawerCh); drawerCh = null; }
  if (drawerDirty) {
    drawerDirty = false;
    loadTasks().then(() => { state.animate = false; route(); }).catch(console.error);
  }
}

const ACT_ICON = {
  created: "plus", status: "tasks", progress: "team", deadline: "calendar", title: "edit", priority: "flame",
  project: "projects", assigned: "users", unassigned: "users", file_added: "clip", file_removed: "clip",
  subtask_added: "checklist", subtask_done: "check", subtask_undone: "checklist",
  archived: "archive", deleted: "trash", restored: "restore", delete_requested: "trash", delete_rejected: "close",
};
function activityText(a) {
  const actor = `<b>${esc(profile(a.actor_id)?.full_name || tx("النظام"))}</b>`;
  const d = a.details || {};
  const q = (x) => `<b>«${esc(x ?? "")}»</b>`;
  const person = (id) => `<b>${esc(profile(id)?.full_name || "—")}</b>`;
  const st = (k) => `<span class="pill s-${esc(k)}">${tx(STATUS[k] || k)}</span>`;
  switch (a.action) {
    case "created": return tx("{a} أنشأ المهمة", { a: actor });
    case "status": return tx("{a} غيّر الحالة من {from} إلى {to}", { a: actor, from: st(d.from), to: st(d.to) });
    case "progress": return tx("{a} حدّث الإنجاز إلى {n}%", { a: actor, n: d.to });
    case "deadline": return d.to ? tx("{a} غيّر الموعد إلى {d}", { a: actor, d: `<b>${fmtDate(d.to)}</b>` }) : tx("{a} شال الموعد النهائي", { a: actor });
    case "title": return tx("{a} غيّر العنوان إلى {t}", { a: actor, t: q(d.to) });
    case "priority": return tx("{a} غيّر الأولوية إلى {p}", { a: actor, p: `<b>${tx(PRIORITY[d.to] || d.to)}</b>` });
    case "project": return d.to ? tx("{a} نقل المهمة لمشروع {p}", { a: actor, p: q(d.to) }) : tx("{a} شال المهمة من المشروع", { a: actor });
    case "assigned": return tx("{a} أسند المهمة إلى {u}", { a: actor, u: person(d.user_id) });
    case "unassigned": return tx("{a} شال {u} من المهمة", { a: actor, u: person(d.user_id) });
    case "file_added": return tx("{a} رفع ملف {f}", { a: actor, f: q(d.name) });
    case "file_removed": return tx("{a} حذف ملف {f}", { a: actor, f: q(d.name) });
    case "subtask_added": return tx("{a} أضاف خطوة {s}", { a: actor, s: q(d.title) });
    case "subtask_done": return tx("{a} خلّص خطوة {s}", { a: actor, s: q(d.title) });
    case "subtask_undone": return tx("{a} رجّع خطوة {s} لغير مكتملة", { a: actor, s: q(d.title) });
    case "archived": return tx("{a} أرشف المهمة", { a: actor });
    case "deleted": case "cancelled": return tx("{a} لغى المهمة", { a: actor }) + (d.reason ? ` — ${q(d.reason)}` : "");
    case "cancel_requested": return tx("{a} طلب إلغاء المهمة", { a: actor }) + (d.reason ? ` — ${q(d.reason)}` : "");
    case "cancel_rejected": return tx("{a} رفض طلب الإلغاء", { a: actor });
    case "handoff_requested": return tx("{a} طلب يسند المهمة لـ {b} من تيم تاني", { a: actor, b: q(profile(d.user_id)?.full_name || "") });
    case "handoff_accepted": return tx("المهمة اتقبلت وبقت مع {b}", { b: q(profile(d.user_id)?.full_name || "") });
    case "handoff_escalated": return tx("{a} رفض المهمة وراحت لمدير تيمه", { a: actor }) + (d.reason ? ` — ${q(d.reason)}` : "");
    case "handoff_rejected": return tx("{a} رفض المهمة", { a: actor }) + (d.reason ? ` — ${q(d.reason)}` : "");
    case "restored": return tx("{a} رجّع المهمة من الأرشيف", { a: actor });
    case "delete_requested": return tx("{a} طلب حذف المهمة", { a: actor }) + (d.reason ? ` — ${q(d.reason)}` : "");
    case "delete_rejected": return tx("{a} رفض طلب الحذف", { a: actor });
    default: return esc(a.action);
  }
}

function wireDrawerExtras(t, ov, work) {
  const range = $("input[name=progress]", ov);

  // ---- checklist
  const subList = $("#sub-list", ov);
  let subs = [];
  const refreshProgress = async () => {
    const { data } = await sb.from("tasks").select("progress").eq("id", t.id).single();
    if (data && ov.isConnected) {
      const was = t.progress;
      t.progress = data.progress; range.value = data.progress; $("#pv", ov).textContent = data.progress + "%";
      if (data.progress === 100 && was !== 100 && work) ov._offerDone?.();
    }
  };
  const renderSubs = () => {
    if (!ov.isConnected) return;
    const done = subs.filter((x) => x.done).length;
    $("#sub-count", ov).textContent = subs.length ? `${done}/${subs.length}` : "";
    const bar = $("#sub-bar", ov);
    bar.hidden = !subs.length;
    if (subs.length) $("i", bar).style.width = (done * 100 / subs.length) + "%";
    const auto = subs.length > 0;
    range.disabled = auto || !work;
    $("#pv-hint", ov).hidden = !auto;
    subList.innerHTML = subs.length ? subs.map((x) => `
      <div class="sub ${x.done ? "done" : ""}" data-sub="${x.id}">
        ${work && subs.length > 1 ? `<span class="sub-grip" title="${tx("اسحب عشان تغيّر الترتيب")}" aria-hidden="true">${icon("grip", "sm")}</span>` : ""}
        <label><input type="checkbox" ${x.done ? "checked" : ""} ${work ? "" : "disabled"}><span class="box">${icon("check", "sm")}</span><span class="txt">${esc(x.title)}</span></label>
        ${work ? `<button type="button" class="sub-edit" data-sedit="${x.id}" aria-label="${tx("تعديل الخطوة")}" title="${tx("تعديل الخطوة")}">${icon("edit", "sm")}</button>
        <button type="button" class="sub-del" data-sdel="${x.id}" aria-label="حذف الخطوة">${icon("close", "sm")}</button>` : ""}
      </div>`).join("")
      : `<p class="meta" style="margin:0">مفيش خطوات لسه. قسّم المهمة لخطوات صغيرة ونسبة الإنجاز هتتحسب لوحدها.</p>`;
    $$("input[type=checkbox]", subList).forEach((cb) => cb.onchange = async () => {
      const id = cb.closest("[data-sub]").dataset.sub, it = subs.find((x) => x.id === id);
      it.done = cb.checked; renderSubs(); drawerDirty = true;
      const { error } = await sb.from("task_subtasks").update({ done: it.done }).eq("id", id);
      if (error) { it.done = !it.done; renderSubs(); return toast(friendly(error), true); }
      refreshProgress();
    });
    $$("[data-sedit]", subList).forEach((b) => b.onclick = () => editSub(b.closest(".sub"), subs.find((x) => x.id === b.dataset.sedit)));
    $$("[data-sdel]", subList).forEach((b) => b.onclick = async () => {
      const id = b.dataset.sdel, row = b.closest(".sub");
      row.classList.add("removing");
      const { error } = await sb.from("task_subtasks").delete().eq("id", id);
      if (error) { row.classList.remove("removing"); return toast(friendly(error), true); }
      subs = subs.filter((x) => x.id !== id); drawerDirty = true; renderSubs(); refreshProgress();
    });
  };
  // rename a step in a small popup
  const editSub = async (row, it) => {
    if (!it) return;
    const v = await promptDialog({ title: tx("تعديل الخطوة"), label: tx("نص الخطوة"), value: it.title });
    if (v == null || v === it.title || !ov.isConnected) return;
    const old = it.title; it.title = v; renderSubs();
    const { error } = await sb.from("task_subtasks").update({ title: v }).eq("id", it.id);
    if (error) { it.title = old; renderSubs(); return toast(friendly(error), true); }
    drawerDirty = true; toast(tx("اتعدلت الخطوة"));
  };
  // reorder by dragging the grip; positions are saved as 0..n-1
  if (work) wireDragList(subList, ".sub", async (ids) => {
    const before = subs.map((x) => x.id).join();
    subs = ids.map((id) => subs.find((x) => x.id === id)).filter(Boolean);
    if (subs.map((x) => x.id).join() === before) return;
    renderSubs();
    const changed = subs.map((x, i) => ({ x, i })).filter(({ x, i }) => x.position !== i);
    const res = await Promise.all(changed.map(({ x, i }) => sb.from("task_subtasks").update({ position: i }).eq("id", x.id)));
    const err = res.find((r) => r.error)?.error;
    if (err) { toast(friendly(err), true); return loadSubs(); }
    changed.forEach(({ x, i }) => { x.position = i; });
    drawerDirty = true;
  });
  const loadSubs = async () => {
    const { data } = await sb.from("task_subtasks").select("*").eq("task_id", t.id).order("position").order("created_at");
    subs = data || []; renderSubs();
  };
  const addInput = $("#sub-new", ov);
  const addSub = async () => {
    const title = addInput.value.trim();
    if (!title) return;
    addInput.value = ""; addInput.focus();
    const pos = subs.reduce((m, x) => Math.max(m, (x.position ?? 0) + 1), subs.length);
    const { data, error } = await sb.from("task_subtasks").insert({ task_id: t.id, title, position: pos }).select().single();
    if (error) return toast(friendly(error), true);
    if (!subs.some((x) => x.id === data.id)) subs.push(data);
    drawerDirty = true; renderSubs(); refreshProgress();
  };
  if (addInput) {
    addInput.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); addSub(); } };
    $("#sub-add-btn", ov).onclick = addSub;
  }

  // ---- comments
  const cList = $("#c-list", ov);
  const loadComments = async () => {
    const { data, error } = await sb.from("task_comments").select("*").eq("task_id", t.id).order("created_at");
    if (!ov.isConnected) return;
    if (error) { cList.innerHTML = `<p class="err">${esc(friendly(error))}</p>`; return; }
    $("#c-count", ov).textContent = data.length || "";
    cList.innerHTML = data.length ? data.map((c) => {
      const u = profile(c.user_id), mine = c.user_id === state.me.id;
      return `<div class="comment ${mine ? "mine" : ""}">${avatar(u, "sm")}
        <div class="c-body"><div class="c-meta"><b>${esc(u?.full_name || "—")}</b><small title="${fmtDateTime(c.created_at)}">${timeAgo(c.created_at)}</small>
          ${mine || state.me.is_admin ? `<button class="c-del" data-cdel="${c.id}" aria-label="حذف التعليق">${icon("trash", "sm")}</button>` : ""}</div>
          <p>${commentHtml(c)}</p></div></div>`;
    }).join("") : `<p class="meta" style="margin:0 0 12px">مفيش تعليقات لسه. ابدأ النقاش هنا.</p>`;
    cList.scrollTop = cList.scrollHeight;
    $$("[data-cdel]", cList).forEach((b) => b.onclick = async () => {
      const { error: e2 } = await sb.from("task_comments").delete().eq("id", b.dataset.cdel);
      if (e2) return toast(friendly(e2), true);
      loadComments();
    });
  };
  const cForm = $("#c-form", ov), ta = cForm && $("textarea", cForm);
  if (cForm) {
  const mention = wireMentions(ta, cForm, mentionCandidates(t));
  ta.addEventListener("keydown", (e) => { if (e.defaultPrevented) return; if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); cForm.requestSubmit(); } });
  ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 180) + "px"; };
  cForm.onsubmit = async (e) => {
    e.preventDefault();
    const body = ta.value.trim();
    if (!body) return;
    const btn = $("button", cForm); btn.disabled = true;
    const { error } = await sb.from("task_comments").insert({ task_id: t.id, body, user_id: state.me.id, mentions: mention.ids(body) });
    btn.disabled = false;
    if (error) return toast(friendly(error), true);
    ta.value = ""; ta.style.height = ""; mention.reset();
    drawerDirty = true;
    loadComments();
  };
  }

  // ---- activity
  const aList = $("#a-list", ov);
  const loadActivity = async () => {
    const { data } = await sb.from("task_activity").select("*").eq("task_id", t.id).order("created_at", { ascending: false }).limit(100);
    if (!ov.isConnected) return;
    aList.innerHTML = (data || []).length ? data.map((a) => `
      <div class="tl-item"><span class="tl-dot a-${esc(a.action)}">${icon(ACT_ICON[a.action] || "history", "sm")}</span>
        <div><p>${activityText(a)}</p><small>${timeAgo(a.created_at)} · ${fmtDateTime(a.created_at)}</small></div></div>`).join("")
      : `<p class="meta">مفيش نشاط مسجل.</p>`;
  };

  // ---- tabs
  $$("[data-dtab]", ov).forEach((b) => b.onclick = () => {
    $$("[data-dtab]", ov).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); });
    $("#dtab-comments", ov).hidden = b.dataset.dtab !== "comments";
    $("#dtab-activity", ov).hidden = b.dataset.dtab !== "activity";
    if (b.dataset.dtab === "activity") loadActivity();
  });

  loadSubs(); loadComments();
  drawerCh = sb.channel("task-" + t.id)
    .on("postgres_changes", { event: "*", schema: "public", table: "task_comments", filter: `task_id=eq.${t.id}` }, () => debounced(loadComments))
    .on("postgres_changes", { event: "*", schema: "public", table: "task_subtasks", filter: `task_id=eq.${t.id}` }, () => debounced(loadSubs))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "task_activity", filter: `task_id=eq.${t.id}` }, () => {
      if (!$("#dtab-activity", ov)?.hidden) debounced(loadActivity);
    })
    .subscribe();
}

/* =====================================================================
   Task numbers + task links (blocked by / follow-up of)
   ===================================================================== */
const tnoHtml = (t) => t?.task_no ? `<span class="tno" dir="ltr">#${t.task_no}</span>` : "";
const LINK_KINDS = {
  blocked_by: { out: "متوقفة على", in: "مستنياها", ic: "lock" },
  follows: { out: "تكميلية لـ", in: "ليها تكملة", ic: "link" },
};
async function loadLinks() {
  const { data, error } = await sb.from("task_links").select("*");
  state.linksReady = !error; // false until DB migration v18 adds the table
  if (error) { state.links = []; state.linkBrief = new Map(); return; }
  state.links = data || [];
  // the other end of a link may be a task I can't open: fetch just its number/title/status
  const known = new Set(state.tasks.map((t) => t.id));
  const missing = [...new Set(state.links.flatMap((l) => [l.task_id, l.other_id]))].filter((id) => !known.has(id));
  state.linkBrief = new Map();
  if (missing.length) {
    const { data: brief } = await sb.rpc("linked_tasks_brief", { p_ids: missing });
    (brief || []).forEach((b) => state.linkBrief.set(b.id, { ...b, hidden: true }));
  }
}
const taskLite = (id) => state.tasks.find((t) => t.id === id) || state.linkBrief?.get(id) || null;
// every link touching a task, seen from that task's side
function linksOf(id) {
  return (state.links || []).filter((l) => l.task_id === id || l.other_id === id).map((l) => {
    const out = l.task_id === id, otherId = out ? l.other_id : l.task_id;
    return { l, out, otherId, other: taskLite(otherId), label: LINK_KINDS[l.kind][out ? "out" : "in"], ic: LINK_KINDS[l.kind].ic };
  });
}
// unfinished tasks this one is waiting on
const blockersOf = (t) => linksOf(t.id).filter((x) => x.out && x.l.kind === "blocked_by" && x.other && x.other.status !== "done");

function linkChipsHtml(t) {
  const ls = linksOf(t.id);
  if (!ls.length) return "";
  const bl = blockersOf(t);
  if (bl.length) return `<span class="kb-blocked" title="${esc(bl.map((x) => `#${x.other.task_no} ${x.other.title}`).join("\n"))}">${icon("lock", "sm")}${tx("متوقفة على")} <bdi dir="ltr">${bl.map((x) => "#" + x.other.task_no).join(" ")}</bdi></span>`;
  return `<span class="kb-links" title="${esc(ls.map((x) => `${tx(x.label)} #${x.other?.task_no ?? "?"}`).join("\n"))}">${icon("link", "sm")}${ls.length}</span>`;
}

// search box that picks a task (by #number or title)
function wireTaskPicker(root, { exclude = new Set(), onPick }) {
  const input = $(".tp-input", root), box = $(".tp-results", root);
  const render = () => {
    const raw = input.value.trim().toLowerCase().replace(/^#/, "");
    if (!raw) { box.hidden = true; box.innerHTML = ""; return; }
    const hits = state.tasks.filter((t) => !exclude.has(t.id) && (String(t.task_no || "") === raw || String(t.task_no || "").startsWith(raw) && /^\d+$/.test(raw) || t.title.toLowerCase().includes(raw)))
      .sort((a, b) => (String(b.task_no) === raw) - (String(a.task_no) === raw) || (b.task_no || 0) - (a.task_no || 0)).slice(0, 8);
    box.hidden = false;
    box.innerHTML = hits.length ? hits.map((t) => `<button type="button" class="tp-hit" data-tp="${t.id}">${tnoHtml(t)}<span>${esc(t.title)}</span>${statusPill(t)}</button>`).join("")
      : `<p class="meta" style="margin:8px 10px">${tx("مفيش مهمة بالرقم أو الاسم ده")}</p>`;
    $$("[data-tp]", box).forEach((b) => b.onmousedown = (e) => { e.preventDefault(); input.value = ""; box.hidden = true; onPick(b.dataset.tp); });
  };
  input.oninput = render;
  input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("[data-tp]", box)?.dispatchEvent(new MouseEvent("mousedown")); } if (e.key === "Escape" && !box.hidden) { e.stopPropagation(); box.hidden = true; } };
  input.onblur = () => setTimeout(() => { box.hidden = true; }, 150);
}
const linkAddHtml = () => `
  <div class="link-add">
    <select class="input" name="link_kind" aria-label="${tx("نوع الربط")}">
      <option value="blocked_by">${tx("متوقفة على")}</option><option value="follows">${tx("تكميلية لـ")}</option>
    </select>
    <div class="tp"><div class="input-icon">${icon("search", "sm")}<input class="input tp-input" placeholder="${tx("رقم المهمة أو اسمها")}" autocomplete="off" aria-label="${tx("رقم المهمة أو اسمها")}"></div><div class="tp-results" hidden></div></div>
  </div>`;

// drawer section: list + add/remove links
function wireTaskLinks(t, ov, work) {
  const box = $("#links-box", ov);
  if (!box) return;
  const draw = () => {
    if (!ov.isConnected) return;
    const ls = linksOf(t.id), bl = blockersOf(t);
    $("#links-count", ov).textContent = ls.length || "";
    $("#blocked-banner", ov).innerHTML = bl.length && t.status !== "done"
      ? `<div class="blocked-banner">${icon("lock", "sm")}<span>${tx("المهمة دي متوقفة على {list} اللي لسه ماخلصتش", { list: bl.map((x) => `<b dir="ltr">#${x.other.task_no}</b> «${esc(x.other.title)}»`).join("، ") })}</span></div>` : "";
    $(".link-list", box).innerHTML = ls.length ? ls.map((x) => `
      <div class="link-row ${x.other?.status === "done" ? "done" : ""}">
        <span class="link-kind k-${x.l.kind}">${icon(x.ic, "sm")}${tx(x.label)}</span>
        ${x.other ? `<button type="button" class="link-open" ${x.other.hidden ? "disabled" : `data-lopen="${x.otherId}"`}>${tnoHtml(x.other)}<span>${esc(x.other.title)}</span></button>${x.other.hidden ? `<span class="pill s-${x.other.status}">${STATUS[x.other.status] || ""}</span>` : statusPill(x.other)}`
          : `<span class="meta" style="margin:0">${tx("مهمة مش متاحة")}</span>`}
        ${work ? `<button type="button" class="sub-del" data-lrm="${x.l.id}" aria-label="${tx("فك الربط")}" title="${tx("فك الربط")}">${icon("close", "sm")}</button>` : ""}
      </div>`).join("") : `<p class="meta" style="margin:0">${tx("مش مرتبطة بأي مهمة. اربطها بمهمة متوقفة عليها أو بتكمّلها.")}</p>`;
    $$("[data-lopen]", box).forEach((b) => b.onclick = () => openTask(b.dataset.lopen));
    $$("[data-lrm]", box).forEach((b) => b.onclick = async () => {
      const { error } = await sb.from("task_links").delete().eq("id", b.dataset.lrm);
      if (error) return toast(friendly(error), true);
      state.links = state.links.filter((l) => l.id !== b.dataset.lrm); draw();
    });
    if (work) {
      const ex = new Set([t.id, ...ls.map((x) => x.otherId)]);
      wireTaskPicker($(".link-add", box), { exclude: ex, onPick: async (otherId) => {
        const kind = $("select[name=link_kind]", box).value;
        const { data, error } = await sb.from("task_links").insert({ task_id: t.id, other_id: otherId, kind }).select().single();
        if (error) return toast(error.code === "23505" ? tx("المهمتين مربوطين ببعض بالفعل") : friendly(error), true);
        state.links.push(data); draw(); toast(tx("اتربطت المهمة"));
      } });
    }
  };
  draw();
}

/* =====================================================================
   Kanban board
   ===================================================================== */
// the board became the default view (Trello-style); reset an older saved "list" choice once
try { if (!localStorage.getItem("dtt.view.v2")) { localStorage.removeItem("dtt.view"); localStorage.setItem("dtt.view.v2", "1"); } } catch { /* ignore */ }
const getView = () => { try { return localStorage.getItem("dtt.view") === "list" ? "list" : "board"; } catch { return "board"; } };
const setView = (v) => { try { localStorage.setItem("dtt.view", v); } catch { /* ignore */ } };

function kbCard(t) {
  const p = project(t.project_id), drag = canWorkOn(t);
  return `<article class="kb-card ${t.status === "done" ? "done" : ""} ${drag ? "can-drag" : ""}" data-id="${t.id}" tabindex="0" role="button" aria-label="${esc(t.title)}" style="${p ? `--c:${esc(p.color)}` : ""}">
    <div class="kb-top">${p ? projChip(p) : ""}${tnoHtml(t)}</div>
    <b>${esc(t.title)}</b>
    ${isMentioned(t) ? `<span class="kb-mention">${icon("at", "sm")}${tx("عملولك منشن")}</span>` : ""}
    ${msChipHtml(t)}${linkChipsHtml(t)}
    <div class="kb-meta">${deadlineCell(t)}<span class="prio prio-${t.priority}">● ${PRIORITY[t.priority]}</span></div>
    <div class="kb-foot">${avatarsCell(t.assignees)}<span class="progress"><span class="bar ${t.status === "done" ? "done" : ""}"><i style="width:${t.progress}%"></i></span><span class="num">${t.progress}%</span></span></div>
  </article>`;
}
const BOARD_COLS = ["backlog", "todo", "in_progress", "review", "done", "blocked"];
const COL_KINDS = BOARD_COLS.filter((k) => k !== "backlog");
// on a single project's board the columns are that project's own; otherwise one column per status kind
function boardHtml(list, backlog = []) {
  const pid = state.view.project && project(state.view.project) ? state.view.project : null;
  const custom = pid ? projCols(pid) : [];
  const canCols = !!pid && isManager();
  const work = list.filter((t) => t.status !== "backlog");
  // the backlog is one shared column before "New", whatever the project's own columns are
  const blCol = { key: "backlog", name: tx(STATUS.backlog), color: null, kind: "backlog", items: backlog };
  const cols = [blCol].concat(custom.length
    ? custom.map((c) => ({ key: c.id, name: esc(c.name), color: c.color, kind: c.kind, col: c, items: work.filter((t) => taskCol(t)?.id === c.id) }))
    : COL_KINDS.map((k) => ({ key: k, name: STATUS[k], color: null, kind: k, items: work.filter((t) => t.status === k) })));
  const blq = state.backlogQ || "";
  return `<div class="board ${state.animate ? "stagger" : ""} ${custom.length ? "custom" : ""}" id="board" data-mode="${custom.length ? "custom" : "kind"}">${cols.map((c, ci) => `
    <section class="kb-col c-${c.kind}" data-col="${c.key}" style="--i:${ci};${c.color ? `--tone:${esc(c.color)}` : ""}" aria-label="${c.name}">
      <header>
        <span class="kb-title"><i class="kb-dot"></i><span class="kb-name">${c.name}</span><span class="kb-n">${c.items.length}</span></span>
        <span class="kb-tools">
          <button class="kb-icon" data-add="${c.key}" title="${tx("إضافة مهمة")}" aria-label="${tx("إضافة مهمة")}">${icon("plus", "sm")}</button>
          ${canCols ? `<button class="kb-icon" data-colmenu="${c.key}" title="${tx("خيارات العمود")}" aria-label="${tx("خيارات العمود")}">${icon("dots", "sm")}</button>` : ""}
        </span>
      </header>
      ${c.kind === "backlog" ? `<div class="kb-search input-icon">${icon("search", "sm")}<input class="input" type="search" id="bl-q" placeholder="${tx("دوّر في الباك لوج")}" value="${esc(blq)}" autocomplete="off"></div>` : ""}
      <div class="kb-drop">${c.items.map(kbCard).join("")}<div class="kb-empty" ${c.items.length ? "hidden" : ""}>${c.kind === "backlog" ? tx("الأفكار والمهام اللي لسه محدش اتسندله تتحط هنا") : tx("اسحب مهمة هنا")}</div><p class="kb-nores" hidden>${tx("مفيش نتايج")}</p></div>
    </section>`).join("")}
    ${canCols ? `<button class="kb-col-add" id="kb-col-add">${icon("plus")}<span>${tx("إضافة عمود")}</span></button>` : ""}
  </div>`;
}
const COL_COLORS = ["#64748B", "#0B6FC4", "#0E9AA7", "#7A4FD0", "#C2410C", "#D97706", "#17996A", "#D13B47", "#DB2777", "#334155"];
function openColModal(pid, col = null) {
  const isNew = !col;
  const color = col?.color || COL_COLORS[projCols(pid).length % COL_COLORS.length];
  const ov = openModal(`
    <h2>${isNew ? tx("عمود جديد") : tx("تعديل العمود")}</h2>
    <form id="colf">
      <label class="field"><span>${tx("اسم الحالة")}</span><input class="input" name="name" maxlength="40" required value="${esc(col?.name || "")}" placeholder="${tx("مثلاً: تصميم، اختبار، جاهز للنشر")}"></label>
      <div class="field"><span>${tx("اللون")}</span>
        <div class="swatches" role="radiogroup" aria-label="${tx("اللون")}">
          ${COL_COLORS.map((c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${c.toLowerCase() === color.toLowerCase() ? "checked" : ""} aria-label="${c}"><span></span></label>`).join("")}
          <label class="sw-custom" title="${tx("لون تاني")}"><input type="color" name="custom" value="${esc(color)}" aria-label="${tx("لون تاني")}"></label>
        </div></div>
      <label class="field"><span>${tx("بتتحسب في التقارير كـ")}</span>
        <select class="input" name="kind">${COL_KINDS.map((k) => `<option value="${k}" ${(col?.kind || "in_progress") === k ? "selected" : ""}>${STATUS[k]}</option>`).join("")}</select>
        <small class="hint">${tx("المهام اللي في عمود من نوع «مكتملة» بتتحسب مخلّصة.")}</small></label>
      <p class="err" id="colf-err"></p>
      <div class="modal-foot"><span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn primary" type="submit">${isNew ? tx("إضافة العمود") : tx("حفظ")}</button>
      </div>
    </form>`, { label: isNew ? tx("عمود جديد") : tx("تعديل العمود") });
  $("[data-close]", ov).onclick = closeModal;
  const custom = $("input[name=custom]", ov);
  custom.oninput = () => $$("input[name=color]", ov).forEach((r) => { r.checked = false; });
  $$("input[name=color]", ov).forEach((r) => r.onchange = () => { custom.value = r.value; });
  $("#colf", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const picked = $("input[name=color]:checked", ov)?.value || custom.value;
    const row = { name: String(f.get("name")).trim(), color: picked, kind: f.get("kind") };
    if (!row.name) return;
    const btn = e.submitter; btn.disabled = true;
    const q = isNew
      ? sb.from("task_statuses").insert({ ...row, project_id: pid, position: Math.max(-1, ...projCols(pid).map((c) => c.position)) + 1 }).select().single()
      : sb.from("task_statuses").update(row).eq("id", col.id).select().single();
    const { data, error } = await q;
    if (error || !data) { btn.disabled = false; $("#colf-err", ov).textContent = error ? friendly(error) : tx("مش مسموح لك تعدّل الأعمدة"); return; }
    state.statuses = state.statuses.filter((c) => c.id !== data.id).concat(data);
    if (!isNew && data.kind !== col.kind) await loadTasks(); // tasks in it changed kind on the server
    closeModal(); toast(isNew ? tx("اتضاف العمود") : tx("اتحفظ العمود"));
    state.animate = false; renderTasks(); afterRender();
  };
}
function openColMenu(btn, colId) {
  $("#col-menu")?.remove();
  const c = colById(colId); if (!c) return;
  const cols = projCols(c.project_id), i = cols.findIndex((x) => x.id === c.id);
  const m = document.createElement("div");
  m.id = "col-menu"; m.className = "col-menu"; m.setAttribute("role", "menu");
  const prevLbl = document.dir === "rtl" ? tx("حرّكه يمين") : tx("حرّكه شمال"), nextLbl = document.dir === "rtl" ? tx("حرّكه شمال") : tx("حرّكه يمين");
  m.innerHTML = `
    <button role="menuitem" data-cm="edit">${icon("edit", "sm")}${tx("تعديل الاسم واللون")}</button>
    ${i > 0 ? `<button role="menuitem" data-cm="prev">${icon("chev", "sm")}${prevLbl}</button>` : ""}
    ${i < cols.length - 1 ? `<button role="menuitem" data-cm="next">${icon("chev", "sm")}${nextLbl}</button>` : ""}
    ${cols.length > 1 ? `<button role="menuitem" class="danger" data-cm="del">${icon("trash", "sm")}${tx("مسح العمود")}</button>` : ""}`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), w = m.offsetWidth;
  m.style.top = `${r.bottom + 6}px`;
  m.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, document.dir === "rtl" ? r.left : r.right - w))}px`;
  const close = () => { m.remove(); removeEventListener("pointerdown", outside, true); };
  const outside = (e) => { if (!m.contains(e.target) && e.target !== btn) close(); };
  setTimeout(() => addEventListener("pointerdown", outside, true));
  m.onclick = async (e) => {
    const a = e.target.closest("[data-cm]")?.dataset.cm; if (!a) return;
    close();
    if (a === "edit") return openColModal(c.project_id, c);
    if (a === "prev" || a === "next") {
      const other = cols[a === "prev" ? i - 1 : i + 1];
      const pa = c.position === other.position ? (a === "prev" ? other.position - 1 : other.position + 1) : other.position;
      const pb = c.position;
      const [r1, r2] = await Promise.all([
        sb.from("task_statuses").update({ position: pa }).eq("id", c.id),
        sb.from("task_statuses").update({ position: pb }).eq("id", other.id),
      ]);
      if (r1.error || r2.error) return toast(friendly(r1.error || r2.error), true);
      c.position = pa; other.position = pb;
      state.animate = false; renderTasks(); afterRender();
      return;
    }
    if (a === "del") openColDelete(c);
  };
}
function openColDelete(c) {
  const others = projCols(c.project_id).filter((x) => x.id !== c.id);
  const n = state.tasks.filter((t) => taskCol(t)?.id === c.id).length;
  const ov = openModal(`
    <h2>${tx("مسح عمود «{name}»؟", { name: esc(c.name) })}</h2>
    <form id="cdel">
      ${n ? `<label class="field"><span>${tx("فيه {n} مهمة — تتنقل لعمود:", { n })}</span>
        <select class="input" name="to">${others.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></label>`
        : `<p class="meta">${tx("العمود فاضي، مفيش مهام هتتأثر.")}</p><input type="hidden" name="to" value="${others[0].id}">`}
      <p class="err" id="cdel-err"></p>
      <div class="modal-foot"><span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn btn-danger" type="submit">${icon("trash", "sm")}${tx("مسح العمود")}</button>
      </div>
    </form>`, { label: tx("مسح العمود") });
  $("[data-close]", ov).onclick = closeModal;
  $("#cdel", ov).onsubmit = async (e) => {
    e.preventDefault();
    const to = new FormData(e.target).get("to");
    const { error } = await sb.rpc("delete_task_status", { p_id: c.id, p_move_to: to });
    if (error) { $("#cdel-err", ov).textContent = friendly(error); return; }
    await Promise.all([loadStatuses(), loadTasks()]);
    closeModal(); toast(tx("اتمسح العمود"));
    state.animate = false; renderTasks(); afterRender();
  };
}
function sizeChat() {
  const c = $(".chat"); if (!c) return;
  if (matchMedia("(max-width: 960px)").matches) { c.style.height = ""; return; }
  const top = c.getBoundingClientRect().top + window.scrollY;
  let h = Math.max(420, Math.floor(innerHeight - top - 16));
  c.style.height = h + "px";
  // whatever still spills (page padding, footer) comes off the chat too, so the page never scrolls
  const over = document.documentElement.scrollHeight - innerHeight;
  if (over > 0 && h - over >= 420) c.style.height = (h - over) + "px";
}
function sizeBoard() {
  const b = $("#board"); if (!b) return;
  const mobile = matchMedia("(max-width: 960px)").matches;
  const top = b.getBoundingClientRect().top + window.scrollY;
  b.style.height = `max(440px, calc(100dvh - ${Math.round(top)}px - ${mobile ? 96 : 24}px))`;
}
let boardDrag = null, boardJustDragged = 0;
document.addEventListener("touchmove", (e) => { if (boardDrag?.active) e.preventDefault(); }, { passive: false });
function wireBoard() {
  sizeBoard();
  const board = $("#board"); if (!board) return;
  const customBoard = board.dataset.mode === "custom";
  $$("[data-add]", board).forEach((b) => b.onclick = () => b.dataset.add === "backlog" ? openNewTask("backlog") : customBoard ? openNewTask(colById(b.dataset.add)?.kind || "todo", b.dataset.add) : openNewTask(b.dataset.add));
  const blq = $("#bl-q", board);
  if (blq) {
    const run = () => {
      const q = (state.backlogQ = blq.value).toLowerCase().trim(), qn = q.replace(/^#/, "");
      const col = blq.closest(".kb-col"), cards = $$(".kb-card", col);
      let n = 0;
      cards.forEach((c) => { const t = state.tasks.find((x) => x.id === c.dataset.id); const hit = !q || (t && ((/^\d+$/.test(qn) && String(t.task_no) === qn) || t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q))); c.hidden = !hit; n += hit ? 1 : 0; });
      $(".kb-n", col).textContent = q ? `${n}/${cards.length}` : cards.length;
      $(".kb-nores", col).hidden = !(q && cards.length && !n);
    };
    blq.oninput = run; blq.onpointerdown = (e) => e.stopPropagation(); if (blq.value) run();
  }
  $$("[data-colmenu]", board).forEach((b) => b.onclick = (e) => { e.stopPropagation(); openColMenu(b, b.dataset.colmenu); });
  const addCol = $("#kb-col-add", board); if (addCol) addCol.onclick = () => openColModal(state.view.project);
  $$(".kb-card", board).forEach((c) => {
    c.onclick = () => { if (Date.now() - boardJustDragged < 350) return; openTask(c.dataset.id); };
    c.onkeydown = (e) => { if (e.key === "Enter") openTask(c.dataset.id); };
    if (!c.classList.contains("can-drag")) return;
    c.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || boardDrag) return;
      const touch = e.pointerType !== "mouse";
      const d = boardDrag = { card: c, id: c.dataset.id, from: c.closest(".kb-col").dataset.col, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, active: false, touch, pid: e.pointerId };
      const begin = () => {
        if (boardDrag !== d || d.active) return;
        d.active = true;
        const r = c.getBoundingClientRect();
        d.ox = d.sx - r.left; d.oy = d.sy - r.top;
        const g = d.ghost = c.cloneNode(true);
        g.classList.add("kb-ghost"); g.removeAttribute("tabindex");
        g.style.width = r.width + "px";
        document.body.appendChild(g);
        c.classList.add("kb-ph");
        board.classList.add("dragging");
        document.body.classList.add("kb-dragging");
        navigator.vibrate?.(12);
        place(d.x, d.y);
        tick();
      };
      if (touch) d.timer = setTimeout(begin, 260);
      const onMove = (ev) => {
        d.x = ev.clientX; d.y = ev.clientY;
        if (!d.active) {
          const dist = Math.hypot(d.x - d.sx, d.y - d.sy);
          if (touch) { if (dist > 10) cleanup(); return; }
          if (dist > 5) begin(); else return;
        }
        ev.preventDefault();
        place(d.x, d.y);
      };
      const onUp = () => {
        const wasActive = d.active, target = d.over;
        cleanup();
        if (!wasActive) return;
        boardJustDragged = Date.now();
        if (target && target !== d.from) {
          if (target === "backlog") moveToBacklog(d.id);
          else if (d.from === "backlog") planBacklog(d.id, target);
          else (board.dataset.mode === "custom" ? moveTaskToCol(d.id, target) : moveTask(d.id, target));
        }
        else { renderTasks(); afterRender(); }
      };
      function cleanup() {
        clearTimeout(d.timer); cancelAnimationFrame(d.raf);
        removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onCancel);
        d.ghost?.remove(); c.classList.remove("kb-ph");
        $$(".kb-col.over", board).forEach((x) => x.classList.remove("over"));
        board.classList.remove("dragging"); document.body.classList.remove("kb-dragging");
        if (boardDrag === d) boardDrag = null;
      }
      const onCancel = () => { const was = d.active; cleanup(); if (was) { renderTasks(); afterRender(); } };
      addEventListener("pointermove", onMove, { passive: false });
      addEventListener("pointerup", onUp);
      addEventListener("pointercancel", onCancel);
      function place(x, y) {
        d.ghost && (d.ghost.style.transform = `translate(${x - d.ox}px, ${y - d.oy}px) rotate(${touch ? 2 : 3}deg)`);
        const under = document.elementFromPoint(x, y);
        const col = under?.closest?.(".kb-col");
        $$(".kb-col.over", board).forEach((k) => { if (k !== col) k.classList.remove("over"); });
        if (!col) return;
        col.classList.add("over");
        d.over = col.dataset.col;
        // move the placeholder to where it would land
        const drop = $(".kb-drop", col);
        const cards = $$(".kb-card:not(.kb-ph)", drop);
        const before = cards.find((k) => { const r = k.getBoundingClientRect(); return y < r.top + r.height / 2; });
        if (before) { if (c.nextElementSibling !== before) drop.insertBefore(c, before); }
        else if (c.parentElement !== drop || c.nextElementSibling !== $(".kb-empty", drop)) drop.insertBefore(c, $(".kb-empty", drop));
        $$(".kb-col", board).forEach((k) => { const n = $$(".kb-card", k).length; $(".kb-empty", k).hidden = n > 0; });
      }
      // auto-scroll the board sideways and the column up/down near the edges
      function tick() {
        if (boardDrag !== d || !d.active) return;
        const br = board.getBoundingClientRect(), edge = 60;
        if (d.x < br.left + edge) board.scrollLeft -= Math.ceil((br.left + edge - d.x) / (touch ? 7 : 4));
        else if (d.x > br.right - edge) board.scrollLeft += Math.ceil((d.x - (br.right - edge)) / (touch ? 7 : 4));
        const col = d.over && $(`.kb-col[data-col="${d.over}"] .kb-drop`, board);
        if (col) {
          const cr = col.getBoundingClientRect();
          if (d.y < cr.top + 40) col.scrollTop -= 8; else if (d.y > cr.bottom - 40) col.scrollTop += 8;
        }
        d.raf = requestAnimationFrame(tick);
        place(d.x, d.y);
      }
    });
  });
}
async function moveTask(id, status) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t || t.status === status) return;
  if (!canWorkOn(t)) return toast("مش مسموح لك تعمل الخطوة دي", true);
  const prev = { status: t.status, progress: t.progress, completed_at: t.completed_at };
  t.status = status;
  const sameKind = t.project_id && projCols(t.project_id).find((c) => c.kind === status);
  if (sameKind) t.status_id = sameKind.id;
  if (status === "done") { t.progress = 100; t.completed_at = new Date().toISOString(); } else t.completed_at = null;
  renderTasks(); afterRender();
  $(`.kb-card[data-id="${id}"]`)?.classList.add("landed");
  const { error } = await sb.from("tasks").update({ status }).eq("id", id);
  if (error) { Object.assign(t, prev); renderTasks(); afterRender(); return toast(friendly(error), true); }
  if (status === "done") toast(blockedWarn(t) || "برافو! المهمة اكتملت", !!blockedWarn(t));
}
const blockedWarn = (t) => { const bl = blockersOf(t); return bl.length ? tx("اتقفلت، بس خلي بالك: كانت متوقفة على {list} ولسه ماخلصتش", { list: bl.map((x) => "#" + x.other.task_no).join(" ") }) : ""; };

async function moveTaskToCol(id, colId) {
  const t = state.tasks.find((x) => x.id === id), c = colById(colId);
  if (!t || !c || t.status_id === colId) return;
  if (!canWorkOn(t)) return toast("مش مسموح لك تعمل الخطوة دي", true);
  const prev = { status: t.status, status_id: t.status_id, progress: t.progress, completed_at: t.completed_at };
  t.status_id = c.id; t.status = c.kind;
  if (c.kind === "done") { t.progress = 100; t.completed_at = new Date().toISOString(); } else t.completed_at = null;
  renderTasks(); afterRender();
  $(`.kb-card[data-id="${id}"]`)?.classList.add("landed");
  const { error } = await sb.from("tasks").update({ status_id: c.id }).eq("id", id);
  if (error) { Object.assign(t, prev); renderTasks(); afterRender(); return toast(friendly(error), true); }
  if (c.kind === "done" && prev.status !== "done") toast(blockedWarn(t) || "برافو! المهمة اكتملت", !!blockedWarn(t));
}

// back to the backlog: the task loses its assignees (they get it off their plate)
async function moveToBacklog(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t || t.status === "backlog") return;
  if (!canWorkOn(t)) { renderTasks(); afterRender(); return toast("مش مسموح لك تعمل الخطوة دي", true); }
  if (t.assignees.length && !(await confirmDialog({ title: tx("ترجّع #{n} للباك لوج؟", { n: t.task_no }), body: tx("هتتشال من عند المسؤولين عنها ({n})، وتتسند تاني لما تطلع من الباك لوج.", { n: t.assignees.length }), ok: tx("رجّعها"), ic: "inbox", danger: false }))) { renderTasks(); afterRender(); return; }
  const prev = { status: t.status, status_id: t.status_id, assignees: t.assignees, completed_at: t.completed_at };
  t.status = "backlog"; t.status_id = null; t.assignees = []; t.completed_at = null;
  renderTasks(); afterRender();
  $(`.kb-card[data-id="${id}"]`)?.classList.add("landed");
  const { error } = await sb.from("tasks").update({ status: "backlog" }).eq("id", id);
  if (error) { Object.assign(t, prev); renderTasks(); afterRender(); return toast(friendly(error), true); }
  toast(tx("رجعت للباك لوج"));
}
// out of the backlog: pick who takes it, then it lands in the target column (a status kind or a project column id)
function planBacklog(id, target = "todo") {
  const t = state.tasks.find((x) => x.id === id);
  const back = () => { if ($("#board")) { renderTasks(); afterRender(); } };
  if (!t) return back();
  if (!canWorkOn(t)) { back(); return toast("مش مسموح لك تعمل الخطوة دي", true); }
  const col = colById(target), kind = col ? col.kind : (STATUS[target] ? target : "todo");
  const where = col ? esc(col.name) : tx(STATUS[kind]);
  let done = false;
  const ov = openModal(`
    <h2>${tx("إسناد المهمة")} <span class="tno">#${t.task_no}</span></h2>
    <p class="plan-route"><span class="pill s-backlog">${tx(STATUS.backlog)}</span>${icon("chev", "sm")}${col ? `<span class="pill s-col" style="--sc:${esc(col.color)}">${where}</span>` : `<span class="pill s-${kind}">${where}</span>`}</p>
    <p class="plan-title">${esc(t.title)}</p>
    <form id="plan">
      <div class="field"><span>${tx("إسناد إلى")}</span>${peoplePicker([])}</div>
      <p class="err" id="plan-err"></p>
      <div class="modal-foot">
        <button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button>
        <span class="spacer"></span>
        <button class="btn primary" type="submit">${icon("check", "sm")}${tx("إسناد ونقل")}</button>
      </div>
    </form>`, { label: tx("إسناد المهمة"), onClose: () => { if (!done) back(); } });
  wirePeopleSearch(ov);
  setTimeout(() => $(".pdd-trigger", ov)?.click(), 60);
  $("[data-close]", ov).onclick = closeModal;
  $("#plan", ov).onsubmit = async (e) => {
    e.preventDefault();
    const who = new FormData(e.target).getAll("assignee");
    if (!who.length) { $("#plan-err", ov).textContent = tx("اختار موظف واحد على الأقل"); return; }
    const btn = e.submitter; btn.disabled = true;
    const { error } = await sb.rpc("plan_backlog_task", { p_task: t.id, p_assignees: who, p_status: kind, p_status_id: col ? col.id : null });
    if (error) { btn.disabled = false; $("#plan-err", ov).textContent = friendly(error); return; }
    done = true;
    await loadTasks(); closeModal(); state.animate = false; route();
    $(`.kb-card[data-id="${t.id}"]`)?.classList.add("landed");
    toast(tx("اتسندت لـ {who}", { who: who.map((u) => profile(u)?.full_name.split(" ")[0]).filter(Boolean).join("، ") }));
  };
}

/* =====================================================================
   Milestones & OKRs (DB v29)
   OKR → Milestones (weighted, Σ = 100) → Tasks. Progress rolls up automatically.
   ===================================================================== */
// progress per project / milestone over ALL tasks (DB v30), since people only see part of them
async function loadRollups() {
  const { data, error } = await sb.rpc("task_rollups");
  if (error || !Array.isArray(data)) { state.rollups = null; return; }
  const r = { project: new Map(), milestone: new Map() };
  data.forEach((x) => r[x.kind]?.set(x.ref, { total: x.total, done: x.done, overdue: x.overdue, progress: Math.round(Number(x.progress) || 0), people: x.people || [] }));
  state.rollups = r;
}
async function loadPlans() {
  const rp = loadRollups().catch(() => { state.rollups = null; });
  const [m, o, d] = await Promise.all([
    sb.from("milestones").select("*, milestone_members(user_id)").order("created_at", { ascending: false }),
    sb.from("okrs").select("*, okr_members(user_id)").order("created_at", { ascending: false }),
    sb.from("deliverables").select("*").order("position").order("created_at"),
  ]);
  state.deliverables = d.error ? [] : d.data || [];
  await rp;
  if (m.error || o.error) { state.plansReady = false; state.milestones = []; state.okrs = []; return; }
  state.plansReady = true;
  state.milestones = m.data.map((x) => ({ ...x, members: (x.milestone_members || []).map((a) => a.user_id) }));
  state.okrs = o.data.map((x) => ({ ...x, members: (x.okr_members || []).map((a) => a.user_id) }));
}
const msById = (id) => (state.milestones || []).find((m) => m.id === id);
const okrById = (id) => (state.okrs || []).find((o) => o.id === id);
const msTasks = (ms) => state.tasks.filter((t) => t.milestone_id === ms.id);
const taskPct = (t) => t.status === "done" ? 100 : t.status === "backlog" ? 0 : Math.max(0, Math.min(100, Number(t.progress) || 0));
// done / total of a milestone's tasks (all of them, not only the ones I can see)
function msCounts(ms) {
  const r = state.rollups?.milestone.get(ms.id);
  if (r) return { done: r.done, total: r.total };
  const ts = msTasks(ms);
  return { done: ts.filter((t) => t.status === "done").length, total: ts.length };
}
function msProgress(ms) {
  const r = state.rollups?.milestone.get(ms.id);
  if (state.rollups) return r ? r.progress : 0;
  const ts = msTasks(ms);
  return ts.length ? Math.round(ts.reduce((a, t) => a + taskPct(t), 0) / ts.length) : 0;
}
// OKR → Deliverables (weights Σ 100) → Milestones (weights Σ 100 per deliverable) → Tasks (DB v32)
const okrMs = (o) => (state.milestones || []).filter((m) => m.okr_id === o.id);
const okrDl = (o) => (state.deliverables || []).filter((d) => d.okr_id === o.id);
const dlById = (id) => (state.deliverables || []).find((d) => d.id === id);
const dlMs = (d) => (state.milestones || []).filter((m) => m.deliverable_id === d.id);
const weightSum = (list) => Math.round(list.reduce((a, m) => a + (Number(m.weight) || 0), 0) * 100) / 100;
// weighted average; equal shares while no weights are set
function weighted(list, pctOf) {
  if (!list.length) return 0;
  const w = weightSum(list);
  if (!w) return Math.round(list.reduce((a, x) => a + pctOf(x), 0) / list.length);
  return Math.round(list.reduce((a, x) => a + (Number(x.weight) || 0) * pctOf(x), 0) / Math.max(w, 100));
}
const dlProgress = (d) => weighted(dlMs(d), msProgress);
function okrProgress(o) {
  const dl = okrDl(o);
  if (dl.length) return weighted(dl, dlProgress);
  return weighted(okrMs(o), msProgress);
}
// quarters: OKRs run Q1–Q4; start/end dates are set from the quarter
const QMONTH = [0, 3, 6, 9];
function quarterRange(y, q) {
  const sm = QMONTH[q - 1] + 1, em = sm + 2, last = new Date(y, em, 0).getDate();
  return { start: `${y}-${pad2(sm)}-01`, end: `${y}-${pad2(em)}-${pad2(last)}` };
}
const quarterOfDate = (iso) => { const d = new Date(iso + "T00:00:00"); return { y: d.getFullYear(), q: Math.floor(d.getMonth() / 3) + 1 }; };
const currentQuarter = () => quarterOfDate(cairoToday());
function okrQuarter(o) {
  if (!o.start_date) return null;
  const { y, q } = quarterOfDate(o.start_date), r = quarterRange(y, q);
  return o.start_date === r.start && o.end_date === r.end ? { y, q } : null;
}
const qLabel = (x) => `Q${x.q} ${x.y}`;
const myTeamSet = () => new Set(descendants(state.me.id).map((p) => p.id));
function canManageOkr(o) {
  if (!o) return false;
  if (state.me.is_admin || o.created_by === state.me.id) return true;
  const team = myTeamSet();
  return o.members.length > 0 && o.members.every((u) => team.has(u));
}
function canManageMs(ms) {
  if (!ms) return false;
  if (state.me.is_admin || ms.created_by === state.me.id) return true;
  if (ms.okr_id && canManageOkr(okrById(ms.okr_id))) return true;
  const team = myTeamSet();
  return ms.members.length > 0 && ms.members.every((u) => team.has(u));
}
const canCreateOkr = () => state.me.is_admin || isManager();
// people the current user may put on an OKR / milestone
const assignableIds = () => state.me.is_admin ? state.profiles.filter((p) => p.active).map((p) => p.id) : [state.me.id, ...descendants(state.me.id).filter((p) => p.active).map((p) => p.id)];
// milestones offered when linking a task: mine, ones I manage, and the task's current one
function msChoices(keep) {
  const me = state.me.id;
  return (state.milestones || []).filter((m) => m.id === keep || m.members.includes(me) || m.created_by === me || canManageMs(m));
}
function msOptions(selected) {
  const list = msChoices(selected);
  return `<option value="">${tx("بدون هدف مرحلي")}</option>` + list.map((m) => { const { o, d } = planPath(m); return `<option value="${m.id}" ${m.id === selected ? "selected" : ""}>${esc(m.title)}${o ? ` · ${esc(o.title)}${d ? ` › ${esc(d.title)}` : ""}` : ""}</option>`; }).join("");
}
// where a milestone sits: its OKR and deliverable (when I can see them)
function planPath(m) {
  const d = m?.deliverable_id ? dlById(m.deliverable_id) : null;
  const o = m?.okr_id ? okrById(m.okr_id) : null;
  return { o, d };
}
const pathText = (m) => { const { o, d } = planPath(m); return [o?.title, d?.title, m.title].filter(Boolean).join(" › "); };
function msChipHtml(t) {
  const m = t.milestone_id && msById(t.milestone_id);
  if (!m) return "";
  const { o } = planPath(m);
  return `<span class="plan-chips" title="${esc(pathText(m))}">${o ? `<span class="okr-chip">${icon("target", "sm")}<bdi>${esc(o.title)}</bdi></span>` : ""}<span class="ms-chip">${icon("flag", "sm")}<bdi>${esc(m.title)}</bdi></span></span>`;
}
// full breadcrumb: OKR (quarter) › deliverable › milestone
function planCrumbHtml(m) {
  if (!m) return "";
  const { o, d } = planPath(m), q = o && okrQuarter(o);
  const pj = o?.project_id && project(o.project_id);
  return `<nav class="plan-crumb" aria-label="${tx("الهدف التابعة له")}">
    ${pj ? `${projChip(pj)}<span class="pc-sep">‹</span>` : ""}
    ${o ? `<a href="#/okrs" class="pc-okr">${icon("target", "sm")}<bdi>${esc(o.title)}</bdi>${q ? `<em>${qLabel(q)}</em>` : ""}</a><span class="pc-sep">‹</span>` : ""}
    ${d ? `<span class="pc-dl">${icon("box", "sm")}<bdi>${esc(d.title)}</bdi></span><span class="pc-sep">‹</span>` : ""}
    <a href="#/milestones" class="pc-ms" data-pc-ms="${m.id}">${icon("flag", "sm")}<bdi>${esc(m.title)}</bdi></a>
  </nav>`;
}
function msDue(ms, pct) {
  if (!ms.due_date) return `<span class="t-deadline">${icon("calendar", "sm")}${tx("بدون موعد")}</span>`;
  const d = daysUntil(ms.due_date);
  const cls = pct >= 100 ? "" : d < 0 ? "overdue" : d <= 3 ? "soon" : "";
  const label = pct < 100 && d < 0 ? tx("متأخرة {n} يوم", { n: -d }) : fmtDate(ms.due_date);
  return `<span class="t-deadline ${cls}">${icon(cls === "overdue" ? "flame" : "calendar", "sm")}${label}</span>`;
}
const pbar = (pct, cls = "") => `<span class="progress ${cls}"><span class="bar ${pct >= 100 ? "done" : ""}"><i style="width:${pct}%"></i></span><span class="num">${pct}%</span></span>`;
function plansGate() {
  if (state.plansReady) return false;
  $("#view").innerHTML = `<div class="empty"><div class="ill">${icon("flag")}</div><b>${tx("الميزة دي محتاجة تحديث قاعدة البيانات")}</b>${tx("كلّم الأدمن يشغّل تحديث v29.")}</div>`;
  return true;
}
function planTabs(key, tabs) {
  const cur = state[key];
  return `<div class="tabs" role="tablist"><span class="pill-bg"></span>${tabs.map(([k, l, n]) => `<button class="tab ${cur === k ? "on" : ""}" data-ptab="${k}" role="tab" aria-selected="${cur === k}">${l}${n != null ? ` <span class="n">${n}</span>` : ""}</button>`).join("")}</div>`;
}

/* ---------- Milestones page ---------- */
function renderMilestones() {
  if (plansGate()) return;
  const me = state.me.id, team = myTeamSet(), mgr = isManager() || state.me.is_admin;
  const all = state.milestones;
  const mine = all.filter((m) => m.members.includes(me) || m.created_by === me);
  const teamL = all.filter((m) => m.members.some((u) => team.has(u)));
  if (!state.msTab) state.msTab = mine.length || !mgr ? "mine" : "team";
  const list = state.msTab === "team" ? teamL : state.msTab === "all" ? all : mine;
  const tabs = [["mine", tx("بتوعي"), mine.length]];
  if (mgr) tabs.push(["team", tx("فريقي"), teamL.length]);
  tabs.push(["all", tx("الكل"), all.length]);
  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>${tx("الأهداف المرحلية")}</h1><p>${tx("محطات الشغل الكبيرة، وكل واحد جواه مهامه")}</p></div>
      <button class="btn primary" id="new-ms">${icon("plus")}${tx("هدف مرحلي جديد")}</button>
    </div>
    ${planTabs("msTab", tabs)}
    ${list.length ? `<div class="ms-grid ${state.animate ? "stagger" : ""}">${list.map((m, i) => msCard(m, i)).join("")}</div>`
      : `<div class="empty"><div class="ill">${icon("flag")}</div><b>${tx("مفيش أهداف مرحلية هنا لسه")}</b>${tx("اعمل هدف مرحلي واربط بيه المهام اللي بتوصّل ليه.")}</div>`}`;
  $("#new-ms").onclick = () => openMsModal();
  $$("[data-ptab]").forEach((b) => b.onclick = () => { state.msTab = b.dataset.ptab; state.animate = true; route(); });
  $$("[data-ms]").forEach((c) => { c.onclick = () => openMilestone(c.dataset.ms); c.onkeydown = (e) => { if (e.key === "Enter") openMilestone(c.dataset.ms); }; });
}
function msCard(m, i = 0) {
  const { done, total } = msCounts(m), pct = msProgress(m);
  const { o, d } = planPath(m);
  const ppl = m.members.map(profile).filter(Boolean);
  return `<article class="ms-card" data-ms="${m.id}" tabindex="0" role="button" style="--i:${Math.min(i, 12)}" aria-label="${esc(m.title)}">
    <div class="ms-top"><span class="ms-ic">${icon("flag")}</span><div class="grow"><h3>${esc(m.title)}</h3>${o ? `<span class="okr-chip" title="${esc(pathText(m))}">${icon("target", "sm")}<bdi>${esc(o.title)}</bdi>${d ? ` › <bdi>${esc(d.title)}</bdi>` : ""}${Number(m.weight) ? ` · ${Number(m.weight)}%` : ""}</span>` : ""}</div></div>
    ${m.description ? `<p class="ms-desc">${esc(m.description)}</p>` : ""}
    ${pbar(pct, "lg")}
    <div class="ms-meta"><span>${icon("check", "sm")}${tx("{d} من {n} مهمة", { d: done, n: total })}</span>${msDue(m, pct)}</div>
    <div class="ms-foot"><span class="avatars">${ppl.slice(0, 5).map((x) => avatar(x, "sm")).join("")}${ppl.length > 5 ? `<span class="more">+${ppl.length - 5}</span>` : ""}</span></div>
  </article>`;
}
function openMilestone(id) {
  const m = msById(id);
  if (!m) return toast(tx("الهدف المرحلي ده مبقاش موجود"), true);
  const ts = sortTasks(msTasks(m)), pct = msProgress(m), manage = canManageMs(m);
  const { o } = planPath(m), creator = profile(m.created_by);
  const ov = openModal(`
    <div class="ms-dr">
      <div class="ms-dr-head"><span class="ms-ic big">${icon("flag")}</span><div class="grow"><h2>${esc(m.title)}</h2>
        <div class="meta">${tx("أنشأها {name}", { name: esc(creator?.full_name || "—") })}${o && Number(m.weight) ? ` · ${tx("وزنها {w}%", { w: Number(m.weight) })}` : ""}</div>${o ? planCrumbHtml(m) : ""}</div>
        ${manage ? `<button class="btn sm" id="ms-edit">${icon("edit", "sm")}${tx("تعديل")}</button><button class="btn sm ghost danger-text" id="ms-del" aria-label="${tx("حذف")}">${icon("trash", "sm")}</button>` : ""}</div>
      ${m.description ? `<p class="ms-desc">${esc(m.description)}</p>` : ""}
      <div class="ms-sum">${ring(pct, "var(--brand)")}<div class="grow">
        <div class="ms-meta"><span>${icon("check", "sm")}${tx("{d} من {n} مهمة", { d: msCounts(m).done, n: msCounts(m).total })}</span>${msDue(m, pct)}</div>
        <div class="ms-people">${m.members.map(profile).filter(Boolean).map((p) => `<span class="ms-person">${avatar(p, "sm")}${esc(p.full_name)}</span>`).join("")}</div>
      </div></div>
      <div class="ms-tasks-head"><h3>${icon("tasks", "sm")}${tx("المهام")}</h3><span class="grow"></span>
        ${ts.some((t) => t.status !== "done" && t.status !== "backlog" && canWorkOn(t)) ? `<button class="btn sm" id="ms-backlog">${icon("inbox", "sm")}${tx("نقل المهام للباك لوج")}</button>` : ""}
        <button class="btn sm" id="ms-link">${icon("link", "sm")}${tx("ربط مهمة موجودة")}</button>
        <button class="btn sm primary" id="ms-new">${icon("plus", "sm")}${tx("مهمة جديدة")}</button></div>
      <div class="ms-tasks">${ts.length ? ts.map((t) => `
        <div class="ms-task" data-open-task="${t.id}" role="button" tabindex="0">
          <span class="pill s-${t.status}">${tx(STATUS[t.status])}</span>
          <span class="grow ms-t-title">${tnoHtml(t)}${esc(t.title)}</span>
          ${avatarsCell(t.assignees)}${pbar(taskPct(t))}
          ${canWorkOn(t) ? `<button class="icon-btn sm" data-unlink="${t.id}" title="${tx("فك الربط بالهدف المرحلي")}" aria-label="${tx("فك الربط بالهدف المرحلي")}">${icon("close", "sm")}</button>` : ""}
        </div>`).join("") : msCounts(m).total ? "" : `<p class="muted ms-none">${tx("مفيش مهام في الهدف المرحلي ده لسه.")}</p>`}
        ${msCounts(m).total > ts.length ? `<p class="muted ms-none">${icon("lock", "sm")} ${tx("فيه {n} مهمة تانية لزمايلك في الهدف المرحلي ده مش ظاهرة ليك.", { n: msCounts(m).total - ts.length })}</p>` : ""}</div>
    </div>`, { label: m.title, wide: true });
  const reopen = () => { state.animate = false; route(); openMilestone(id); };
  $("#ms-new", ov).onclick = () => { closeModal(); openNewTask("backlog", null, { milestone: m.id }); };
  $("#ms-link", ov).onclick = () => linkTasksDialog(m, reopen);
  const mb = $("#ms-backlog", ov);
  if (mb) mb.onclick = async () => {
    const ids = ts.filter((t) => t.status !== "done" && t.status !== "backlog" && canWorkOn(t)).map((t) => t.id);
    if (!ids.length) return toast(tx("مفيش مهام تتنقل للباك لوج"));
    if (!(await confirmDialog({ title: tx("تنقل {n} مهمة للباك لوج؟", { n: ids.length }), body: tx("المهام اللي لسه مخلصتش هتتشال من عند المسؤولين عنها وتستنى في الباك لوج لحد ما تتسند تاني."), ok: tx("انقلها"), ic: "inbox", danger: false }))) return;
    mb.disabled = true;
    const { error } = await sb.from("tasks").update({ status: "backlog" }).in("id", ids);
    if (error) { mb.disabled = false; return toast(friendly(error), true); }
    await loadTasks(); reopen(); toast(tx("اتنقلت {n} مهمة للباك لوج", { n: ids.length }));
  };
  $$("[data-open-task]", ov).forEach((r) => { r.onclick = (e) => { if (e.target.closest("[data-unlink]")) return; closeModal(); openTask(r.dataset.openTask); }; r.onkeydown = (e) => { if (e.key === "Enter") r.click(); }; });
  $$("[data-unlink]", ov).forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    const { error } = await sb.from("tasks").update({ milestone_id: null }).eq("id", b.dataset.unlink);
    if (error) return toast(friendly(error), true);
    const t = state.tasks.find((x) => x.id === b.dataset.unlink); if (t) t.milestone_id = null;
    reopen();
  });
  const ed = $("#ms-edit", ov); if (ed) ed.onclick = () => openMsModal(m);
  const dl = $("#ms-del", ov); if (dl) dl.onclick = async () => {
    if (!(await confirmDialog({ title: tx("تحذف «{t}»؟", { t: m.title }), body: tx("المهام نفسها مش هتتمسح، بس هتتفك من الهدف المرحلي.") , ok: tx("احذف") }))) return;
    const { error } = await sb.from("milestones").delete().eq("id", m.id);
    if (error) return toast(friendly(error), true);
    await Promise.all([loadPlans(), loadTasks()]); closeModal(); state.animate = false; route(); toast(tx("اتحذفت"));
  };
}
function linkTasksDialog(m, after) {
  const pool = sortTasks(state.tasks.filter((t) => t.milestone_id !== m.id && canWorkOn(t)));
  const ov = openModal(`
    <h2>${tx("ربط مهام بـ «{t}»", { t: esc(m.title) })}</h2>
    <div class="input-icon">${icon("search", "sm")}<input class="input" type="search" id="lk-q" placeholder="${tx("دوّر بالاسم أو رقم المهمة")}" autocomplete="off"></div>
    <form id="lk">
      <div class="lk-list">${pool.length ? pool.map((t) => `<label class="lk-row" data-q="${esc((t.title + " " + t.task_no).toLowerCase())}"><input type="checkbox" name="t" value="${t.id}"><span class="grow">${tnoHtml(t)}${esc(t.title)}${t.milestone_id && msById(t.milestone_id) ? ` <em class="muted">· ${esc(msById(t.milestone_id).title)}</em>` : ""}</span><span class="pill s-${t.status}">${tx(STATUS[t.status])}</span></label>`).join("") : `<p class="muted">${tx("مفيش مهام تقدر تربطها.")}</p>`}</div>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button><span class="spacer"></span><button class="btn primary" type="submit">${icon("link", "sm")}${tx("ربط")}</button></div>
    </form>`, { label: tx("ربط مهام") });
  $("[data-close]", ov).onclick = () => { closeModal(); after(); };
  $("#lk-q", ov).oninput = (e) => { const q = e.target.value.trim().toLowerCase().replace(/^#/, ""); $$(".lk-row", ov).forEach((r) => r.hidden = q && !r.dataset.q.includes(q)); };
  $("#lk", ov).onsubmit = async (e) => {
    e.preventDefault();
    const ids = new FormData(e.target).getAll("t");
    if (!ids.length) { closeModal(); return after(); }
    const { error } = await sb.from("tasks").update({ milestone_id: m.id }).in("id", ids);
    if (error) return toast(friendly(error), true);
    ids.forEach((id) => { const t = state.tasks.find((x) => x.id === id); if (t) t.milestone_id = m.id; });
    closeModal(); after(); toast(tx("اتربطت {n} مهمة", { n: ids.length }));
  };
}
function openMsModal(m = null, preset = {}) {
  const edit = !!m, me = state.me.id;
  const okrs = (state.okrs || []).filter((o) => (o.members.includes(me) || canManageOkr(o)) && okrDl(o).length);
  const sel = m ? m.deliverable_id || "" : preset.deliv || "";
  const canPick = assignableIds().length > 1;
  const members = m ? m.members : preset.members || [me];
  const ov = openModal(`
    <h2>${edit ? tx("تعديل الهدف المرحلي") : tx("هدف مرحلي جديد")}</h2>
    <form id="msf">
      <label class="field"><span>${tx("الاسم")}</span><input class="input" name="title" maxlength="200" required value="${esc(m?.title || "")}" placeholder="${tx("مثلًا: إطلاق النسخة التانية")}"></label>
      <label class="field"><span>${tx("التفاصيل")}</span><textarea class="input" name="description" rows="2">${esc(m?.description || "")}</textarea></label>
      <div class="row2">
        <label class="field"><span>${tx("الموعد النهائي")}</span><input class="input" type="date" name="due_date" value="${m?.due_date || ""}"></label>
        <label class="field"><span>${tx("تبع أنهي مُخرج؟")}</span><select class="input" name="deliverable_id"><option value="">${tx("من غير هدف")}</option>${okrs.map((o) => `<optgroup label="${esc(o.title)}${okrQuarter(o) ? ` · ${qLabel(okrQuarter(o))}` : ""}">${okrDl(o).map((d) => `<option value="${d.id}" ${d.id === sel ? "selected" : ""}>${esc(d.title)}</option>`).join("")}</optgroup>`).join("")}</select></label>
      </div>
      <p class="hint ms-w-hint">${tx("وزن الهدف المرحلي جوه المُخرج بيحدده المدير من صفحة الأهداف. المهام اللي بتتعمل جوه الهدف المرحلي بتنزل الباك لوج.")}</p>
      ${canPick ? `<div class="field"><span>${tx("لمين؟")}</span>${peoplePicker(members, [...new Set([...assignableIds(), ...members])])}</div>` : ""}
      <p class="err" id="msf-err"></p>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button><span class="spacer"></span><button class="btn primary" type="submit">${icon("check", "sm")}${edit ? tx("حفظ") : tx("إضافة")}</button></div>
    </form>`, { label: tx("هدف مرحلي") });
  if (canPick) wirePeopleSearch(ov);
  $("[data-close]", ov).onclick = closeModal;
  $("#msf", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), err = (x) => { $("#msf-err", ov).textContent = tx(x); };
    const title = String(f.get("title") || "").trim();
    const who = canPick ? f.getAll("assignee") : [me];
    if (!title) return err("اكتب اسم الهدف المرحلي");
    if (!who.length) return err("اختار شخص واحد على الأقل");
    const row = { title, description: String(f.get("description") || "").trim() || null, due_date: f.get("due_date") || null, deliverable_id: f.get("deliverable_id") || null };
    if (!row.deliverable_id) row.okr_id = null;
    const btn = e.submitter; btn.disabled = true;
    try {
      let id = m?.id;
      if (edit) { const { error } = await sb.from("milestones").update(row).eq("id", id); if (error) throw error; }
      else { const { data, error } = await sb.from("milestones").insert({ ...row, created_by: me }).select().single(); if (error) throw error; id = data.id; }
      const before = new Set(m?.members || []), after = new Set(who);
      const add = [...after].filter((u) => !before.has(u)), rem = [...before].filter((u) => !after.has(u));
      if (add.length) { const { error } = await sb.from("milestone_members").insert(add.map((u) => ({ milestone_id: id, user_id: u }))); if (error) throw error; }
      if (rem.length) { const { error } = await sb.from("milestone_members").delete().eq("milestone_id", id).in("user_id", rem); if (error) throw error; }
      await loadPlans(); closeModal(); state.animate = false; route();
      if (currentRoute().page === "milestones") openMilestone(id);
      toast(edit ? tx("اتحفظت") : tx("اتعمل الهدف المرحلي"));
    } catch (ex) { btn.disabled = false; err(friendly(ex)); }
  };
}

/* ---------- OKRs page ---------- */
function renderOkrs() {
  if (plansGate()) return;
  const me = state.me.id;
  const qs = [...new Set(state.okrs.map((o) => okrQuarter(o)).filter(Boolean).map(qLabel))].sort((a, b) => b.slice(3).localeCompare(a.slice(3)) || b.localeCompare(a));
  if (state.okrQ === undefined) { const cq = qLabel(currentQuarter()); state.okrQ = qs.includes(cq) ? cq : ""; }
  const pids = [...new Set(state.okrs.map((o) => o.project_id).filter((id) => id && project(id)))];
  if (state.okrP && !pids.includes(state.okrP)) state.okrP = "";
  const inQ = (o) => (!state.okrQ || (okrQuarter(o) && qLabel(okrQuarter(o)) === state.okrQ)) && (!state.okrP || o.project_id === state.okrP);
  const all = state.okrs.filter(inQ);
  const mine = all.filter((o) => o.members.includes(me));
  const team = all.filter((o) => !o.members.includes(me) && canManageOkr(o));
  const mgr = canCreateOkr();
  if (!state.okrTab) state.okrTab = mine.length || !mgr ? "mine" : "team";
  const list = state.okrTab === "team" ? team : mine;
  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>${tx("الأهداف")}</h1><p>${tx("كل هدف ربع سنوي، تحته مُخرجات، وتحت كل مُخرج أهدافه المرحلية ومهامها")}</p></div>
      <div class="head-tools">
        ${pids.length > 1 ? `<select class="input sm" id="okr-p" aria-label="${tx("المشروع")}"><option value="">${tx("كل المشاريع")}</option>${pids.map((id) => `<option value="${id}" ${id === state.okrP ? "selected" : ""}>${esc(project(id).name)}</option>`).join("")}</select>` : ""}
        <select class="input sm" id="okr-q" aria-label="${tx("الربع")}"><option value="">${tx("كل الأرباع")}</option>${qs.map((q) => `<option ${q === state.okrQ ? "selected" : ""}>${q}</option>`).join("")}</select>
        ${mgr ? `<button class="btn primary" id="new-okr">${icon("plus")}${tx("هدف جديد")}</button>` : ""}
      </div>
    </div>
    ${mgr || team.length ? planTabs("okrTab", [["mine", tx("أهدافي"), mine.length], ["team", tx("أهداف فريقي"), team.length]]) : ""}
    ${list.length ? `<div class="okr-list ${state.animate ? "stagger" : ""}">${list.map((o, i) => okrCard(o, i)).join("")}</div>`
      : `<div class="empty"><div class="ill">${icon("target")}</div><b>${state.okrTab === "team" ? tx("مفيش أهداف لفريقك لسه") : tx("مفيش أهداف ليك لسه")}</b>${mgr ? tx("اضغط «هدف جديد» وقسّمه لمُخرجات وأهداف مرحلية.") : tx("مديرك هو اللي بيحدد أهدافك.")}</div>`}`;
  $("#okr-q").onchange = (e) => { state.okrQ = e.target.value; state.animate = true; route(); };
  const op = $("#okr-p"); if (op) op.onchange = (e) => { state.okrP = e.target.value; state.animate = true; route(); };
  const n = $("#new-okr"); if (n) n.onclick = () => openOkrModal();
  $$("[data-ptab]").forEach((b) => b.onclick = () => { state.okrTab = b.dataset.ptab; state.animate = true; route(); });
  $$("[data-okr-edit]").forEach((b) => b.onclick = () => openOkrModal(okrById(b.dataset.okrEdit)));
  $$("[data-okr-del]").forEach((b) => b.onclick = () => deleteOkr(okrById(b.dataset.okrDel)));
  $$("[data-kr]").forEach((b) => b.onclick = () => updateKr(okrById(b.dataset.kr)));
  $$("[data-dl-ms]").forEach((b) => b.onclick = () => { const d = dlById(b.dataset.dlMs), o = d && okrById(d.okr_id); openMsModal(null, { deliv: d?.id, members: o?.members.filter((u) => assignableIds().includes(u)) }); });
  $$("[data-weights]").forEach((b) => b.onclick = () => openOkrModal(okrById(b.dataset.weights)));
  $$("[data-ms]").forEach((r) => { r.onclick = () => openMilestone(r.dataset.ms); r.onkeydown = (e) => { if (e.key === "Enter") openMilestone(r.dataset.ms); }; });
}
const hasKr = (o) => !!(o.kr_label || Number(o.kr_target));
function okrCard(o, i = 0) {
  const pct = okrProgress(o), manage = canManageOkr(o), me = state.me.id;
  const dls = okrDl(o), loose = okrMs(o).filter((m) => !m.deliverable_id || !dlById(m.deliverable_id));
  const ppl = o.members.map(profile).filter(Boolean), q = okrQuarter(o);
  const period = q ? qLabel(q) : o.start_date || o.end_date ? `${o.start_date ? fmtDate(o.start_date) : "…"} – ${o.end_date ? fmtDate(o.end_date) : "…"}` : "";
  const ends = o.end_date ? daysUntil(o.end_date) : null;
  const wBad = (dls.length && weightSum(dls) !== 100) || dls.some((d) => dlMs(d).length && weightSum(dlMs(d)) !== 100);
  const msRow = (m) => { const p = msProgress(m), c = msCounts(m); return `
    <div class="okr-ms-row" data-ms="${m.id}" role="button" tabindex="0">
      <span class="w-badge" title="${tx("الوزن جوه المُخرج")}">${Number(m.weight) || 0}%</span>
      <span class="grow"><b>${icon("flag", "sm")}${esc(m.title)}</b><small>${tx("{d} من {n} مهمة", { d: c.done, n: c.total })} · ${msDue(m, p)}</small></span>
      ${pbar(p)}
    </div>`; };
  return `<article class="okr-card" style="--i:${Math.min(i, 12)}">
    <header class="okr-head">
      ${ring(pct, "var(--brand)")}
      <div class="grow">
        <span class="okr-kicker">${icon("target", "sm")}${tx("هدف")}${period ? ` · <b class="q-pill">${period}</b>` : ""}${o.project_id && project(o.project_id) ? ` · ${projChip(project(o.project_id))}` : ""}${ends != null && pct < 100 ? ends < 0 ? ` · <b class="bad">${tx("الفترة خلصت")}</b>` : ends <= 14 ? ` · <b class="warn">${tx("فاضل {n} يوم", { n: ends })}</b>` : "" : ""}</span>
        <h3>${esc(o.title)}</h3>
        ${o.description ? `<p class="ms-desc">${esc(o.description)}</p>` : ""}
        <div class="okr-people">${ppl.map((p) => `<span class="ms-person">${avatar(p, "sm")}${esc(p.full_name)}</span>`).join("")}</div>
      </div>
      ${manage ? `<div class="okr-tools"><button class="btn sm" data-okr-edit="${o.id}">${icon("edit", "sm")}${tx("تعديل")}</button><button class="btn sm ghost danger-text" data-okr-del="${o.id}" aria-label="${tx("حذف")}">${icon("trash", "sm")}</button></div>` : ""}
    </header>
    ${hasKr(o) ? `<div class="kr">
      <div class="kr-top"><span class="kr-label">${tx("النتيجة المستهدفة")}: <b>${esc(o.kr_label || "")}</b></span>
        <span class="kr-num"><b dir="ltr">${fmtNum(o.kr_current)}</b> / <span dir="ltr">${fmtNum(o.kr_target)}</span> ${esc(o.kr_unit || "")}</span>
        ${manage || o.members.includes(me) ? `<button class="btn sm ghost" data-kr="${o.id}">${icon("edit", "sm")}${tx("تحديث الرقم")}</button>` : ""}</div>
      ${pbar(krPct(o), "kr-bar")}
    </div>` : ""}
    ${wBad ? `<p class="w-warn">${icon("alert", "sm")}${tx("الأوزان مش مقفولة على 100%")}${manage ? ` <button class="linkish" data-weights="${o.id}">${tx("ظبط الأوزان")}</button>` : ""}</p>` : ""}
    <div class="dl-list">
      ${dls.length ? dls.map((d) => { const dp = dlProgress(d), ms = dlMs(d).sort((a, b) => (Number(b.weight) || 0) - (Number(a.weight) || 0)); return `
        <section class="dl-block">
          <div class="dl-head">
            <span class="w-badge dl" title="${tx("الوزن جوه الهدف")}">${Number(d.weight) || 0}%</span>
            <span class="grow"><b>${icon("box", "sm")}${esc(d.title)}</b><small>${tx("مُخرج")} · ${tx("{n} هدف مرحلي", { n: ms.length })}</small></span>
            ${pbar(dp)}
            <span class="contrib" title="${tx("نصيبه من الهدف")}">+${Math.round((Number(d.weight) || 0) * dp / 100)}%</span>
            ${manage || o.members.includes(me) ? `<button class="btn sm ghost" data-dl-ms="${d.id}" title="${tx("هدف مرحلي")}">${icon("plus", "sm")}<span class="hide-sm">${tx("هدف مرحلي")}</span></button>` : ""}
          </div>
          ${ms.length ? `<div class="dl-ms">${ms.map(msRow).join("")}</div>` : `<p class="muted ms-none">${tx("مفيش أهداف مرحلية في المُخرج ده لسه.")}</p>`}
        </section>`; }).join("") : `<p class="muted ms-none">${tx("مفيش مُخرجات لسه.")}${manage ? ` <button class="linkish" data-weights="${o.id}">${tx("ضيف مُخرجات")}</button>` : ""}</p>`}
      ${loose.length ? `<section class="dl-block loose"><div class="dl-head"><span class="grow"><b>${tx("أهداف مرحلية من غير مُخرج")}</b></span></div><div class="dl-ms">${loose.map(msRow).join("")}</div></section>` : ""}
    </div>
  </article>`;
}
const fmtNum = (n) => Number(n || 0).toLocaleString(LOCALE(), { maximumFractionDigits: 2 });
const krPct = (o) => Number(o.kr_target) > 0 ? Math.min(100, Math.round(Number(o.kr_current) / Number(o.kr_target) * 100)) : 0;
async function updateKr(o) {
  if (!o) return;
  const v = await promptDialog({ title: tx("تحديث النتيجة المستهدفة"), label: `${o.kr_label || tx("النتيجة المستهدفة")}${o.kr_target ? ` (${tx("المستهدف {n}", { n: fmtNum(o.kr_target) })})` : ""}`, value: String(Number(o.kr_current) || 0), ok: tx("حفظ"), max: 20 });
  if (v == null) return;
  const num = Number(String(v).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/,/g, ""));
  if (!Number.isFinite(num) || num < 0) return toast(tx("اكتب رقم صحيح"), true);
  const { error } = await sb.rpc("set_okr_current", { p_okr: o.id, p_value: num });
  if (error) return toast(friendly(error), true);
  o.kr_current = num; state.animate = false; route(); toast(tx("اتحدّث"));
}
async function deleteOkr(o) {
  if (!o || !(await confirmDialog({ title: tx("تحذف الهدف «{t}»؟", { t: o.title }), body: tx("المُخرجات هتتمسح، والأهداف المرحلية ومهامها هيفضلوا موجودين بس هيتفكّوا من الهدف."), ok: tx("احذف") }))) return;
  const { error } = await sb.from("okrs").delete().eq("id", o.id);
  if (error) return toast(friendly(error), true);
  await loadPlans(); state.animate = false; route(); toast(tx("اتحذف"));
}
// split 100 into n shares that add up exactly
const evenShares = (n) => { if (!n) return []; const base = Math.floor(10000 / n) / 100; const out = Array(n).fill(base); out[n - 1] = Math.round((100 - base * (n - 1)) * 100) / 100; return out; };
function openOkrModal(o = null) {
  const edit = !!o, me = state.me.id;
  const pickable = assignableIds();
  const oldDl = edit ? okrDl(o) : [], oldMs = edit ? okrMs(o).filter((m) => m.deliverable_id) : [];
  // the plan being edited: deliverables, each with its milestones
  let plan = oldDl.map((d) => ({ id: d.id, title: d.title, weight: Number(d.weight) || 0, ms: dlMs(d).map((m) => ({ id: m.id, title: m.title, weight: Number(m.weight) || 0, due: m.due_date || "" })) }));
  if (!plan.length) plan = [{ title: "", weight: 100, ms: [] }];
  const q0 = (edit && okrQuarter(o)) || (edit && o.start_date ? quarterOfDate(o.start_date) : currentQuarter());
  const years = [...new Set([q0.y, currentQuarter().y - 1, currentQuarter().y, currentQuarter().y + 1])].sort();
  const krOn = edit ? hasKr(o) : false;
  const ov = openModal(`
    <h2>${edit ? tx("تعديل الهدف") : tx("هدف جديد")}</h2>
    <form id="okf">
      <label class="field"><span>${tx("الهدف (Objective)")}</span><input class="input" name="title" maxlength="200" required value="${esc(o?.title || "")}" placeholder="${tx("مثلًا: نكبّر استخدام تطبيق الصيدليات")}"></label>
      <label class="field"><span>${tx("التفاصيل")}</span><textarea class="input" name="description" rows="2">${esc(o?.description || "")}</textarea></label>
      <label class="field"><span>${tx("المشروع")}</span><select class="input" name="project_id" required>${projectOptions(o?.project_id || "", { includeArchivedId: o?.project_id || null, emptyLabel: tx("اختار المشروع") }).replace('<option value="">', '<option value="" disabled ' + (o?.project_id ? "" : "selected") + ">")}</select></label>
      <div class="field"><span>${tx("الربع")}</span>
        <div class="q-pick">
          <div class="seg seg-sm" role="radiogroup" aria-label="${tx("الربع")}">${[1, 2, 3, 4].map((q) => `<label><input type="radio" name="q" value="${q}" ${q === q0.q ? "checked" : ""}><span>Q${q}</span></label>`).join("")}</div>
          <select class="input sm" name="y" aria-label="${tx("السنة")}">${years.map((y) => `<option ${y === q0.y ? "selected" : ""}>${y}</option>`).join("")}</select>
          <small class="muted" id="q-range"></small>
        </div>
      </div>
      <label class="switch-row"><input type="checkbox" id="kr-on" ${krOn ? "checked" : ""}><span class="switch"></span><span>${tx("نتيجة مستهدفة برقم (اختياري)")}</span></label>
      <fieldset class="kr-set" id="kr-set" ${krOn ? "" : "hidden"}><legend>${tx("النتيجة المستهدفة")}</legend>
        <div class="row4 kr-row">
          <label class="field kr-l"><span>${tx("بيتقاس بإيه؟")}</span><input class="input" name="kr_label" maxlength="120" value="${esc(o?.kr_label || "")}" placeholder="${tx("مثلًا: عدد التحميلات")}"></label>
          <label class="field"><span>${tx("المستهدف")}</span><input class="input" type="number" min="0" step="any" name="kr_target" value="${o && Number(o.kr_target) ? Number(o.kr_target) : ""}" dir="ltr"></label>
          <label class="field"><span>${tx("المحقق")}</span><input class="input" type="number" min="0" step="any" name="kr_current" value="${o ? Number(o.kr_current) : 0}" dir="ltr"></label>
          <label class="field"><span>${tx("الوحدة")}</span><input class="input" name="kr_unit" maxlength="30" value="${esc(o?.kr_unit || "")}" placeholder="${tx("تحميل")}"></label>
        </div>
      </fieldset>
      <div class="field"><span>${tx("لمين؟")}</span>${peoplePicker(o ? o.members : [], [...new Set([...pickable.filter((u) => u !== me || state.me.is_admin), ...(o ? o.members : [])])])}</div>
      <fieldset class="okr-ms-set"><legend>${tx("المُخرجات والأهداف المرحلية")} <em class="hint-inline">${tx("أوزان المُخرجات مجموعها 100%، وأوزان الأهداف المرحلية جوه كل مُخرج مجموعها 100%")}</em></legend>
        <div id="dl-rows"></div>
        <div class="okr-rows-foot"><button type="button" class="btn sm" id="add-dl">${icon("plus", "sm")}${tx("مُخرج")}</button><span class="grow"></span><span class="w-total" id="w-total"></span><button type="button" class="linkish" id="w-even">${tx("وزّع المُخرجات بالتساوي")}</button></div>
      </fieldset>
      <p class="err" id="okf-err"></p>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button><span class="spacer"></span><button class="btn primary" type="submit">${icon("check", "sm")}${edit ? tx("حفظ") : tx("إنشاء الهدف")}</button></div>
    </form>`, { label: tx("الهدف"), wide: true });
  wirePeopleSearch(ov);
  const qRange = () => { const f = new FormData($("#okf", ov)); const r = quarterRange(Number(f.get("y")), Number(f.get("q"))); $("#q-range", ov).textContent = `${fmtDate(r.start)} – ${fmtDate(r.end)}`; return r; };
  qRange();
  $$("[name=q], [name=y]", ov).forEach((el) => el.onchange = qRange);
  $("#kr-on", ov).onchange = (e) => { $("#kr-set", ov).hidden = !e.target.checked; };
  const box = $("#dl-rows", ov);
  const live = () => plan.filter((d) => d.title.trim());
  const sum = (list) => Math.round(list.reduce((a, x) => a + (Number(x.weight) || 0), 0) * 100) / 100;
  const sync = () => {
    $$(".dl-row", box).forEach((r) => {
      const d = plan[Number(r.dataset.i)];
      d.title = $("[data-k=title]", r).value; d.weight = Number($("[data-k=weight]", r).value) || 0;
      $$(".okr-row", r).forEach((mr) => { const m = d.ms[Number(mr.dataset.j)]; m.title = $("[data-k=title]", mr).value; m.weight = Number($("[data-k=weight]", mr).value) || 0; m.due = $("[data-k=due]", mr).value; });
    });
  };
  const totals = () => {
    const t = sum(live()), el = $("#w-total", ov);
    el.textContent = tx("مجموع المُخرجات: {w}%", { w: t }); el.classList.toggle("bad", live().length > 0 && t !== 100); el.classList.toggle("ok", t === 100);
    $$(".dl-row", box).forEach((r) => {
      const d = plan[Number(r.dataset.i)], ms = d.ms.filter((m) => m.title.trim()), mt = sum(ms), lab = $(".ms-total", r);
      lab.textContent = ms.length ? tx("مجموع الأهداف المرحلية: {w}%", { w: mt }) : "";
      lab.classList.toggle("bad", ms.length > 0 && mt !== 100); lab.classList.toggle("ok", ms.length > 0 && mt === 100);
    });
    return t;
  };
  const paint = () => {
    box.innerHTML = plan.map((d, i) => `<div class="dl-row" data-i="${i}">
      <div class="dl-row-top">
        <span class="dl-ico">${icon("box", "sm")}</span>
        <input class="input" data-k="title" maxlength="200" placeholder="${tx("اسم المُخرج — مثلًا: صفحة تسجيل جديدة")}" value="${esc(d.title)}" aria-label="${tx("اسم المُخرج")}">
        <span class="w-in"><input class="input" data-k="weight" type="number" min="0" max="100" step="any" value="${d.weight}" dir="ltr" aria-label="${tx("وزن المُخرج")}"><b>%</b></span>
        <button type="button" class="icon-btn sm" data-rm-dl="${i}" aria-label="${tx("شيل المُخرج")}">${icon("close", "sm")}</button>
      </div>
      <div class="dl-row-ms">
        ${d.ms.map((m, j) => `<div class="okr-row" data-j="${j}">
          <span class="ms-ico">${icon("flag", "sm")}</span>
          <input class="input" data-k="title" maxlength="200" placeholder="${tx("اسم الهدف المرحلي")}" value="${esc(m.title)}" aria-label="${tx("اسم الهدف المرحلي")}">
          <span class="w-in"><input class="input" data-k="weight" type="number" min="0" max="100" step="any" value="${m.weight}" dir="ltr" aria-label="${tx("الوزن")}"><b>%</b></span>
          <input class="input" data-k="due" type="date" value="${m.due}" aria-label="${tx("الموعد النهائي")}">
          <button type="button" class="icon-btn sm" data-rm-ms="${i}:${j}" aria-label="${tx("شيل")}">${icon("close", "sm")}</button>
        </div>`).join("")}
        <div class="dl-row-foot"><button type="button" class="linkish" data-add-ms="${i}">${icon("plus", "sm")}${tx("هدف مرحلي")}</button>${d.ms.length > 1 ? `<button type="button" class="linkish" data-even-ms="${i}">${tx("بالتساوي")}</button>` : ""}<span class="grow"></span><span class="w-total ms-total"></span></div>
      </div>
    </div>`).join("");
    totals();
  };
  paint();
  box.addEventListener("input", () => { sync(); totals(); });
  box.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rm-dl],[data-rm-ms],[data-add-ms],[data-even-ms]"); if (!t) return;
    sync();
    if (t.dataset.rmDl != null) plan.splice(Number(t.dataset.rmDl), 1);
    else if (t.dataset.rmMs != null) { const [i, j] = t.dataset.rmMs.split(":").map(Number); plan[i].ms.splice(j, 1); }
    else if (t.dataset.addMs != null) { const d = plan[Number(t.dataset.addMs)]; d.ms.push({ title: "", weight: 0, due: "" }); evenShares(d.ms.length).forEach((w, k) => d.ms[k].weight = w); }
    else { const d = plan[Number(t.dataset.evenMs)]; evenShares(d.ms.length).forEach((w, k) => d.ms[k].weight = w); }
    paint();
    if (t.dataset.addMs != null) $$(`.dl-row[data-i="${t.dataset.addMs}"] .okr-row [data-k=title]`, box).pop()?.focus();
  });
  $("#add-dl", ov).onclick = () => { sync(); plan.push({ title: "", weight: 0, ms: [] }); evenShares(plan.length).forEach((w, k) => plan[k].weight = w); paint(); $$(".dl-row-top [data-k=title]", box).pop()?.focus(); };
  $("#w-even", ov).onclick = () => { sync(); evenShares(plan.length).forEach((w, k) => plan[k].weight = w); paint(); };
  $("[data-close]", ov).onclick = closeModal;
  $("#okf", ov).onsubmit = async (e) => {
    e.preventDefault(); sync();
    const f = new FormData(e.target), err = (x) => { $("#okf-err", ov).textContent = x; };
    const title = String(f.get("title") || "").trim(), who = f.getAll("assignee");
    const dls = live().map((d) => ({ ...d, ms: d.ms.filter((m) => m.title.trim()) }));
    if (!title) return err(tx("اكتب الهدف"));
    if (!who.length) return err(tx("اختار شخص واحد على الأقل"));
    if (dls.length && sum(dls) !== 100) return err(tx("مجموع أوزان المُخرجات لازم يبقى 100%"));
    const badDl = dls.find((d) => d.ms.length && sum(d.ms) !== 100);
    if (badDl) return err(tx("مجموع أوزان الأهداف المرحلية في «{t}» لازم يبقى 100%", { t: badDl.title.trim() }));
    const r = qRange(), kr = $("#kr-on", ov).checked;
    const projectId = f.get("project_id") || null;
    if (!projectId) return err(tx("اختار المشروع"));
    const row = { title, project_id: projectId, description: String(f.get("description") || "").trim() || null, start_date: r.start, end_date: r.end,
      kr_label: kr ? String(f.get("kr_label") || "").trim() : "", kr_unit: kr ? String(f.get("kr_unit") || "").trim() : "",
      kr_target: kr ? Number(f.get("kr_target")) || 0 : 0, kr_current: kr ? Number(f.get("kr_current")) || 0 : 0 };
    const btn = e.submitter; btn.disabled = true;
    try {
      let id = o?.id;
      if (edit) { const { error } = await sb.from("okrs").update(row).eq("id", id); if (error) throw error; }
      else { const { data, error } = await sb.from("okrs").insert({ ...row, created_by: me }).select().single(); if (error) throw error; id = data.id; }
      const before = new Set(o?.members || []), after = new Set(who);
      const add = [...after].filter((u) => !before.has(u)), rem = [...before].filter((u) => !after.has(u));
      if (add.length) { const { error } = await sb.from("okr_members").insert(add.map((u) => ({ okr_id: id, user_id: u }))); if (error) throw error; }
      if (rem.length) { const { error } = await sb.from("okr_members").delete().eq("okr_id", id).in("user_id", rem); if (error) throw error; }
      // deliverables, then their milestones (new milestones go to the OKR's people)
      const dW = {}, mW = {}, keptMs = new Set();
      for (const [pos, d] of dls.entries()) {
        let did = d.id;
        const drow = { title: d.title.trim(), position: pos };
        if (did) { const { error } = await sb.from("deliverables").update(drow).eq("id", did); if (error) throw error; }
        else { const { data, error } = await sb.from("deliverables").insert({ ...drow, okr_id: id, weight: 0, created_by: me }).select().single(); if (error) throw error; did = data.id; }
        dW[did] = d.weight;
        for (const m of d.ms) {
          const mrow = { title: m.title.trim(), due_date: m.due || null, deliverable_id: did };
          if (m.id) { const { error } = await sb.from("milestones").update(mrow).eq("id", m.id); if (error) throw error; mW[m.id] = m.weight; keptMs.add(m.id); }
          else {
            const { data, error } = await sb.from("milestones").insert({ ...mrow, created_by: me }).select().single(); if (error) throw error;
            mW[data.id] = m.weight;
            const { error: e2 } = await sb.from("milestone_members").insert(who.map((u) => ({ milestone_id: data.id, user_id: u }))); if (e2) throw e2;
          }
        }
      }
      // removed milestones are unlinked (kept with their tasks); removed deliverables are deleted
      const goneMs = oldMs.filter((m) => !keptMs.has(m.id)).map((m) => m.id);
      if (goneMs.length) { const { error } = await sb.from("milestones").update({ deliverable_id: null, okr_id: null }).in("id", goneMs); if (error) throw error; }
      const goneDl = oldDl.filter((d) => !dls.some((x) => x.id === d.id)).map((d) => d.id);
      if (goneDl.length) { const { error } = await sb.from("deliverables").delete().in("id", goneDl); if (error) throw error; }
      const { error: pe } = await sb.rpc("set_okr_plan", { p_okr: id, p_deliverables: dW, p_milestones: mW }); if (pe) throw pe;
      await loadPlans(); closeModal(); state.okrTab = who.includes(me) ? "mine" : "team"; state.okrQ = qLabel(quarterOfDate(r.start)); state.animate = false; route();
      toast(edit ? tx("اتحفظ") : tx("اتعمل الهدف"));
    } catch (ex) { btn.disabled = false; err(friendly(ex)); }
  };
}

/* =====================================================================
   One-to-one meetings (DB v35): manager ↔ each person under them
   series (cadence) → meetings with a template snapshot, shared agenda,
   answers, notes, action items; private notes for the manager only
   ===================================================================== */
const OO_CAD = { weekly: ["كل أسبوع", 7], biweekly: ["كل أسبوعين", 14], monthly: ["كل شهر", 28] };
const WEEKDAYS = ["الأحد", "الإثنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
const OO_LOAD = [[1, "قليل"], [2, "مناسب"], [3, "كتير"]];
const OO_KINDS = { text: "إجابة مكتوبة", list: "قايمة نقط", scale: "تقييم من 1 لـ 5" };
// question: [id, text, kind, who ("emp" | "mgr" | "both"), metric?]
const ooQ = (id, text, kind = "text", who = "emp", metric = null) => ({ id, text, kind, who, ...(metric ? { metric } : {}) });
const OO_SECTIONS = {
  checkin: () => ({ key: "checkin", title: "البداية", minutes: 7, questions: [
    ooQ("mood", "حاسس إزاي الفترة دي؟", "scale", "emp", "mood"),
    ooQ("best", "إيه أحسن حاجة حصلت معاك الفترة دي؟"),
    ooQ("drain", "إيه أكتر حاجة ضايقتك أو استهلكت طاقتك؟"),
    ooQ("workload", "ضغط الشغل عليك", "load", "emp", "workload"),
    ooQ("onmind", "فيه حاجة شاغلاك برا الشغل أو جواه تحب تقولها؟"),
  ] }),
  recap: () => ({ key: "recap", title: "ملخص الفترة اللي فاتت", minutes: 5, questions: [ooQ("summary", "", "summary", "both"), ooQ("prev", "", "prev_actions", "both")] }),
  priorities: () => ({ key: "priorities", title: "الأولويات", minutes: 4, questions: [
    ooQ("top3", "إيه أهم 3 حاجات هتشتغل عليها الفترة الجاية؟", "list"),
    ooQ("stop", "فيه حاجة شايف إنها مش مهمة وممكن نوقفها؟"),
  ] }),
  employee: () => ({ key: "employee", title: "نقط الموظف", minutes: 8, questions: [ooQ("agenda_emp", "", "agenda", "emp"), ooQ("blocked", "إيه اللي معطلك أو محتاج مساعدة فيه؟")] }),
  team: () => ({ key: "team", title: "الشغل مع الفريق", minutes: 3, questions: [
    ooQ("kudos", "فيه حد في الفريق ساعدك وتحب تشكره؟", "kudos"),
    ooQ("friction", "فيه مشكلة في التواصل أو التسليم مع حد أو قسم تاني؟"),
    ooQ("needs", "محتاج حاجة من فريق تاني ومش عارف توصلها؟"),
  ] }),
  manager: () => ({ key: "manager", title: "نقط المدير", minutes: 5, questions: [
    ooQ("agenda_mgr", "", "agenda", "mgr"),
    ooQ("keep", "حاجة كويسة تكمل فيها", "text", "mgr"),
    ooQ("improve", "حاجة تحسنها", "text", "mgr"),
  ] }),
  feedback: (monthly) => ({ key: "feedback", title: "رأيك في مديرك", minutes: 3, monthly, questions: [
    ooQ("diff", "فيه حاجة أعملها بشكل مختلف عشان أساعدك أكتر؟"),
    ooQ("clarity", "الأهداف والتوجيهات واضحة ليك؟", "scale", "emp", "clarity"),
    ooQ("valued", "حاسس إنك واخد التقدير الكافي على شغلك؟", "scale"),
  ] }),
  growth: (monthly) => ({ key: "growth", title: "التطوير والمسار المهني", minutes: 4, monthly, questions: [
    ooQ("skill", "مهارة عايز تطورها"),
    ooQ("skill_plan", "اقتراح المدير: كورس أو مهمة تساعدك فيها", "text", "mgr"),
    ooQ("year", "شايف نفسك فين بعد سنة؟"),
    ooQ("bigger", "تحب تاخد دور أكبر في مشروع معين؟"),
  ] }),
  ideas: (monthly) => ({ key: "ideas", title: "الأفكار", minutes: 2, monthly, questions: [ooQ("idea", "عندك فكرة تحسن الشغل أو المنتج أو طريقة شغل الفريق؟", "idea")] }),
  wrap: () => ({ key: "wrap", title: "الختام", minutes: 3, questions: [
    ooQ("actions", "", "actions", "both"),
    ooQ("takeaway", "إيه أهم حاجة طالع بيها من الاجتماع؟"),
    ooQ("rating", "الاجتماع كان مفيد؟", "scale", "emp", "rating"),
    ooQ("next", "", "next", "both"),
  ] }),
};
const OO_BUILTIN = {
  weekly: { name: "اجتماع أسبوعي", desc: "الأساسي: الحالة، الملخص، الأولويات، نقط الاتنين. أقسام التطوير والأفكار ورأيك في مديرك بتظهر أول اجتماع في الشهر بس.",
    sections: () => ["checkin", "recap", "priorities", "employee", "team", "manager"].map((k) => OO_SECTIONS[k]()).concat([OO_SECTIONS.feedback(true), OO_SECTIONS.growth(true), OO_SECTIONS.ideas(true), OO_SECTIONS.wrap()]) },
  monthly: { name: "اجتماع شهري للتطوير", desc: "كل الأقسام كل مرة، مع تركيز أكبر على المسار المهني.",
    sections: () => ["checkin", "recap", "priorities", "employee", "team", "manager"].map((k) => OO_SECTIONS[k]()).concat([OO_SECTIONS.feedback(false), OO_SECTIONS.growth(false), OO_SECTIONS.ideas(false), OO_SECTIONS.wrap()]) },
  onboarding: { name: "أول اجتماع لموظف جديد", desc: "تعارف وتوقعات أول 90 يوم.",
    sections: () => [
      { key: "checkin", title: "البداية", minutes: 5, questions: [ooQ("mood", "حاسس إزاي في أول أيامك؟", "scale", "emp", "mood")] },
      { key: "intro", title: "التعارف", minutes: 10, questions: [ooQ("about", "احكيلي عن نفسك وخبرتك قبل كده"), ooQ("style", "إزاي بتحب تشتغل وتتواصل؟"), ooQ("start", "إيه اللي محتاجه عشان تبدأ صح؟")] },
      { key: "expect", title: "التوقعات", minutes: 10, questions: [ooQ("plan90", "المطلوب منك في أول 30 / 60 / 90 يوم", "list", "mgr"), ooQ("fromus", "إيه توقعاتك مننا؟"), ooQ("agenda_emp", "", "agenda", "emp"), ooQ("agenda_mgr", "", "agenda", "mgr")] },
      OO_SECTIONS.wrap(),
    ] },
};
const ooTemplateSections = (key) => OO_BUILTIN[key] ? OO_BUILTIN[key].sections() : (state.oo.templates.find((t) => t.id === key)?.sections || OO_BUILTIN.weekly.sections());
const ooTemplateName = (key) => OO_BUILTIN[key] ? tx(OO_BUILTIN[key].name) : state.oo.templates.find((t) => t.id === key)?.name || tx(OO_BUILTIN.weekly.name);

async function loadOO() {
  const [s, m, a, x, p, t] = await Promise.all([
    sb.from("oo_series").select("*"),
    sb.from("oo_meetings").select("*").order("scheduled_at", { ascending: false }).limit(600),
    sb.from("oo_agenda").select("*").order("created_at"),
    sb.from("oo_actions").select("*").order("created_at"),
    sb.from("oo_private_notes").select("*"),
    sb.from("oo_templates").select("*").order("created_at"),
  ]);
  if (s.error || m.error) { state.oo = { ready: false, series: [], meetings: [], agenda: [], actions: [], priv: new Map(), templates: [], overview: [] }; return; }
  let overview = [];
  if (isManager()) { const r = await sb.rpc("oo_overview"); overview = r.data || []; }
  state.oo = { ready: true, series: s.data || [], meetings: m.data || [], agenda: a.data || [], actions: x.data || [],
    priv: new Map((p.data || []).map((r) => [r.meeting_id, r.body])), templates: t.data || [], overview };
}
const ooSig = () => state.oo?.ready ? [state.oo.series.map((s) => [s.id, s.cadence, s.weekday, s.at_time, s.active, s.template_key]),
  state.oo.meetings.map((m) => [m.id, m.status, m.scheduled_at, m.updated_at]), state.oo.agenda.map((a) => [a.id, a.done]), state.oo.actions.map((a) => [a.id, a.done, a.task_id])] : [];
const ooMeeting = (id) => state.oo?.meetings.find((m) => m.id === id);
const ooPair = (m) => state.oo.meetings.filter((x) => x.manager_id === m.manager_id && x.employee_id === m.employee_id);
const ooPrevDone = (m) => ooPair(m).filter((x) => x.status === "done" && x.id !== m.id && new Date(x.scheduled_at) < new Date(m.scheduled_at)).sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at))[0];
const ooUpcoming = (filter = () => true) => state.oo.meetings.filter((m) => m.status === "scheduled" && filter(m)).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
const ooWhen = (iso) => new Date(iso).toLocaleString(LOCALE(), { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
// "upcoming" in plain words: today / tomorrow / in N days
function ooWhenBadge(iso) {
  const d = new Date(iso), t = new Date(); const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((day(d) - day(t)) / 86400000);
  if (n < 0) return tx("فات ميعاده");
  if (n === 0) return d < t ? tx("فات ميعاده") : tx("النهارده");
  if (n === 1) return tx("بكرة");
  return tx("بعد {n} أيام", { n });
}
const ooOther = (m) => profile(m.manager_id === state.me.id ? m.employee_id : m.manager_id);
const ooIsMgr = (m) => m.manager_id === state.me.id;
const ooDone = (m) => (state.oo.meetings || []).filter((x) => x.status === "done");
// mood going down: the last two were 2 or less, or it dropped three times in a row
function ooMoodAlert(empId, mgrId = state.me.id) {
  const ms = state.oo.meetings.filter((m) => m.status === "done" && m.employee_id === empId && m.manager_id === mgrId && m.mood).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)).map((m) => m.mood);
  const n = ms.length;
  return (n >= 2 && ms[n - 1] <= 2 && ms[n - 2] <= 2) || (n >= 3 && ms[n - 1] < ms[n - 2] && ms[n - 2] < ms[n - 3]);
}
// the next date of a series after a given date (same weekday and time)
function ooNextDate(series, after) {
  const d = new Date(after), [hh, mm] = String(series.at_time).split(":").map(Number);
  d.setDate(d.getDate() + OO_CAD[series.cadence][1]);
  const diff = (series.weekday - d.getDay() + 7) % 7; if (diff > 3) d.setDate(d.getDate() - (7 - diff)); else d.setDate(d.getDate() + diff);
  d.setHours(hh, mm, 0, 0);
  return d;
}
function ooFirstDate(weekday, time) {
  const d = new Date(), [hh, mm] = String(time).split(":").map(Number);
  d.setHours(hh, mm, 0, 0);
  let diff = (weekday - d.getDay() + 7) % 7; if (diff === 0 && d < new Date()) diff = 7;
  d.setDate(d.getDate() + diff);
  return d;
}
const toLocalInput = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}T${pad2(x.getHours())}:${pad2(x.getMinutes())}`; };
// the template snapshot for a meeting: monthly sections only in the first meeting of the month
function ooSnapshot(series, at, skipId = null) {
  const d = new Date(at);
  const firstOfMonth = series.cadence === "monthly" || !state.oo.meetings.some((x) => x.id !== skipId && x.manager_id === series.manager_id && x.employee_id === series.employee_id && x.status !== "cancelled"
    && new Date(x.scheduled_at).getMonth() === d.getMonth() && new Date(x.scheduled_at).getFullYear() === d.getFullYear() && new Date(x.scheduled_at) < d);
  return ooTemplateSections(series.template_key).filter((s) => s.enabled !== false && (!s.monthly || firstOfMonth));
}
async function ooCreateMeeting(series, at) {
  const { data, error } = await sb.from("oo_meetings").insert({ series_id: series.id, manager_id: series.manager_id, employee_id: series.employee_id, scheduled_at: new Date(at).toISOString(), template: ooSnapshot(series, at) }).select().single();
  if (error) throw error;
  state.oo.meetings.unshift(data);
  return data;
}

// the period's numbers, computed live while the meeting is open and frozen when it's closed
async function ooSummary(m) {
  if (m.status === "done" && m.answers?._summary) return m.answers._summary;
  const prev = ooPrevDone(m), emp = m.employee_id;
  const since = prev ? new Date(prev.completed_at || prev.scheduled_at) : new Date(new Date(m.scheduled_at).getTime() - 14 * 86400000);
  const until = m.status === "done" ? new Date(m.completed_at || m.scheduled_at) : new Date();
  const days = Math.max(1, Math.ceil((until - since) / 86400000));
  const mine = state.tasks.filter((t) => t.assignees.includes(emp));
  const done = mine.filter((t) => t.status === "done" && t.completed_at && new Date(t.completed_at) >= since && new Date(t.completed_at) <= until);
  const late = done.filter((t) => t.deadline && lateDays(t.deadline, ymd(new Date(t.completed_at))) > 0);
  const open = mine.filter((t) => t.status !== "done" && t.status !== "backlog");
  let pts = null;
  try { const rows = await loadPoints(days); pts = rows.find((r) => r.user_id === emp) || null; } catch {}
  const goals = (state.okrs || []).filter((o) => o.members.includes(emp)).map((o) => ({ t: o.title, p: okrProgress(o) }));
  return { since: since.toISOString(), days, done: done.length, late: late.length, onTime: done.length - late.length, overdue: open.filter(isOverdue).length,
    blocked: open.filter((t) => t.status === "blocked").length, open: open.length, linked: open.length ? Math.round(open.filter((t) => t.milestone_id).length * 100 / open.length) : null,
    points: pts?.points ?? null, goals, doneTitles: done.slice(0, 6).map((t) => t.title), blockedTitles: open.filter((t) => t.status === "blocked").slice(0, 4).map((t) => t.title) };
}
function ooSummaryHtml(s) {
  const stat = (n, l, cls = "") => `<div class="oo-stat ${cls}"><b>${n ?? "—"}</b><span>${tx(l)}</span></div>`;
  return `<div class="oo-sum">
    <p class="meta">${tx("من {d} ({n} يوم)", { d: fmtDate(s.since), n: s.days })}</p>
    <div class="oo-stats">${stat(s.done, "مهمة خلصت")}${stat(s.onTime, "في ميعادها", "ok")}${stat(s.late, "اتأخرت", s.late ? "warn" : "")}${stat(s.overdue, "متأخرة دلوقتي", s.overdue ? "bad" : "")}${stat(s.blocked, "متوقفة", s.blocked ? "bad" : "")}${stat(s.points, "نقطة أداء")}${s.linked != null ? stat(s.linked + "%", "من مهامه مربوطة بهدف") : ""}</div>
    ${s.doneTitles?.length ? `<div class="oo-tl"><small>${tx("خلّص")}:</small> ${s.doneTitles.map((t) => `<span class="oo-pill">${esc(t)}</span>`).join("")}</div>` : ""}
    ${s.blockedTitles?.length ? `<div class="oo-tl bad"><small>${tx("متوقفة")}:</small> ${s.blockedTitles.map((t) => `<span class="oo-pill">${esc(t)}</span>`).join("")}</div>` : ""}
    ${s.goals?.length ? `<div class="oo-goals">${s.goals.map((g) => `<div class="oo-goal">${icon("target", "sm")}<span>${esc(g.t)}</span>${pbar(g.p)}<b>${g.p}%</b></div>`).join("")}</div>` : ""}
  </div>`;
}

/* ---------- page ---------- */
function ooGate() {
  if (state.oo?.ready) return false;
  $("#view").innerHTML = `<div class="empty"><div class="ill">${icon("meet")}</div><b>${tx("الميزة دي محتاجة تحديث قاعدة البيانات")}</b>${tx("كلّم الأدمن يشغّل تحديث v35.")}</div>`;
  return true;
}
function renderOneOnOne() {
  if (!state.oo) { $("#view").innerHTML = `<div class="lb-skel">${"<i></i>".repeat(4)}</div>`; loadOO().then(() => { if (currentRoute().page === "oneonone") renderOneOnOne(); }); return; }
  if (ooGate()) return;
  const me = state.me.id, mgr = isManager();
  const asEmp = state.oo.meetings.filter((m) => m.employee_id === me);
  const above = state.oo.overview.filter((r) => r.manager_id !== me);
  const tabs = [["mine", tx("اجتماعاتي مع مديري"), asEmp.filter((m) => m.status === "scheduled").length || null]];
  if (mgr) tabs.push(["team", tx("فريقي"), null], ["templates", tx("القوالب"), null], ["ideas", tx("الأفكار"), null]);
  if (above.length) tabs.push(["above", tx("متابعة المديرين"), null]);
  if (!tabs.some(([k]) => k === state.ooTab)) state.ooTab = mgr ? "team" : "mine";
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("الاجتماعات الفردية")}</h1><p>${tx("اجتماع منتظم بين المدير وكل موظف: أجندة مشتركة، ملخص تلقائي للفترة، ونقاط متفق عليها بتتحول لمهام.")}</p></div>
      ${mgr ? `<div class="head-tools"><button class="btn primary" id="oo-new">${icon("plus")}${tx("جدولة اجتماع")}</button></div>` : ""}</div>
    ${tabs.length > 1 ? planTabs("ooTab", tabs) : ""}
    <div id="oo-body"></div>`;
  const body = $("#oo-body");
  ({ mine: ooMineTab, team: ooTeamTab, templates: ooTemplatesTab, ideas: ooIdeasTab, above: ooAboveTab })[state.ooTab](body);
  const n = $("#oo-new"); if (n) n.onclick = () => openOOSeries();
  $$("[data-ptab]").forEach((b) => b.onclick = () => { state.ooTab = b.dataset.ptab; state.animate = true; renderOneOnOne(); });
  $$("[data-oo-m]").forEach((b) => b.onclick = () => openOOMeeting(b.dataset.ooM));
  requestAnimationFrame(() => placeTabPill($("#view")));
  const mp = currentRoute().params.get("m");
  if (mp && !$("#modal-root").innerHTML) { history.replaceState(null, "", "#/oneonone"); if (ooMeeting(mp)) openOOMeeting(mp); }
}
const ooRow = (m, who) => {
  const p = profile(who === "emp" ? m.employee_id : m.manager_id), agenda = state.oo.agenda.filter((a) => a.meeting_id === m.id).length;
  return `<button class="oo-row s-${m.status}" data-oo-m="${m.id}">
    <span class="oo-date"><b>${new Date(m.scheduled_at).toLocaleDateString(LOCALE(), { day: "numeric" })}</b><small>${new Date(m.scheduled_at).toLocaleDateString(LOCALE(), { month: "short" })}</small></span>
    <span class="grow"><b>${p ? esc(p.full_name) : ""}</b><small>${ooWhen(m.scheduled_at)}${agenda ? ` · ${tx("{n} نقطة في الأجندة", { n: agenda })}` : ""}</small></span>
    ${m.status === "done" ? `${m.mood ? `<span class="oo-mood m${m.mood}" title="${tx("الحالة")}">${m.mood}/5</span>` : ""}<span class="oo-badge ok">${tx("خلص")}</span>` : m.status === "cancelled" ? `<span class="oo-badge">${tx("اتلغى")}</span>` : `<span class="oo-badge brand" title="${tx("متجدول ولسه ما حصلش")}">${ooWhenBadge(m.scheduled_at)}</span>`}
    ${icon("chev", "sm")}</button>`;
};
function ooMineTab(body) {
  const me = state.me.id, list = state.oo.meetings.filter((m) => m.employee_id === me);
  const up = list.filter((m) => m.status === "scheduled").sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  const past = list.filter((m) => m.status !== "scheduled");
  const series = state.oo.series.filter((s) => s.employee_id === me && s.active);
  body.innerHTML = list.length || series.length ? `
    ${series.map((s) => `<div class="oo-series-note">${icon("calendar", "sm")}${tx("اجتماعك مع {name} {c} يوم {d} الساعة {t}", { name: esc(profile(s.manager_id)?.full_name || ""), c: tx(OO_CAD[s.cadence][0]), d: tx(WEEKDAYS[s.weekday]), t: String(s.at_time).slice(0, 5) })}</div>`).join("")}
    ${up.length ? `<h3 class="oo-h">${tx("الاجتماعات الجاية")}</h3><div class="oo-list">${up.map((m) => ooRow(m, "mgr")).join("")}</div>` : ""}
    ${past.length ? `<h3 class="oo-h">${tx("الاجتماعات اللي فاتت")}</h3><div class="oo-list">${past.map((m) => ooRow(m, "mgr")).join("")}</div>` : ""}`
    : `<div class="empty"><div class="ill">${icon("meet")}</div><b>${tx("مفيش اجتماعات فردية ليك لسه")}</b>${tx("مديرك هو اللي بيحدد ميعادها.")}</div>`;
}
function ooSpark(vals, max = 5) {
  if (vals.length < 2) return "";
  const w = 84, h = 26, step = w / (vals.length - 1);
  const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${(h - 3 - ((v - 1) / (max - 1)) * (h - 6)).toFixed(1)}`).join(" ");
  return `<svg class="oo-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function ooTeamTab(body) {
  const me = state.me.id;
  const direct = (state.children.get(me) || []).filter((p) => p.active);
  const withSeries = state.oo.series.filter((s) => s.manager_id === me).map((s) => profile(s.employee_id)).filter(Boolean);
  const people = [...new Map([...direct, ...withSeries].map((p) => [p.id, p])).values()];
  const rows = people.map((p) => {
    const s = state.oo.series.find((x) => x.manager_id === me && x.employee_id === p.id);
    const next = ooUpcoming((m) => m.manager_id === me && m.employee_id === p.id)[0];
    const done = state.oo.meetings.filter((m) => m.manager_id === me && m.employee_id === p.id && m.status === "done").sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    const moods = done.filter((m) => m.mood).map((m) => m.mood).slice(-8);
    const alert = ooMoodAlert(p.id);
    return `<div class="oo-team-row ${alert ? "alert" : ""}">
      <div class="person">${avatar(p)}<div><b>${esc(p.full_name)}</b><small>${s ? `${tx(OO_CAD[s.cadence][0])} · ${tx(WEEKDAYS[s.weekday])} ${String(s.at_time).slice(0, 5)}${s.active ? "" : ` · ${tx("متوقف")}`}` : tx("مفيش اجتماع متجدول")}</small></div></div>
      <div class="oo-tr-next">${next ? `<button class="linkish" data-oo-m="${next.id}">${icon("calendar", "sm")}${ooWhen(next.scheduled_at)}</button>` : `<span class="muted">—</span>`}</div>
      <div class="oo-tr-mood" title="${tx("الحالة في آخر الاجتماعات")}">${moods.length ? `<span class="oo-mood m${moods[moods.length - 1]}">${moods[moods.length - 1]}/5</span>${ooSpark(moods)}` : `<span class="muted">${tx("لسه")}</span>`}${alert ? `<span class="oo-badge bad">${icon("alert", "sm")}${tx("حالته نازلة")}</span>` : ""}</div>
      <div class="oo-tr-tools">
        ${done.length ? `<button class="btn sm ghost" data-oo-hist="${p.id}">${icon("history", "sm")}${tx("السجل")}</button>` : ""}
        ${s ? `<button class="btn sm ghost" data-oo-series="${s.id}">${icon("settings", "sm")}</button>` : `<button class="btn sm" data-oo-sched="${p.id}">${icon("plus", "sm")}${tx("جدولة")}</button>`}
      </div>
    </div>`;
  });
  body.innerHTML = people.length ? `<div class="oo-team ${state.animate ? "stagger" : ""}">${rows.join("")}</div>`
    : `<div class="empty"><div class="ill">${icon("team")}</div><b>${tx("مفيش حد تحتك لسه")}</b>${tx("اضغط «جدولة اجتماع» واختار الموظف.")}</div>`;
  $$("[data-oo-hist]", body).forEach((b) => b.onclick = () => openOOHistory(b.dataset.ooHist));
  $$("[data-oo-series]", body).forEach((b) => b.onclick = () => openOOSeries(state.oo.series.find((s) => s.id === b.dataset.ooSeries)));
  $$("[data-oo-sched]", body).forEach((b) => b.onclick = () => openOOSeries(null, b.dataset.ooSched));
}
function ooChart(ms) {
  const lines = [["mood", "الحالة", 5, "var(--brand)"], ["clarity", "وضوح الأهداف", 5, "#7A4FD0"], ["workload", "ضغط الشغل", 3, "#C98A1B"], ["rating", "فايدة الاجتماع", 5, "var(--ok)"]];
  const W = 560, H = 160, P = 24, n = ms.length;
  if (n < 2) return `<p class="meta">${tx("المنحنى بيظهر بعد اجتماعين على الأقل.")}</p>`;
  const x = (i) => P + (i * (W - P * 2)) / (n - 1);
  const y = (v, max) => H - P - ((v - 1) / (max - 1)) * (H - P * 2);
  const paths = lines.map(([k, , max, c]) => {
    const pts = ms.map((m, i) => m[k] ? `${x(i).toFixed(1)},${y(m[k], max).toFixed(1)}` : null).filter(Boolean);
    return pts.length > 1 ? `<polyline points="${pts.join(" ")}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${ms.map((m, i) => m[k] ? `<circle cx="${x(i).toFixed(1)}" cy="${y(m[k], max).toFixed(1)}" r="3.5" fill="${c}"><title>${fmtDate(m.scheduled_at)}: ${m[k]}</title></circle>` : "").join("")}` : "";
  }).join("");
  return `<div class="oo-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${tx("منحنى الحالة")}">
    ${[1, 2, 3, 4, 5].map((v) => `<line x1="${P}" x2="${W - P}" y1="${y(v, 5)}" y2="${y(v, 5)}" stroke="var(--line-2)" stroke-dasharray="3 4"/>`).join("")}${paths}</svg>
    <div class="oo-legend">${lines.map(([, l, max, c]) => `<span><i style="background:${c}"></i>${tx(l)}${max === 3 ? " (1–3)" : ""}</span>`).join("")}</div>
    <div class="oo-xlab"><span>${fmtDate(ms[0].scheduled_at)}</span><span>${fmtDate(ms[n - 1].scheduled_at)}</span></div></div>`;
}
function openOOHistory(empId) {
  const p = profile(empId), me = state.me.id;
  const all = state.oo.meetings.filter((m) => m.manager_id === me && m.employee_id === empId).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  const done = all.filter((m) => m.status === "done");
  const ov = openModal(`<h2>${tx("سجل الاجتماعات مع {name}", { name: esc(p?.full_name || "") })}</h2>
    ${ooChart(done)}
    <div class="oo-list">${[...all].reverse().map((m) => ooRow(m, "emp")).join("")}</div>
    <div class="modal-foot"><span class="spacer"></span><button class="btn" data-close>${tx("إغلاق")}</button></div>`, { label: tx("السجل"), wide: true });
  $("[data-close]", ov).onclick = closeModal;
  $$("[data-oo-m]", ov).forEach((b) => b.onclick = () => { closeModal(); openOOMeeting(b.dataset.ooM); });
}
function ooTemplatesTab(body) {
  const mine = state.oo.templates;
  body.innerHTML = `<div class="oo-tpls">
    ${Object.entries(OO_BUILTIN).map(([k, t]) => `<article class="oo-tpl"><header><b>${icon("checklist", "sm")}${tx(t.name)}</b><span class="oo-badge">${tx("جاهز")}</span></header><p>${tx(t.desc)}</p>
      <small class="muted">${t.sections().map((s) => tx(s.title)).join(" · ")}</small>
      <div class="oo-tpl-tools"><button class="btn sm" data-tpl-copy="${k}">${icon("copy", "sm")}${tx("انسخ وعدّل")}</button></div></article>`).join("")}
    ${mine.map((t) => `<article class="oo-tpl mine"><header><b>${icon("checklist", "sm")}${esc(t.name)}</b><span class="oo-badge brand">${tx("قالبك")}</span></header>
      <small class="muted">${(t.sections || []).filter((s) => s.enabled !== false).map((s) => esc(s.title)).join(" · ")}</small>
      <div class="oo-tpl-tools"><button class="btn sm" data-tpl-edit="${t.id}">${icon("edit", "sm")}${tx("تعديل")}</button><button class="btn sm ghost danger-text" data-tpl-del="${t.id}">${icon("trash", "sm")}</button></div></article>`).join("")}
  </div>`;
  $$("[data-tpl-copy]", body).forEach((b) => b.onclick = () => { const t = OO_BUILTIN[b.dataset.tplCopy]; openOOTemplate({ name: tx(t.name) + " — " + tx("نسختي"), sections: t.sections().map((s) => ({ ...s, title: tx(s.title), questions: s.questions.map((q) => ({ ...q, text: q.text ? tx(q.text) : "" })) })) }); });
  $$("[data-tpl-edit]", body).forEach((b) => b.onclick = () => openOOTemplate(mine.find((t) => t.id === b.dataset.tplEdit)));
  $$("[data-tpl-del]", body).forEach((b) => b.onclick = async () => {
    const t = mine.find((x) => x.id === b.dataset.tplDel);
    if (!(await confirmDialog({ title: tx("تحذف القالب «{t}»؟", { t: t.name }), body: tx("الاجتماعات اللي اتعملت بيه هتفضل زي ما هي، والجديدة هتستخدم الاجتماع الأسبوعي."), ok: tx("احذف") }))) return;
    const { error } = await sb.from("oo_templates").delete().eq("id", t.id);
    if (error) return toast(friendly(error), true);
    await sb.from("oo_series").update({ template_key: "weekly" }).eq("template_key", t.id).eq("manager_id", state.me.id);
    await loadOO(); renderOneOnOne();
  });
}
function openOOTemplate(t) {
  const edit = !!t.id;
  let secs = JSON.parse(JSON.stringify(t.sections || []));
  const special = (k) => !["text", "list", "scale"].includes(k);
  const ov = openModal(`<h2>${edit ? tx("تعديل القالب") : tx("قالب جديد")}</h2>
    <form id="tplf"><label class="field"><span>${tx("اسم القالب")}</span><input class="input" name="name" maxlength="120" required value="${esc(t.name || "")}"></label>
      <div id="tpl-secs"></div>
      <p class="err" id="tplf-err"></p>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button><span class="spacer"></span><button class="btn primary" type="submit">${icon("check", "sm")}${tx("حفظ")}</button></div>
    </form>`, { label: tx("القالب"), wide: true });
  const box = $("#tpl-secs", ov);
  const sync = () => $$(".tpl-sec", box).forEach((el) => {
    const s = secs[Number(el.dataset.i)];
    s.title = $("[data-k=title]", el).value; s.enabled = $("[data-k=enabled]", el).checked; s.monthly = $("[data-k=monthly]", el).checked;
    s.minutes = Number($("[data-k=minutes]", el).value) || 0;
    $$(".tpl-q", el).forEach((qe) => { const q = s.questions[Number(qe.dataset.j)]; const ti = $("[data-k=text]", qe); if (ti) q.text = ti.value; const ki = $("[data-k=kind]", qe); if (ki) q.kind = ki.value; const wi = $("[data-k=who]", qe); if (wi) q.who = wi.value; });
  });
  const kindLabel = { summary: "ملخص تلقائي للفترة", prev_actions: "النقاط المتفق عليها المرة اللي فاتت", agenda: "الأجندة", kudos: "شكر زميل", idea: "فكرة (بتتجمع في قايمة الأفكار)", actions: "النقاط المتفق عليها", next: "ميعاد الاجتماع الجاي", load: "ضغط الشغل (قليل / مناسب / كتير)" };
  const paint = () => {
    box.innerHTML = secs.map((s, i) => `<fieldset class="tpl-sec ${s.enabled === false ? "off" : ""}" data-i="${i}">
      <div class="tpl-sec-top">
        <label class="switch-row"><input type="checkbox" data-k="enabled" ${s.enabled === false ? "" : "checked"}><span class="switch"></span></label>
        <input class="input" data-k="title" value="${esc(s.title)}" aria-label="${tx("اسم القسم")}">
        <span class="w-in"><input class="input" data-k="minutes" type="number" min="0" max="60" value="${s.minutes || 0}" dir="ltr" aria-label="${tx("الدقايق")}"><b>${tx("د")}</b></span>
        <label class="tpl-chk"><input type="checkbox" data-k="monthly" ${s.monthly ? "checked" : ""}>${tx("مرة في الشهر")}</label>
        <button type="button" class="icon-btn sm" data-sec-rm="${i}" aria-label="${tx("شيل")}">${icon("close", "sm")}</button>
      </div>
      <div class="tpl-qs">${s.questions.map((q, j) => `<div class="tpl-q" data-j="${j}">
        ${special(q.kind) ? `<span class="tpl-fixed">${icon("lock", "sm")}${tx(kindLabel[q.kind] || q.kind)}${q.text ? ` — ${esc(q.text)}` : ""}</span>` : `
          <input class="input" data-k="text" value="${esc(q.text)}" placeholder="${tx("السؤال")}">
          <select class="input" data-k="kind">${Object.entries(OO_KINDS).map(([k, l]) => `<option value="${k}" ${q.kind === k ? "selected" : ""}>${tx(l)}</option>`).join("")}</select>
          <select class="input" data-k="who"><option value="emp" ${q.who === "emp" ? "selected" : ""}>${tx("يجاوب الموظف")}</option><option value="mgr" ${q.who === "mgr" ? "selected" : ""}>${tx("يجاوب المدير")}</option><option value="both" ${q.who === "both" ? "selected" : ""}>${tx("الاتنين")}</option></select>`}
        <button type="button" class="icon-btn sm" data-q-rm="${i}:${j}" aria-label="${tx("شيل")}">${icon("close", "sm")}</button>
      </div>`).join("")}
      <button type="button" class="linkish" data-q-add="${i}">${icon("plus", "sm")}${tx("سؤال")}</button></div>
    </fieldset>`).join("") + `<button type="button" class="btn sm" id="sec-add">${icon("plus", "sm")}${tx("قسم جديد")}</button>`;
    $("#sec-add", box).onclick = () => { sync(); secs.push({ key: "s" + Date.now().toString(36), title: tx("قسم جديد"), minutes: 5, questions: [ooQ("q" + Date.now().toString(36), "")] }); paint(); };
  };
  paint();
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sec-rm],[data-q-rm],[data-q-add]"); if (!b) return;
    sync();
    if (b.dataset.secRm != null) secs.splice(Number(b.dataset.secRm), 1);
    else if (b.dataset.qRm != null) { const [i, j] = b.dataset.qRm.split(":").map(Number); secs[i].questions.splice(j, 1); }
    else secs[Number(b.dataset.qAdd)].questions.push(ooQ("q" + Date.now().toString(36), ""));
    paint();
  });
  box.addEventListener("change", (e) => { if (e.target.dataset.k === "enabled") e.target.closest(".tpl-sec").classList.toggle("off", !e.target.checked); });
  $("[data-close]", ov).onclick = closeModal;
  $("#tplf", ov).onsubmit = async (e) => {
    e.preventDefault(); sync();
    const name = new FormData(e.target).get("name").trim();
    secs.forEach((s) => { s.questions = s.questions.filter((q) => special(q.kind) || q.text.trim()); });
    const row = { name, sections: secs.filter((s) => s.title.trim() && s.questions.length) };
    const btn = e.submitter; btn.disabled = true;
    const { error } = edit ? await sb.from("oo_templates").update({ ...row, updated_at: new Date().toISOString() }).eq("id", t.id) : await sb.from("oo_templates").insert({ ...row, owner_id: state.me.id });
    if (error) { btn.disabled = false; $("#tplf-err", ov).textContent = friendly(error); return; }
    await loadOO(); closeModal(); state.ooTab = "templates"; renderOneOnOne(); toast(tx("اتحفظ القالب"));
  };
}
function ooIdeasTab(body) {
  const me = state.me.id, ideaIds = new Set();
  const rows = state.oo.meetings.filter((m) => m.manager_id === me && m.status === "done").flatMap((m) => (m.template || []).flatMap((s) => s.questions.filter((q) => q.kind === "idea").map((q) => ({ m, v: m.answers?.[q.id] })))).filter((r) => typeof r.v === "string" && r.v.trim() && !ideaIds.has(r.m.id + r.v) && ideaIds.add(r.m.id + r.v));
  body.innerHTML = rows.length ? `<div class="oo-ideas">${rows.map(({ m, v }) => `<article class="oo-idea">${avatar(profile(m.employee_id), "sm")}<div><p dir="auto">${esc(v)}</p><small>${esc(profile(m.employee_id)?.full_name || "")} · ${fmtDate(m.scheduled_at)}</small></div><button class="btn sm ghost" data-oo-m="${m.id}">${tx("الاجتماع")}</button></article>`).join("")}</div>`
    : `<div class="empty"><div class="ill">${icon("sun")}</div><b>${tx("مفيش أفكار لسه")}</b>${tx("الأفكار اللي فريقك بيقولها في الاجتماعات الفردية بتتجمع هنا.")}</div>`;
}
function ooAboveTab(body) {
  const rows = state.oo.overview.filter((r) => r.manager_id !== state.me.id);
  const byMgr = new Map(); rows.forEach((r) => { if (!byMgr.has(r.manager_id)) byMgr.set(r.manager_id, []); byMgr.get(r.manager_id).push(r); });
  const month = Date.now() - 30 * 86400000;
  body.innerHTML = `<p class="meta">${tx("بتشوف هنا مواعيد الاجتماعات الفردية اللي بتحصل تحتك وحالتها بس، من غير محتواها.")}</p>
    <div class="oo-team">${[...byMgr.entries()].map(([mid, list]) => {
      const done30 = list.filter((r) => r.status === "done" && new Date(r.scheduled_at) > month).length;
      const pairs = [...new Set(list.map((r) => r.employee_id))];
      return `<div class="oo-above"><div class="person">${avatar(profile(mid))}<div><b>${esc(profile(mid)?.full_name || "")}</b><small>${tx("{n} اجتماع خلص آخر 30 يوم", { n: done30 })}</small></div></div>
        <div class="oo-above-list">${pairs.map((eid) => { const l = list.filter((r) => r.employee_id === eid); const last = l.find((r) => r.status === "done"); const next = l.filter((r) => r.status === "scheduled").sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))[0];
          return `<div class="oo-ab-row">${avatar(profile(eid), "sm")}<span class="grow">${esc(profile(eid)?.full_name || "")}</span><small>${tx("آخر مرة")}: ${last ? fmtDate(last.scheduled_at) : "—"}</small><small>${tx("الجاي")}: ${next ? fmtDate(next.scheduled_at) : "—"}</small></div>`; }).join("")}</div></div>`;
    }).join("")}</div>`;
}

/* ---------- schedule (series) ---------- */
function openOOSeries(s = null, presetEmp = null) {
  const me = state.me.id, edit = !!s;
  const taken = new Set(state.oo.series.filter((x) => x.manager_id === me && (!s || x.id !== s.id)).map((x) => x.employee_id));
  const pool = (state.me.is_admin ? state.profiles.filter((p) => p.id !== me) : descendants(me)).filter((p) => p.active && !taken.has(p.id));
  const direct = new Set((state.children.get(me) || []).map((p) => p.id));
  pool.sort((a, b) => (direct.has(b.id) - direct.has(a.id)) || a.full_name.localeCompare(b.full_name, "ar"));
  const emp = s?.employee_id || presetEmp || "";
  const wd = s ? s.weekday : 0, tm = s ? String(s.at_time).slice(0, 5) : "11:00";
  const ov = openModal(`<h2>${edit ? tx("إعدادات الاجتماع الفردي") : tx("جدولة اجتماع فردي")}</h2>
    <form id="oosf">
      <label class="field"><span>${tx("مع مين؟")}</span><select class="input" name="employee" required ${edit ? "disabled" : ""}><option value="">${tx("اختار الموظف")}</option>${(edit ? [profile(s.employee_id)] : pool).filter(Boolean).map((p) => `<option value="${p.id}" ${p.id === emp ? "selected" : ""}>${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}</select></label>
      <div class="row2"><label class="field"><span>${tx("بيتكرر")}</span><select class="input" name="cadence">${Object.entries(OO_CAD).map(([k, [l]]) => `<option value="${k}" ${(s?.cadence || "weekly") === k ? "selected" : ""}>${tx(l)}</option>`).join("")}</select></label>
        <label class="field"><span>${tx("المدة")}</span><select class="input" name="duration">${[15, 30, 45, 60].map((d) => `<option value="${d}" ${(s?.duration || 30) === d ? "selected" : ""}>${tx("{n} دقيقة", { n: d })}</option>`).join("")}</select></label></div>
      <div class="row2"><label class="field"><span>${tx("اليوم")}</span><select class="input" name="weekday">${WEEKDAYS.map((d, i) => `<option value="${i}" ${i === wd ? "selected" : ""}>${tx(d)}</option>`).join("")}</select></label>
        <label class="field"><span>${tx("الساعة")}</span><input class="input" type="time" name="at_time" value="${tm}" required></label></div>
      <label class="field"><span>${tx("القالب")}</span><select class="input" name="template">${Object.entries(OO_BUILTIN).map(([k, t]) => `<option value="${k}" ${(s?.template_key || "weekly") === k ? "selected" : ""}>${tx(t.name)}</option>`).join("")}${state.oo.templates.map((t) => `<option value="${t.id}" ${s?.template_key === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
      ${edit ? `<label class="switch-row"><input type="checkbox" name="active" ${s.active ? "checked" : ""}><span class="switch"></span><span>${tx("الاجتماعات شغالة")}</span></label><p class="hint">${tx("التعديل بيسري من الاجتماع الجاي اللي لسه ما اتعملش.")}</p>`
        : `<label class="field"><span>${tx("أول اجتماع")}</span><input class="input" type="datetime-local" name="first" required value="${toLocalInput(ooFirstDate(wd, tm))}"></label>`}
      <p class="err" id="oosf-err"></p>
      <div class="modal-foot">${edit ? `<button type="button" class="btn ghost danger-text" id="oos-del">${icon("trash", "sm")}${tx("حذف")}</button>` : `<button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button>`}<span class="spacer"></span><button class="btn primary" type="submit">${icon("check", "sm")}${edit ? tx("حفظ") : tx("جدولة")}</button></div>
    </form>`, { label: tx("الاجتماع الفردي") });
  const f0 = $("#oosf", ov);
  const refreshFirst = () => { const i = $("[name=first]", ov); if (i && !i.dataset.touched) i.value = toLocalInput(ooFirstDate(Number(f0.weekday.value), f0.at_time.value || "11:00")); };
  f0.weekday.onchange = refreshFirst; f0.at_time.onchange = refreshFirst;
  const fi = $("[name=first]", ov); if (fi) fi.oninput = () => { fi.dataset.touched = "1"; };
  const c = $("[data-close]", ov); if (c) c.onclick = closeModal;
  const del = $("#oos-del", ov);
  if (del) del.onclick = async () => {
    if (!(await confirmDialog({ title: tx("توقف الاجتماعات الفردية مع {name} وتحذفها؟", { name: profile(s.employee_id)?.full_name || "" }), body: tx("الاجتماعات اللي خلصت بتفضل في السجل، والجاية هتتلغي."), ok: tx("احذف") }))) return;
    await sb.from("oo_meetings").update({ status: "cancelled" }).eq("series_id", s.id).eq("status", "scheduled");
    const { error } = await sb.from("oo_series").delete().eq("id", s.id);
    if (error) return toast(friendly(error), true);
    await loadOO(); closeModal(); renderOneOnOne();
  };
  f0.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), err = (x) => { $("#oosf-err", ov).textContent = x; };
    const row = { cadence: f.get("cadence"), duration: Number(f.get("duration")), weekday: Number(f.get("weekday")), at_time: f.get("at_time"), template_key: f.get("template") };
    const btn = e.submitter; btn.disabled = true;
    try {
      if (edit) {
        const active = !!f.get("active");
        const { error } = await sb.from("oo_series").update({ ...row, active }).eq("id", s.id); if (error) throw error;
        if (!active) await sb.from("oo_meetings").update({ status: "cancelled" }).eq("series_id", s.id).eq("status", "scheduled");
        else if (!state.oo.meetings.some((m) => m.series_id === s.id && m.status === "scheduled")) await ooCreateMeeting({ ...s, ...row }, ooFirstDate(row.weekday, row.at_time));
      } else {
        const employee = f.get("employee"); if (!employee) { btn.disabled = false; return err(tx("اختار الموظف")); }
        const first = new Date(f.get("first"));
        const { data, error } = await sb.from("oo_series").insert({ ...row, manager_id: me, employee_id: employee }).select().single(); if (error) throw error;
        state.oo.series.push(data);
        await ooCreateMeeting(data, first);
      }
      await loadOO(); closeModal(); state.ooTab = "team"; renderOneOnOne();
      toast(edit ? tx("اتحفظ") : tx("اتجدول الاجتماع، والموظف وصله إشعار"));
    } catch (ex) { btn.disabled = false; err(friendly(ex)); }
  };
}

/* ---------- the meeting ---------- */
async function openOOMeeting(id) {
  let m = ooMeeting(id);
  if (!m) return toast(tx("مش لاقي الاجتماع ده"), true);
  const me = state.me.id, mgr = ooIsMgr(m), open = m.status === "scheduled";
  const other = ooOther(m), emp = profile(m.employee_id), boss = profile(m.manager_id);
  const series = state.oo.series.find((s) => s.id === m.series_id);
  const prev = ooPrevDone(m);
  const ans = m.answers || {};
  const whoChip = (w) => w === "mgr" ? `<span class="oo-who mgr">${tx("المدير")}</span>` : w === "emp" ? `<span class="oo-who">${tx("الموظف")}</span>` : "";
  const canAnswer = (q) => open && (q.who === "both" || (q.who === "mgr" ? mgr : true));
  const agendaHtml = (who) => {
    const authorIsMgr = who === "mgr";
    const items = state.oo.agenda.filter((a) => a.meeting_id === m.id && (a.author_id === m.manager_id) === authorIsMgr);
    const mineSide = authorIsMgr ? mgr : !mgr;
    return `<div class="oo-agenda" data-agenda="${who}">
      ${items.length ? items.map((a) => `<label class="oo-ag ${a.done ? "done" : ""}"><input type="checkbox" data-ag-done="${a.id}" ${a.done ? "checked" : ""} ${open ? "" : "disabled"}><span dir="auto">${esc(a.body)}</span>${a.carried ? `<em class="oo-carried">${tx("من المرة اللي فاتت")}</em>` : ""}${open && (a.author_id === me || mgr) ? `<button type="button" class="icon-btn sm" data-ag-rm="${a.id}" aria-label="${tx("شيل")}">${icon("close", "sm")}</button>` : ""}</label>`).join("") : `<p class="muted oo-none">${tx("مفيش نقط لسه.")}</p>`}
      ${open && mineSide ? `<form class="oo-ag-add" data-ag-add="${who}"><input class="input" name="body" maxlength="500" placeholder="${tx("ضيف نقطة عايز تتكلم فيها…")}"><button class="btn sm">${icon("plus", "sm")}</button></form>` : ""}
    </div>`;
  };
  const actionsHtml = (mid, editable) => {
    const list = state.oo.actions.filter((a) => a.meeting_id === mid);
    return `<div class="oo-actions">${list.length ? list.map((a) => `<div class="oo-act ${a.done ? "done" : ""}">
      <input type="checkbox" data-act-done="${a.id}" ${a.done ? "checked" : ""}>
      <span class="grow" dir="auto">${esc(a.title)}</span>
      <span class="oo-act-meta">${avatar(profile(a.owner_id), "sm")}${a.due_date ? fmtDate(a.due_date) : ""}</span>
      ${a.task_id ? `<button type="button" class="linkish" data-act-task="${a.task_id}">${icon("tasks", "sm")}${tx("المهمة")}</button>` : `<button type="button" class="linkish" data-act-mk="${a.id}">${icon("plus", "sm")}${tx("خليها مهمة")}</button>`}
      ${editable ? `<button type="button" class="icon-btn sm" data-act-rm="${a.id}" aria-label="${tx("شيل")}">${icon("close", "sm")}</button>` : ""}
    </div>`).join("") : `<p class="muted oo-none">${tx("مفيش نقاط متفق عليها.")}</p>`}
    ${editable ? `<form class="oo-act-add"><input class="input" name="title" maxlength="300" placeholder="${tx("نقطة متفق عليها…")}" required>
      <select class="input" name="owner"><option value="${m.employee_id}">${esc(emp?.full_name || "")}</option><option value="${m.manager_id}">${esc(boss?.full_name || "")}</option></select>
      <input class="input" type="date" name="due"><button class="btn sm">${icon("plus", "sm")}</button></form>` : ""}</div>`;
  };
  const qHtml = (q) => {
    const v = ans[q.id], ro = !canAnswer(q);
    const label = q.text ? `<div class="oo-q-l"><span>${esc(tx(q.text))}</span>${whoChip(q.who)}</div>` : "";
    switch (q.kind) {
      case "summary": return `<div class="oo-q" data-q="${q.id}"><div id="oo-summary"><div class="lb-skel">${"<i></i>".repeat(2)}</div></div></div>`;
      case "prev_actions": return prev ? `<div class="oo-q"><div class="oo-q-l"><span>${tx("النقاط المتفق عليها المرة اللي فاتت ({d})", { d: fmtDate(prev.scheduled_at) })}</span></div>${actionsHtml(prev.id, false)}</div>` : "";
      case "agenda": return `<div class="oo-q"><div class="oo-q-l"><span>${q.who === "mgr" ? tx("أجندة المدير") : tx("أجندة الموظف")}</span>${whoChip(q.who)}</div>${agendaHtml(q.who)}</div>`;
      case "actions": return `<div class="oo-q"><div class="oo-q-l"><span>${tx("النقاط المتفق عليها")}</span>${whoChip("both")}</div>${actionsHtml(m.id, open)}</div>`;
      case "next": { const nx = series && series.active ? (m.status === "done" ? ooUpcoming((x) => x.series_id === series.id)[0]?.scheduled_at : ooNextDate(series, m.scheduled_at)) : null;
        return `<div class="oo-q oo-next">${icon("calendar", "sm")}${nx ? tx("الاجتماع الجاي: {d}", { d: ooWhen(nx) }) : tx("مفيش اجتماع جاي متجدول")}</div>`; }
      case "scale": return `<div class="oo-q">${label}<div class="oo-scale" role="radiogroup">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="oo-sc s${n} ${Number(v) === n ? "on" : ""}" data-ans="${q.id}" data-val="${n}" ${ro ? "disabled" : ""} aria-pressed="${Number(v) === n}">${n}</button>`).join("")}<small class="muted">${tx("1 = وحش · 5 = ممتاز")}</small></div></div>`;
      case "load": return `<div class="oo-q">${label}<div class="oo-scale">${OO_LOAD.map(([n, l]) => `<button type="button" class="oo-sc load l${n} ${Number(v) === n ? "on" : ""}" data-ans="${q.id}" data-val="${n}" ${ro ? "disabled" : ""}>${tx(l)}</button>`).join("")}</div></div>`;
      case "kudos": { const given = Array.isArray(v) ? v : [];
        return `<div class="oo-q">${label}${given.length ? `<div class="oo-kudos">${given.map((k) => `<span class="oo-kudo">${icon("trophy", "sm")}${esc(profile(k.u)?.full_name || "")}${k.r ? ` — ${esc(k.r)}` : ""}</span>`).join("")}</div>` : ""}
          ${open ? `<form class="oo-kudo-add"><select class="input" name="u" required><option value="">${tx("اختار زميل")}</option>${state.profiles.filter((p) => p.active && p.id !== m.employee_id && p.id !== m.manager_id).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar")).map((p) => `<option value="${p.id}">${esc(p.full_name)}</option>`).join("")}</select><input class="input" name="r" maxlength="300" placeholder="${tx("شكره على إيه؟")}"><button class="btn sm">${icon("trophy", "sm")}${tx("اشكره")}</button></form>` : ""}</div>`; }
      default: return `<div class="oo-q">${label}${ro ? (v ? `<p class="oo-ans" dir="auto">${esc(v)}</p>` : `<p class="muted oo-none">—</p>`) : `<textarea class="input" rows="${q.kind === "list" ? 3 : 2}" data-ans-text="${q.id}" dir="auto" placeholder="${q.kind === "list" ? tx("نقطة في كل سطر") : ""}">${esc(v || "")}</textarea>`}</div>`;
    }
  };
  const secs = m.template || [];
  const total = secs.reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  const ov = openModal(`
    <header class="oo-head">
      <div class="oo-people">${avatar(boss)}${icon("meet", "sm")}${avatar(emp)}</div>
      <div class="grow"><h2>${tx("اجتماع فردي مع {name}", { name: esc(other?.full_name || "") })}</h2>
        <p class="meta">${icon("calendar", "sm")}${ooWhen(m.scheduled_at)}${series ? ` · ${tx("{n} دقيقة", { n: series.duration })}` : ""}${total ? ` · ${tx("الأقسام {n} دقيقة", { n: total })}` : ""} · ${m.status === "done" ? `<b class="ok">${tx("خلص")}</b>` : m.status === "cancelled" ? `<b class="bad">${tx("اتلغى")}</b>` : `<b class="brand">${ooWhenBadge(m.scheduled_at)}</b>`}</p></div>
    </header>
    <nav class="oo-toc">${secs.map((s, i) => `<a href="#oo-s-${i}" data-toc="${i}">${esc(tx(s.title))}${s.minutes ? ` <small>${s.minutes}${tx("د")}</small>` : ""}</a>`).join("")}${mgr ? `<a href="#oo-priv" data-toc="priv">${icon("lock", "sm")}${tx("ملاحظاتي")}</a>` : ""}</nav>
    <div class="oo-secs">
      ${secs.map((s, i) => `<section class="oo-sec" id="oo-s-${i}"><h3><span class="oo-n">${i + 1}</span>${esc(tx(s.title))}${s.monthly ? `<em class="oo-month">${tx("شهري")}</em>` : ""}${s.minutes ? `<small>${tx("{n} دقيقة", { n: s.minutes })}</small>` : ""}</h3>${s.questions.map(qHtml).join("")}</section>`).join("")}
      <section class="oo-sec"><h3>${icon("edit", "sm")}${tx("ملاحظات مشتركة")}<small>${tx("بيشوفها الاتنين")}</small></h3>${open ? `<textarea class="input" rows="4" id="oo-shared" dir="auto">${esc(m.shared_notes || "")}</textarea>` : m.shared_notes ? `<p class="oo-ans" dir="auto">${esc(m.shared_notes)}</p>` : `<p class="muted oo-none">—</p>`}</section>
      ${mgr ? `<section class="oo-sec priv" id="oo-priv"><h3>${icon("lock", "sm")}${tx("ملاحظاتي الخاصة")}<small>${tx("ليك إنت بس، الموظف مش بيشوفها")}</small></h3><textarea class="input" rows="3" id="oo-private" dir="auto">${esc(state.oo.priv.get(m.id) || "")}</textarea></section>` : ""}
    </div>
    <p class="oo-saved muted" id="oo-saved" aria-live="polite"></p>
    <div class="modal-foot">
      ${mgr && open ? `<button type="button" class="btn ghost" id="oo-move">${icon("clock", "sm")}${tx("تأجيل")}</button><button type="button" class="btn ghost danger-text" id="oo-cancel">${icon("ban", "sm")}${tx("إلغاء المرة دي")}</button>` : ""}
      <span class="spacer"></span>
      <button type="button" class="btn" data-close>${tx("إغلاق")}</button>
      ${mgr && open ? `<button type="button" class="btn primary" id="oo-finish">${icon("check", "sm")}${tx("إنهاء الاجتماع")}</button>` : ""}
    </div>`, { label: tx("الاجتماع الفردي"), wide: true, onClose: () => { if (currentRoute().page === "oneonone") renderOneOnOne(); } });
  const saved = () => { const s = $("#oo-saved", ov); if (s) { s.textContent = tx("اتحفظ"); clearTimeout(s._t); s._t = setTimeout(() => { s.textContent = ""; }, 1500); } };
  const reopen = async () => { await loadOO(); const sc = $(".oo-secs", ov)?.parentElement?.scrollTop; closeModal(); await openOOMeeting(id); const md = $("#modal-root .modal"); if (md && sc) md.scrollTop = sc; };
  const answer = async (key, value) => {
    const { error } = await sb.rpc("oo_answer", { p_meeting: m.id, p_key: key, p_value: value });
    if (error) return toast(friendly(error), true);
    m.answers = { ...(m.answers || {}), [key]: value }; if (["mood", "workload", "clarity", "rating"].includes(key)) m[key] = value;
    saved();
  };
  $("[data-close]", ov).onclick = closeModal;
  $$("[data-toc]", ov).forEach((a) => a.onclick = (e) => { e.preventDefault(); $(a.getAttribute("href"), ov)?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  // summary
  const sumBox = $("#oo-summary", ov);
  if (sumBox) ooSummary(m).then((s) => { sumBox.innerHTML = ooSummaryHtml(s); }).catch(() => { sumBox.innerHTML = ""; });
  // answers
  $$("[data-ans]", ov).forEach((b) => b.onclick = () => {
    const v = Number(b.dataset.val);
    $$(`[data-ans="${b.dataset.ans}"]`, ov).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    answer(b.dataset.ans, v);
  });
  $$("[data-ans-text]", ov).forEach((t) => t.oninput = () => debounced(t._save ||= () => answer(t.dataset.ansText, t.value.trim() ? t.value : null), 700));
  const sh = $("#oo-shared", ov);
  if (sh) sh.oninput = () => debounced(sh._save ||= async () => { const { error } = await sb.from("oo_meetings").update({ shared_notes: sh.value }).eq("id", m.id); if (error) toast(friendly(error), true); else { m.shared_notes = sh.value; saved(); } }, 700);
  const pv = $("#oo-private", ov);
  if (pv) pv.oninput = () => debounced(pv._save ||= async () => { const { error } = await sb.from("oo_private_notes").upsert({ meeting_id: m.id, manager_id: me, body: pv.value, updated_at: new Date().toISOString() }); if (error) toast(friendly(error), true); else { state.oo.priv.set(m.id, pv.value); saved(); } }, 700);
  // agenda
  $$("[data-ag-add]", ov).forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault(); const body = f.body.value.trim(); if (!body) return;
    const { error } = await sb.from("oo_agenda").insert({ meeting_id: m.id, author_id: me, body });
    if (error) return toast(friendly(error), true);
    reopen();
  });
  $$("[data-ag-done]", ov).forEach((c) => c.onchange = async () => { const { error } = await sb.from("oo_agenda").update({ done: c.checked }).eq("id", c.dataset.agDone); if (error) toast(friendly(error), true); else { c.closest(".oo-ag").classList.toggle("done", c.checked); const a = state.oo.agenda.find((x) => x.id === c.dataset.agDone); if (a) a.done = c.checked; } });
  $$("[data-ag-rm]", ov).forEach((b) => b.onclick = async (e) => { e.preventDefault(); const { error } = await sb.from("oo_agenda").delete().eq("id", b.dataset.agRm); if (error) return toast(friendly(error), true); reopen(); });
  // actions
  const af = $(".oo-act-add", ov);
  if (af) af.onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(af);
    const { error } = await sb.from("oo_actions").insert({ meeting_id: m.id, title: String(f.get("title")).trim(), owner_id: f.get("owner"), due_date: f.get("due") || null, created_by: me });
    if (error) return toast(friendly(error), true);
    reopen();
  };
  $$("[data-act-done]", ov).forEach((c) => c.onchange = async () => { const { error } = await sb.from("oo_actions").update({ done: c.checked }).eq("id", c.dataset.actDone); if (error) toast(friendly(error), true); else c.closest(".oo-act").classList.toggle("done", c.checked); });
  $$("[data-act-rm]", ov).forEach((b) => b.onclick = async () => { const { error } = await sb.from("oo_actions").delete().eq("id", b.dataset.actRm); if (error) return toast(friendly(error), true); reopen(); });
  $$("[data-act-task]", ov).forEach((b) => b.onclick = () => { closeModal(); openTask(b.dataset.actTask); });
  $$("[data-act-mk]", ov).forEach((b) => b.onclick = async () => {
    const a = state.oo.actions.find((x) => x.id === b.dataset.actMk); if (!a) return;
    b.disabled = true;
    try {
      const { data: t, error } = await sb.from("tasks").insert({ title: a.title, description: tx("من الاجتماع الفردي يوم {d}", { d: fmtDate(m.scheduled_at) }), deadline: a.due_date, priority: "medium", status: "todo", created_by: me }).select().single();
      if (error) throw error;
      const { error: e2 } = await sb.from("task_assignees").insert({ task_id: t.id, user_id: a.owner_id }); if (e2) throw e2;
      const { error: e3 } = await sb.from("oo_actions").update({ task_id: t.id }).eq("id", a.id); if (e3) throw e3;
      coreReload(); toast(tx("اتعملت مهمة لـ {name}", { name: profile(a.owner_id)?.full_name || "" })); reopen();
    } catch (ex) { b.disabled = false; toast(friendly(ex), true); }
  });
  // kudos
  const kf = $(".oo-kudo-add", ov);
  if (kf) kf.onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(kf), u = f.get("u"), r = String(f.get("r") || "").trim();
    const { error } = await sb.rpc("oo_kudos", { p_meeting: m.id, p_user: u, p_reason: r });
    if (error) return toast(friendly(error), true);
    const list = [...(Array.isArray(m.answers?.kudos) ? m.answers.kudos : []), { u, r }];
    await answer("kudos", list);
    toast(tx("وصله شكرك"));
    reopen();
  };
  // manager: move / cancel / finish
  const mv = $("#oo-move", ov);
  if (mv) mv.onclick = async () => {
    const v = await promptDialog({ title: tx("تأجيل الاجتماع"), label: tx("الميعاد الجديد"), value: toLocalInput(m.scheduled_at), ok: tx("تأجيل"), ic: "clock", max: 30 });
    if (!v) return;
    const d = new Date(v); if (isNaN(d)) return toast(tx("الميعاد مش مظبوط"), true);
    const { error } = await sb.from("oo_meetings").update({ scheduled_at: d.toISOString() }).eq("id", m.id);
    if (error) return toast(friendly(error), true);
    toast(tx("اتأجل، والموظف وصله إشعار")); reopen();
  };
  const cn = $("#oo-cancel", ov);
  if (cn) cn.onclick = async () => {
    if (!(await confirmDialog({ title: tx("تلغي الاجتماع ده بس؟"), body: tx("الأجندة هتترحل للاجتماع الجاي، والتكرار هيفضل شغال."), ok: tx("إلغاء المرة دي") }))) return;
    const { error } = await sb.from("oo_meetings").update({ status: "cancelled" }).eq("id", m.id);
    if (error) return toast(friendly(error), true);
    await ooRollForward(m, series);
    await loadOO(); closeModal(); toast(tx("اتلغى، والموظف وصله إشعار"));
  };
  const fin = $("#oo-finish", ov);
  if (fin) fin.onclick = async () => {
    if (!(await confirmDialog({ title: tx("تنهي الاجتماع؟"), body: tx("الملخص هيتحفظ، والنقط اللي ما اتكلمتوش فيها هتترحل للاجتماع الجاي، والاتنين هيوصلهم ملخص."), ok: tx("إنهاء"), danger: false, ic: "check" }))) return;
    fin.disabled = true;
    try {
      const sum = await ooSummary(m);
      await answer("_summary", sum);
      const { error } = await sb.from("oo_meetings").update({ status: "done" }).eq("id", m.id); if (error) throw error;
      await ooRollForward(m, series);
      await loadOO(); closeModal(); toast(tx("خلص الاجتماع، والملخص اتبعت"));
    } catch (ex) { fin.disabled = false; toast(friendly(ex), true); }
  };
}
// after a meeting is closed or cancelled: make sure the next one exists and carry the open agenda over
async function ooRollForward(m, series) {
  let next = ooUpcoming((x) => x.manager_id === m.manager_id && x.employee_id === m.employee_id && x.id !== m.id)[0];
  if (!next && series && series.active) {
    let at = ooNextDate(series, m.scheduled_at);
    while (at < new Date()) at = ooNextDate(series, at);
    next = await ooCreateMeeting(series, at);
  }
  if (!next) return;
  const open = state.oo.agenda.filter((a) => a.meeting_id === m.id && !a.done);
  if (open.length) {
    const { error } = await sb.from("oo_agenda").insert(open.map((a) => ({ meeting_id: next.id, author_id: a.author_id, body: a.body, carried: true })));
    if (error) toast(friendly(error), true);
  }
}

// home: one-to-ones that need me (an agenda to fill, a mood going down)
function homeOOItems() {
  if (!state.oo?.ready) return [];
  const me = state.me.id, soon = Date.now() + 2 * 86400000, out = [];
  ooUpcoming((m) => (m.manager_id === me || m.employee_id === me) && new Date(m.scheduled_at).getTime() < soon).forEach((m) => {
    const mineAg = state.oo.agenda.some((a) => a.meeting_id === m.id && a.author_id === me);
    out.push({ m, label: mineAg ? tx("اجتماعك الفردي مع {name} قرب", { name: esc(ooOther(m)?.full_name || "") }) : tx("ضيف نقطك لاجتماعك الفردي مع {name}", { name: esc(ooOther(m)?.full_name || "") }), sub: ooWhen(m.scheduled_at), tone: mineAg ? "brand" : "warn", ic: "meet" });
  });
  const reports = new Set(state.oo.series.filter((s) => s.manager_id === me).map((s) => s.employee_id));
  reports.forEach((eid) => { if (ooMoodAlert(eid)) { const last = state.oo.meetings.filter((m) => m.manager_id === me && m.employee_id === eid && m.status === "done").sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at))[0]; if (last) out.push({ m: last, label: tx("حالة {name} نازلة في آخر الاجتماعات", { name: esc(profile(eid)?.full_name || "") }), sub: tx("اتكلم معاه"), tone: "bad", ic: "alert" }); } });
  return out;
}

/* =====================================================================
   Teams (DB v36) + requests between teams
   ===================================================================== */
const TEAM_COLORS = ["#0B6FC4", "#17996A", "#7A4FD0", "#C98A1B", "#D13B47", "#167F8C", "#A63D6B", "#4A5DA8"];
function renderTeams() {
  if (!state.teamsReady) { $("#view").innerHTML = `<div class="empty"><div class="ill">${icon("team")}</div><b>${tx("الميزة دي محتاجة تحديث قاعدة البيانات")}</b>${tx("كلّم الأدمن يشغّل تحديث v36.")}</div>`; return; }
  const admin = state.me.is_admin;
  const noTeam = state.profiles.filter((p) => p.active && !p.team_id);
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("التيمات")}</h1><p>${tx("كل تيم ليه مديره ومشاريعه وغيابه وترتيبه. المهمة اللي بتروح لتيم تاني لازم صاحبها يقبلها.")}</p></div>
      ${admin ? `<div class="head-tools"><button class="btn primary" id="team-new">${icon("plus")}${tx("تيم جديد")}</button></div>` : ""}</div>
    ${state.teams.length ? `<div class="team-grid ${state.animate ? "stagger" : ""}">${(() => { const out = []; const walk = (list, d) => list.sort((a, b) => a.name.localeCompare(b.name, "ar")).forEach((t) => { out.push(t); if (d < 20) walk(subTeams(t.id), d + 1); }); walk(state.teams.filter((t) => !t.parent_id || !teamById(t.parent_id)), 0); state.teams.forEach((t) => { if (!out.includes(t)) out.push(t); }); return out; })().map((t, i) => {
      const mem = teamMembers(t.id), mgr = profile(t.manager_id), projs = (state.projects || []).filter((p) => p.team_id === t.id && p.status !== "archived");
      return `<article class="team-card" style="--tc:${esc(t.color)};--i:${Math.min(i, 12)}">
        <header><span class="team-dot"></span><h3>${esc(t.name)}</h3>${t.id === state.me.team_id ? `<span class="oo-badge brand">${tx("تيمي")}</span>` : ""}
          ${admin ? `<button class="btn sm ghost" data-team-edit="${t.id}">${icon("edit", "sm")}${tx("تعديل")}</button>` : ""}</header>
        ${t.parent_id && teamById(t.parent_id) ? `<div class="team-parent">${icon("chev", "sm")}${tx("تابع لـ {t}", { t: esc(teamChain(t.parent_id).reverse().map((y) => y.name).join(" › ")) })}</div>` : ""}
        ${subTeams(t.id).length ? `<div class="team-parent">${icon("team", "sm")}${tx("تحته: {t}", { t: subTeams(t.id).map((y) => esc(y.name)).join("، ") })}</div>` : ""}
        <div class="team-mgr">${mgr ? `${avatar(mgr, "sm")}<span><small>${tx("مدير التيم")}</small><b>${esc(mgr.full_name)}</b></span>` : `<span class="muted">${tx("مفيش مدير متحدد")}</span>`}</div>
        <div class="team-mem">${mem.map((p) => `<span class="team-p" title="${esc(p.full_name)}">${avatar(p, "sm")}</span>`).join("")}<small>${tx("{n} عضو", { n: mem.length })}</small></div>
        <div class="team-meta"><span>${icon("projects", "sm")}${tx("{n} مشروع", { n: projs.length })}</span><span>${icon("calendar", "sm")}${(t.standup_days || []).slice().sort().map((d) => dayName(d)).join(LANG === "en" ? ", " : "، ") || "—"}</span></div>
      </article>`; }).join("")}</div>`
      : `<div class="empty"><div class="ill">${icon("team")}</div><b>${tx("مفيش تيمات لسه")}</b>${admin ? tx("اضغط «تيم جديد» وحدد اسمه ومديره وأعضاءه.") : tx("الأدمن هو اللي بيعمل التيمات.")}</div>`}
    ${admin && noTeam.length && state.teams.length ? `<section class="card-box team-none"><h3>${icon("alert", "sm")}${tx("ناس من غير تيم ({n})", { n: noTeam.length })}</h3><div class="team-none-list">${noTeam.map((p) => `<span class="al-chip">${avatar(p, "xs")}${esc(p.full_name)}</span>`).join("")}</div></section>` : ""}`;
  const n = $("#team-new"); if (n) n.onclick = () => openTeamModal();
  $$("[data-team-edit]").forEach((b) => b.onclick = () => openTeamModal(teamById(b.dataset.teamEdit)));
}
function openTeamModal(t = null) {
  const edit = !!t;
  const members = t ? teamMembers(t.id).map((p) => p.id) : [];
  const active = state.profiles.filter((p) => p.active).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const ov = openModal(`<h2>${edit ? tx("تعديل التيم") : tx("تيم جديد")}</h2>
    <form id="tmf">
      <label class="field"><span>${tx("اسم التيم")}</span><input class="input" name="name" maxlength="80" required value="${esc(t?.name || "")}"></label>
      <div class="field"><span>${tx("اللون")}</span><div class="swatches">${TEAM_COLORS.map((c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${(t?.color || TEAM_COLORS[0]) === c ? "checked" : ""} aria-label="${c}"><span></span></label>`).join("")}</div></div>
      <label class="field"><span>${tx("تابع لتيم")}</span><select class="input" name="parent_id"><option value="">${tx("تيم رئيسي (مش تابع لحد)")}</option>${state.teams.filter((x) => !t || (x.id !== t.id && !teamDescendants(t.id).includes(x))).map((x) => `<option value="${x.id}" ${t?.parent_id === x.id ? "selected" : ""}>${esc(teamChain(x.id).reverse().map((y) => y.name).join(" › "))}</option>`).join("")}</select></label>
      <label class="field"><span>${tx("مدير التيم")}</span><select class="input" name="manager_id"><option value="">${tx("من غير مدير")}</option>${active.map((p) => `<option value="${p.id}" ${t?.manager_id === p.id ? "selected" : ""}>${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}</select></label>
      <div class="field"><span>${tx("الأعضاء")}</span>${peoplePicker(members, active.map((p) => p.id))}<small class="hint">${tx("اللي في تيم تاني هيتنقل للتيم ده.")}</small></div>
      <div class="field"><span>${tx("أيام الاستاند أب")}</span><div class="day-chips">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<label class="day-chip"><input type="checkbox" name="days" value="${d}" ${(t?.standup_days || [0, 1, 2, 3, 4]).includes(d) ? "checked" : ""}><span>${dayName(d)}</span></label>`).join("")}</div></div>
      <p class="err" id="tmf-err"></p>
      <div class="modal-foot">${edit ? `<button type="button" class="btn ghost danger-text" id="team-del">${icon("trash", "sm")}${tx("حذف التيم")}</button>` : `<button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button>`}<span class="spacer"></span><button class="btn primary">${icon("check", "sm")}${edit ? tx("حفظ") : tx("إنشاء التيم")}</button></div>
    </form>`, { label: tx("التيم") });
  wirePeopleSearch(ov);
  const c = $("[data-close]", ov); if (c) c.onclick = closeModal;
  const del = $("#team-del", ov);
  if (del) del.onclick = async () => {
    if (!(await confirmDialog({ title: tx("تحذف تيم «{t}»؟", { t: t.name }), body: tx("الأعضاء هيبقوا من غير تيم، والمشاريع هتفضل موجودة من غير تيم."), ok: tx("احذف") }))) return;
    const { error } = await sb.from("teams").delete().eq("id", t.id);
    if (error) return toast(friendly(error), true);
    await Promise.all([loadTeams(), loadProfiles()]); closeModal(); renderTeams();
  };
  $("#tmf", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), err = (x) => { $("#tmf-err", ov).textContent = x; };
    const row = { name: String(f.get("name")).trim(), color: f.get("color") || TEAM_COLORS[0], manager_id: f.get("manager_id") || null, standup_days: f.getAll("days").map(Number), parent_id: f.get("parent_id") || null };
    const who = f.getAll("assignee");
    if (row.manager_id && !who.includes(row.manager_id)) who.push(row.manager_id);
    const btn = e.submitter; btn.disabled = true;
    try {
      let id = t?.id;
      if (edit) { const { error } = await sb.from("teams").update(row).eq("id", id); if (error) throw error; }
      else { const { data, error } = await sb.from("teams").insert(row).select().single(); if (error) throw error; id = data.id; }
      const { error: e2 } = await sb.rpc("set_team_members", { p_team: id, p_users: who }); if (e2) throw e2;
      await Promise.all([loadTeams(), loadProfiles()]); closeModal(); state.animate = true; renderTeams();
      toast(edit ? tx("اتحفظ التيم") : tx("اتعمل التيم"));
    } catch (ex) { btn.disabled = false; err(friendly(ex)); }
  };
}


function openHandoffRequest(h) {
  const ov = openModal(`<h2>${tx("طلب مهمة من تيم تاني")}</h2>${handoffCardHtml(h)}
    <p class="meta">${tx("لو قبلتها هتنزل في مهامك على طول. لو رفضتها هتروح لمدير تيمك يقرر.")}</p>
    <div class="modal-foot"><span class="spacer"></span><button type="button" class="btn ghost" data-close>${tx("إغلاق")}</button></div>`, { label: tx("طلب مهمة") });
  $("[data-close]", ov).onclick = closeModal;
  wireHandoffs(ov);
}
// a request from another team: the asked person accepts or refuses; refused → their team manager decides
const HSTATE = { pending: "مستنية رد", escalated: "عند مدير التيم", accepted: "اتقبلت", rejected: "اترفضت", withdrawn: "اتسحبت" };
function handoffCardHtml(h, { actions = true } = {}) {
  const from = profile(h.from_user), to = profile(h.assignee_id), fin = profile(h.final_user), dec = profile(h.decided_by);
  const t = findTask(h.task_id);
  return `<article class="ho-card s-${h.status}">
    <header><b class="ho-title" ${t ? `data-open="${t.id}" role="button" tabindex="0"` : ""}>${esc(t?.title || h.title || tx("مهمة"))}</b><span class="ho-st">${tx(HSTATE[h.status])}</span></header>
    <div class="ho-route">
      <span>${avatar(from, "xs")}${esc(from?.full_name || "—")} ${teamChip(teamById(h.from_team))}</span>
      <span class="ho-arrow">${icon("chev", "sm")}</span>
      <span>${avatar(to, "xs")}${esc(to?.full_name || "—")} ${teamChip(teamById(h.to_team))}</span>
      ${fin && fin.id !== to?.id ? `<span class="ho-arrow">${icon("chev", "sm")}</span><span>${avatar(fin, "xs")}${esc(fin.full_name)}</span>` : ""}
    </div>
    ${h.assignee_reason ? `<p class="ho-reason"><small>${tx("سبب رفض {name}", { name: esc(to?.full_name || "") })}:</small> <span dir="auto">${esc(h.assignee_reason)}</span></p>` : ""}
    ${h.manager_reason && h.manager_reason !== h.assignee_reason ? `<p class="ho-reason bad"><small>${tx("سبب رفض {name}", { name: esc(dec?.full_name || tx("مدير التيم")) })}:</small> <span dir="auto">${esc(h.manager_reason)}</span></p>` : ""}
    <footer><small class="muted">${timeAgo(h.decided_at || h.created_at)}</small>
      ${actions && h.status === "pending" && h.assignee_id === state.me.id ? `<span class="grow"></span><button class="btn sm ghost danger-text" data-ho-refuse="${h.id}">${icon("close", "sm")}${tx("رفض")}</button><button class="btn sm primary" data-ho-accept="${h.id}">${icon("check", "sm")}${tx("قبول")}</button>` : ""}
      ${actions && h.status === "escalated" && handoffsForMe().includes(h) ? `<span class="grow"></span><button class="btn sm primary" data-ho-decide="${h.id}">${icon("flag", "sm")}${tx("قرارك")}</button>` : ""}
    </footer>
  </article>`;
}
function wireHandoffs(root, after) {
  $$("[data-ho-accept]", root).forEach((b) => b.onclick = async (e) => { e.stopPropagation(); await respondHandoff(b.dataset.hoAccept, true); after?.(); });
  $$("[data-ho-refuse]", root).forEach((b) => b.onclick = async (e) => { e.stopPropagation(); await respondHandoff(b.dataset.hoRefuse, false); after?.(); });
  $$("[data-ho-decide]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); openHandoffDecision(b.dataset.hoDecide); });
  $$(".ho-title[data-open]", root).forEach((b) => b.onclick = () => openTask(b.dataset.open));
}
async function respondHandoff(id, accept) {
  let reason = null;
  if (!accept) {
    const h = state.handoffs.find((x) => x.id === id), mgr = profile(teamById(h?.to_team)?.manager_id);
    reason = await promptDialog({ title: tx("رفض المهمة"), ic: "close", danger: true, max: 500, ok: tx("رفض"),
      label: mgr && mgr.id !== state.me.id ? tx("الطلب هيروح لـ {name} مدير التيم يقرر. اكتب سبب الرفض:", { name: mgr.full_name }) : tx("اكتب سبب الرفض:"), placeholder: tx("مثلًا: مش من شغلي أو مفيش وقت") });
    if (reason === null) return;
    if (!reason.trim()) return toast(tx("لازم تكتب سبب الرفض"), true);
  }
  const { data, error } = await sb.rpc("respond_handoff", { p_id: id, p_accept: accept, p_reason: reason });
  if (error) return toast(friendly(error), true);
  await loadTasks(); state.animate = false;
  if ($("#modal-root .overlay")) closeModal();
  route();
  toast(data === "accepted" ? tx("قبلت المهمة وبقت في مهامك") : data === "escalated" ? tx("اترفضت، وراحت لمدير التيم يقرر") : tx("اترفضت المهمة"));
}
function openHandoffDecision(id) {
  const h = state.handoffs.find((x) => x.id === id); if (!h) return;
  const to = profile(h.assignee_id), from = profile(h.from_user);
  const pool = state.me.is_admin && !teamById(h.to_team) ? state.profiles.filter((p) => p.active) : teamMembers(h.to_team);
  const ov = openModal(`<h2>${tx("طلب مهمة من تيم تاني")}</h2>
    ${handoffCardHtml(h, { actions: false })}
    <p class="meta">${tx("{a} طلب المهمة دي من {b}، و{b} رفضها. تقدر تسندها لحد في التيم أو ترفضها بسبب.", { a: esc(from?.full_name || ""), b: esc(to?.full_name || "") })}</p>
    <label class="field"><span>${tx("اسندها لـ")}</span><select class="input" id="ho-user">${pool.map((p) => `<option value="${p.id}" ${p.id === h.assignee_id ? "selected" : ""}>${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}</select></label>
    <label class="field"><span>${tx("أو ارفضها — السبب (إجباري للرفض)")}</span><textarea class="input" id="ho-reason" rows="2" maxlength="500" dir="auto"></textarea></label>
    <p class="err" id="ho-err"></p>
    <div class="modal-foot"><button type="button" class="btn ghost danger-text" id="ho-reject">${icon("close", "sm")}${tx("رفض المهمة")}</button><span class="spacer"></span><button type="button" class="btn ghost" data-close>${tx("إلغاء")}</button><button type="button" class="btn primary" id="ho-assign">${icon("check", "sm")}${tx("اسندها")}</button></div>`, { label: tx("قرار المدير") });
  $("[data-close]", ov).onclick = closeModal;
  const go = async (accept) => {
    const reason = $("#ho-reason", ov).value.trim();
    if (!accept && !reason) { $("#ho-err", ov).textContent = tx("لازم تكتب سبب الرفض"); return $("#ho-reason", ov).focus(); }
    const { error } = await sb.rpc("decide_handoff", { p_id: id, p_accept: accept, p_user: accept ? $("#ho-user", ov).value : null, p_reason: accept ? null : reason });
    if (error) { $("#ho-err", ov).textContent = friendly(error); return; }
    await loadTasks(); closeModal(); state.animate = false; route();
    toast(accept ? tx("اتسندت المهمة لـ {name}", { name: profile($("#ho-user", ov)?.value)?.full_name || "" }) : tx("اترفضت المهمة واتنقلت لقايمة المرفوضة"));
  };
  $("#ho-assign", ov).onclick = () => go(true);
  $("#ho-reject", ov).onclick = () => go(false);
}

/* =====================================================================
   Performance points (fair ranking) — used by the "الأداء" page and the home hero
   finished on time = priority points (high 15 · medium 10 · low 6),
   finished late / without a deadline = half, overdue right now = -2 each
   ===================================================================== */
const PTS_RULES = [["check", "ok", "في ميعادها", "عالية 15 · متوسطة 10 · منخفضة 6"], ["clock", "late", "اتسلمت متأخر أو من غير ميعاد", "نص النقط"], ["flame", "over", "متأخرة دلوقتي ولسه مفتوحة", "-2 لكل مهمة"]];
const LEVELS = [[90, "ممتاز", "ok"], [75, "جيد جدًا", "good"], [60, "جيد", "warn"], [0, "يحتاج تحسين", "bad"]];
const levelOf = (sc) => LEVELS.find(([m]) => sc >= m);
const onTimePct = (r) => { const den = r.on_time + r.late; return den ? Math.round((r.on_time * 100) / den) : null; };

async function loadPoints(period) {
  const key = String(period || "all"), c = state.scores[key];
  if (c && Date.now() - c.at < 60000) return c.rows;
  const { data, error } = await sb.rpc("team_points", { p_days: period || null });
  if (error) throw error;
  state.scores[key] = { at: Date.now(), rows: data || [] };
  return state.scores[key].rows;
}

function renderPerformance() {
  const periods = [[30, "آخر 30 يوم"], [90, "آخر 3 شهور"], [0, "من الأول"]];
  if (state.homePeriod === undefined) state.homePeriod = 30;
  if (state.perfTeam === undefined) state.perfTeam = myTeam()?.id || "";
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>الأداء</h1><p class="meta">${tx("كل مهمة بتخلصها بتجيب نقط، والتأخير بيقلل النقط بس مش بيمسحها. كل ما تنجز أكتر تطلع لفوق.")}</p></div>
      <div class="head-tools">${state.teamsReady && state.teams.length ? `<select class="input sm" id="perf-team" aria-label="${tx("التيم")}"><option value="">${tx("كل التيمات")}</option>${state.teams.map((t) => `<option value="${t.id}" ${state.perfTeam === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}
      <div class="seg seg-sm" role="radiogroup" aria-label="${tx("الفترة")}">
        ${periods.map(([d, l]) => `<label><input type="radio" name="period" value="${d}" ${state.homePeriod === d ? "checked" : ""}><span>${tx(l)}</span></label>`).join("")}
      </div></div></div>
    <div class="home-grid">
      <section class="lb-card"><div id="lb"><div class="lb-skel">${"<i></i>".repeat(6)}</div></div></section>
      <aside class="side-col">
        <section class="mini-card legend">
          <h3>${icon("target", "sm")}${tx("إزاي بنحسب النقط؟")}</h3>
          ${PTS_RULES.map(([ic, k, l, v]) => `<div class="pr-row"><span class="pr-ico c-${k}">${icon(ic, "sm")}</span><div><b>${tx(l)}</b><small>${tx(v)}</small></div></div>`).join("")}
          <p class="meta pr-note">${tx("المهمة اللي متسندة لأكتر من شخص بتتحسب لكل واحد فيهم. مهام الباك لوج مش بتتحسب.")}</p>
        </section>
      </aside>
    </div>`;
  $$("input[name=period]").forEach((r) => r.onchange = () => { state.homePeriod = Number(r.value); fillPerformance(true); });
  const pt = $("#perf-team"); if (pt) pt.onchange = () => { state.perfTeam = pt.value; fillPerformance(true); };
  fillPerformance(state.animate);
}

async function fillPerformance(animate) {
  const box = $("#lb");
  if (!box) return;
  let rows;
  try { rows = await loadPoints(state.homePeriod); }
  catch (e) { box.innerHTML = `<p class="err">${esc(friendly(e))}</p>`; return; }
  if (!$("#lb")) return;
  const me = state.me.id;
  const people = rows.map((r) => ({ ...r, p: profile(r.user_id) })).filter((x) => x.p && (!state.perfTeam || x.p.team_id === state.perfTeam));
  const active = (x) => x.done_total > 0 || x.overdue > 0;
  const ranked = people.filter(active).sort((a, b) => b.points - a.points || b.done_total - a.done_total || a.p.full_name.localeCompare(b.p.full_name, "ar"));
  const noData = people.filter((x) => !active(x)).sort((a, b) => a.p.full_name.localeCompare(b.p.full_name, "ar"));
  const sum = (k) => people.reduce((s, x) => s + x[k], 0);
  const top = Math.max(1, ...ranked.map((x) => x.points));
  const teamPct = onTimePct({ on_time: sum("on_time"), late: sum("late") });
  const canOpen = (uid) => canViewTasksOf(uid);
  const row = (x, i) => {
    const pct = onTimePct(x);
    return `<div class="lb-row pf-row ${x.user_id === me ? "me" : ""} ${canOpen(x.user_id) ? "link" : ""}" data-u="${x.user_id}" style="--i:${Math.min(i, 14)}" ${canOpen(x.user_id) ? 'tabindex="0" role="link"' : ""}>
      <span class="rank r${i + 1}">${i + 1}</span>
      <div class="person">${avatar(x.p)}<div><b>${esc(x.p.full_name)}</b><small>${esc(x.p.job_title || "")}</small></div></div>
      <div class="pf-bar"><span style="--w:${Math.round((x.points * 100) / top)}%"></span></div>
      <div class="lb-counts"><span class="c-ok" title="${tx("في ميعادها")}">${icon("check", "sm")}${x.on_time}</span><span class="c-late" title="${tx("متأخر أو من غير ميعاد")}">${icon("clock", "sm")}${x.late + x.no_deadline}</span><span class="c-over" title="${tx("متأخرة دلوقتي")}">${icon("flame", "sm")}${x.overdue}</span></div>
      <span class="pf-pct" title="${tx("نسبة الالتزام بالمواعيد")}">${pct === null ? "—" : tx("{n}% في الميعاد", { n: pct })}</span>
      <div class="pf-pts"><b>${x.points}</b><small>${tx("نقطة")}</small></div>
    </div>`;
  };
  box.innerHTML = `
    <div class="pf-sum">
      <div><b>${sum("done_total")}</b><span>${tx("مهمة اتسلمت")}</span></div>
      <div><b>${teamPct === null ? "—" : teamPct + "%"}</b><span>${tx("في ميعادها")}</span></div>
      <div class="${sum("overdue") ? "bad" : ""}"><b>${sum("overdue")}</b><span>${tx("متأخرة دلوقتي")}</span></div>
    </div>
    ${ranked.length ? `<div class="lb-list ${animate ? "stagger" : ""}">${ranked.map(row).join("")}</div>` : `<p class="meta">${tx("لسه مفيش مهام اتسلمت في الفترة دي.")}</p>`}
    ${noData.length ? `<div class="nodata"><h4>${tx("لسه مسلموش مهام في الفترة دي")}</h4><div class="nodata-list">${noData.map((x) => `<span class="nd-chip ${canOpen(x.user_id) ? "link" : ""}" data-u="${x.user_id}">${avatar(x.p, "sm")}${esc(x.p.full_name)}</span>`).join("")}</div></div>` : ""}`;
  $$("[data-u]", box).forEach((el) => {
    if (!canOpen(el.dataset.u)) return;
    const go = () => { location.hash = `#/tasks?user=${el.dataset.u}`; };
    el.onclick = go;
    el.onkeydown = (e) => { if (e.key === "Enter") go(); };
  });
  requestAnimationFrame(() => requestAnimationFrame(() => $$("#lb .pf-bar span").forEach((b) => b.classList.add("in"))));
}

/* =====================================================================
   Home: greeting, my week, my goals, my team's workload
   ===================================================================== */
const weekLeft = () => 6 - today().getDay(); // weeks run Sunday → Saturday

function homeWeekHtml(myOpen) {
  const left = weekLeft();
  const live = myOpen.filter((t) => t.status !== "backlog");
  const groups = [
    ["over", "flame", "متأخرة", sortTasks(live.filter(isOverdue))],
    ["today", "clock", "مطلوبة النهارده", sortTasks(live.filter((t) => t.deadline && daysUntil(t.deadline) === 0))],
    ["week", "calendar", "باقي الأسبوع", sortTasks(live.filter((t) => t.deadline && daysUntil(t.deadline) > 0 && daysUntil(t.deadline) <= left))],
  ];
  const noDl = live.filter((t) => !t.deadline).length;
  const later = live.filter((t) => t.deadline && daysUntil(t.deadline) > left).length;
  const item = (t) => `<button class="next-item" data-open="${t.id}">${statusPill(t)}<b>${esc(t.title)}</b>${deadlineCell(t)}</button>`;
  const any = groups.some((g) => g[3].length);
  return `<section class="lb-card hm-card">
    <header class="hm-head"><h2>${icon("calendar")}<span>${tx("أسبوعي")}</span></h2><a class="see-all" href="#/tasks">${tx("كل مهامك")}</a></header>
    ${any ? `<div class="wk-groups">${groups.filter((g) => g[3].length).map(([k, ic, l, list]) => `
      <div class="wk-group wk-${k}"><h4>${icon(ic, "sm")}${tx(l)}<span class="wk-n">${list.length}</span></h4>
        <div class="next-list">${list.slice(0, 6).map(item).join("")}</div>
        ${list.length > 6 ? `<a class="see-all" href="#/tasks">${tx("+{n} كمان", { n: list.length - 6 })}</a>` : ""}</div>`).join("")}</div>`
      : `<div class="hm-empty">${icon("check")}<b>${tx("مفيش حاجة مطلوبة منك الأسبوع ده")}</b></div>`}
    ${later || noDl ? `<p class="meta wk-foot">${[later ? tx("{n} مهمة بعد الأسبوع ده", { n: later }) : "", noDl ? tx("{n} مهمة من غير ميعاد", { n: noDl }) : ""].filter(Boolean).join(" · ")}</p>` : ""}
  </section>`;
}

function homeGoalsHtml() {
  if (!state.plansReady) return "";
  const me = state.me.id;
  const okrs = (state.okrs || []).filter((o) => o.members.includes(me));
  const loose = (state.milestones || []).filter((m) => m.members.includes(me) && !okrs.some((o) => o.id === m.okr_id) && msProgress(m) < 100);
  if (!okrs.length && !loose.length) return "";
  const bar = (p) => `<div class="hm-bar"><span style="width:${p}%"></span></div>`;
  return `<section class="lb-card hm-card">
    <header class="hm-head"><h2>${icon("target")}<span>${tx("تقدم أهدافي")}</span></h2><a class="see-all" href="#/okrs">${tx("كل الأهداف")}</a></header>
    <div class="hm-goals">
      ${okrs.slice(0, 4).map((o) => { const p = okrProgress(o); return `<a class="hm-goal" href="#/okrs">
        <div class="hm-gt"><b>${esc(o.title)}</b><span class="hm-pct">${p}%</span></div>${bar(p)}
        ${o.kr_label || Number(o.kr_target) ? `<small>${icon("target", "sm")}${esc(o.kr_label || tx("النتيجة المستهدفة"))}: <b dir="ltr">${Number(o.kr_current)} / ${Number(o.kr_target)} ${esc(o.kr_unit || "")}</b> (${krPct(o)}%)</small>` : ""}
      </a>`; }).join("")}
      ${loose.slice(0, 4).map((m) => { const p = msProgress(m); return `<a class="hm-goal ms" href="#/milestones">
        <div class="hm-gt"><b>${icon("flag", "sm")}${esc(m.title)}</b><span class="hm-pct">${p}%</span></div>${bar(p)}
        <small>${tx("{d} من {n} مهمة", { d: msCounts(m).done, n: msCounts(m).total })}</small></a>`; }).join("")}
    </div>
  </section>`;
}

// things waiting on me: reviews, delete requests, unread mentions/comments/assignments, my blocked tasks
function homeAttentionHtml() {
  const me = state.me.id, seen = new Set(), items = [];
  const add = (t, kind, ic, tone, label, extra = "", nid = "") => {
    if (!t || seen.has(kind + t.id)) return; seen.add(kind + t.id);
    items.push(`<button class="at-item at-${tone}" data-open="${t.id}" ${nid ? `data-nid="${nid}"` : ""}>
      <span class="at-ico">${icon(ic, "sm")}</span>
      <span class="at-body"><small>${label}</small><b>${esc(t.title)}</b>${extra ? `<span class="at-ex">${extra}</span>` : ""}</span>
      ${icon("chev", "sm")}</button>`);
  };
  (state.delReqs || []).forEach((r) => { const t = findTask(r.task_id); if (t && r.requested_by !== me && (state.me.is_admin || t.created_by === me)) add(t, "del", "ban", "bad", tx("{name} طالب يلغيها — وافق أو ارفض", { name: esc(profile(r.requested_by)?.full_name || "") }), r.reason ? esc(r.reason) : ""); });
  state.tasks.filter((t) => t.status === "review" && canManageTask(t) && !t.assignees.includes(me)).forEach((t) => add(t, "rev", "eye", "brand", tx("مستنية مراجعتك")));
  const fresh = Date.now() - 14 * 86400000;
  (state.notifs || []).filter((n) => !n.read_at && ["mention", "comment", "assigned"].includes(n.type) && new Date(n.created_at) > fresh).forEach((n) => {
    const t = n.task_id && findTask(n.task_id); if (!t || t.status === "done") return;
    const who = esc(profile(n.actor_id)?.full_name || tx("حد من الفريق"));
    if (n.type === "mention") add(t, "n", "at", "warn", tx("{name} عمل لك منشن", { name: who }), "", n.id);
    else if (n.type === "comment") add(t, "n", "chat", "warn", tx("{name} علّق", { name: who }), n.data?.excerpt ? esc(n.data.excerpt) : "", n.id);
    else add(t, "n", "inbox", "ok", tx("{name} أسندها لك", { name: who }), "", n.id);
  });
  (state.notifs || []).filter((n) => !n.read_at && (n.type === "okr" || n.type === "milestone") && new Date(n.created_at) > fresh).forEach((n) => {
    const who = esc(profile(n.actor_id)?.full_name || tx("حد من الفريق")), okr = n.type === "okr";
    items.push(`<button class="at-item at-brand" data-goto="${okr ? "#/okrs" : "#/milestones"}" data-nid="${n.id}" ${okr ? "" : `data-ms-open="${esc(n.data?.milestone_id || "")}"`}>
      <span class="at-ico">${icon(okr ? "target" : "flag", "sm")}</span>
      <span class="at-body"><small>${okr ? tx("{name} حط لك هدف جديد", { name: who }) : tx("{name} ضافك على هدف مرحلي", { name: who })}</small><b>${esc(n.data?.title || "")}</b></span>
      ${icon("chev", "sm")}</button>`);
  });
  handoffsForMe().forEach((h) => { const who = esc(profile(h.status === "pending" ? h.from_user : h.assignee_id)?.full_name || "");
    items.push(`<button class="at-item at-${h.status === "pending" ? "brand" : "warn"}" data-ho="${h.id}">
      <span class="at-ico">${icon(h.status === "pending" ? "inbox" : "flag", "sm")}</span>
      <span class="at-body"><small>${h.status === "pending" ? tx("{name} من تيم تاني عايز يسندلك مهمة — اقبل أو ارفض", { name: who }) : tx("{name} رفض مهمة جاية من تيم تاني — محتاج قرارك", { name: who })}</small><b>${esc(h.title || findTask(h.task_id)?.title || "")}</b>${h.assignee_reason ? `<span class="at-ex">${esc(h.assignee_reason)}</span>` : ""}</span>${icon("chev", "sm")}</button>`); });
  homeOOItems().forEach(({ m, label, sub, tone, ic }) => items.push(`<button class="at-item at-${tone}" data-goto="#/oneonone?m=${m.id}">
      <span class="at-ico">${icon(ic, "sm")}</span><span class="at-body"><small>${label}</small><b>${esc(sub)}</b></span>${icon("chev", "sm")}</button>`));
  (state.notifs || []).filter((n) => !n.read_at && n.type === "kudos" && new Date(n.created_at) > fresh).forEach((n) => items.push(`<button class="at-item at-ok" data-goto="#/home" data-nid="${n.id}">
      <span class="at-ico">${icon("trophy", "sm")}</span><span class="at-body"><small>${tx("{name} شكرك", { name: esc(profile(n.actor_id)?.full_name || "") })}</small><b>${esc(n.data?.reason || "🙏")}</b></span>${icon("chev", "sm")}</button>`));
  if (V38()) {
    state.tasks.filter((t) => t.approval_state === "pending" && canApprove(t) && !t.assignees.includes(me)).forEach((t) =>
      add(t, "apr", "eye", "brand", tx("{name} خلّصها — مستنية موافقتك", { name: esc(t.assignees.map(profile).filter(Boolean).map((p) => p.full_name.split(" ")[0]).join("، ")) })));
    state.tasks.filter((t) => t.approval_state === "returned" && t.assignees.includes(me) && t.status !== "done").forEach((t) =>
      add(t, "ret", "restore", "warn", tx("اترجعت لك بعد التسليم"), t.approval_note ? esc(t.approval_note) : ""));
    (state.notifs || []).filter((n) => !n.read_at && ["unblocked", "escalation"].includes(n.type) && new Date(n.created_at) > fresh).forEach((n) => {
      const t = n.task_id && findTask(n.task_id); if (!t || t.status === "done") return;
      if (n.type === "unblocked") add(t, "unb", "link", "ok", tx("«{b}» خلصت — تقدر تبدأ", { b: esc(n.data?.blocker || "") }), "", n.id);
      else add(t, "esc", "flame", "bad", tx("متأخرة {n} يوم عند {who}", { n: n.data?.days ?? 2, who: esc(profile(n.actor_id)?.full_name || "") }), "", n.id);
    });
    (state.notifs || []).filter((n) => !n.read_at && n.type === "blocker" && new Date(n.created_at) > fresh).forEach((n) => items.push(`<button class="at-item at-bad" data-goto="#/standup" data-nid="${n.id}">
      <span class="at-ico">${icon("alert", "sm")}</span><span class="at-body"><small>${tx("{name} عنده حاجة معطلاه", { name: esc(profile(n.actor_id)?.full_name || "") })}</small><b>${esc(n.data?.excerpt || "")}</b></span>${icon("chev", "sm")}</button>`));
  }
  state.tasks.filter((t) => t.status === "blocked" && t.assignees.includes(me)).forEach((t) => add(t, "blk", "pause", "bad", tx("متوقفة — شوف إيه اللي موقفها")));
  return `<section class="lb-card hm-card">
    <header class="hm-head"><h2>${icon("bell")}<span>${tx("محتاج منك")}</span>${items.length ? `<span class="wk-n">${items.length}</span>` : ""}</h2></header>
    ${items.length ? `<div class="at-list">${items.slice(0, 8).join("")}</div>${items.length > 8 ? `<p class="meta wk-foot">${tx("+{n} كمان", { n: items.length - 8 })}</p>` : ""}`
      : `<div class="hm-empty">${icon("check")}<b>${tx("مفيش حاجة مستنياك. كله تمام!")}</b></div>`}
  </section>`;
}

function renderHome() {
  const me = state.me, first = me.full_name.split(" ")[0];
  const mine = state.tasks.filter((t) => t.assignees.includes(me.id));
  const myOpen = mine.filter((t) => t.status !== "done");
  const myLate = myOpen.filter(isOverdue).length;
  const dueToday = myOpen.filter((t) => t.status !== "backlog" && t.deadline && daysUntil(t.deadline) === 0).length;
  const greet = new Date().getHours() < 12 ? "صباح الخير" : "مساء الخير";
  const dateLong = new Date().toLocaleDateString(LOCALE(), { weekday: "long", day: "numeric", month: "long" });

  const stat = (href, ic, tone, n, label, id = "") => `<a class="hm-stat t-${tone}" href="${href}" ${id ? `id="${id}"` : ""}><span class="ico">${icon(ic)}</span><div><b ${n === "—" ? "" : `data-count="${n}"`}>${n}</b><span>${tx(label)}</span></div></a>`;
  $("#view").innerHTML = `
    ${pushPromptHtml()}
    <div class="hm-hello">
      <div><h1>${tx("{g}، {name}", { g: tx(greet), name: esc(first) })}</h1>
        <p>${myLate ? tx("عندك {n} مهمة متأخرة، ابدأ بيها.", { n: myLate })
          : myOpen.length ? tx("عندك {n} مهمة مفتوحة ومفيش حاجة متأخرة. كمّل كده!", { n: myOpen.length })
          : tx("مفيش مهام مفتوحة عندك دلوقتي.")}</p></div>
      <span class="hm-date">${icon("calendar", "sm")}${esc(dateLong)}</span>
      <button class="btn primary hm-new" id="home-new">${icon("plus", "sm")}${tx("مهمة جديدة")}</button>
    </div>
    <div class="hm-stats">
      ${stat("#/tasks", "inbox", "brand", myOpen.length, "مهامك المفتوحة")}
      ${stat("#/tasks", "clock", "warn", dueToday, "مطلوبة النهارده")}
      ${stat("#/tasks", "flame", myLate ? "bad hot" : "bad", myLate, "متأخرة")}
      ${stat("#/performance", "chart", "ok", "—", "نقاط أدائك (30 يوم)", "my-score")}
    </div>
    <div class="home-grid">
      <div class="home-main">
        ${homeAttentionHtml()}
        ${homeWeekHtml(myOpen)}
      </div>
      <aside class="side-col">
        ${homeBirthdaysHtml()}
        ${homeStandupHtml()}
        ${homeGoalsHtml()}
        ${homePointsCard()}
      </aside>
    </div>`;
  wireStandupForm($("#view"), () => { state.animate = false; renderHome(); });
  $("#home-new").onclick = () => openNewTask();
  $$("[data-open]").forEach((b) => b.onclick = () => {
    const n = b.dataset.nid && state.notifs.find((x) => x.id === b.dataset.nid);
    if (n && !n.read_at) { n.read_at = new Date().toISOString(); renderBell(); sb.from("notifications").update({ read_at: n.read_at }).eq("id", n.id).then(() => {}); }
    openTask(b.dataset.open);
  });
  $$("[data-ho]").forEach((b) => b.onclick = () => { const h = state.handoffs.find((x) => x.id === b.dataset.ho); if (!h) return; if (h.status === "escalated") openHandoffDecision(h.id); else openHandoffRequest(h); });
  $$("[data-goto]").forEach((b) => b.onclick = () => {
    const n = state.notifs.find((x) => x.id === b.dataset.nid);
    if (n && !n.read_at) { n.read_at = new Date().toISOString(); renderBell(); sb.from("notifications").update({ read_at: n.read_at }).eq("id", n.id).then(() => {}); }
    if (b.dataset.msOpen && msById(b.dataset.msOpen)) return openMilestone(b.dataset.msOpen);
    if (b.dataset.goto === "#/okrs") { state.okrTab = "mine"; state.okrQ = ""; }
    if (location.hash === b.dataset.goto) { state.animate = false; route(); } else location.hash = b.dataset.goto;
  });
  loadPoints(30).then((rows) => { const r = rows.find((x) => x.user_id === me.id); const b = $("#my-score b"); if (b) b.textContent = r ? r.points : "0"; }).catch(() => {});
  if (V38()) loadStandups().then(() => { const card = $(".su-card"), had = !!$(".su-card .su-done"); if (card && had !== !!myStandup() && !$("#su-form textarea:focus") && currentRoute().page === "home") { state.animate = false; renderHome(); } });
  wirePushPrompt();
}

/* =====================================================================
   Weekly report (managers) with Excel + PDF export
   ===================================================================== */
function weekRange(offset) {
  const d = today();
  const start = new Date(d); start.setDate(d.getDate() - d.getDay() - offset * 7); // weeks start on Sunday
  const end = new Date(start); end.setDate(start.getDate() + 7);
  return { start, end };
}
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function buildReport() {
  const { start, end } = weekRange(state.reportWeek);
  const inRange = (iso) => { if (!iso) return false; const x = new Date(iso); return x >= start && x < end; };
  const people = (state.me.is_admin ? state.profiles.filter((p) => p.id !== state.me.id) : descendants(state.me.id)).filter((p) => p.active);
  const ids = new Set(people.map((p) => p.id));
  const doneDay = (t) => ymd(new Date(t.completed_at));
  const onTimeT = (t) => t.deadline && lateDays(t.deadline, doneDay(t)) === 0;
  const rows = people.map((p) => {
    const mine = state.tasks.filter((t) => t.assignees.includes(p.id));
    const completed = mine.filter((t) => t.status === "done" && inRange(t.completed_at));
    const withDl = completed.filter((t) => t.deadline);
    const onTime = withDl.filter(onTimeT).length;
    const late = withDl.length - onTime;
    const open = mine.filter((t) => t.status !== "done");
    return {
      p, completed: completed.length, onTime, late, overdue: open.filter(isOverdue).length, open: open.length,
      created: mine.filter((t) => inRange(t.created_at)).length,
      rate: withDl.length ? Math.round((onTime * 100) / withDl.length) : null,
    };
  }).sort((a, b) => b.completed - a.completed || a.p.full_name.localeCompare(b.p.full_name, "ar"));
  const teamTasks = state.tasks.filter((t) => t.assignees.some((u) => ids.has(u)));
  const completedList = teamTasks.filter((t) => t.status === "done" && inRange(t.completed_at))
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  const overdueList = teamTasks.filter(isOverdue).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const tot = rows.reduce((a, r) => ({ completed: a.completed + r.completed, onTime: a.onTime + r.onTime, late: a.late + r.late, created: a.created + r.created }), { completed: 0, onTime: 0, late: 0, created: 0 });
  tot.overdue = overdueList.length;
  tot.rate = tot.onTime + tot.late ? Math.round((tot.onTime * 100) / (tot.onTime + tot.late)) : null;
  return { start, end, rows, completedList, overdueList, tot, onTimeT };
}

function renderReports() {
  const R = buildReport();
  const last = new Date(R.end); last.setDate(last.getDate() - 1);
  const range = `${fmtDate(ymd(R.start))} – ${fmtDate(ymd(last))}`;
  const weekLabel = (i) => {
    const w = weekRange(i), l = new Date(w.end); l.setDate(l.getDate() - 1);
    const r = `${fmtDate(ymd(w.start))} – ${fmtDate(ymd(l))}`;
    return i === 0 ? tx("الأسبوع ده ({r})", { r }) : i === 1 ? tx("الأسبوع اللي فات ({r})", { r }) : r;
  };
  const names = (t) => t.assignees.map(profile).filter(Boolean).map((p) => esc(p.full_name)).join(LANG === "en" ? ", " : "، ");

  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>التقرير الأسبوعي</h1><p>${tx(state.me.is_admin ? "كل الفريق" : "الموظفين تحت إدارتك")} · ${range}</p></div>
      <div class="report-tools no-print">
        <select class="input" id="rep-week" aria-label="الأسبوع">${Array.from({ length: 8 }, (_, i) => `<option value="${i}" ${state.reportWeek === i ? "selected" : ""}>${weekLabel(i)}</option>`).join("")}</select>
        <button class="btn" id="rep-xlsx">${icon("download", "sm")}Excel</button>
        <button class="btn" id="rep-pdf">${icon("printer", "sm")}PDF</button>
      </div>
    </div>
    <div class="print-only print-head"><img src="assets/logo-white.png" alt=""><div><b>Digital Team Tasks Tracker</b><span>${tx("التقرير الأسبوعي")} · ${range}</span></div></div>
    <div class="stats">
      <div class="stat t-ok"><div class="ico">${icon("check")}</div><b data-count="${R.tot.completed}">${R.tot.completed}</b><span>مهام اتسلمت</span></div>
      <div class="stat"><div class="ico">${icon("target")}</div><b>${R.tot.rate === null ? "—" : R.tot.rate + "%"}</b><span>الالتزام بالمواعيد</span></div>
      <div class="stat t-warn"><div class="ico">${icon("clock")}</div><b data-count="${R.tot.late}">${R.tot.late}</b><span>اتسلمت متأخر</span></div>
      <div class="stat t-bad"><div class="ico">${icon("flame")}</div><b data-count="${R.tot.overdue}">${R.tot.overdue}</b><span>متأخرة دلوقتي</span></div>
    </div>
    <section class="rep-sec">
      <h3>${icon("users", "sm")}ملخص الموظفين</h3>
      ${R.rows.length ? `<div class="table-wrap"><table class="t">
        <thead><tr><th>الموظف</th><th>مهام جديدة</th><th>اتسلمت</th><th>في الموعد</th><th>متأخر</th><th>متأخرة دلوقتي</th><th>مفتوحة</th><th>الالتزام بالمواعيد</th></tr></thead>
        <tbody>${R.rows.map((r) => `<tr>
          <td><div class="person">${avatar(r.p, "sm")}<div><b>${esc(r.p.full_name)}</b><small>${esc(r.p.job_title || "")}</small></div></div></td>
          <td class="num">${r.created}</td><td class="num">${r.completed}</td><td class="num">${r.onTime}</td>
          <td class="num ${r.late ? "bad" : ""}">${r.late}</td><td class="num ${r.overdue ? "bad" : ""}">${r.overdue}</td><td class="num">${r.open}</td>
          <td>${r.rate === null ? "—" : `<span class="lvl-pill lvl-${levelOf(r.rate)[2]}">${r.rate}%</span>`}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="empty"><div class="ill">${icon("users")}</div><b>مفيش موظفين تحت إدارتك لسه</b></div>`}
    </section>
    <div class="rep-two">
      <section class="rep-sec">
        <h3>${icon("check", "sm")}اتسلمت الأسبوع ده <span class="n">${R.completedList.length}</span></h3>
        ${R.completedList.length ? `<ul class="rep-list">${R.completedList.map((t) => `<li>
          <span class="dot ${!t.deadline ? "" : R.onTimeT(t) ? "ok" : "late"}"></span>
          <div><b>${esc(t.title)}</b><small>${names(t)} · ${fmtDate(t.completed_at)}</small></div>
          ${t.deadline ? `<span class="lvl-pill lvl-${R.onTimeT(t) ? "ok" : "warn"}">${R.onTimeT(t) ? "في الموعد" : "متأخر"}</span>` : ""}</li>`).join("")}</ul>`
        : `<p class="meta">مفيش مهام اتسلمت في الفترة دي.</p>`}
      </section>
      <section class="rep-sec">
        <h3>${icon("flame", "sm")}متأخرة دلوقتي <span class="n">${R.overdueList.length}</span></h3>
        ${R.overdueList.length ? `<ul class="rep-list">${R.overdueList.map((t) => `<li>
          <span class="dot late"></span>
          <div><b>${esc(t.title)}</b><small>${names(t)} · ${tx("الموعد كان {d}", { d: fmtDate(t.deadline) })}</small></div>
          <span class="lvl-pill lvl-bad">${tx("متأخرة {n} يوم", { n: lateDays(t.deadline, cairoToday()) })}</span></li>`).join("")}</ul>`
        : `<p class="meta">مفيش مهام متأخرة. ممتاز!</p>`}
      </section>
    </div>`;

  $("#rep-week").onchange = (e) => { state.reportWeek = Number(e.target.value); state.animate = true; route(); };
  $("#rep-pdf").onclick = () => window.print();
  $("#rep-xlsx").onclick = () => exportReportXlsx(R, range);
}

let xlsxLoading = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  xlsxLoading = xlsxLoading || new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = () => res(window.XLSX);
    s.onerror = () => { xlsxLoading = null; rej(new Error(tx("مقدرناش نحمّل مكتبة Excel، جرّب تاني."))); };
    document.head.append(s);
  });
  return xlsxLoading;
}
async function exportReportXlsx(R, range) {
  const btn = $("#rep-xlsx"); btn.disabled = true;
  try {
    const XLSX = await loadXlsx();
    const nm = (t) => t.assignees.map(profile).filter(Boolean).map((p) => p.full_name).join(", ");
    const wb = XLSX.utils.book_new();
    const sheet = (rows, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = widths.map((w) => ({ wch: w })); return ws; };
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("التقرير الأسبوعي"), range],
      [],
      [tx("مهام اتسلمت"), R.tot.completed],
      [tx("في الموعد"), R.tot.onTime],
      [tx("اتسلمت متأخر"), R.tot.late],
      [tx("متأخرة دلوقتي"), R.tot.overdue],
      [tx("الالتزام بالمواعيد"), R.tot.rate === null ? "—" : R.tot.rate + "%"],
    ], [26, 30]), tx("الملخص"));
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("الموظف"), tx("المسمى الوظيفي"), tx("مهام جديدة"), tx("اتسلمت"), tx("في الموعد"), tx("متأخر"), tx("متأخرة دلوقتي"), tx("مفتوحة"), tx("الالتزام بالمواعيد")],
      ...R.rows.map((r) => [r.p.full_name, r.p.job_title || "", r.created, r.completed, r.onTime, r.late, r.overdue, r.open, r.rate === null ? "—" : r.rate + "%"]),
    ], [24, 22, 12, 10, 10, 10, 14, 10, 16]), tx("الموظفين"));
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("المهمة"), tx("المسؤولين"), tx("المشروع"), tx("الموعد النهائي"), tx("اتسلمت يوم"), tx("الحالة")],
      ...R.completedList.map((t) => [t.title, nm(t), project(t.project_id)?.name || "", t.deadline || "", ymd(new Date(t.completed_at)), !t.deadline ? "" : R.onTimeT(t) ? tx("في الموعد") : tx("متأخر")]),
    ], [36, 28, 20, 14, 14, 12]), tx("اتسلمت"));
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("المهمة"), tx("المسؤولين"), tx("المشروع"), tx("الموعد النهائي"), tx("أيام التأخير"), tx("نسبة الإنجاز")],
      ...R.overdueList.map((t) => [t.title, nm(t), project(t.project_id)?.name || "", t.deadline, lateDays(t.deadline, cairoToday()), t.progress + "%"]),
    ], [36, 28, 20, 14, 12, 12]), tx("متأخرة"));
    if (LANG !== "en") wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.writeFile(wb, `weekly-report-${ymd(R.start)}.xlsx`);
    toast("اتنزل ملف الإكسل");
  } catch (e) { toast(friendly(e), true); }
  btn.disabled = false;
}


/* =====================================================================
   Person hover card (hover a photo ~2s)
   ===================================================================== */
const HOVER_DELAY = 2000;
let pcTimer = null, pcHideTimer = null, pcFor = null, pcPending = null;

function hidePersonCard(now = false) {
  clearTimeout(pcTimer); pcTimer = null; pcPending = null;
  const card = $("#person-card");
  if (!card) { pcFor = null; return; }
  const go = () => { card.remove(); pcFor = null; };
  if (now || reduceMotion) return go();
  card.classList.add("closing");
  setTimeout(go, 140);
}

// large side photo for the hover card (real photo, gender illustration, or initials)
function bigPhoto(p) {
  if (p.avatar_url) return `<img class="pc-img" src="${esc(p.avatar_url)}" alt="${esc(p.full_name)}">`;
  if (DEFAULT_AVATAR[p.gender]) return `<span class="pc-img pc-ill g-${p.gender}" role="img" aria-label="${esc(p.full_name)}">${DEFAULT_AVATAR[p.gender]}</span>`;
  const initials = p.full_name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  let h = 0; for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="pc-img pc-ini" role="img" aria-label="${esc(p.full_name)}" style="--bg:${AV_COLORS[h % AV_COLORS.length]}">${esc(initials)}</span>`;
}

// Hovering anywhere on a "person" (photo, name, row/card) opens the card
const PERSON_ZONES = ".lb-row, .org-card, .conv, .sheet-me, tbody tr:has(.person), .person";
function personTarget(t) {
  if (!t?.closest) return null;
  let z = null;
  try { z = t.closest(PERSON_ZONES); } catch { z = t.closest(".lb-row, .org-card, .conv, .sheet-me, .person"); }
  z ||= t.closest("[data-pid]");
  if (!z || z.closest("#person-card") || z.closest(".chat-heads")) return null;
  const pid = z.dataset.pid || z.querySelector("[data-pid]")?.dataset.pid;
  return pid ? { el: z, pid } : null;
}
function showPersonCard(el, pid = el.dataset.pid) {
  const p = profile(pid);
  if (!p || !el.isConnected) return;
  hidePersonCard(true);
  pcFor = el;
  const me = state.me.id;
  const mgr = profile(p.manager_id);
  const team = descendants(p.id).length;
  const canWork = canViewTasksOf(p.id);
  const mine = canWork ? state.tasks.filter((t) => t.assignees.includes(p.id)) : [];
  const open = mine.filter((t) => t.status !== "done").length;
  const late = mine.filter(isOverdue).length;

  const card = document.createElement("div");
  card.id = "person-card";
  card.className = "person-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", p.full_name);
  card.innerHTML = `
    <div class="pc-photo">${bigPhoto(p)}${p.id === me ? `<span class="pc-me">${p.gender === "female" ? "أنتِ" : "أنت"}</span>` : ""}</div>
    <div class="pc-body">
      <div class="pc-main">
        <b class="pc-name">${esc(p.full_name)}</b>
        <span class="pc-title">${esc(p.job_title || "—")}</span>
        <div class="pc-tags">
          ${p.is_admin ? `<span class="pill s-review">أدمن</span>` : ""}
          ${p.active ? "" : `<span class="pill s-blocked">موقوف</span>`}
          ${p.gender ? genderPill(p.gender) : ""}
        </div>
      </div>
      <div class="pc-rows">
        <div class="pc-row pc-row-mgr"><span class="pc-k">المدير المباشر</span>
          ${mgr ? `<span class="pc-v pc-mgr">${avatar(mgr, "sm")}<span><b>${esc(mgr.full_name)}</b><small>${esc(mgr.job_title || "")}</small></span></span>`
                : `<span class="pc-v muted">أعلى الهيكل</span>`}</div>
        ${team ? `<div class="pc-row"><span class="pc-k">عدد الفريق</span><span class="pc-v"><b>${team}</b></span></div>` : ""}
        ${canWork ? `<div class="pc-row"><span class="pc-k">مهام مفتوحة</span><span class="pc-v"><b>${open}</b>${late ? `<span class="pc-late">${icon("flame", "sm")}${tx("{n} متأخرة", { n: late })}</span>` : ""}</span></div>` : ""}
      </div>
      ${(p.id !== me && p.active) || canWork ? `<div class="pc-actions">
        ${p.id !== me && p.active ? `<a class="btn sm primary pc-link" href="#/chat?with=${p.id}">${icon("chat", "sm")}<span>مراسلة</span></a>` : ""}
        ${canWork ? `<a class="btn sm pc-link" href="#/tasks?user=${p.id}">${icon("tasks", "sm")}<span>عرض المهام</span></a>` : ""}
      </div>` : ""}
    </div>`;
  document.body.append(card);

  // position: below the photo if there's room, otherwise above; keep inside the viewport
  const r = el.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, gap = 10, pad = 10;
  let top = r.bottom + gap, origin = "top";
  if (top + ch > innerHeight - pad && r.top - gap - ch > pad) { top = r.top - gap - ch; origin = "bottom"; }
  top = Math.max(pad, Math.min(top, innerHeight - ch - pad));
  let left = r.left + r.width / 2 - cw / 2;
  left = Math.max(pad, Math.min(left, innerWidth - cw - pad));
  card.style.top = top + "px";
  card.style.left = left + "px";
  card.style.transformOrigin = `${Math.round(r.left + r.width / 2 - left)}px ${origin}`;

  card.addEventListener("pointerenter", () => clearTimeout(pcHideTimer));
  card.addEventListener("pointerleave", () => { pcHideTimer = setTimeout(() => hidePersonCard(), 200); });
  $$(".pc-link", card).forEach((l) => l.addEventListener("click", () => { hidePersonCard(true); closeModal(); }));
}

document.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return;
  const hit = personTarget(e.target);
  if (!hit) return;
  const el = hit.el;
  if (pcFor === el) { clearTimeout(pcHideTimer); return; }
  if (pcPending === el) return; // still inside the same person, keep the timer running
  clearTimeout(pcTimer);
  pcPending = el;
  pcTimer = setTimeout(() => { pcPending = null; showPersonCard(el, hit.pid); }, HOVER_DELAY);
});
document.addEventListener("pointerout", (e) => {
  const hit = personTarget(e.target);
  if (!hit) return;
  const el = hit.el;
  if (el.contains(e.relatedTarget)) return;
  if (pcPending === el) pcPending = null;
  clearTimeout(pcTimer);
  if (pcFor === el) { clearTimeout(pcHideTimer); pcHideTimer = setTimeout(() => hidePersonCard(), 250); }
});
addEventListener("scroll", () => hidePersonCard(true), true);
addEventListener("hashchange", () => hidePersonCard(true));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") hidePersonCard(true); });
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#person-card")) hidePersonCard(true); });

/* =====================================================================
   Settings (language + theme, saved on this device)
   ===================================================================== */
/* =====================================================================
   Chat (1:1 direct messages, text only)
   ===================================================================== */
const MSG_MAX = 4000;

/* ---------- chat images (DB v24): up to 1.5 MB, private bucket ---------- */
const CHAT_IMG_MAX = 1.5 * 1024 * 1024;
const CHAT_IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const chatImgUrls = new Map(); // storage path -> { url, exp }
const hasAtt = (m) => !!(m.attachment_path || m._local);
const isVoice = (m) => (m.attachment_meta || m._meta)?.kind === "audio";
const hasImg = (m) => hasAtt(m) && !isVoice(m);
const msgPreviewText = (m) => m.kind === "system" ? sysText(m) : (m.body || "").trim() ? m.body.replace(/\s+/g, " ") : isVoice(m) ? "🎤 " + tx("رسالة صوتية") : hasImg(m) ? "📷 " + tx("صورة") : "";
// makes any picture fit the 1.5 MB limit (keeps small JPG/PNG/WebP/GIF as they are)
async function prepChatImage(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error(tx("ابعت صورة بس (JPG أو PNG)"));
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error(tx("الصورة دي مش مدعومة، جرّب صورة JPG أو PNG")); }
  const W = bmp.width, H = bmp.height;
  try {
    if (CHAT_IMG_TYPES.includes(file.type) && file.size <= CHAT_IMG_MAX) return { blob: file, type: file.type, w: W, h: H, size: file.size };
    let max = 2560, q = 0.86;
    for (let i = 0; i < 10; i++) {
      const k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(bmp, 0, 0, w, h);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= CHAT_IMG_MAX) return { blob, type: "image/jpeg", w, h, size: blob.size };
      if (q > 0.7) q -= 0.08; else max = Math.round(max * 0.8);
    }
    throw new Error(tx("الصورة أكبر من 1.5 ميجا"));
  } finally { bmp.close?.(); }
}
async function uploadChatImage(att) {
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/aac": "aac" }[att.type] || "bin";
  const path = `${state.me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from("chat-files").upload(path, att.blob, { contentType: att.type, upsert: false });
  if (error) throw error;
  return path;
}
const imgMeta = (att) => !att ? null : att.kind === "audio" ? { kind: "audio", dur: att.dur, peaks: att.peaks, size: att.size, type: att.type } : { w: att.w, h: att.h, size: att.size, type: att.type };
function msgImgHtml(m) {
  if (isVoice(m)) return voiceHtml(m);
  if (!hasImg(m)) return "";
  const a = m.attachment_meta || m._meta || {};
  const ratio = a.w && a.h ? `aspect-ratio:${a.w} / ${a.h};` : "";
  const cached = m.attachment_path && chatImgUrls.get(m.attachment_path);
  const src = m._local || (cached && cached.exp > Date.now() ? cached.url : "");
  return `<button type="button" class="msg-img-wrap ${src ? "" : "loading"}" data-view-img="${esc(m.attachment_path || "")}" aria-label="${tx("فتح الصورة")}">
    <img class="msg-img" ${src ? `src="${esc(src)}"` : ""} data-path="${esc(m.attachment_path || "")}" style="${ratio}" alt="${tx("صورة")}" draggable="false"></button>`;
}
// fill in signed URLs for the images in a thread (one request for all of them)
async function hydrateChatImgs(box) {
  const imgs = $$("img.msg-img[data-path]", box).filter((i) => i.dataset.path && !i.getAttribute("src"));
  if (!imgs.length) return;
  const need = [...new Set(imgs.map((i) => i.dataset.path))].filter((p) => !(chatImgUrls.get(p)?.exp > Date.now()));
  if (need.length) {
    const { data } = await sb.storage.from("chat-files").createSignedUrls(need, 3600);
    (data || []).forEach((d) => { if (d.signedUrl) chatImgUrls.set(d.path, { url: d.signedUrl, exp: Date.now() + 3500e3 }); });
  }
  imgs.forEach((i) => {
    const u = chatImgUrls.get(i.dataset.path);
    if (u) { i.src = u.url; i.closest(".msg-img-wrap")?.classList.remove("loading"); }
  });
}
function wireMsgImgs(box) {
  wireVoicePlayers(box);
  const pin = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
  if (pin) $$("img.msg-img", box).forEach((i) => i.addEventListener("load", () => { box.scrollTop = box.scrollHeight; }, { once: true }));
  $$("[data-view-img]", box).forEach((b) => b.onclick = (e) => { e.stopPropagation(); const img = $("img", b); if (img?.src) openImageViewer(img.src); });
  $$("img.msg-img", box).forEach((i) => { i.onload = () => i.closest(".msg-img-wrap")?.classList.remove("loading"); });
  hydrateChatImgs(box);
}
function openImageViewer(src) {
  $(".img-viewer")?.remove();
  const v = document.createElement("div");
  v.className = "img-viewer"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", tx("صورة"));
  v.innerHTML = `<img src="${esc(src)}" alt="">
    <div class="iv-bar"><a class="icon-btn" href="${esc(src)}" download target="_blank" rel="noopener" aria-label="${tx("تحميل")}" title="${tx("تحميل")}">${icon("download")}</a>
    <button class="icon-btn" data-x aria-label="${tx("إغلاق")}">${icon("close")}</button></div>`;
  document.body.append(v);
  const close = () => { v.classList.add("closing"); setTimeout(() => v.remove(), 180); removeEventListener("keydown", onKey, true); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  addEventListener("keydown", onKey, true);
  v.onclick = (e) => { if (e.target === v || e.target.closest("[data-x]")) close(); };
}
// composer: image button, paste and drag & drop, preview with remove
function wireAttach(key, pane, refresh) {
  (state.chatAttach ||= {});
  const box = $("#attach-preview", pane), input = $("#attach-in", pane);
  const draw = () => {
    const a = state.chatAttach[key];
    box.hidden = !a;
    box.innerHTML = a ? `<div class="ap-card"><img src="${esc(a.url)}" alt=""><div class="ap-info"><b>${tx("صورة")}</b><small>${(a.size / 1024 / 1024).toFixed(2)} MB · ${a.w}×${a.h}</small></div>
      <button type="button" class="icon-btn" id="attach-x" aria-label="${tx("شيل الصورة")}">${icon("close", "sm")}</button></div>` : "";
    const x = $("#attach-x", box); if (x) x.onclick = () => { URL.revokeObjectURL(a.url); delete state.chatAttach[key]; draw(); refresh(); };
    refresh();
  };
  const take = async (file) => {
    if (!file) return;
    const btn = $("#attach-btn", pane); btn?.classList.add("busy");
    try {
      const a = await prepChatImage(file);
      if (state.chatAttach[key]) URL.revokeObjectURL(state.chatAttach[key].url);
      state.chatAttach[key] = { ...a, url: URL.createObjectURL(a.blob) };
      draw(); $("#msg-in", pane)?.focus();
    } catch (e) { toast(friendly(e), true); }
    btn?.classList.remove("busy");
  };
  $("#attach-btn", pane).onclick = () => input.click();
  input.onchange = () => { take(input.files[0]); input.value = ""; };
  $("#msg-in", pane).addEventListener("paste", (e) => {
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
    if (f) { e.preventDefault(); take(f); }
  });
  const zone = $("#chat-pane");
  zone.ondragover = (e) => { if ([...e.dataTransfer.items].some((i) => i.kind === "file")) { e.preventDefault(); zone.classList.add("drop-on"); } };
  zone.ondragleave = (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-on"); };
  zone.ondrop = (e) => { e.preventDefault(); zone.classList.remove("drop-on"); take([...e.dataTransfer.files].find((x) => x.type.startsWith("image/"))); };
  draw();
}
/* ---------- voice notes (DB v25): record → upload to chat-files → custom player ---------- */
const VOICE_MAX_SEC = 300;
const fmtDur = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
let rec = null; // the recording in progress
function wireVoice(pane, send) {
  const mic = $("#mic-btn", pane), bar = $("#rec-bar", pane);
  if (!mic) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { mic.hidden = true; return; }
  const stopAll = () => {
    if (!rec) return;
    clearInterval(rec.tick); cancelAnimationFrame(rec.raf);
    rec.stream.getTracks().forEach((t) => t.stop());
    rec.ctx?.close?.();
    bar.hidden = true; pane.classList.remove("recording");
  };
  const finish = (keep) => new Promise((done) => {
    if (!rec) return done(null);
    const r = rec;
    r.mr.onstop = () => {
      stopAll(); rec = null;
      if (!keep) return done(null);
      const type = (r.mr.mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(r.chunks, { type });
      const dur = (Date.now() - r.t0) / 1000;
      if (dur < 0.6) { toast(tx("التسجيل قصير أوي")); return done(null); }
      if (blob.size > CHAT_IMG_MAX) { toast(tx("الرسالة الصوتية أكبر من 1.5 ميجا"), true); return done(null); }
      // 40 bars from the levels we sampled while recording
      const lv = r.levels.length ? r.levels : [0.2];
      const peaks = Array.from({ length: 40 }, (_, i) => {
        const a = Math.floor(i * lv.length / 40), b = Math.max(a + 1, Math.floor((i + 1) * lv.length / 40));
        return Math.round(Math.min(1, Math.max(...lv.slice(a, b)) * 1.6) * 100) / 100;
      });
      done({ kind: "audio", blob, type, dur: Math.round(dur * 10) / 10, peaks, size: blob.size, url: URL.createObjectURL(blob) });
    };
    if (r.mr.state !== "inactive") r.mr.stop(); else r.mr.onstop();
  });
  mic.onclick = async () => {
    if (rec) return;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { return toast(tx("لازم تسمح للمتصفح يستخدم المايك"), true); }
    const mime = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    rec = { mr, stream, chunks: [], levels: [], t0: Date.now() };
    mr.ondataavailable = (e) => { if (e.data.size) rec?.chunks.push(e.data); };
    mr.start(250);
    // live level meter + waveform
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize), cv = $("#rec-wave", pane), c2 = cv.getContext("2d");
      const draw = () => {
        if (!rec) return;
        an.getByteTimeDomainData(buf);
        let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
        const level = Math.sqrt(sum / buf.length);
        rec.levels.push(level);
        const W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = cv.clientHeight * devicePixelRatio;
        c2.clearRect(0, 0, W, H);
        const n = Math.floor(W / (5 * devicePixelRatio)), tail = rec.levels.slice(-n);
        c2.fillStyle = getComputedStyle(cv).color;
        tail.forEach((l, i) => {
          const h = Math.max(3 * devicePixelRatio, Math.min(1, l * 3.2) * H);
          const x = W - (tail.length - i) * 5 * devicePixelRatio;
          c2.beginPath(); c2.roundRect?.(x, (H - h) / 2, 3 * devicePixelRatio, h, 2 * devicePixelRatio) ?? c2.rect(x, (H - h) / 2, 3 * devicePixelRatio, h); c2.fill();
        });
        rec.raf = requestAnimationFrame(draw);
      };
      rec.ctx = ctx; draw();
    } catch { /* no meter, recording still works */ }
    bar.hidden = false; pane.classList.add("recording");
    const tm = $("#rec-time", pane);
    rec.tick = setInterval(async () => {
      const sec = (Date.now() - rec.t0) / 1000;
      tm.textContent = fmtDur(sec);
      if (sec >= VOICE_MAX_SEC) { toast(tx("وصلت لأقصى مدة ({n} دقايق)، هبعتها", { n: VOICE_MAX_SEC / 60 })); const a = await finish(true); if (a) send(a); }
    }, 250);
  };
  $("#rec-cancel", pane).onclick = () => finish(false);
  $("#rec-send", pane).onclick = async () => { const a = await finish(true); if (a) send(a); };
}
// leaving the thread mid-recording discards it
addEventListener("hashchange", () => { if (rec) { try { rec.mr.stop(); } catch {} clearInterval(rec.tick); rec.stream.getTracks().forEach((t) => t.stop()); rec = null; } });

function voiceHtml(m) {
  const a = m.attachment_meta || m._meta || {};
  const peaks = Array.isArray(a.peaks) && a.peaks.length ? a.peaks : Array.from({ length: 40 }, (_, i) => 0.25 + 0.35 * Math.abs(Math.sin(i * 1.7)));
  return `<div class="voice" data-voice="${esc(m.attachment_path || "")}" data-local="${esc(m._local || "")}" data-dur="${a.dur || 0}">
    <button type="button" class="v-play" aria-label="${tx("تشغيل")}">${icon("play")}</button>
    <div class="v-wave" aria-hidden="true">${peaks.map((p) => `<i style="height:${Math.round(Math.max(0.12, p) * 100)}%"></i>`).join("")}</div>
    <span class="v-time">${fmtDur(a.dur)}</span></div>`;
}
let voiceAudio = null, voiceEl = null;
async function voiceUrl(el) {
  if (el.dataset.local) return el.dataset.local;
  const path = el.dataset.voice; if (!path) return null;
  const c = chatImgUrls.get(path);
  if (c && c.exp > Date.now()) return c.url;
  const { data } = await sb.storage.from("chat-files").createSignedUrl(path, 3600);
  if (data?.signedUrl) { chatImgUrls.set(path, { url: data.signedUrl, exp: Date.now() + 3500e3 }); return data.signedUrl; }
  return null;
}
function voiceStop() {
  if (voiceAudio) { voiceAudio.pause(); }
  if (voiceEl) { voiceEl.classList.remove("playing"); $(".v-play", voiceEl).innerHTML = icon("play"); }
}
function wireVoicePlayers(box) {
  $$(".voice", box).forEach((el) => {
    // keep the one that is playing across re-renders
    if (voiceEl && voiceAudio && !voiceAudio.paused && el.dataset.voice && el.dataset.voice === voiceEl.dataset.voice) { voiceEl = el; el.classList.add("playing"); $(".v-play", el).innerHTML = icon("pause"); }
    const play = $(".v-play", el);
    play.onclick = async (e) => {
      e.stopPropagation();
      if (voiceEl === el && voiceAudio && !voiceAudio.paused) return voiceStop();
      voiceStop();
      const url = await voiceUrl(el); if (!url) return toast(tx("مقدرتش أشغّل الرسالة"), true);
      if (!voiceAudio) voiceAudio = new Audio();
      if (voiceAudio._src !== url) { voiceAudio.src = url; voiceAudio._src = url; }
      voiceEl = el;
      const dur = Number(el.dataset.dur) || 0;
      voiceAudio.ontimeupdate = () => {
        if (!voiceEl) return;
        const d = isFinite(voiceAudio.duration) && voiceAudio.duration > 0 ? voiceAudio.duration : dur || 1;
        const pr = Math.min(1, voiceAudio.currentTime / d), bars = $$(".v-wave i", voiceEl), k = Math.round(pr * bars.length);
        bars.forEach((b, i) => b.classList.toggle("on", i < k));
        $(".v-time", voiceEl).textContent = fmtDur(voiceAudio.currentTime);
      };
      voiceAudio.onended = () => { const v = voiceEl; voiceStop(); if (v) { $$(".v-wave i", v).forEach((b) => b.classList.remove("on")); $(".v-time", v).textContent = fmtDur(Number(v.dataset.dur)); } voiceAudio.currentTime = 0; };
      el.classList.add("playing"); play.innerHTML = icon("pause");
      try { await voiceAudio.play(); } catch { voiceStop(); toast(tx("مقدرتش أشغّل الرسالة"), true); }
    };
    // tap on the wave to seek
    $(".v-wave", el).onclick = (e) => {
      if (voiceEl !== el || !voiceAudio || !isFinite(voiceAudio.duration)) return;
      const r = e.currentTarget.getBoundingClientRect();
      const x = document.documentElement.dir === "rtl" ? (r.right - e.clientX) / r.width : (e.clientX - r.left) / r.width;
      voiceAudio.currentTime = Math.max(0, Math.min(1, x)) * voiceAudio.duration;
    };
  });
}

/* ---------- edit a message while it's still unread (DB v25) ---------- */
const groupMsgUnread = (m) => { const g = groupById(m.group_id); return !!g && !(g.allMembers || g.members).some((x) => x.user_id !== m.sender_id && x.last_read_at && x.last_read_at >= m.created_at); };
async function editChatMessage(m, group = false) {
  const v = await promptDialog({ title: tx("تعديل الرسالة"), value: m.body || "", label: tx("التعديل متاح لحد ما الرسالة تتقري"), ok: "حفظ", max: MSG_MAX, optional: hasAtt(m) });
  if (v === null || v.trim() === (m.body || "").trim()) return;
  const { data, error } = await sb.rpc(group ? "edit_group_message" : "edit_message", { p_id: m.id, p_body: v });
  if (error) return toast(/already_read/.test(error.message) ? tx(group ? "حد في المجموعة قرا الرسالة، مينفعش تتعدل" : "الرسالة اتقرت خلاص، مينفعش تتعدل") : friendly(error), true);
  m.body = v.trim(); m.edited_at = data || new Date().toISOString();
  if (group) { fillGroupThread(m.group_id); fillConvs(null, m.group_id); } else { const pid = partnerOf(m); fillThread(pid); fillConvs(pid); }
  toast(tx("اتعدلت الرسالة"));
}

const takeAttach = (key) => { const a = state.chatAttach?.[key]; if (a) delete state.chatAttach[key]; return a || null; };
const attachHtml = () => `<div class="rec-bar" id="rec-bar" hidden>
        <button type="button" class="icon-btn rec-cancel" id="rec-cancel" aria-label="${tx("إلغاء التسجيل")}" title="${tx("إلغاء التسجيل")}">${icon("trash")}</button>
        <span class="rec-dot" aria-hidden="true"></span><span class="rec-time" id="rec-time">0:00</span>
        <canvas class="rec-wave" id="rec-wave" aria-hidden="true"></canvas>
        <button type="button" class="btn primary rec-send" id="rec-send" aria-label="${tx("إرسال الرسالة الصوتية")}">${icon("send")}</button>
      </div>
      <button type="button" class="icon-btn attach-btn mic-btn" id="mic-btn" aria-label="${tx("رسالة صوتية")}" title="${tx("سجّل رسالة صوتية")}">${icon("mic")}</button>
      <input type="file" id="attach-in" accept="image/*" hidden>
      <button type="button" class="icon-btn attach-btn" id="attach-btn" aria-label="${tx("ابعت صورة")}" title="${tx("ابعت صورة (لحد 1.5 ميجا)")}">${icon("image")}</button>`;
async function loadMessages() {
  const { data, error } = await sb.from("messages").select("*").order("created_at", { ascending: false }).limit(3000);
  if (!error) state.msgs = (data || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}
const partnerOf = (m) => (m.sender_id === state.me.id ? m.recipient_id : m.sender_id);
// hidden on my side?
const msgVisible = (m) => !((m.sender_id === state.me.id && m.deleted_for_sender) || (m.recipient_id === state.me.id && m.deleted_for_recipient));
const visibleMsgs = () => state.msgs.filter(msgVisible);
const chatUnread = (pid) => visibleMsgs().filter((m) => m.recipient_id === state.me.id && !m.read_at && !m.deleted_at && (!pid || m.sender_id === pid)).length;

function conversations() {
  const last = new Map();
  for (const m of visibleMsgs()) last.set(partnerOf(m), m);
  return [...last.entries()].map(([pid, m]) => ({ pid, last: m })).sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
}

const fmtClock = (d) => new Date(d).toLocaleTimeString(LOCALE(), { hour: "numeric", minute: "2-digit" });
function fmtDay(d) {
  const x = new Date(d), today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(x); day.setHours(0, 0, 0, 0);
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return tx("النهارده");
  if (diff === 1) return tx("امبارح");
  return x.toLocaleDateString(LOCALE(), { weekday: "long", day: "numeric", month: "long" });
}
function fmtListTime(d) {
  const x = new Date(d), diff = (Date.now() - x) / 86400000;
  if (new Date().toDateString() === x.toDateString()) return fmtClock(d);
  if (diff < 6) return x.toLocaleDateString(LOCALE(), { weekday: "short" });
  return x.toLocaleDateString(LOCALE(), { day: "numeric", month: "short" });
}
// escape, keep line breaks, linkify http(s) URLs
const msgHtml = (s) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`).replace(/\n/g, "<br>");

function renderChat() {
  const { params } = currentRoute();
  const withId = params.get("with"), groupId = params.get("group");
  const partner = withId && profile(withId);
  const grp = groupId && groupById(groupId);
  if ((withId && (!partner || withId === state.me.id)) || (groupId && !grp)) { location.replace("#/chat"); return; }
  const open = partner || grp;
  document.body.classList.toggle("chat-thread", !!open);
  $("#view").innerHTML = `
    <div class="page-head chat-head-page"><div><h1>المحادثات</h1><p>كلّم أي حد في الفريق مباشرة.</p></div></div>
    <div class="chat ${open ? "has-thread" : ""}">
      <aside class="chat-list">
        <div class="chat-list-top">
          <div class="input-icon chat-search">${icon("search", "sm")}<input class="input" type="search" id="chat-q" placeholder="ابحث باسم الموظف أو المجموعة" value="${esc(state.chatQ || "")}"></div>
          <button class="btn sm primary new-group" id="new-group" title="${tx("مجموعة جديدة")}">${icon("users", "sm")}<span>${tx("مجموعة جديدة")}</span></button>
        </div>
        <div class="chat-convs" id="chat-convs"></div>
      </aside>
      <section class="chat-thread-pane" id="chat-pane">${open ? "" : `<div class="chat-empty"><div class="ill">${icon("chat")}</div><b>اختار حد تكلمه</b><span>الرسايل نصية بس، ومحدش يقدر يشوفها غيركم انتم الاتنين.</span></div>`}</section>
    </div>`;
  fillConvs(withId, groupId);
  sizeChat(); requestAnimationFrame(sizeChat);
  $("#chat-q").oninput = (e) => { state.chatQ = e.target.value; fillConvs(withId, groupId); };
  $("#new-group").onclick = () => openGroupModal();
  if (partner) renderThread(partner);
  else if (grp) renderGroupThread(grp);
}

function fillConvs(activeId, activeGroup = currentRoute().params.get("group")) {
  const box = $("#chat-convs"); if (!box) return;
  const q = (state.chatQ || "").trim().toLowerCase();
  const match = (p) => !q || p.full_name.toLowerCase().includes(q) || (p.job_title || "").toLowerCase().includes(q) || (p.username || "").toLowerCase().includes(q);
  const convs = conversations().filter((c) => profile(c.pid) && match(profile(c.pid)));
  const talked = new Set(convs.map((c) => c.pid));
  const others = state.profiles.filter((p) => p.active && p.id !== state.me.id && !talked.has(p.id) && match(p))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const row = (p, last) => {
    const n = chatUnread(p.id);
    const preview = last ? (last.sender_id === state.me.id ? tx("انت: ") : "") + (last.deleted_at ? tx("اتمسحت الرسالة دي") : msgPreviewText(last)) : (p.job_title || "");
    return `<a class="conv ${p.id === activeId ? "on" : ""} ${n ? "unread" : ""}" href="#/chat?with=${p.id}">
      ${avatar(p)}
      <span class="conv-main"><span class="conv-top"><b><bdi>${esc(p.full_name)}</bdi></b>${last ? `<time>${fmtListTime(last.created_at)}</time>` : ""}</span>
        <span class="conv-sub"><span class="conv-prev"><bdi>${esc(preview)}</bdi></span>${n ? `<span class="conv-badge">${n > 99 ? "99+" : n}</span>` : ""}</span></span>
    </a>`;
  };
  const groups = state.groups.filter((g) => !q || g.name.toLowerCase().includes(q)).map((g) => {
    const ms = groupMsgs(g.id); const last = ms[ms.length - 1];
    return { g, last, at: last?.created_at || myMember(g)?.joined_at || g.created_at };
  });
  const grow = ({ g, last }) => {
    const n = groupUnread(g.id);
    const who = last ? (last.sender_id === state.me.id ? tx("انت") : (profile(last.sender_id)?.full_name.split(" ")[0] || "")) : "";
    const preview = !last ? tx("{n} أعضاء", { n: g.members.length }) : last.kind === "system" ? sysText(last) : `${who}: ${last.deleted_at ? tx("اتمسحت الرسالة دي") : msgPreviewText(last)}`;
    return `<a class="conv ${g.id === activeGroup ? "on" : ""} ${n ? "unread" : ""}" href="#/chat?group=${g.id}">
      ${groupAvatar(g)}
      <span class="conv-main"><span class="conv-top"><b><bdi>${esc(g.name)}</bdi></b>${last ? `<time>${fmtListTime(last.created_at)}</time>` : ""}</span>
        <span class="conv-sub"><span class="conv-prev"><bdi>${esc(preview)}</bdi></span>${n ? `<span class="conv-badge">${n > 99 ? "99+" : n}</span>` : ""}</span></span>
    </a>`;
  };
  // DMs and groups in one list, latest activity first
  const merged = [...convs.map((c) => ({ at: c.last.created_at, html: () => row(profile(c.pid), c.last) })), ...groups.map((x) => ({ at: x.at, html: () => grow(x) }))]
    .sort((a, b) => b.at.localeCompare(a.at));
  box.innerHTML =
    (merged.length ? merged.map((x) => x.html()).join("") : "") +
    (others.length ? `<div class="conv-sep">${convs.length ? "باقي الفريق" : "ابدأ محادثة"}</div>` + others.map((p) => row(p, null)).join("") : "") +
    (!merged.length && !others.length ? `<p class="muted" style="padding:16px;text-align:center">مفيش نتايج</p>` : "");
}

function renderThread(p) {
  const pane = $("#chat-pane");
  const draft = (state.chatDrafts ||= {})[p.id] || "";
  pane.innerHTML = `
    <header class="thread-head">
      <a class="icon-btn thread-back" href="#/chat" aria-label="رجوع">${icon("chev")}</a>
      ${avatar(p)}
      <div class="thread-who" data-pid="${p.id}"><b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")}</small></div>
      <button class="icon-btn thread-min" data-min="u:${p.id}" title="${tx("تصغير لفقاعة")}" aria-label="${tx("تصغير لفقاعة")}">${icon("minimize")}</button>
      <button class="icon-btn thread-clear" id="thread-clear" title="مسح المحادثة عندي" aria-label="مسح المحادثة عندي">${icon("trash")}</button>
    </header>
    <div class="thread-msgs" id="thread-msgs" aria-live="polite"></div>
    <div class="attach-preview" id="attach-preview" hidden></div>
    <form class="composer" id="composer">
      ${attachHtml()}
      <textarea class="input" id="msg-in" rows="1" maxlength="${MSG_MAX}" placeholder="اكتب رسالة…" aria-label="اكتب رسالة">${esc(draft)}</textarea>
      <button class="btn primary send-btn" type="submit" aria-label="إرسال" ${draft.trim() ? "" : "disabled"}>${icon("send")}</button>
    </form>`;
  fillThread(p.id, true);
  wireMinimize(pane);
  $("#thread-clear").onclick = async () => {
    if (!visibleMsgs().some((m) => partnerOf(m) === p.id)) return toast(tx("المحادثة فاضية أصلاً"));
    const ok = await confirmDialog({ title: tx("مسح المحادثة مع {name}؟", { name: p.full_name }), body: tx("الرسايل هتتمسح عندك انت بس، و{name} هيفضل شايفها.", { name: p.full_name.split(" ")[0] }), ok: "مسح" });
    if (!ok) return;
    const { error } = await sb.rpc("clear_conversation", { p_partner: p.id });
    if (error) return toast(friendly(error), true);
    const me = state.me.id;
    state.msgs.forEach((m) => { if (partnerOf(m) === p.id) { if (m.sender_id === me) m.deleted_for_sender = true; else m.deleted_for_recipient = true; } });
    fillThread(p.id, true); fillConvs(p.id); renderChatBadges(); toast(tx("اتمسحت المحادثة"));
  };
  const ta = $("#msg-in"), btn = $(".send-btn", pane);
  const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; };
  grow();
  const refresh = () => { btn.disabled = !ta.value.trim() && !state.chatAttach?.[p.id]; };
  ta.oninput = () => { state.chatDrafts[p.id] = ta.value; refresh(); grow(); };
  wireAttach(p.id, pane, refresh);
  wireVoice(pane, (att) => sendMessage(p.id, null, "", att));
  ta.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(hover: none)").matches) { e.preventDefault(); $("#composer").requestSubmit(); }
  };
  $("#composer").onsubmit = (e) => { e.preventDefault(); sendMessage(p.id, ta); };
  if (matchMedia("(hover: hover)").matches) ta.focus();
  markThreadRead(p.id);
}

function fillThread(pid, jump = false) {
  const box = $("#thread-msgs"); if (!box) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  const msgs = visibleMsgs().filter((m) => partnerOf(m) === pid);
  if (!msgs.length) {
    box.innerHTML = `<div class="thread-empty">${avatar(profile(pid), "lg")}<b>${esc(profile(pid)?.full_name || "")}</b><span>ابدأ المحادثة برسالة.</span></div>`;
    return;
  }
  let html = "", lastDay = "", prev = null;
  for (const m of msgs) {
    const day = new Date(m.created_at).toDateString();
    if (day !== lastDay) { html += `<div class="day-sep"><span>${fmtDay(m.created_at)}</span></div>`; lastDay = day; prev = null; }
    const mine = m.sender_id === state.me.id;
    const grouped = prev && prev.sender_id === m.sender_id && (new Date(m.created_at) - new Date(prev.created_at)) < 5 * 60000;
    const status = mine ? (m._pending ? `<span class="tick">${icon("clock", "sm")}</span>` : m._failed ? `<span class="tick bad">${icon("alert", "sm")}</span>` : `<span class="tick ${m.read_at ? "read" : ""}" title="${m.read_at ? tx("اتقرت") : tx("اتبعتت")}">${icon("check", "sm")}${m.read_at ? icon("check", "sm") : ""}</span>`) : "";
    const canAct = !m._pending && !m._failed;
    html += `<div class="msg ${mine ? "mine" : "theirs"} ${grouped ? "grouped" : ""} ${m._failed ? "failed" : ""} ${m.deleted_at ? "deleted" : ""}" data-mid="${m.id}">
      <div class="bubble-row">
        <div class="bubble ${!m.deleted_at && hasImg(m) ? "has-img" : ""} ${!m.deleted_at && hasImg(m) && !(m.body || "").trim() ? "img-only" : ""} ${!m.deleted_at && isVoice(m) ? "has-voice" : ""}">${m.deleted_at ? `<span class="txt gone">${icon("ban", "sm")}${tx(mine ? "انت مسحت الرسالة دي" : "اتمسحت الرسالة دي")}</span>` : `${msgImgHtml(m)}${(m.body || "").trim() ? `<span class="txt" dir="auto">${msgHtml(m.body)}</span>` : ""}`}<span class="meta">${m.edited_at && !m.deleted_at ? `<span class="edited">${tx("معدلة")}</span>` : ""}<time>${fmtClock(m.created_at)}</time>${m.deleted_at ? "" : status}</span></div>
        ${canAct ? `<button class="msg-act" data-act="${m.id}" aria-label="${tx("خيارات الرسالة")}" title="${tx("خيارات الرسالة")}">${icon("dots", "sm")}</button>` : ""}
      </div>
      ${m._failed ? `<button class="retry" data-retry="${m.id}">${tx("مااتبعتتش — اضغط تعيد")}</button>` : ""}
    </div>`;
    prev = m;
  }
    box.innerHTML = html;
  if (jump || nearBottom) box.scrollTop = box.scrollHeight;
  wireMsgImgs(box);
  $$("[data-act]", box).forEach((b) => b.onclick = (e) => { e.stopPropagation(); openMsgActions(b.dataset.act, b); });
  // long-press / right-click on a bubble opens the same menu
  $$(".msg[data-mid] .bubble", box).forEach((bub) => {
    const id = bub.closest(".msg").dataset.mid;
    if (id.startsWith("tmp-")) return;
    bub.addEventListener("contextmenu", (e) => { e.preventDefault(); openMsgActions(id, bub); });
    let t;
    bub.addEventListener("touchstart", () => { t = setTimeout(() => { t = null; navigator.vibrate?.(15); openMsgActions(id, bub); }, 480); }, { passive: true });
    const cancel = () => clearTimeout(t);
    bub.addEventListener("touchend", cancel); bub.addEventListener("touchmove", cancel); bub.addEventListener("touchcancel", cancel);
  });
  $$("[data-retry]", box).forEach((b) => b.onclick = () => {
    const m = state.msgs.find((x) => x.id === b.dataset.retry);
    if (!m) return;
    state.msgs = state.msgs.filter((x) => x !== m);
    sendMessage(m.recipient_id, null, m.body, m._att);
  });
}

// small dropdown next to the message's ⋮ (or the bubble on long-press / right-click)
let msgMenuOpen = null;
function msgMenu(anchor, inner) {
  msgMenuOpen?.close(true);
  const menu = document.createElement("div");
  menu.className = "msg-menu"; menu.setAttribute("role", "menu");
  menu.innerHTML = inner;
  document.body.append(menu);
  const r = (anchor || document.body).getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight, pad = 8;
  // open towards the middle of the screen, below the button (above it if there's no room)
  let left = r.left + r.width / 2 < innerWidth / 2 ? r.left : r.right - mw;
  let top = r.bottom + 6, up = false;
  if (top + mh > innerHeight - pad && r.top - mh - 6 > pad) { top = r.top - mh - 6; up = true; }
  left = Math.max(pad, Math.min(left, innerWidth - mw - pad)); top = Math.max(pad, Math.min(top, innerHeight - mh - pad));
  menu.style.left = left + "px"; menu.style.top = top + "px";
  menu.style.transformOrigin = `${left + mw / 2 < r.left + r.width / 2 ? "right" : "left"} ${up ? "bottom" : "top"}`;
  anchor?.classList?.add("menu-on");
  const onDown = (e) => { if (!menu.contains(e.target) && e.target !== anchor && !anchor?.contains?.(e.target)) close(); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  const onScroll = (e) => { if (!menu.contains(e.target)) close(); };
  function close(instant = false) {
    if (msgMenuOpen !== menu) return;
    msgMenuOpen = null;
    anchor?.classList?.remove("menu-on");
    removeEventListener("pointerdown", onDown, true); removeEventListener("keydown", onKey, true);
    removeEventListener("scroll", onScroll, true); removeEventListener("resize", close); removeEventListener("hashchange", close);
    if (instant || reduceMotion) menu.remove(); else { menu.classList.add("closing"); setTimeout(() => menu.remove(), 140); }
  }
  setTimeout(() => {
    addEventListener("pointerdown", onDown, true); addEventListener("keydown", onKey, true);
    addEventListener("scroll", onScroll, true); addEventListener("resize", close); addEventListener("hashchange", close);
  });
  menu.close = close;
  msgMenuOpen = menu;
  $("button, a", menu)?.focus({ preventScroll: true });
  return menu;
}

function openMsgActions(id, anchor) {
  const m = state.msgs.find((x) => x.id === id);
  if (!m || $("#modal-root .overlay")) return;
  const mine = m.sender_id === state.me.id;
  const ov = msgMenu(anchor, `
    <div class="sheet-list">
      ${mine && !m.deleted_at && !m.read_at && !isVoice(m) ? `<button class="sheet-item" data-do="edit"><span class="si-ic">${icon("edit")}</span><span>${tx("تعديل")}</span></button>` : ""}
      ${!m.deleted_at && (m.body || "").trim() ? `<button class="sheet-item" data-do="copy"><span class="si-ic">${icon("copy")}</span><span>نسخ النص</span></button>` : ""}
      <button class="sheet-item danger" data-do="me"><span class="si-ic">${icon("trash")}</span><span>مسح عندي</span></button>
      ${mine && !m.deleted_at ? `<button class="sheet-item danger" data-do="all"><span class="si-ic">${icon("ban")}</span><span>مسح عند الكل</span></button>` : ""}
    </div>`);
  const copy = $('[data-do="copy"]', ov);
  if (copy) copy.onclick = async () => { ov.close(); try { await navigator.clipboard.writeText(m.body); toast(tx("اتنسخ")); } catch { toast(tx("مقدرتش أنسخ"), true); } };
  $('[data-do="me"]', ov).onclick = () => { ov.close(); deleteMessages(m, false); };
  const ed = $('[data-do="edit"]', ov); if (ed) ed.onclick = () => { ov.close(); editChatMessage(m); };
  const all = $('[data-do="all"]', ov);
  if (all) all.onclick = async () => {
    ov.close();
    const ok = await confirmDialog({ title: tx("مسح الرسالة عند الكل؟"), body: tx("الرسالة هتتمسح عندك وعند {name}، وهيظهر مكانها إنها اتمسحت.", { name: profile(m.recipient_id)?.full_name || "" }), ok: "مسح عند الكل" });
    if (ok) deleteMessages(m, true);
  };
}

async function deleteMessages(m, forEveryone) {
  const { data, error } = await sb.rpc("delete_messages", { p_ids: [m.id], p_for_everyone: forEveryone });
  if (error) return toast(friendly(error), true);
  if (!data) return toast(tx("مقدرتش أمسح الرسالة"), true);
  if (forEveryone) { m.body = ""; m.deleted_at = new Date().toISOString(); m.attachment_path = null; m.attachment_meta = null; }
  else if (m.sender_id === state.me.id) m.deleted_for_sender = true; else m.deleted_for_recipient = true;
  const pid = partnerOf(m);
  fillThread(pid); fillConvs(pid); renderChatBadges();
  toast(tx(forEveryone ? "اتمسحت عند الكل" : "اتمسحت عندك"));
}

async function sendMessage(pid, ta, bodyOverride, attOverride) {
  const body = (bodyOverride ?? ta.value).trim();
  const att = attOverride ?? (ta ? takeAttach(pid) : null);
  if (!body && !att) return;
  if (body.length > MSG_MAX) return toast(tx("الرسالة طويلة أوي"), true);
  const temp = { id: "tmp-" + Math.random().toString(36).slice(2), sender_id: state.me.id, recipient_id: pid, body, created_at: new Date().toISOString(), read_at: null, _pending: true,
    _local: att?.url || null, _meta: imgMeta(att), _att: att };
  state.msgs.push(temp);
  if (ta) { ta.value = ""; state.chatDrafts[pid] = ""; ta.style.height = "auto"; ta.focus(); $(".send-btn")?.setAttribute("disabled", ""); const ap = $("#attach-preview"); if (ap) { ap.hidden = true; ap.innerHTML = ""; } }
  fillThread(pid, true); fillConvs(pid);
  let data = null, error = null;
  try {
    const path = att ? await uploadChatImage(att) : null;
    if (path) chatImgUrls.set(path, { url: att.url, exp: Date.now() + 3500e3 });
    ({ data, error } = await sb.from("messages").insert({ sender_id: state.me.id, recipient_id: pid, body, attachment_path: path, attachment_meta: imgMeta(att) }).select().single());
  } catch (e) { error = e; }
  if (error || !data) { temp._pending = false; temp._failed = true; toast(friendly(error || new Error("send failed")), true); }
  else {
    const i = state.msgs.indexOf(temp);
    if (state.msgs.some((m) => m.id === data.id)) state.msgs.splice(i, 1); // realtime got there first
    else state.msgs[i] = data;
  }
  if (currentRoute().page === "chat" || miniOpenWith() === pid) { fillThread(pid); fillConvs(currentRoute().params.get("with")); }
}

let readBusy = false;
async function markThreadRead(pid) {
  if (readBusy || document.hidden) return;
  const ids = state.msgs.filter((m) => m.sender_id === pid && m.recipient_id === state.me.id && !m.read_at).map((m) => m.id);
  if (!ids.length) return;
  readBusy = true;
  const now = new Date().toISOString();
  state.msgs.forEach((m) => { if (ids.includes(m.id)) m.read_at = now; });
  renderChatBadges(); fillConvs(pid);
  await sb.from("messages").update({ read_at: now }).in("id", ids);
  readBusy = false;
}

function renderChatBadges() {
  const n = chatUnread() + groupsUnread();
  $$("[data-chat-badge]").forEach((el) => { el.textContent = n > 99 ? "99+" : n; el.hidden = !n; });
}

function onMessageRealtime(evt, m) {
  if (!m || !state.me) return;
  const i = state.msgs.findIndex((x) => x.id === m.id);
  if (evt === "INSERT") {
    if (i >= 0) return;
    if (m.sender_id === state.me.id) {
      // our own message from another device (or a race with our own insert)
      const pending = state.msgs.find((x) => x._pending && x.body === m.body && x.recipient_id === m.recipient_id);
      if (pending) return; // sendMessage will reconcile
    }
    state.msgs.push(m);
  } else if (evt === "UPDATE") {
    if (i >= 0) state.msgs[i] = { ...state.msgs[i], ...m };
  }
  const r = currentRoute();
  const openWith = r.page === "chat" ? r.params.get("with") : miniOpenWith();
  const pid = partnerOf(m);
  if (openWith === pid) { fillThread(pid); if (evt === "INSERT" && m.recipient_id === state.me.id) markThreadRead(pid); }
  if (r.page === "chat") fillConvs(openWith);
  renderChatBadges();
  if (evt === "INSERT" && m.recipient_id === state.me.id && openWith !== pid) {
    chatHeadPush("u", m.sender_id, msgPreviewText(m));
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !state.me) return;
  const r = currentRoute();
  if (r.page === "chat" && r.params.get("with")) markThreadRead(r.params.get("with"));
  if (r.page === "chat" && r.params.get("group")) markGroupRead(r.params.get("group"));
});

/* =====================================================================
   Attendance (stand-up) + points
   ===================================================================== */
const PTS = { present: 0, absent: -3, every3: -10 };
const cairoToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
const cairoDay = (ts) => new Date(ts).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
const dayName = (i, style = "long") => new Date(2026, 0, 4 + i).toLocaleDateString(LOCALE(), { weekday: style });
const fmtDayLong = (d) => new Date(d + "T12:00:00").toLocaleDateString(LOCALE(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtDayShort = (d) => new Date(d + "T12:00:00").toLocaleDateString(LOCALE(), { weekday: "short", day: "numeric", month: "short" });
const isTaker = () => !!state.me && (state.me.is_admin || state.att.takers.has(state.me.id) || ledTeams().length > 0);
// teams I can take attendance for (DB v36): admins and all-team takers → every team (+ people with no team)
const NO_TEAM = "none";
function takeTeams() {
  if (!state.teamsReady || !state.teams.length) return [];
  const me = state.me.id, scope = state.att.takerTeams?.get(me);
  const all = [...state.teams.map((t) => t.id), NO_TEAM];
  if (state.me.is_admin || (scope && scope.has(null))) return all;
  return [...new Set([...ledTeams().map((t) => t.id), ...(scope ? [...scope] : [])])];
}
const teamKey = (id) => (id === NO_TEAM ? null : id);
const attTeamName = (id) => id === NO_TEAM || !id ? tx("من غير تيم") : teamById(id)?.name || "";
const teamDays = (id) => (id && id !== NO_TEAM && teamById(id)?.standup_days) || state.att.days;
const signed = (n) => (n > 0 ? "+" : "") + n;
const signedH = (n) => `<bdi dir="ltr">${signed(n)}</bdi>`;
// points cycle: 16th of a month -> 15th of the next; everyone starts each cycle at 100
const PTS_BASE = 100;
const pad2 = (n) => String(n).padStart(2, "0");
function cycleStartOf(d) { let [y, m, dd] = d.split("-").map(Number); if (dd < 16) { m--; if (!m) { m = 12; y--; } } return `${y}-${pad2(m)}-16`; }
function cycleEndOf(st) { let [y, m] = st.split("-").map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${pad2(m)}-15`; }
const inCycle = (d, st) => d >= st && d <= cycleEndOf(st);
const curCycle = () => cycleStartOf(cairoToday());
const awardDay = (a) => new Date(a.created_at).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
const fmtDM = (d) => new Date(d + "T12:00:00").toLocaleDateString(LOCALE(), { day: "numeric", month: "long" });
const cycleLabel = (st) => tx("من {a} لـ {b}", { a: fmtDM(st), b: fmtDM(cycleEndOf(st)) });
const ptsTone = (t) => (t > PTS_BASE ? "pos" : t < PTS_BASE ? "neg" : "");
function cycleList() {
  const A = state.att, cur = curCycle();
  let first = cur;
  for (const ss of A.sessions) { const c = cycleStartOf(ss.day); if (c < first) first = c; }
  for (const a of A.awards) { const c = cycleStartOf(awardDay(a)); if (c < first) first = c; }
  const out = [];
  for (let c = cur; c >= first && out.length < 60; ) { out.push(c); let [y, m] = c.split("-").map(Number); m--; if (!m) { m = 12; y--; } c = `${y}-${pad2(m)}-16`; }
  return out;
}
async function loadCyclePoints(st) {
  const { data, error } = await sb.rpc("points_summary", { p_start: st });
  if (error) throw error;
  state.att.cyclePoints = new Map((data || []).map((r) => [r.user_id, r]));
  state.att.cyclePointsFor = st;
}
function cyclePicker() {
  const A = state.att, list = cycleList();
  return `<div class="cycle-pick"><span>${icon("calendar", "sm")}الدورة</span><select class="input" id="cycle-sel">${list.map((c, i) => `<option value="${c}" ${c === A.cycle ? "selected" : ""}>${cycleLabel(c)}${i === 0 ? " · " + tx("الحالية") : ""}</option>`).join("")}</select></div>`;
}
function wireCyclePicker(rerender) {
  const sel = $("#cycle-sel"); if (!sel) return;
  sel.onchange = async () => {
    state.att.cycle = sel.value;
    try { if (sel.value !== curCycle()) await loadCyclePoints(sel.value); } catch (e) { return toast(friendly(e), true); }
    rerender();
  };
}
const pointsFor = () => (state.att.cycle && state.att.cycle !== curCycle() && state.att.cyclePointsFor === state.att.cycle ? state.att.cyclePoints : state.att.points);

async function loadAttMeta() {
  const [tk, st, pts] = await Promise.all([
    sb.from("attendance_takers").select("*"),
    sb.from("standup_settings").select("weekdays").eq("id", 1).single(),
    sb.rpc("points_summary"),
  ]);
  if (!tk.error) {
    state.att.takers = new Set((tk.data || []).map((r) => r.user_id));
    state.att.takerTeams = new Map();
    (tk.data || []).forEach((r) => { if (!state.att.takerTeams.has(r.user_id)) state.att.takerTeams.set(r.user_id, new Set()); state.att.takerTeams.get(r.user_id).add(r.team_id ?? null); });
  }
  if (!st.error && st.data) state.att.days = st.data.weekdays || [];
  if (!pts.error) state.att.points = new Map((pts.data || []).map((r) => [r.user_id, r]));
  if (state.att.cycle && state.att.cycle !== curCycle()) { try { await loadCyclePoints(state.att.cycle); } catch (e) { console.error(e); } }
}
async function loadAttData() {
  const [ss, at, aw] = await Promise.all([
    sb.from("attendance_sessions").select("*").order("day", { ascending: false }).limit(1000),
    sb.from("attendance").select("*").order("day", { ascending: false }).limit(20000),
    sb.from("points_awards").select("*").order("created_at", { ascending: false }).limit(2000),
  ]);
  for (const r of [ss, at, aw]) if (r.error) throw r.error;
  state.att.sessions = ss.data || [];
  state.att.rows = at.data || [];
  state.att.awards = aw.data || [];
  state.att.loaded = true;
}
const myPoints = (id = state.me.id, map = state.att.points) => map.get(id) || { total: PTS_BASE, present: 0, absent: 0, penalty: 0, thanks: 0 };

function pointsBoardHtml(limit = 0, map = state.att.points, team = undefined) {
  // ranking per team (DB v36): my team by default
  if (team === undefined) team = state.teamsReady && myTeam() ? myTeam().id : "";
  const people = state.profiles.filter((p) => p.active && (!team || (team === NO_TEAM ? !p.team_id : p.team_id === team))).map((p) => ({ p, s: myPoints(p.id, map) }))
    .sort((a, b) => b.s.total - a.s.total || a.p.full_name.localeCompare(b.p.full_name, "ar"));
  const list = limit ? people.slice(0, limit) : people;
  let rank = 0, prev = null;
  return `<div class="pts-board">${list.map((x, i) => {
    if (x.s.total !== prev) { rank = i + 1; prev = x.s.total; }
    return `<div class="pts-row ${x.p.id === state.me.id ? "me" : ""}">
      <span class="pts-rank r${Math.min(rank, 4)}">${rank}</span>
      <div class="person">${avatar(x.p, "sm")}<div><b>${esc(x.p.full_name)}</b><small>${esc(x.p.job_title || "")}</small></div></div>
      <b class="pts-val ${ptsTone(x.s.total)}">${x.s.total}</b>
    </div>`;
  }).join("")}</div>`;
}

function homePointsCard() {
  const s = myPoints();
  return `
    <section class="mini-card pts-card">
      <h3>${icon("trophy", "sm")}نقاطي</h3>
      <p class="pts-cycle">${cycleLabel(curCycle())}</p>
      <div class="pts-big ${ptsTone(s.total)}"><b>${s.total}</b><span>${tx("من {n} نقطة", { n: PTS_BASE })}</span></div>
      <div class="pts-break">
        <span class="ok">${icon("check", "sm")}${tx("حضور {n}", { n: s.present })}</span>
        <span class="bad">${icon("close", "sm")}${tx("غياب {n}", { n: s.absent })}</span>
        ${s.thanks ? `<span class="thx">${icon("trophy", "sm")}${tx("شكر {n}", { n: signedH(s.thanks) })}</span>` : ""}
      </div>
      <a class="see-all" href="#/attendance">تفاصيل نقاطي</a>
    </section>
    <section class="mini-card">
      <h3>${icon("team", "sm")}${myTeam() ? tx("ترتيب النقاط في {t}", { t: esc(myTeam().name) }) : tx("ترتيب النقاط")}</h3>
      ${pointsBoardHtml(8)}
      <a class="see-all" href="#/attendance">الترتيب كامل</a>
    </section>`;
}

/* ---------- page ---------- */
async function renderAttendance() {
  const view = $("#view");
  if (!state.att.loaded) {
    view.innerHTML = `<div class="page-head"><div><h1>الحضور والنقاط</h1></div></div><div class="lb-skel">${"<i></i>".repeat(5)}</div>`;
    try { await Promise.all([loadAttData(), loadAttMeta()]); }
    catch (e) { view.innerHTML = `<div class="empty"><b>${esc(friendly(e))}</b></div>`; return; }
    if (currentRoute().page !== "attendance") return;
  }
  const A = state.att, me = state.me, s = myPoints();
  const taker = isTaker();
  const tabs = [["me", "نقاطي"], ["board", "الترتيب"], ["log", "سجل الغياب"]];
  if (taker) tabs.unshift(["take", "تسجيل الغياب"]);
  if (me.is_admin) tabs.push(["admin", "الإعدادات والشكر"]);
  if (!tabs.some(([k]) => k === A.tab)) A.tab = taker ? "take" : "me";
  if (!A.cycle) A.cycle = curCycle();

  view.innerHTML = `
    <div class="page-head hero">
      <div><h1>الحضور والنقاط</h1>
        <p>${tx("الدورة الحالية {range}", { range: cycleLabel(curCycle()) })} · ${tx("الاستاند أب: {days}", { days: (myTeam()?.standup_days || A.days).length ? (myTeam()?.standup_days || A.days).slice().sort().map((d) => dayName(d)).join(LANG === "en" ? ", " : "، ") : tx("مفيش أيام متحددة") })}</p></div>
      <div class="att-head-actions">
        ${canExportAtt() ? `<button class="btn ghost" id="att-export">${icon("download")}${tx("تصدير PDF")}</button>` : ""}
        <div class="pts-head-me ${ptsTone(s.total)}">${icon("trophy", "sm")}<span>${tx("رصيدك")}</span><b>${s.total}</b></div>
      </div>
      <div class="rules">
        <span class="rule base"><b>${PTS_BASE}</b>رصيد البداية كل دورة (من يوم 16 لـ يوم 15)</span>
        <span class="rule bad"><b>${PTS.absent}</b>غياب</span>
        <span class="rule bad"><b>${PTS.every3}</b>إضافية مع كل 3 غيابات في نفس الدورة</span>
        <span class="rule thx"><b>+</b>نقاط شكر من الإدارة</span>
      </div>
    </div>
    <div class="tabs" role="tablist"><span class="pill-bg"></span>${tabs.map(([k, l]) => `<button class="tab ${A.tab === k ? "on" : ""}" data-atab="${k}" role="tab" aria-selected="${A.tab === k}">${l}</button>`).join("")}</div>
    <div id="att-body"></div>`;
  $$("[data-atab]").forEach((b) => b.onclick = () => { A.tab = b.dataset.atab; state.animate = false; renderAttendance(); });
  const ax = $("#att-export"); if (ax) ax.onclick = openAttExport;
  placeTabPill(view);
  ({ take: attTake, me: attMine, board: attBoard, log: attLog, admin: attAdmin })[A.tab]();
}

function attMine() {
  const A = state.att, me = state.me.id, cyc = A.cycle || curCycle();
  const s = myPoints(me, pointsFor());
  const rows = A.rows.filter((r) => r.user_id === me && inCycle(r.day, cyc));
  let absN = 0;
  const events = [];
  rows.slice().sort((a, b) => a.day.localeCompare(b.day)).forEach((r) => {
    if (r.status === "absent") {
      absN++;
      events.push({ when: r.day, pts: PTS.absent, label: tx("غياب عن الاستاند أب"), kind: "bad" });
      if (absN % 3 === 0) events.push({ when: r.day, pts: PTS.every3, label: tx("خصم تكرار الغياب ({n} غيابات في الدورة)", { n: absN }), kind: "bad" });
    }
  });
  A.awards.filter((a) => a.user_id === me && inCycle(awardDay(a), cyc)).forEach((a) => events.push({ when: awardDay(a), pts: a.points, label: tx("نقاط شكر") + (a.reason ? ` — ${a.reason}` : ""), kind: "thx", by: a.given_by }));
  events.sort((a, b) => b.when.localeCompare(a.when));
  const isCur = cyc === curCycle();
  $("#att-body").innerHTML = `
    ${cyclePicker()}
    <div class="stats">
      <div class="stat ${s.total < PTS_BASE ? "t-bad" : "t-ok"}"><div class="ico">${icon("trophy")}</div><b>${s.total}</b><span>${isCur ? tx("رصيدك في الدورة دي") : tx("رصيدك في آخر الدورة")}</span></div>
      <div class="stat t-ok"><div class="ico">${icon("check")}</div><b>${s.present}</b><span>مرات الحضور</span></div>
      <div class="stat t-bad"><div class="ico">${icon("close")}</div><b>${s.absent}</b><span>مرات الغياب</span></div>
      <div class="stat t-warn"><div class="ico">${icon("alert")}</div><b>${s.penalty ? "−" + s.penalty : 0}</b><span>${isCur && s.absent % 3 === 2 ? tx("خصم التكرار — الغياب الجاي عليه −10") : tx("خصم تكرار الغياب")}</span></div>
    </div>
    <section class="card-box">
      <h3>${icon("history", "sm")}سجل نقاطي</h3>
      <div class="pts-log">
        ${events.map((e) => `
        <div class="pl-row k-${e.kind}">
          <span class="pl-dot">${icon(e.kind === "ok" ? "check" : e.kind === "thx" ? "trophy" : "close", "sm")}</span>
          <div class="pl-main"><b dir="auto">${esc(e.label)}</b><small>${fmtDayLong(e.when)}${e.by && profile(e.by) ? " · " + tx("من {name}", { name: esc(profile(e.by).full_name) }) : ""}</small></div>
          <b class="pl-pts">${signedH(e.pts)}</b>
        </div>`).join("")}
        <div class="pl-row k-base">
          <span class="pl-dot">${icon("flag", "sm")}</span>
          <div class="pl-main"><b>${tx("رصيد بداية الدورة")}</b><small>${fmtDayLong(cyc)}</small></div>
          <b class="pl-pts">${PTS_BASE}</b>
        </div>
      </div>
    </section>`;
  wireCyclePicker(attMine);
}

function attBoard() {
  const A = state.att, teamsOn = state.teamsReady && state.teams.length;
  if (A.boardTeam === undefined) A.boardTeam = myTeam()?.id || "";
  $("#att-body").innerHTML = `<div class="att-filters">${cyclePicker()}${teamsOn ? `<div class="cycle-pick"><span>${icon("team", "sm")}${tx("التيم")}</span><select class="input" id="board-team"><option value="">${tx("كل التيمات")}</option>${state.teams.map((t) => `<option value="${t.id}" ${A.boardTeam === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}<option value="${NO_TEAM}" ${A.boardTeam === NO_TEAM ? "selected" : ""}>${tx("من غير تيم")}</option></select></div>` : ""}</div>
    <section class="card-box">${pointsBoardHtml(0, pointsFor(), teamsOn ? A.boardTeam : "")}</section>`;
  const bt = $("#board-team"); if (bt) bt.onchange = () => { A.boardTeam = bt.value; attBoard(); };
  wireCyclePicker(attBoard);
}

function attLog() {
  const A = state.att;
  const byDay = new Map();
  A.rows.forEach((r) => { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); });
  const teamsOn = state.teamsReady && state.teams.length;
  const inSess = (ss, r) => !teamsOn || !("team_id" in ss) || (profile(r.user_id)?.team_id ?? null) === (ss.team_id ?? null);
  $("#att-body").innerHTML = A.sessions.length ? `<div class="att-log">${A.sessions.map((ss) => {
    const rows = (byDay.get(ss.day) || []).filter((r) => inSess(ss, r));
    const abs = rows.filter((r) => r.status === "absent").map((r) => profile(r.user_id)).filter(Boolean);
    const pres = rows.filter((r) => r.status === "present").length;
    return `<div class="al-row">
      <div class="al-date"><b>${fmtDayShort(ss.day)}</b>${teamsOn ? teamChip(teamById(ss.team_id)) || `<small>${tx("من غير تيم")}</small>` : ""}<small>${tx("سجّله {name}", { name: esc(profile(ss.updated_by || ss.taken_by)?.full_name || "—") })}</small></div>
      <div class="al-counts"><span class="ok">${tx("{n} حاضر", { n: pres })}</span><span class="bad">${tx("{n} غايب", { n: abs.length })}</span></div>
      <div class="al-abs">${abs.length ? abs.map((p) => `<span class="al-chip">${avatar(p, "xs")}${esc(p.full_name)}</span>`).join("") : `<span class="meta">${tx("الكل حضر")} 🎉</span>`}</div>
      ${isTaker() && (!teamsOn || takeTeams().includes(ss.team_id || NO_TEAM)) ? `<button class="btn sm ghost" data-edit-day="${ss.day}" data-edit-team="${ss.team_id || NO_TEAM}">${icon("edit", "sm")}تعديل</button>` : ""}
    </div>`;
  }).join("")}</div>` : `<div class="empty"><div class="ill">${icon("calendar")}</div><b>لسه مفيش غياب متسجل</b>${isTaker() ? "ابدأ من تبويب «تسجيل الغياب»." : "مسؤول الغياب هو اللي بيسجله بعد كل استاند أب."}</div>`;
  $$("[data-edit-day]").forEach((b) => b.onclick = () => { state.att.day = b.dataset.editDay; if (b.dataset.editTeam) state.att.team = b.dataset.editTeam; state.att.draftDay = null; state.att.tab = "take"; renderAttendance(); });
}

function attTake() {
  const A = state.att;
  const today = cairoToday();
  // attendance per team (DB v36)
  const tteams = takeTeams(), teamsOn = tteams.length > 0;
  if (teamsOn && !tteams.includes(A.team)) A.team = tteams.includes(myTeam()?.id) ? myTeam().id : tteams[0];
  const days = teamsOn ? teamDays(A.team) : A.days;
  if (!A.day) {
    // default: today if it's a standup day, otherwise the most recent standup day
    let d = new Date(today + "T12:00:00");
    for (let i = 0; i < 7 && days.length && !days.includes(d.getDay()); i++) d.setDate(d.getDate() - 1);
    A.day = d.toLocaleDateString("en-CA");
  }
  const day = A.day;
  const tk = teamsOn ? teamKey(A.team) : undefined;
  const session = A.sessions.find((x) => x.day === day && (!teamsOn || (x.team_id ?? null) === tk));
  const inTeam = (p) => !teamsOn || (p.team_id ?? null) === tk;
  const existing = new Map(A.rows.filter((r) => r.day === day && inTeam(profile(r.user_id) || {})).map((r) => [r.user_id, r.status]));
  const people = state.profiles.filter((p) => inTeam(p) && (p.active || existing.has(p.id))).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const dkey = day + "|" + (A.team || "");
  if (A.draftDay !== dkey) { A.draft = new Map(people.map((p) => [p.id, existing.get(p.id) || "present"])); A.draftDay = dkey; }
  const wd = new Date(day + "T12:00:00").getDay();
  const absentN = [...A.draft.values()].filter((v) => v === "absent").length;
  $("#att-body").innerHTML = `
    <section class="card-box take-box">
      <div class="take-top">
        ${teamsOn ? `<label class="field" style="margin:0"><span>${tx("التيم")}</span><select class="input" id="att-team">${tteams.map((id) => `<option value="${id}" ${id === A.team ? "selected" : ""}>${esc(attTeamName(id))}</option>`).join("")}</select></label>` : ""}
        <label class="field" style="margin:0"><span>يوم الاستاند أب</span><input class="input" type="date" id="att-day" value="${day}" max="${today}"></label>
        <div class="take-info">
          <b>${fmtDayLong(day)}</b>
          ${session ? `<span class="pill s-review">${tx("متسجل قبل كده — بتعدّل")}</span>` : `<span class="pill s-todo">${tx("تسجيل جديد")}</span>`}
          ${days.length && !days.includes(wd) ? `<span class="pill s-blocked">${tx("اليوم ده مش من أيام الاستاند أب")}</span>` : ""}
        </div>
      </div>
      <div class="take-tools">
        <span class="meta">${tx("دوس على الشخص عشان تغيّره لغايب. الكل حاضر في الأول.")}</span>
        <span class="take-count"><span class="ok">${tx("{n} حاضر", { n: people.length - absentN })}</span><span class="bad">${tx("{n} غايب", { n: absentN })}</span></span>
      </div>
      <div class="take-grid">${people.map((p) => {
        const st = A.draft.get(p.id) || "present";
        return `<button type="button" class="take-p ${st}" data-tp="${p.id}" aria-pressed="${st === "absent"}">
          ${avatar(p)}<span class="tp-name"><b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")}</small></span>
          <span class="tp-st">${icon(st === "absent" ? "close" : "check", "sm")}${st === "absent" ? tx("غايب") : tx("حاضر")}</span>
        </button>`;
      }).join("")}</div>
      <div class="modal-foot">
        ${session ? `<button class="btn danger ghost" id="att-del">${icon("trash", "sm")}مسح تسجيل اليوم ده</button><span class="spacer"></span>` : ""}
        <button class="btn primary" id="att-save">${icon("check")}${session ? "حفظ التعديل" : "حفظ الغياب"}</button>
      </div>
    </section>`;
  $("#att-day").onchange = (e) => { if (!e.target.value) return; A.day = e.target.value; attTake(); };
  const atm = $("#att-team"); if (atm) atm.onchange = () => { A.team = atm.value; A.day = null; attTake(); };
  $$("[data-tp]").forEach((b) => b.onclick = () => {
    const id = b.dataset.tp;
    A.draft.set(id, A.draft.get(id) === "absent" ? "present" : "absent");
    const y = window.scrollY; attTake(); window.scrollTo({ top: y });
  });
  $("#att-save").onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    const rows = [...A.draft.entries()].map(([user_id, status]) => ({ user_id, status }));
    const { error } = teamsOn ? await sb.rpc("save_team_attendance", { p_day: day, p_team: tk, p_rows: rows }) : await sb.rpc("save_attendance", { p_day: day, p_rows: rows });
    if (error) { btn.disabled = false; return toast(friendly(error), true); }
    await Promise.all([loadAttData(), loadAttMeta()]);
    A.draftDay = null;
    toast(tx("اتسجل غياب {day}", { day: fmtDayShort(day) }));
    attTake(); renderNavPts();
  };
  const del = $("#att-del");
  if (del) del.onclick = async () => {
    const ok = await confirmDialog({ title: tx("مسح تسجيل {day}؟", { day: fmtDayShort(day) }), body: tx("الحضور والغياب بتوع اليوم ده هيتمسحوا والنقاط هتتحسب من غيرهم."), ok: "مسح" });
    if (!ok) return;
    if (teamsOn) { const { error } = await sb.rpc("clear_team_attendance", { p_day: day, p_team: tk }); if (error) return toast(friendly(error), true); }
    else { const { data, error } = await sb.from("attendance_sessions").delete().eq("day", day).select("day");
      if (error || !data?.length) return toast(error ? friendly(error) : tx("مقدرتش أمسح"), true); }
    await Promise.all([loadAttData(), loadAttMeta()]);
    A.draftDay = null; toast(tx("اتمسح")); attTake();
  };
}

function attAdmin() {
  const A = state.att;
  const takers = state.profiles.filter((p) => A.takers.has(p.id));
  const candidates = state.profiles.filter((p) => p.active && !p.is_admin && !A.takers.has(p.id)).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const active = state.profiles.filter((p) => p.active).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  $("#att-body").innerHTML = `
    <div class="att-admin">
      <section class="card-box">
        <h3>${icon("calendar", "sm")}أيام الاستاند أب</h3>
        <div class="day-chips">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<label class="day-chip"><input type="checkbox" value="${d}" ${A.days.includes(d) ? "checked" : ""}><span>${dayName(d)}</span></label>`).join("")}</div>
        <button class="btn sm primary" id="days-save" style="margin-top:12px">حفظ الأيام</button>
      </section>
      <section class="card-box">
        <h3>${icon("users", "sm")}مسؤولين الغياب</h3>
        <p class="meta" style="margin-top:0">الأدمن يقدر يسجل الغياب دايمًا. ضيف هنا أي حد تاني يسجله ويعدّله بأثر رجعي.</p>
        ${state.teamsReady && state.teams.length ? `<p class="meta">${tx("مدير كل تيم بيسجل غياب تيمه لوحده. أيام الاستاند أب لكل تيم بتتحدد من صفحة التيمات، والأيام هنا للناس اللي من غير تيم.")}</p>` : ""}
        <div class="taker-list">${takers.length ? takers.map((p) => `<div class="taker">${avatar(p, "sm")}<span><b>${esc(p.full_name)}</b><small>${state.teamsReady && state.teams.length ? [...(A.takerTeams?.get(p.id) || [])].map((t) => t ? esc(teamById(t)?.name || "") : tx("كل التيمات")).join("، ") : esc(p.job_title || "")}</small></span><button class="icon-btn" data-rm-taker="${p.id}" aria-label="شيل" title="شيل">${icon("close", "sm")}</button></div>`).join("") : `<p class="meta">مفيش مسؤولين غيرك لسه.</p>`}</div>
        <div class="taker-add"><select class="input" id="taker-sel"><option value="">اختار موظف…</option>${candidates.map((p) => `<option value="${p.id}">${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}</select>${state.teamsReady && state.teams.length ? `<select class="input" id="taker-team"><option value="">${tx("كل التيمات")}</option>${state.teams.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select>` : ""}<button class="btn primary" id="taker-add">${icon("plus", "sm")}إضافة</button></div>
      </section>
      <section class="card-box span2">
        <h3>${icon("trophy", "sm")}نقاط شكر</h3>
        <form class="thx-form" id="thx-form">
          <select class="input" name="user" required><option value="">الموظف…</option>${active.map((p) => `<option value="${p.id}">${esc(p.full_name)}</option>`).join("")}</select>
          <input class="input" name="points" type="number" min="1" max="1000" step="1" placeholder="عدد النقاط" required>
          <input class="input" name="reason" maxlength="300" placeholder="السبب (اختياري)">
          <button class="btn primary" type="submit">${icon("plus", "sm")}إضافة النقاط</button>
        </form>
        ${A.awards.length ? `<div class="pts-log">${A.awards.slice(0, 50).map((a) => `
          <div class="pl-row k-thx">
            <span class="pl-dot">${icon("trophy", "sm")}</span>
            <div class="pl-main"><b>${esc(profile(a.user_id)?.full_name || "—")}</b><small dir="auto">${a.reason ? esc(a.reason) + " · " : ""}${fmtDayLong(a.created_at.slice(0, 10))}</small></div>
            <b class="pl-pts">+${a.points}</b>
            <button class="icon-btn" data-rm-award="${a.id}" aria-label="مسح" title="مسح">${icon("trash", "sm")}</button>
          </div>`).join("")}</div>` : ""}
      </section>
    </div>`;
  $("#days-save").onclick = async () => {
    const days = $$(".day-chip input:checked").map((i) => Number(i.value));
    const { error } = await sb.from("standup_settings").update({ weekdays: days, updated_by: state.me.id, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) return toast(friendly(error), true);
    A.days = days; toast(tx("اتحفظت أيام الاستاند أب")); renderAttendance();
  };
  $("#taker-add").onclick = async () => {
    const id = $("#taker-sel").value; if (!id) return;
    const tt = $("#taker-team")?.value || null;
    const { error } = await sb.from("attendance_takers").insert({ user_id: id, added_by: state.me.id, ...(state.teamsReady && state.teams.length ? { team_id: tt } : {}) });
    if (error) return toast(friendly(error), true);
    A.takers.add(id); if (!A.takerTeams) A.takerTeams = new Map(); A.takerTeams.set(id, new Set([tt])); toast(tx("بقى مسؤول غياب")); attAdmin();
  };
  $$("[data-rm-taker]").forEach((b) => b.onclick = async () => {
    const { error } = await sb.from("attendance_takers").delete().eq("user_id", b.dataset.rmTaker);
    if (error) return toast(friendly(error), true);
    A.takers.delete(b.dataset.rmTaker); attAdmin();
  });
  $("#thx-form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), btn = e.submitter; btn.disabled = true;
    const row = { user_id: f.get("user"), points: Number(f.get("points")), reason: String(f.get("reason") || "").trim() || null, given_by: state.me.id };
    const { error } = await sb.from("points_awards").insert(row);
    btn.disabled = false;
    if (error) return toast(friendly(error), true);
    await Promise.all([loadAttData(), loadAttMeta()]);
    toast(tx("اتضافت {n} نقطة لـ {name}", { n: row.points, name: profile(row.user_id)?.full_name || "" })); attAdmin();
  };
  $$("[data-rm-award]").forEach((b) => b.onclick = async () => {
    const ok = await confirmDialog({ title: tx("مسح نقاط الشكر دي؟"), ok: "مسح" }); if (!ok) return;
    const { data, error } = await sb.from("points_awards").delete().eq("id", b.dataset.rmAward).select("id");
    if (error || !data?.length) return toast(error ? friendly(error) : tx("مقدرتش أمسح"), true);
    await Promise.all([loadAttData(), loadAttMeta()]); attAdmin();
  });
}
function renderNavPts() { /* points live in the page header & home; nothing in the nav */ }


/* ---------- attendance & points PDF export ---------- */
const canExportAtt = () => isTaker() || isManager();

// every points event per person (absence -3, every 3rd absence in a cycle -10, thanks +n), dated
function pointsEvents() {
  const A = state.att, ev = new Map();
  const push = (uid, e) => { if (!ev.has(uid)) ev.set(uid, []); ev.get(uid).push(e); };
  const abs = new Map();
  A.rows.filter((r) => r.status === "absent").sort((a, b) => a.day.localeCompare(b.day)).forEach((r) => {
    const k = r.user_id + "|" + cycleStartOf(r.day);
    const n = (abs.get(k) || 0) + 1; abs.set(k, n);
    push(r.user_id, { day: r.day, kind: "abs", pts: PTS.absent });
    if (n % 3 === 0) push(r.user_id, { day: r.day, kind: "rep", pts: PTS.every3, n });
  });
  A.awards.forEach((a) => push(a.user_id, { day: awardDay(a), kind: "thx", pts: a.points, reason: a.reason, by: a.given_by }));
  return ev;
}

function buildAttReport({ from, to, cycle, userId }) {
  const A = state.att, ev = pointsEvents();
  const inR = (d) => d >= from && d <= to;
  const sessions = A.sessions.filter((s) => inR(s.day)).sort((a, b) => a.day.localeCompare(b.day));
  const rowsR = A.rows.filter((r) => inR(r.day));
  let people = state.profiles.filter((p) => p.active || rowsR.some((r) => r.user_id === p.id));
  if (userId) people = people.filter((p) => p.id === userId);
  const list = people.map((p) => {
    const mine = rowsR.filter((r) => r.user_id === p.id);
    const present = mine.filter((r) => r.status === "present").length;
    const absent = mine.length - present;
    const es = (ev.get(p.id) || []).filter((e) => inR(e.day));
    const absDed = es.filter((e) => e.kind === "abs").reduce((s, e) => s + e.pts, 0);
    const repDed = es.filter((e) => e.kind === "rep").reduce((s, e) => s + e.pts, 0);
    const thanks = es.filter((e) => e.kind === "thx").reduce((s, e) => s + e.pts, 0);
    const net = absDed + repDed + thanks;
    return { p, present, absent, rate: mine.length ? Math.round(present / mine.length * 100) : null, absDed, repDed, thanks, net, balance: cycle ? PTS_BASE + net : null, events: es.sort((a, b) => a.day.localeCompare(b.day)) };
  }).sort((a, b) => (cycle ? b.balance - a.balance : b.net - a.net) || a.absent - b.absent || a.p.full_name.localeCompare(b.p.full_name, "ar"));
  const totP = list.reduce((s, x) => s + x.present, 0), totA = list.reduce((s, x) => s + x.absent, 0);
  return { from, to, cycle, userId, sessions, rowsR, list, totP, totA, rate: totP + totA ? Math.round(totP / (totP + totA) * 100) : null };
}

function attReportHtml(R) {
  const one = R.userId && R.list[0];
  const period = R.cycle ? tx("دورة {range}", { range: cycleLabel(R.cycle) }) : tx("من {a} لـ {b}", { a: fmtDayLong(R.from), b: fmtDayLong(R.to) });
  const n = (v) => `<bdi dir="ltr">${v > 0 ? "+" + v : v}</bdi>`;
  const byDay = new Map();
  R.rowsR.forEach((r) => { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); });
  return `
    <div class="pd-head">
      <img src="assets/logo-white.png" alt="">
      <div><b>${tx("تقرير الحضور والنقاط")}${one ? " — " + esc(one.p.full_name) : ""}</b><span>${period}</span></div>
      <small>${tx("اتطبع {date}", { date: new Date().toLocaleString(LOCALE(), { dateStyle: "medium", timeStyle: "short" }) })}</small>
    </div>
    <p class="pd-rules">${tx("القواعد: الرصيد بيبدأ {base} نقطة كل دورة (من يوم 16 لـ يوم 15) · الغياب {a} · مع كل 3 غيابات في نفس الدورة {r} إضافية · نقاط الشكر بتتضاف.", { base: PTS_BASE, a: PTS.absent, r: PTS.every3 })}</p>
    <div class="pd-stats">
      <div><b>${R.sessions.length}</b><span>${tx("استاند أب متسجل")}</span></div>
      <div><b>${R.totP}</b><span>${tx("مرات حضور")}</span></div>
      <div><b>${R.totA}</b><span>${tx("مرات غياب")}</span></div>
      <div><b>${R.rate === null ? "—" : R.rate + "%"}</b><span>${tx("نسبة الحضور")}</span></div>
    </div>
    <h3>${one ? tx("الملخص") : tx("نقاط الموظفين")}</h3>
    <table class="pd-t">
      <thead><tr><th>#</th><th>${tx("الموظف")}</th><th>${tx("حضور")}</th><th>${tx("غياب")}</th><th>${tx("نسبة الحضور")}</th><th>${tx("خصم الغياب")}</th><th>${tx("خصم التكرار")}</th><th>${tx("نقاط شكر")}</th><th>${R.cycle ? tx("الرصيد") : tx("صافي التغيير")}</th></tr></thead>
      <tbody>${R.list.map((x, i) => `<tr>
        <td>${i + 1}</td>
        <td><b>${esc(x.p.full_name)}</b><small>${esc(x.p.job_title || "")}</small></td>
        <td>${x.present}</td><td>${x.absent}</td><td>${x.rate === null ? "—" : x.rate + "%"}</td>
        <td class="neg">${x.absDed ? n(x.absDed) : "0"}</td><td class="neg">${x.repDed ? n(x.repDed) : "0"}</td><td class="pos">${x.thanks ? n(x.thanks) : "0"}</td>
        <td class="tot ${R.cycle ? (x.balance < PTS_BASE ? "neg" : x.balance > PTS_BASE ? "pos" : "") : x.net < 0 ? "neg" : x.net > 0 ? "pos" : ""}">${R.cycle ? x.balance : n(x.net)}</td>
      </tr>`).join("")}</tbody>
    </table>
    ${one ? `
      <h3>${tx("تفاصيل النقاط")}</h3>
      ${one.events.length ? `<table class="pd-t"><thead><tr><th>${tx("اليوم")}</th><th>${tx("البند")}</th><th>${tx("النقاط")}</th></tr></thead><tbody>
        ${one.events.map((e) => `<tr><td>${fmtDayLong(e.day)}</td><td>${e.kind === "abs" ? tx("غياب عن الاستاند أب") : e.kind === "rep" ? tx("خصم تكرار الغياب ({n} غيابات في الدورة)", { n: e.n }) : tx("نقاط شكر") + (e.reason ? " — " + esc(e.reason) : "")}</td><td class="${e.pts < 0 ? "neg" : "pos"}">${n(e.pts)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="pd-empty">${tx("مفيش خصومات أو نقاط شكر في الفترة دي.")}</p>`}` : ""}
    <h3>${tx("سجل الاستاند أب")}</h3>
    ${R.sessions.length ? `<table class="pd-t"><thead><tr><th>${tx("اليوم")}</th><th>${tx("حضور")}</th><th>${tx("غياب")}</th><th>${one ? tx("الحالة") : tx("الغايبين")}</th></tr></thead><tbody>
      ${R.sessions.map((ss) => {
        const rows = byDay.get(ss.day) || [];
        const absP = rows.filter((r) => r.status === "absent").map((r) => profile(r.user_id)).filter(Boolean);
        const mine = one && rows.find((r) => r.user_id === one.p.id);
        return `<tr><td>${fmtDayLong(ss.day)}</td><td>${rows.length - absP.length}</td><td>${absP.length}</td>
          <td>${one ? (mine ? (mine.status === "absent" ? `<span class="neg">${tx("غايب")}</span>` : tx("حاضر")) : "—") : absP.length ? absP.map((p) => esc(p.full_name)).join("، ") : tx("الكل حضر")}</td></tr>`;
      }).join("")}
    </tbody></table>` : `<p class="pd-empty">${tx("مفيش استاند أب متسجل في الفترة دي.")}</p>`}`;
}

function openAttExport() {
  const A = state.att, cycles = cycleList(), cur = curCycle();
  const people = state.profiles.filter((p) => p.active).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const ov = openModal(`
    <h2>${icon("download")} ${tx("تصدير الحضور والنقاط")}</h2>
    <form id="ax-form">
      <div class="field"><span>${tx("الفترة")}</span>
        <div class="seg" role="radiogroup">
          <label><input type="radio" name="mode" value="cycle" checked><span>${tx("دورة نقاط")}</span></label>
          <label><input type="radio" name="mode" value="range"><span>${tx("فترة مخصصة")}</span></label>
        </div></div>
      <label class="field" id="ax-cycle"><span>${tx("الدورة")}</span>
        <select class="input" name="cycle">${cycles.map((c, i) => `<option value="${c}" ${c === (A.cycle || cur) ? "selected" : ""}>${cycleLabel(c)}${i === 0 ? " · " + tx("الحالية") : ""}</option>`).join("")}</select></label>
      <div class="row2" id="ax-range" hidden>
        <label class="field"><span>${tx("من")}</span><input class="input" type="date" name="from" value="${cur}"></label>
        <label class="field"><span>${tx("لحد")}</span><input class="input" type="date" name="to" value="${cairoToday()}"></label>
      </div>
      <label class="field"><span>${tx("الموظفين")}</span>
        <select class="input" name="user"><option value="">${tx("كل الموظفين")}</option>${people.map((p) => `<option value="${p.id}">${esc(p.full_name)}</option>`).join("")}</select></label>
      <p class="meta" style="margin:0 0 12px">${tx("PDF بيفتح شاشة الطباعة (اختار «Save as PDF»)، وExcel بينزل الملف على طول.")}</p>
      <p class="err" id="ax-err"></p>
      <div class="modal-foot">
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn" type="submit" value="xlsx">${icon("download", "sm")}Excel</button>
        <button class="btn primary" type="submit" value="pdf">${icon("printer")}${tx("تصدير PDF")}</button>
      </div>
    </form>`, { label: tx("تصدير الحضور والنقاط") });
  $("[data-close]", ov).onclick = closeModal;
  $$('input[name="mode"]', ov).forEach((r) => r.onchange = () => {
    const range = $('input[name="mode"]:checked', ov).value === "range";
    $("#ax-range", ov).hidden = !range; $("#ax-cycle", ov).hidden = range;
  });
  $("#ax-form", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    let from, to, cycle = null;
    if (f.get("mode") === "cycle") { cycle = String(f.get("cycle")); from = cycle; to = cycleEndOf(cycle); }
    else {
      from = String(f.get("from") || ""); to = String(f.get("to") || "");
      if (!from || !to) { $("#ax-err", ov).textContent = tx("حدد بداية ونهاية الفترة"); return; }
      if (from > to) [from, to] = [to, from];
      if (from === cycleStartOf(from) && to === cycleEndOf(from)) cycle = from;
    }
    const R = buildAttReport({ from, to, cycle, userId: String(f.get("user") || "") || null });
    if (e.submitter?.value === "xlsx") {
      const btn = e.submitter; btn.disabled = true;
      const ok = await exportAttXlsx(R);
      btn.disabled = false;
      if (ok) closeModal();
      return;
    }
    closeModal();
    printDoc(attReportHtml(R), `${tx("الحضور والنقاط")} ${from} - ${to}`);
  };
}

async function exportAttXlsx(R) {
  try {
    const XLSX = await loadXlsx();
    const one = R.userId && R.list[0];
    const wb = XLSX.utils.book_new();
    const sheet = (rows, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = widths.map((w) => ({ wch: w })); return ws; };
    const period = R.cycle ? tx("دورة {range}", { range: cycleLabel(R.cycle) }) : tx("من {a} لـ {b}", { a: R.from, b: R.to });
    const pct = (v) => v === null ? "—" : v + "%";
    const byDay = new Map();
    R.rowsR.forEach((r) => { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); });
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("تقرير الحضور والنقاط") + (one ? " — " + one.p.full_name : ""), period],
      [],
      [tx("استاند أب متسجل"), R.sessions.length],
      [tx("مرات حضور"), R.totP],
      [tx("مرات غياب"), R.totA],
      [tx("نسبة الحضور"), pct(R.rate)],
    ], [30, 30]), tx("الملخص"));
    XLSX.utils.book_append_sheet(wb, sheet([
      ["#", tx("الموظف"), tx("المسمى الوظيفي"), tx("التيم"), tx("حضور"), tx("غياب"), tx("نسبة الحضور"), tx("خصم الغياب"), tx("خصم التكرار"), tx("نقاط شكر"), R.cycle ? tx("الرصيد") : tx("صافي التغيير")],
      ...R.list.map((x, i) => [i + 1, x.p.full_name, x.p.job_title || "", teamOf(x.p.id)?.name || "", x.present, x.absent, pct(x.rate), x.absDed, x.repDed, x.thanks, R.cycle ? x.balance : x.net]),
    ], [5, 24, 22, 20, 8, 8, 12, 12, 12, 10, 12]), tx("نقاط الموظفين"));
    const evRows = R.list.flatMap((x) => x.events.map((e) => [x.p.full_name, e.day, e.kind === "abs" ? tx("غياب عن الاستاند أب") : e.kind === "rep" ? tx("خصم تكرار الغياب ({n} غيابات في الدورة)", { n: e.n }) : tx("نقاط شكر") + (e.reason ? " — " + e.reason : ""), e.pts]));
    XLSX.utils.book_append_sheet(wb, sheet([[tx("الموظف"), tx("اليوم"), tx("البند"), tx("النقاط")], ...evRows], [24, 12, 40, 10]), tx("تفاصيل النقاط"));
    XLSX.utils.book_append_sheet(wb, sheet([
      [tx("اليوم"), tx("حضور"), tx("غياب"), one ? tx("الحالة") : tx("الغايبين")],
      ...R.sessions.map((ss) => {
        const rows = byDay.get(ss.day) || [];
        const absP = rows.filter((r) => r.status === "absent").map((r) => profile(r.user_id)).filter(Boolean);
        const mine = one && rows.find((r) => r.user_id === one.p.id);
        return [ss.day, rows.length - absP.length, absP.length, one ? (mine ? (mine.status === "absent" ? tx("غايب") : tx("حاضر")) : "—") : absP.length ? absP.map((p) => p.full_name).join("، ") : tx("الكل حضر")];
      }),
    ], [12, 8, 8, 60]), tx("سجل الاستاند أب"));
    if (LANG !== "en") wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.writeFile(wb, `attendance-${R.from}_${R.to}${one ? "-" + (one.p.username || "") : ""}.xlsx`);
    toast("اتنزل ملف الإكسل");
    return true;
  } catch (e) { toast(friendly(e), true); return false; }
}

function printDoc(html, title) {
  $("#print-doc")?.remove();
  const doc = document.createElement("div");
  doc.id = "print-doc"; doc.className = "print-doc";
  doc.dir = document.documentElement.dir;
  doc.innerHTML = html;
  document.body.appendChild(doc);
  document.body.classList.add("print-doc-on");
  const oldTitle = document.title;
  document.title = title;
  const done = () => { document.body.classList.remove("print-doc-on"); doc.remove(); document.title = oldTitle; removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  // wait for the logo image so it makes it into the PDF
  const img = $("img", doc);
  const go = () => setTimeout(() => window.print(), 60);
  if (img && !img.complete) { img.onload = go; img.onerror = go; } else go();
}


/* =====================================================================
   Push notifications (arrive while the app is closed)
   ===================================================================== */
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function pushStatus() {
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" ? "granted" : "default";
}
const b64ToBytes = (b64) => { const p = "=".repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
async function swReg() {
  if (!("serviceWorker" in navigator)) throw new Error("no service worker");
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg) reg = await navigator.serviceWorker.register("sw.js");
  return navigator.serviceWorker.ready.then(() => reg);
}
async function savePushSub(sub) {
  const j = sub.toJSON();
  const { error } = await sb.from("push_subscriptions").upsert({ user_id: state.me.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: "endpoint" });
  if (error) throw error;
}
async function enablePush() {
  const st = pushStatus();
  if (st === "ios-install") { toast(tx("على الآيفون: ضيف السستم للشاشة الرئيسية الأول وافتحه من هناك"), true); return false; }
  if (st === "unsupported") { toast(tx("المتصفح ده مش بيدعم الإشعارات"), true); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast(tx("الإشعارات مقفولة من إعدادات المتصفح"), true); return false; }
  try {
    const reg = await swReg();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) });
    await savePushSub(sub);
    try { localStorage.setItem("dtt.push", "on"); } catch { /* ignore */ }
    toast(tx("تمام، الإشعارات هتوصلك حتى والسستم مقفول"));
    return true;
  } catch (e) { console.error(e); toast(friendly(e), true); return false; }
}
async function disablePush() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
    try { localStorage.setItem("dtt.push", "off"); } catch { /* ignore */ }
  } catch (e) { console.error(e); }
}
// keep this device's subscription registered under the signed-in user
async function syncPush() {
  try {
    if (pushStatus() !== "granted") return;
    if ((() => { try { return localStorage.getItem("dtt.push") === "off"; } catch { return false; } })()) return;
    const reg = await swReg();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) });
    await savePushSub(sub);
  } catch (e) { console.warn("push sync", e); }
}
// before signing out, stop this device from receiving the previous user's notifications
async function dropPushForLogout() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  } catch { /* ignore */ }
}
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.type === "open" && e.data.url) location.href = e.data.url; });

async function fillPushRow() {
  const row = $("#push-row"); if (!row) return;
  const st = pushStatus();
  let on = false;
  if (st === "granted") { try { const reg = await navigator.serviceWorker.getRegistration(); on = !!(await reg?.pushManager.getSubscription()) && localStorage.getItem("dtt.push") !== "off"; } catch { /* ignore */ } }
  const msg = {
    "ios-install": tx("على الآيفون: من زرار المشاركة اختار «Add to Home Screen»، وافتح السستم من الأيقونة، وبعدين فعّل الإشعارات.").replace("«Add to Home Screen»", '<bdi dir="ltr">«Add to Home Screen»</bdi>'),
    unsupported: tx("المتصفح ده مش بيدعم الإشعارات"),
    denied: tx("الإشعارات مقفولة من إعدادات المتصفح. افتحها من إعدادات الموقع وارجع هنا."),
  }[st];
  row.innerHTML = msg ? `<p class="meta" style="margin:0">${msg}</p>` :
    `<span class="pill ${on ? "s-done" : "s-todo"}">${on ? tx("شغالة على الجهاز ده") : tx("مقفولة على الجهاز ده")}</span>
     <button class="btn sm ${on ? "ghost" : "primary"}" id="push-toggle">${icon("bell", "sm")}<span>${on ? tx("إيقاف") : tx("تفعيل")}</span></button>`;
  const b = $("#push-toggle");
  if (b) b.onclick = async () => { b.disabled = true; if (on) { await disablePush(); toast(tx("اتقفلت الإشعارات على الجهاز ده")); } else await enablePush(); fillPushRow(); };
}
function pushPromptHtml() {
  const st = pushStatus();
  let dismissed = false; try { dismissed = localStorage.getItem("dtt.pushPrompt") === "no"; } catch { /* ignore */ }
  if (dismissed || st === "granted" || st === "unsupported" || st === "denied") return "";
  const ios = st === "ios-install";
  return `<div class="push-prompt" id="push-prompt">
    <div class="pp-ic">${icon("bell")}</div>
    <div class="pp-txt"><b>${tx("فعّل الإشعارات على الجهاز ده")}</b><span>${ios ? tx("على الآيفون: من زرار المشاركة اختار «Add to Home Screen»، وافتح السستم من الأيقونة، وبعدين فعّل الإشعارات.").replace("«Add to Home Screen»", '<bdi dir="ltr">«Add to Home Screen»</bdi>') : tx("عشان توصلك الرسايل والمهام الجديدة حتى والسستم مقفول.")}</span></div>
    <div class="pp-act">${ios ? "" : `<button class="btn sm primary" id="pp-on">${tx("تفعيل")}</button>`}<button class="btn sm ghost" id="pp-no">${tx("مش دلوقتي")}</button></div>
  </div>`;
}
function wirePushPrompt() {
  const on = $("#pp-on"), no = $("#pp-no");
  if (on) on.onclick = async () => { if (await enablePush()) $("#push-prompt")?.remove(); };
  if (no) no.onclick = () => { try { localStorage.setItem("dtt.pushPrompt", "no"); } catch { /* ignore */ } $("#push-prompt")?.remove(); };
}

/* =====================================================================
   Group chats
   ===================================================================== */
async function loadGroups() {
  const [g, m, msgs] = await Promise.all([
    sb.from("chat_groups").select("*"),
    sb.from("chat_group_members").select("*"),
    sb.from("group_messages").select("*").order("created_at", { ascending: false }).limit(3000),
  ]);
  for (const r of [g, m, msgs]) if (r.error) throw r.error;
  // members = still in the group; allMembers also keeps people who left (they can read the history up to then)
  state.groups = (g.data || []).map((x) => {
    const rows = (m.data || []).filter((r) => r.group_id === x.id);
    return { ...x, allMembers: rows, members: rows.filter((r) => !r.left_at) };
  });
  state.gmsgs = (msgs.data || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
}
const groupById = (id) => state.groups.find((g) => g.id === id);
const myMember = (g) => (g?.allMembers || g?.members)?.find((m) => m.user_id === state.me.id);
const isGroupOwner = (g) => { const me = myMember(g); return me?.role === "owner" && !me.left_at; };
const groupLeft = (g) => !!myMember(g)?.left_at;
const groupHasOwner = (g) => g.members.some((m) => m.role === "owner");
function groupThreadState(g, pane = $("#chat-pane")) {
  if (!pane) return;
  const th = $("#thread-msgs", pane), atEnd = th && th.scrollHeight - th.scrollTop - th.clientHeight < 80;
  requestAnimationFrame(() => { if (th && atEnd) th.scrollTop = th.scrollHeight; });
  $$(".g-left-note, .g-noadmin", pane).forEach((x) => x.remove());
  const comp = $("#composer", pane);
  if (groupLeft(g)) {
    if (comp) comp.hidden = true;
    const ap = $("#attach-preview", pane); if (ap) ap.hidden = true;
    pane.insertAdjacentHTML("beforeend", `<div class="g-left-note">${icon("logout", "sm")}<span>${tx("انت خرجت من المجموعة دي، تقدر تشوف الرسايل القديمة بس")}</span>
      <button type="button" class="btn sm ghost" id="g-forget">${icon("trash", "sm")}${tx("إزالة من عندي")}</button></div>`);
    $("#g-forget", pane).onclick = () => forgetGroup(g);
    return;
  }
  if (comp) comp.hidden = false;
  if (!groupHasOwner(g) && comp) {
    comp.insertAdjacentHTML("beforebegin", `<div class="g-noadmin">${icon("users", "sm")}<span>${tx("المجموعة من غير مشرف دلوقتي")}</span>
      <button type="button" class="btn sm primary" id="g-claim">${tx("خليني المشرف")}</button></div>`);
    $("#g-claim", pane).onclick = async () => {
      const { error } = await sb.rpc("claim_group_owner", { p_group: g.id });
      if (error) return toast(/has_owner/.test(error.message) ? tx("المجموعة ليها مشرف خلاص") : friendly(error), true);
      await loadGroups(); toast(tx("بقيت مشرف المجموعة")); route();
    };
  }
}
async function forgetGroup(g) {
  const ok = await confirmDialog({ title: tx("إزالة «{name}» من عندك؟", { name: g.name }), body: tx("المجموعة ورسايلها القديمة هتختفي من قايمتك."), ok: tx("إزالة") });
  if (!ok) return;
  const { error } = await sb.rpc("forget_group", { p_group: g.id });
  if (error) return toast(friendly(error), true);
  if ($("#modal-root .overlay")) closeModal();
  await loadGroups(); location.hash = "#/chat"; renderChatBadges();
}
// event lines ("Ahmed left the group", …)
function sysText(m) {
  const e = m.event || {}, me = state.me.id;
  const nm = (id) => id === me ? tx("انت") : (profile(id)?.full_name.split(" ")[0] || tx("عضو سابق"));
  const a = nm(m.sender_id);
  const iA = m.sender_id === me;
  switch (e.type) {
    case "left": return (iA ? tx("انت خرجت من المجموعة") : tx("{a} خرج من المجموعة", { a })) + (e.was_owner && e.no_owner ? " · " + tx("المجموعة من غير مشرف دلوقتي") : "");
    case "removed": return e.by === me ? tx("انت شلت {a} من المجموعة", { a }) : iA ? tx("{by} شالك من المجموعة", { by: nm(e.by) }) : tx("{by} شال {a} من المجموعة", { by: nm(e.by), a });
    case "added": return iA ? tx("انت ضفت {who}", { who: (e.users || []).map(nm).join("، ") }) : tx("{a} ضاف {who}", { a, who: (e.users || []).map(nm).join("، ") });
    case "made_admin": return iA ? tx("انت خلّيت {u} مشرف", { u: nm(e.user) }) : e.user === me ? tx("{a} خلّاك مشرف", { a }) : tx("{a} خلّى {u} مشرف", { a, u: nm(e.user) });
    case "removed_admin": return iA ? tx("انت شلت الإشراف من {u}", { u: nm(e.user) }) : e.user === me ? tx("{a} شال الإشراف منك", { a }) : tx("{a} شال الإشراف من {u}", { a, u: nm(e.user) });
    case "claimed": return iA ? tx("انت بقيت مشرف المجموعة") : tx("{a} بقى مشرف المجموعة", { a });
    default: return "";
  }
}
const groupMsgs = (gid) => { const me = myMember(groupById(gid)); return state.gmsgs.filter((m) => m.group_id === gid && (!me?.cleared_at || m.created_at > me.cleared_at)); };
const groupUnread = (gid) => { const me = myMember(groupById(gid)); if (!me) return 0; return groupMsgs(gid).filter((m) => m.kind !== "system" && m.sender_id !== state.me.id && !m.deleted_at && m.created_at > me.last_read_at && (!me.left_at || m.created_at <= me.left_at)).length; };
const groupsUnread = () => state.groups.reduce((s, g) => s + groupUnread(g.id), 0);
const groupInitials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const groupAvatar = (g, cls = "") => g.avatar_url
  ? `<img class="av g-av g-photo ${cls}" src="${esc(g.avatar_url)}" alt="" loading="lazy" draggable="false">`
  : `<span class="av g-av ${cls}" style="background:${esc(g.color)}" aria-hidden="true">${icon("team", "sm")}<b>${esc(groupInitials(g.name))}</b></span>`;
async function uploadGroupPhoto(gid, blob) {
  const small = await resizeImage(blob);
  const path = `${gid}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from("avatars").upload(path, small, { contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = sb.storage.from("avatars").getPublicUrl(path);
  const r = await sb.rpc("set_group_avatar", { p_group: gid, p_url: data.publicUrl });
  if (r.error) throw r.error;
}
const groupMembersLine = (g) => {
  const names = g.members.map((m) => profile(m.user_id)).filter(Boolean).sort((a, b) => (a.id === state.me.id) - (b.id === state.me.id)).map((p) => p.id === state.me.id ? tx("انت") : p.full_name.split(" ")[0]);
  return names.slice(0, 5).join("، ") + (names.length > 5 ? " " + tx("و{n} كمان", { n: names.length - 5 }) : "");
};

function renderGroupThread(g) {
  const pane = $("#chat-pane");
  const key = "g:" + g.id;
  const draft = (state.chatDrafts ||= {})[key] || "";
  pane.innerHTML = `
    <header class="thread-head">
      <a class="icon-btn thread-back" href="#/chat" aria-label="رجوع">${icon("chev")}</a>
      ${groupAvatar(g)}
      <button class="thread-who g-who" id="g-info" title="${tx("بيانات المجموعة")}"><b>${esc(g.name)}</b><small>${esc(groupMembersLine(g))}</small></button>
      <button class="icon-btn thread-min" data-min="g:${g.id}" title="${tx("تصغير لفقاعة")}" aria-label="${tx("تصغير لفقاعة")}">${icon("minimize")}</button>
      <button class="icon-btn thread-clear" id="g-info2" title="${tx("بيانات المجموعة")}" aria-label="${tx("بيانات المجموعة")}">${icon("users")}</button>
    </header>
    <div class="thread-msgs" id="thread-msgs" aria-live="polite"></div>
    <div class="attach-preview" id="attach-preview" hidden></div>
    <form class="composer" id="composer">
      ${attachHtml()}
      <textarea class="input" id="msg-in" rows="1" maxlength="${MSG_MAX}" placeholder="اكتب رسالة…" aria-label="اكتب رسالة">${esc(draft)}</textarea>
      <button class="btn primary send-btn" type="submit" aria-label="إرسال" ${draft.trim() ? "" : "disabled"}>${icon("send")}</button>
    </form>`;
  fillGroupThread(g.id, true);
  wireMinimize(pane);
  groupThreadState(g, pane);
  $("#g-info").onclick = $("#g-info2").onclick = () => openGroupModal(g.id);
  const ta = $("#msg-in"), btn = $(".send-btn", pane);
  const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; };
  grow();
  const refresh = () => { btn.disabled = !ta.value.trim() && !state.chatAttach?.[key]; };
  ta.oninput = () => { state.chatDrafts[key] = ta.value; refresh(); grow(); };
  wireAttach(key, pane, refresh);
  wireVoice(pane, (att) => sendGroupMessage(g.id, null, "", att));
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(hover: none)").matches) { e.preventDefault(); $("#composer").requestSubmit(); } };
  $("#composer").onsubmit = (e) => { e.preventDefault(); sendGroupMessage(g.id, ta); };
  if (matchMedia("(hover: hover)").matches) ta.focus();
  markGroupRead(g.id);
}

function fillGroupThread(gid, jump = false) {
  const box = $("#thread-msgs"); if (!box) return;
  const g = groupById(gid); if (!g) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  const msgs = groupMsgs(gid);
  if (!msgs.length) {
    box.innerHTML = `<div class="thread-empty">${groupAvatar(g, "lg")}<b>${esc(g.name)}</b><span>${tx("{n} أعضاء", { n: g.members.length })} · ${tx("ابدأ المحادثة برسالة.")}</span></div>`;
    return;
  }
  let html = "", lastDay = "", prev = null;
  for (const m of msgs) {
    const day = new Date(m.created_at).toDateString();
    if (day !== lastDay) { html += `<div class="day-sep"><span>${fmtDay(m.created_at)}</span></div>`; lastDay = day; prev = null; }
    if (m.kind === "system") { html += `<div class="sys-msg" data-sys="${esc(m.event?.type || "")}"><span>${esc(sysText(m))} · <time>${fmtClock(m.created_at)}</time></span></div>`; prev = null; continue; }
    const mine = m.sender_id === state.me.id;
    const grouped = prev && prev.sender_id === m.sender_id && (new Date(m.created_at) - new Date(prev.created_at)) < 5 * 60000;
    const who = profile(m.sender_id);
    const status = mine ? (m._pending ? `<span class="tick">${icon("clock", "sm")}</span>` : m._failed ? `<span class="tick bad">${icon("alert", "sm")}</span>` : `<span class="tick">${icon("check", "sm")}</span>`) : "";
    const canAct = !m._pending && !m._failed;
    html += `<div class="msg ${mine ? "mine" : "theirs"} ${grouped ? "grouped" : ""} ${m._failed ? "failed" : ""} ${m.deleted_at ? "deleted" : ""} g-msg" data-mid="${m.id}">
      ${!mine && !grouped ? `<div class="g-sender">${avatar(who, "sm")}<b style="color:${senderColor(m.sender_id)}">${esc(who?.full_name || tx("عضو سابق"))}</b></div>` : ""}
      <div class="bubble-row">
        <div class="bubble ${!m.deleted_at && hasImg(m) ? "has-img" : ""} ${!m.deleted_at && hasImg(m) && !(m.body || "").trim() ? "img-only" : ""} ${!m.deleted_at && isVoice(m) ? "has-voice" : ""}">${m.deleted_at ? `<span class="txt gone">${icon("ban", "sm")}${tx(mine ? "انت مسحت الرسالة دي" : "اتمسحت الرسالة دي")}</span>` : `${msgImgHtml(m)}${(m.body || "").trim() ? `<span class="txt" dir="auto">${msgHtml(m.body)}</span>` : ""}`}<span class="meta">${m.edited_at && !m.deleted_at ? `<span class="edited">${tx("معدلة")}</span>` : ""}<time>${fmtClock(m.created_at)}</time>${m.deleted_at ? "" : status}</span></div>
        ${canAct ? `<button class="msg-act" data-gact="${m.id}" aria-label="${tx("خيارات الرسالة")}" title="${tx("خيارات الرسالة")}">${icon("dots", "sm")}</button>` : ""}
      </div>
      ${m._failed ? `<button class="retry" data-gretry="${m.id}">${tx("مااتبعتتش — اضغط تعيد")}</button>` : ""}
    </div>`;
    prev = m;
  }
  box.innerHTML = html;
  if (jump || nearBottom) box.scrollTop = box.scrollHeight;
  wireMsgImgs(box);
  $$("[data-gact]", box).forEach((b) => b.onclick = (e) => { e.stopPropagation(); openGroupMsgActions(b.dataset.gact, b); });
  $$(".msg[data-mid] .bubble", box).forEach((bub) => {
    const id = bub.closest(".msg").dataset.mid;
    if (id.startsWith("tmp-")) return;
    bub.addEventListener("contextmenu", (e) => { e.preventDefault(); openGroupMsgActions(id, bub); });
    let t;
    bub.addEventListener("touchstart", () => { t = setTimeout(() => { navigator.vibrate?.(15); openGroupMsgActions(id, bub); }, 480); }, { passive: true });
    const cancel = () => clearTimeout(t);
    bub.addEventListener("touchend", cancel); bub.addEventListener("touchmove", cancel); bub.addEventListener("touchcancel", cancel);
  });
  $$("[data-gretry]", box).forEach((b) => b.onclick = () => {
    const m = state.gmsgs.find((x) => x.id === b.dataset.gretry); if (!m) return;
    state.gmsgs = state.gmsgs.filter((x) => x !== m);
    sendGroupMessage(m.group_id, null, m.body, m._att);
  });
}
const SENDER_COLORS = ["#0B6FC4", "#C2410C", "#7A4FD0", "#17996A", "#DB2777", "#0E9AA7", "#B45309", "#4F46E5"];
const senderColor = (id) => SENDER_COLORS[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % SENDER_COLORS.length];

async function sendGroupMessage(gid, ta, bodyOverride, attOverride) {
  const body = (bodyOverride ?? ta.value).trim();
  const att = attOverride ?? (ta ? takeAttach("g:" + gid) : null);
  if (!body && !att) return;
  if (body.length > MSG_MAX) return toast(tx("الرسالة طويلة أوي"), true);
  const temp = { id: "tmp-" + Math.random().toString(36).slice(2), group_id: gid, sender_id: state.me.id, body, created_at: new Date().toISOString(), _pending: true,
    _local: att?.url || null, _meta: imgMeta(att), _att: att };
  state.gmsgs.push(temp);
  if (ta) { ta.value = ""; state.chatDrafts["g:" + gid] = ""; ta.style.height = "auto"; ta.focus(); $(".send-btn")?.setAttribute("disabled", ""); const ap = $("#attach-preview"); if (ap) { ap.hidden = true; ap.innerHTML = ""; } }
  fillGroupThread(gid, true); fillConvs(null, gid);
  let data = null, error = null;
  try {
    const path = att ? await uploadChatImage(att) : null;
    if (path) chatImgUrls.set(path, { url: att.url, exp: Date.now() + 3500e3 });
    ({ data, error } = await sb.from("group_messages").insert({ group_id: gid, sender_id: state.me.id, body, attachment_path: path, attachment_meta: imgMeta(att) }).select().single());
  } catch (e) { error = e; }
  if (error || !data) { temp._pending = false; temp._failed = true; toast(friendly(error || new Error("send failed")), true); }
  else {
    const i = state.gmsgs.indexOf(temp);
    if (state.gmsgs.some((m) => m.id === data.id)) state.gmsgs.splice(i, 1); else state.gmsgs[i] = data;
    const me = myMember(groupById(gid)); if (me) me.last_read_at = data.created_at;
  }
  if (currentRoute().params.get("group") === gid || miniOpenGroup() === gid) { fillGroupThread(gid); fillConvs(null, gid); }
}

let gReadBusy = false;
async function markGroupRead(gid, clear = false) {
  const g = groupById(gid), me = myMember(g);
  if (!me || (!clear && (gReadBusy || document.hidden || !groupUnread(gid)))) return;
  gReadBusy = true;
  const now = new Date().toISOString();
  me.last_read_at = now; if (clear) me.cleared_at = now;
  renderChatBadges(); fillConvs(null, gid);
  const { error } = await sb.rpc("mark_group_read", { p_group: gid, p_clear: clear });
  gReadBusy = false;
  if (error) console.error(error);
}

function openGroupMsgActions(id, anchor) {
  const m = state.gmsgs.find((x) => x.id === id);
  if (!m || $("#modal-root .overlay")) return;
  const mine = m.sender_id === state.me.id;
  const ov = msgMenu(anchor, `
    <div class="sheet-list">
      ${!m.deleted_at && (m.body || "").trim() ? `<button class="sheet-item" data-do="copy"><span class="si-ic">${icon("copy")}</span><span>نسخ النص</span></button>` : ""}
      ${mine && !m.deleted_at && !isVoice(m) && groupMsgUnread(m) ? `<button class="sheet-item" data-do="edit"><span class="si-ic">${icon("edit")}</span><span>${tx("تعديل")}</span></button>` : ""}
      ${!mine && profile(m.sender_id) ? `<a class="sheet-item" href="#/chat?with=${m.sender_id}" data-do="dm"><span class="si-ic">${icon("chat")}</span><span>${tx("رد على {name} في الخاص", { name: esc(profile(m.sender_id).full_name.split(" ")[0]) })}</span></a>` : ""}
      ${mine && !m.deleted_at ? `<button class="sheet-item danger" data-do="all"><span class="si-ic">${icon("ban")}</span><span>مسح عند الكل</span></button>` : ""}
    </div>`);
  const copy = $('[data-do="copy"]', ov);
  if (copy) copy.onclick = async () => { ov.close(); try { await navigator.clipboard.writeText(m.body); toast(tx("اتنسخ")); } catch { toast(tx("مقدرتش أنسخ"), true); } };
  const dm = $('[data-do="dm"]', ov); if (dm) dm.onclick = () => ov.close();
  const ed = $('[data-do="edit"]', ov); if (ed) ed.onclick = () => { ov.close(); editChatMessage(m, true); };
  const all = $('[data-do="all"]', ov);
  if (all) all.onclick = async () => {
    ov.close();
    const ok = await confirmDialog({ title: tx("مسح الرسالة عند الكل؟"), body: tx("الرسالة هتتمسح عند كل أعضاء المجموعة، وهيظهر مكانها إنها اتمسحت."), ok: "مسح عند الكل" });
    if (!ok) return;
    const { data, error } = await sb.rpc("delete_group_message", { p_id: m.id });
    if (error || !data) return toast(error ? friendly(error) : tx("مقدرتش أمسح الرسالة"), true);
    m.body = ""; m.deleted_at = new Date().toISOString(); m.attachment_path = null; m.attachment_meta = null;
    fillGroupThread(m.group_id); fillConvs(null, m.group_id); toast(tx("اتمسحت عند الكل"));
  };
}

/* create a group / view & manage one */
function openGroupModal(gid = null) {
  const g = gid && groupById(gid);
  const isNew = !g, owner = isNew || isGroupOwner(g);
  const memberIds = new Set(g ? g.members.map((m) => m.user_id) : []);
  const color = g?.color || COL_COLORS[(state.groups.length + 1) % COL_COLORS.length];
  const membersHtml = g ? g.members.map((m) => ({ m, p: profile(m.user_id) })).filter((x) => x.p)
    .sort((a, b) => (b.m.role === "owner") - (a.m.role === "owner") || a.p.full_name.localeCompare(b.p.full_name, "ar"))
    .map(({ m, p }) => `<div class="gm-row">
      <div class="person">${avatar(p, "sm")}<div><b>${esc(p.full_name)}${p.id === state.me.id ? ` <span class="me-tag">${tx("(أنا)")}</span>` : ""}</b><small>${esc(p.job_title || "")}</small></div></div>
      ${m.role === "owner" ? `<span class="pill s-review">${tx("مشرف")}</span>` : ""}
      ${owner && p.id !== state.me.id ? `<span class="gm-acts">
        <button type="button" class="btn sm ghost" data-gm-owner="${p.id}" data-on="${m.role === "owner" ? 0 : 1}">${m.role === "owner" ? tx("شيل الإشراف") : tx("خليه مشرف")}</button>
        <button type="button" class="icon-btn" data-gm-rm="${p.id}" title="${tx("شيل من المجموعة")}" aria-label="${tx("شيل من المجموعة")}">${icon("close", "sm")}</button></span>` : ""}
    </div>`).join("") : "";
  const pickable = state.profiles.filter((p) => p.active && p.id !== state.me.id && !memberIds.has(p.id)).sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"));
  const ov = openModal(`
    <h2>${isNew ? tx("مجموعة جديدة") : tx("بيانات المجموعة")}</h2>
    <form id="gf">
      <div class="g-top">
        <span class="g-photo-wrap">
          <span class="g-preview" id="g-preview">${groupAvatar({ name: g?.name || "؟", color, avatar_url: g?.avatar_url }, "lg")}</span>
          ${owner ? `<button type="button" class="g-photo-btn" id="g-photo" title="${tx("صورة المجموعة")}" aria-label="${tx("تغيير صورة المجموعة")}">${icon("image", "sm")}</button>` : ""}
        </span>
        <label class="field" style="flex:1;margin:0"><span>${tx("اسم المجموعة")}</span><input class="input" name="name" maxlength="60" required value="${esc(g?.name || "")}" ${owner ? "" : "readonly"} placeholder="${tx("مثلاً: فريق التصميم")}"></label>
      </div>
      ${owner ? `<div class="field"><span>${tx("اللون")}</span><div class="swatches">${COL_COLORS.map((c) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" ${c.toLowerCase() === color.toLowerCase() ? "checked" : ""} aria-label="${c}"><span></span></label>`).join("")}</div></div>` : ""}
      ${g ? `<div class="field"><span>${tx("الأعضاء ({n})", { n: g.members.length })}</span><div class="gm-list">${membersHtml}</div></div>` : ""}
      ${owner && pickable.length ? `<div class="field"><span>${isNew ? tx("الأعضاء") : tx("إضافة أعضاء")}</span>
        <div class="input-icon people-search">${icon("search", "sm")}<input class="input" type="search" placeholder="${tx("ابحث باسم الموظف")}" data-people-search></div>
        <div class="people-pick">${pickable.map((p) => `<label data-name="${esc(p.full_name.toLowerCase())}"><input type="checkbox" name="member" value="${p.id}">${avatar(p, "sm")}<span>${esc(p.full_name)}</span><small>${esc(p.job_title || "")}</small></label>`).join("")}</div></div>` : ""}
      <p class="err" id="gf-err"></p>
      <div class="modal-foot g-foot">
        ${g && groupLeft(g) ? `<button type="button" class="btn danger ghost" id="g-forget2">${icon("trash", "sm")}${tx("إزالة من عندي")}</button>` : ""}
        ${g && !groupLeft(g) ? `<button type="button" class="btn ghost" id="g-clear">${icon("trash", "sm")}${tx("مسح المحادثة عندي")}</button>
               <button type="button" class="btn danger ghost" id="g-leave">${icon("logout", "sm")}${tx("خروج من المجموعة")}</button>
               ${owner ? `<button type="button" class="btn danger ghost" id="g-del">${icon("trash", "sm")}${tx("حذف المجموعة")}</button>` : ""}` : ""}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>${g && !owner ? tx("إغلاق") : "إلغاء"}</button>
        ${owner ? `<button class="btn primary" type="submit">${isNew ? tx("إنشاء المجموعة") : tx("حفظ")}</button>` : ""}
      </div>
    </form>`, { label: isNew ? tx("مجموعة جديدة") : tx("بيانات المجموعة") });
  wirePeopleSearch(ov);
  $("[data-close]", ov).onclick = closeModal;
  const err = (m) => { $("#gf-err", ov).textContent = m; };
  // group photo: picked + cropped now, uploaded on save. photo: undefined = unchanged, null = removed, Blob = new
  let photo, photoUrl = g?.avatar_url || null;
  const preview = () => {
    const n = $("input[name=name]", ov).value || "؟", c = $("input[name=color]:checked", ov)?.value || color;
    $("#g-preview", ov).innerHTML = groupAvatar({ name: n, color: c, avatar_url: photoUrl }, "lg");
  };
  const gp = $("#g-photo", ov);
  if (gp) gp.onclick = () => {
    if (photoUrl) {
      msgMenu(gp, `<div class="sheet-list">
        <button type="button" class="sheet-item" data-do="change"><span class="si-ic">${icon("image")}</span><span>${tx("تغيير الصورة")}</span></button>
        <button type="button" class="sheet-item danger" data-do="remove"><span class="si-ic">${icon("trash")}</span><span>${tx("شيل الصورة")}</span></button></div>`);
      $('.msg-menu [data-do="change"]').onclick = () => { msgMenuOpen?.close(); pickPhoto((b) => { photo = b; photoUrl = URL.createObjectURL(b); preview(); }); };
      $('.msg-menu [data-do="remove"]').onclick = () => { msgMenuOpen?.close(); photo = null; photoUrl = null; preview(); };
    } else pickPhoto((b) => { photo = b; photoUrl = URL.createObjectURL(b); preview(); });
  };
  $("input[name=name]", ov).oninput = preview;
  $$("input[name=color]", ov).forEach((r) => r.onchange = preview);
  const done = async (msg, goList) => { await loadGroups(); closeModal(); if (msg) toast(msg); if (goList) location.hash = "#/chat"; else route(); renderChatBadges(); };
  $("#gf", ov).onsubmit = async (e) => {
    e.preventDefault();
    if (!owner) return;
    const f = new FormData(e.target);
    const name = String(f.get("name")).trim(), c = f.get("color") || color, add = f.getAll("member");
    if (!name) return err(tx("اكتب اسم المجموعة"));
    const btn = e.submitter; btn.disabled = true;
    if (isNew) {
      if (!add.length) { btn.disabled = false; return err(tx("اختار عضو واحد على الأقل")); }
      const { data, error } = await sb.rpc("create_chat_group", { p_name: name, p_members: add, p_color: c });
      if (error) { btn.disabled = false; return err(friendly(error)); }
      if (photo) { try { await uploadGroupPhoto(data, photo); } catch (ex) { toast(friendly(ex), true); } }
      await loadGroups(); closeModal(); location.hash = "#/chat?group=" + data; toast(tx("اتعملت المجموعة"));
      return;
    }
    const r1 = await sb.rpc("update_chat_group", { p_group: g.id, p_name: name, p_color: c });
    const r2 = add.length ? await sb.rpc("add_group_members", { p_group: g.id, p_members: add }) : { error: null };
    if (r1.error || r2.error) { btn.disabled = false; return err(friendly(r1.error || r2.error)); }
    try {
      if (photo) await uploadGroupPhoto(g.id, photo);
      else if (photo === null) { const r3 = await sb.rpc("set_group_avatar", { p_group: g.id, p_url: null }); if (r3.error) throw r3.error; }
    } catch (ex) { btn.disabled = false; return err(friendly(ex)); }
    done(tx("اتحفظت المجموعة"));
  };
  $$("[data-gm-rm]", ov).forEach((b) => b.onclick = async () => {
    const { error } = await sb.rpc("remove_group_member", { p_group: g.id, p_user: b.dataset.gmRm });
    if (error) return err(friendly(error));
    await loadGroups(); closeModal(); openGroupModal(g.id);
  });
  $$("[data-gm-owner]", ov).forEach((b) => b.onclick = async () => {
    const { error } = await sb.rpc("set_group_owner", { p_group: g.id, p_user: b.dataset.gmOwner, p_owner: b.dataset.on === "1" });
    if (error) return err(friendly(error));
    await loadGroups(); closeModal(); openGroupModal(g.id);
  });
  const clr = $("#g-clear", ov);
  if (clr) clr.onclick = async () => { closeModal(); await markGroupRead(g.id, true); toast(tx("اتمسحت المحادثة")); route(); };
  const f2 = $("#g-forget2", ov); if (f2) f2.onclick = () => forgetGroup(g);
  const leave = $("#g-leave", ov);
  if (leave) leave.onclick = async () => {
    closeModal();
    const lastAdmin = isGroupOwner(g) && g.members.filter((m) => m.role === "owner").length === 1 && g.members.length > 1;
    const ok = await confirmDialog({ title: tx("تخرج من «{name}»؟", { name: g.name }),
      body: tx("مش هتقدر تكتب في المجموعة تاني، بس هتفضل شايف الرسايل القديمة.") + (lastAdmin ? " " + tx("انت المشرف الوحيد، فأي عضو هيقدر يخلّي نفسه مشرف بعدك.") : ""), ok: tx("خروج") });
    if (!ok) return;
    const { error } = await sb.rpc("remove_group_member", { p_group: g.id, p_user: state.me.id });
    if (error) return toast(friendly(error), true);
    await loadGroups(); toast(tx("خرجت من المجموعة")); route(); renderChatBadges();
  };
  const del = $("#g-del", ov);
  if (del) del.onclick = async () => {
    closeModal();
    const ok = await confirmDialog({ title: tx("حذف «{name}» نهائيًا؟", { name: g.name }), body: tx("المجموعة وكل رسايلها هتتمسح عند كل الأعضاء."), ok: tx("حذف المجموعة") });
    if (!ok) return;
    const { error } = await sb.rpc("delete_chat_group", { p_group: g.id });
    if (error) return toast(friendly(error), true);
    await loadGroups(); location.hash = "#/chat"; toast(tx("اتحذفت المجموعة")); renderChatBadges();
  };
}

function onGroupRealtime(table, evt, row, old) {
  if (!state.me) return;
  const r = currentRoute();
  const openG = r.page === "chat" ? r.params.get("group") : miniOpenGroup();
  if (table === "group_messages") {
    const m = row; if (!m?.id) return;
    const i = state.gmsgs.findIndex((x) => x.id === m.id);
    if (evt === "INSERT") {
      if (i >= 0) return;
      if (m.sender_id === state.me.id && state.gmsgs.some((x) => x._pending && x.body === m.body && x.group_id === m.group_id)) return;
      state.gmsgs.push(m);
      if (openG === m.group_id) { fillGroupThread(m.group_id); markGroupRead(m.group_id); }
      else if (m.sender_id !== state.me.id && m.kind !== "system") {
        chatHeadPush("g", m.group_id, `${profile(m.sender_id)?.full_name?.split(" ")[0] || ""}: ${msgPreviewText(m)}`, m.sender_id);
      }
    } else if (evt === "UPDATE" && i >= 0) { state.gmsgs[i] = { ...state.gmsgs[i], ...m }; if (openG === m.group_id) fillGroupThread(m.group_id); }
    if (r.page === "chat") fillConvs(r.params.get("with"), openG);
    renderChatBadges();
    return;
  }
  // membership / group changes: reload the small group tables
  debounced(groupMetaReload, 400);
}
async function groupMetaReload() {
    try {
      await loadGroups();
      const rr = currentRoute();
      if (rr.page === "chat") {
        const gid = rr.params.get("group");
        if (gid && !groupById(gid)) { location.hash = "#/chat"; return; }
        fillConvs(rr.params.get("with"), gid);
        if (gid) { const g = groupById(gid); const head = $(".g-who"); if (head && g) head.innerHTML = `<b>${esc(g.name)}</b><small>${esc(groupMembersLine(g))}</small>`; if (g) groupThreadState(g); }
      }
      renderChatBadges();
    } catch (e) { console.error(e); }
}

/* =====================================================================
   Weekly report: everyone writes Highs / Lows / Sprint / Bugs per project,
   the system compiles one downloadable file. Weeks run Monday -> Monday.
   ===================================================================== */
const WU_FIELDS = [
  ["project_update", "Project Update", "التاسكات اللي خلصت أو قربت تخلص — بتتملى لوحدها من المهام وتقدر تعدّل فيها"],
  ["highs", "Highs", "إيه اللي مشي كويس الأسبوع ده؟"],
  ["lows", "Lows", "إيه المشاكل أو اللي اتأخر؟ التاسكات المتأخرة بتتكتب هنا لوحدها"],
  ["sprint", "Sprint Updates", "التقدم في السبرنت والمهام اللي اتعملت"],
  ["bugs", "Bugs Updates", "البجز اللي اتحلت أو اللي لسه مفتوحة"],
];
function mondayOf(dateStr) { const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); }
const addDays = (dateStr, n) => { const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); };
// Report periods: standard Monday -> Monday weeks, unless an admin defined a custom period
// covering those days (then the custom one replaces the overlapping weeks).
async function loadPeriods() {
  const { data, error } = await sb.from("report_periods").select("*").order("start_date", { ascending: false });
  if (error) throw error;
  state.wu.periods = data || [];
}
function periodList() {
  const custom = (state.wu.periods || []).map((p) => ({ start: p.start_date, end: p.end_date, name: p.name, custom: true, incl: true, id: p.id }));
  const cur = mondayOf(cairoToday()), out = [...custom];
  const taken = (day) => custom.some((c) => c.start <= day && day <= c.end);
  for (let i = 0; i < 16; i++) {
    const st = addDays(cur, -7 * i), days = Array.from({ length: 7 }, (_, k) => addDays(st, k));
    if (!days.some(taken)) { out.push({ start: st, end: addDays(st, 7), name: "", custom: false, incl: false }); continue; }
    // a custom period cuts into this week: keep the leftover days (3+ in a row) as their own period
    let seg = [];
    for (const d of [...days, null]) {
      if (d && !taken(d)) { seg.push(d); continue; }
      if (seg.length >= 3) out.push({ start: seg[0], end: seg[seg.length - 1], name: "", custom: false, incl: true });
      seg = [];
    }
  }
  return out.sort((a, b) => b.start.localeCompare(a.start));
}
const periodOf = (st) => periodList().find((p) => p.start === st) || { start: st, end: addDays(st, 7), custom: false, incl: false };
const inPeriod = (p, day) => p.start <= day && (p.incl ? day <= p.end : day < p.end);
function currentPeriod() { const t = cairoToday(); return periodList().find((p) => inPeriod(p, t)) || periodOf(mondayOf(t)); }
const periodRange = (p) => p.incl ? tx("من {a} لـ {b}", { a: fmtDM(p.start), b: fmtDM(p.end) }) : tx("من الاتنين {a} لـ الاتنين {b}", { a: fmtDM(p.start), b: fmtDM(p.end) });
const periodLabel = (p) => (p.custom && p.name ? p.name + " · " : "") + periodRange(p);
const weekLabel = (st) => periodLabel(periodOf(st));
function weekOptions(selected) {
  const t = cairoToday(), cur = currentPeriod();
  let seenCur = false;
  return periodList().filter((p) => p.start <= t || p.custom).map((p) => {
    let tag = "";
    if (p.start === cur.start) { tag = " · " + tx("الحالي"); seenCur = true; }
    else if (p.start > t) tag = " · " + tx("جاية");
    else if (seenCur) { tag = " · " + tx("اللي فات"); seenCur = false; }
    return `<option value="${p.start}" ${p.start === selected ? "selected" : ""}>${esc(periodLabel(p))}${tag}</option>`;
  }).join("");
}
async function loadWeekly(week) {
  const per = periodOf(week), last = per.incl ? per.end : addDays(per.end, -1);
  const [{ data, error }, dg] = await Promise.all([
    sb.from("weekly_updates").select("*").eq("week_start", week),
    sb.rpc("weekly_task_digest_v2", { p_start: week, p_end: last }),
  ]);
  if (error) throw error;
  state.wu.rows = data || []; state.wu.loadedWeek = week;
  // v2 also returns overdue tasks (DB migration v18); fall back to v1 until it's applied
  const dg1 = dg.error ? await sb.rpc("weekly_task_digest", { p_start: week, p_end: last }) : null;
  const raw = (dg1 ? (dg1.error ? [] : dg1.data) : dg.data) || [];
  // "late" is judged at the period's end, or today while the period is still running
  const ref = [cairoToday(), addDays(last, 1)].sort()[0];
  state.wu.digest = raw.map((d) => ({ ...d, late: d.status !== "done" && !!d.deadline && d.deadline < ref && lateDays(d.deadline, addDays(ref, -1)) > 0, lateDays: d.deadline ? lateDays(d.deadline, addDays(ref, -1)) : 0 }));
  if (state.wu.puReady == null) {
    const probe = await sb.from("weekly_updates").select("project_update").limit(1);
    state.wu.puReady = !probe.error;
  }
}
// The Project Update column ships with DB migration v17; until it's applied the section stays hidden.
const wuFields = () => state.wu.puReady ? WU_FIELDS : WU_FIELDS.filter(([k]) => k !== "project_update");
const wuText = (r, k) => (r?.[k] || "").trim();
// Lines generated from the tasks assigned to someone in a project & period:
//  - Project Update: finished during the period, or still open and due inside it (or within a week after it)
//  - Lows: still open and already past their deadline
const AUTO_FIELDS = ["project_update", "lows"];
function digestItems(pid, uid, field = "project_update") {
  return (state.wu.digest || []).filter((d) => d.project_id === pid && (!uid || d.user_id === uid) && (field === "lows" ? d.late : !d.late));
}
function digestLine(d) {
  const no = d.task_no ? `#${d.task_no} ` : "";
  if (d.status === "done") return `✅ ${no}${d.title} — ${tx("اتقفلت {date}", { date: fmtDM(cairoDay(d.completed_at)) })}`;
  if (d.late) return `🔴 ${no}${d.title} — ${lateText(d.lateDays)} · ${tx("الموعد {date}", { date: fmtDM(d.deadline) })} · ${d.progress || 0}%`;
  return `⏳ ${no}${d.title} — ${tx(STATUS[d.status] || d.status)} · ${d.progress || 0}%${d.deadline ? " · " + tx("الموعد {date}", { date: fmtDM(d.deadline) }) : ""}`;
}
const lateText = (n) => n <= 1 ? tx("متأخرة يوم") : n === 2 ? tx("متأخرة يومين") : n <= 10 ? tx("متأخرة {n} أيام", { n }) : tx("متأخرة {n} يوم", { n });
const digestText = (pid, uid, field) => digestItems(pid, uid, field).map(digestLine).join("\n");

async function weeklyRefresh() {
  state.wu.loadedWeek = null;
  // don't wipe a form someone is typing in; the compiled view and the periods list refresh live
  if (currentRoute().page === "weekly" && state.wu.tab !== "write") renderWeekly();
}
async function periodsRefresh() {
  state.wu.periods = null;
  if (currentRoute().page === "weekly" && state.wu.tab !== "write") renderWeekly();
}
async function renderWeekly() {
  const W = state.wu;
  if (!W.periods) { try { await loadPeriods(); } catch { W.periods = []; } if (currentRoute().page !== "weekly") return; }
  if (!W.week || !periodList().some((p) => p.start === W.week)) W.week = currentPeriod().start;
  W.tab ||= "write";
  if (W.tab === "periods" && !state.me.is_admin) W.tab = "write";
  const projects = state.projects.filter((p) => p.status !== "archived");
  if (!W.project || !projects.some((p) => p.id === W.project)) W.project = projects[0]?.id || null;
  $("#view").innerHTML = `
    <div class="page-head hero"><div><h1>التقرير الأسبوعي</h1><p>${tx("كل واحد يكتب تحديثاته لكل مشروع، والسستم بيجمعها في ملف واحد. الأسبوع من الاتنين للاتنين، إلا لو الأدمن حدد فترة تانية.")}</p></div>
    <div class="wu-bar">
      <label class="field"><span>${tx("الفترة")}</span><select class="input" id="wu-week">${weekOptions(W.week)}</select></label>
      <div class="tabs" role="tablist"><span class="pill-bg"></span>
        <button class="tab ${W.tab === "write" ? "on" : ""}" data-wtab="write">${icon("edit", "sm")}${tx("تحديثاتي")}</button>
        <button class="tab ${W.tab === "file" ? "on" : ""}" data-wtab="file">${icon("report", "sm")}${tx("الملف المجمّع")}</button>
        ${state.me.is_admin ? `<button class="tab ${W.tab === "periods" ? "on" : ""}" data-wtab="periods">${icon("calendar", "sm")}${tx("الفترات")}</button>` : ""}
      </div>
    </div></div>
    <div id="wu-body"><div class="lb-skel">${"<i></i>".repeat(4)}</div></div>`;
  placeTabPill($("#view"));
  $("#wu-week").onchange = (e) => { W.week = e.target.value; renderWeekly(); };
  $$("[data-wtab]").forEach((b) => b.onclick = () => { W.tab = b.dataset.wtab; renderWeekly(); });
  if (W.tab === "periods") return weeklyPeriods();
  try { await loadWeekly(W.week); } catch (e) { $("#wu-body").innerHTML = `<div class="empty"><b>${esc(friendly(e))}</b></div>`; return; }
  if (currentRoute().page !== "weekly") return;
  if (!projects.length) { $("#wu-body").innerHTML = `<div class="empty"><div class="ill">${icon("projects")}</div><b>${tx("مفيش مشاريع لسه")}</b>${tx("اعمل مشروع الأول من صفحة المشاريع.")}</div>`; return; }
  (W.tab === "write" ? weeklyWrite : weeklyFile)(projects);
}

// Admin: custom report periods (e.g. a sprint, or a week that starts another day)
function weeklyPeriods() {
  const W = state.wu, t = cairoToday();
  const list = W.periods || [];
  $("#wu-body").innerHTML = `
    <div class="card-box">
      <div class="wu-form-head"><div><h3>${icon("calendar", "sm")}${tx("فترات التقرير")}</h3>
        <small>${tx("الافتراضي إن التقرير أسبوعي من الاتنين للاتنين. لو عايز تغيّر التوقيت (سبرنت أسبوعين مثلاً، أو أسبوع بيبدأ يوم تاني) حدد الفترة هنا وهتحل محل الأسابيع اللي بتتقاطع معاها.")}</small></div>
        <button class="btn primary" id="rp-new">${icon("plus", "sm")}${tx("فترة جديدة")}</button></div>
      ${list.length ? `<div class="rp-list">${list.map((p) => {
        const P = { start: p.start_date, end: p.end_date, name: p.name, custom: true, incl: true };
        const st = inPeriod(P, t) ? ["ok", tx("الحالية")] : p.start_date > t ? ["soon", tx("جاية")] : ["no", tx("خلصت")];
        return `<div class="rp-row">
          <div class="rp-main"><b>${esc(p.name || tx("فترة بدون اسم"))}</b><span>${periodRange(P)} · ${tx("{n} يوم", { n: Math.round((new Date(p.end_date) - new Date(p.start_date)) / 864e5) + 1 })}</span></div>
          <span class="wu-st ${st[0]}">${st[1]}</span>
          <button class="icon-btn" data-rp-edit="${p.id}" title="${tx("تعديل")}" aria-label="${tx("تعديل")}">${icon("edit", "sm")}</button>
          <button class="icon-btn" data-rp-del="${p.id}" title="${tx("مسح")}" aria-label="${tx("مسح")}">${icon("trash", "sm")}</button>
        </div>`; }).join("")}</div>`
      : `<div class="empty" style="padding:28px 10px"><div class="ill">${icon("calendar")}</div><b>${tx("مفيش فترات مخصّصة")}</b>${tx("التقرير ماشي بالأسبوع العادي من الاتنين للاتنين.")}</div>`}
    </div>`;
  $("#rp-new").onclick = () => openPeriodModal();
  $$("[data-rp-edit]").forEach((b) => b.onclick = () => openPeriodModal(list.find((p) => p.id === b.dataset.rpEdit)));
  $$("[data-rp-del]").forEach((b) => b.onclick = async () => {
    const p = list.find((x) => x.id === b.dataset.rpDel);
    const ok = await confirmDialog({ title: tx("تمسح الفترة دي؟"), body: tx("التحديثات اللي اتكتبت فيها مش هتتمسح، والأيام دي هترجع للأسبوع العادي."), ok: "مسح" });
    if (!ok) return;
    const { error } = await sb.from("report_periods").delete().eq("id", p.id);
    if (error) return toast(friendly(error), true);
    W.periods = W.periods.filter((x) => x.id !== p.id); toast(tx("اتمسحت الفترة")); renderWeekly();
  });
}

function openPeriodModal(p = null) {
  const isNew = !p;
  const def = (() => { const cur = currentPeriod(); return { s: cur.end, e: addDays(cur.end, 13) }; })();
  const ov = openModal(`
    <h2>${isNew ? tx("فترة جديدة") : tx("تعديل الفترة")}</h2>
    <form id="rpf">
      <label class="field"><span>${tx("اسم الفترة (اختياري)")}</span><input class="input" name="name" maxlength="80" value="${esc(p?.name || "")}" placeholder="${tx("مثلاً: Sprint 12")}"></label>
      <div class="row2">
        <label class="field"><span>${tx("من")}</span><input class="input" type="date" name="start" required value="${p?.start_date || def.s}"></label>
        <label class="field"><span>${tx("لـ")}</span><input class="input" type="date" name="end" required value="${p?.end_date || def.e}"></label>
      </div>
      <small class="hint" id="rpf-len"></small>
      ${!isNew ? `<small class="hint">${tx("لو غيّرت يوم البداية، التحديثات اللي اتكتبت في الفترة دي هتتنقل معاها.")}</small>` : ""}
      <p class="err" id="rpf-err"></p>
      <div class="modal-foot"><span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn primary" type="submit">${isNew ? tx("إضافة الفترة") : tx("حفظ")}</button>
      </div>
    </form>`, { label: isNew ? tx("فترة جديدة") : tx("تعديل الفترة") });
  $("[data-close]", ov).onclick = closeModal;
  const f = $("#rpf", ov);
  const len = () => { const a = f.elements.start.value, b = f.elements.end.value; $("#rpf-len", ov).textContent = a && b && b > a ? tx("{n} يوم", { n: Math.round((new Date(b) - new Date(a)) / 864e5) + 1 }) : ""; };
  f.oninput = len; len();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const row = { name: f.elements.name.value.trim(), start_date: f.elements.start.value, end_date: f.elements.end.value };
    const err = (m) => { $("#rpf-err", ov).textContent = m; };
    if (!(row.end_date > row.start_date)) return err(tx("تاريخ النهاية لازم يبقى بعد البداية"));
    if ((new Date(row.end_date) - new Date(row.start_date)) / 864e5 > 92) return err(tx("الفترة مينفعش تزيد عن 3 شهور"));
    const btn = e.submitter; btn.disabled = true;
    const q = isNew ? sb.from("report_periods").insert(row).select().single() : sb.from("report_periods").update(row).eq("id", p.id).select().single();
    const { data, error } = await q;
    btn.disabled = false;
    if (error || !data) return err(error?.code === "23P01" ? tx("الفترة دي متداخلة مع فترة تانية متحددة") : error?.code === "23505" ? tx("فيه حد كاتب تحديثات في نفس اليوم ده، اختار يوم بداية تاني") : error ? friendly(error) : tx("مش مسموح لك"));
    state.wu.periods = (state.wu.periods || []).filter((x) => x.id !== data.id).concat(data).sort((a, b) => b.start_date.localeCompare(a.start_date));
    if (!isNew && state.wu.week === p.start_date) state.wu.week = data.start_date;
    closeModal(); toast(isNew ? tx("اتضافت الفترة") : tx("اتحفظت الفترة")); renderWeekly();
  };
}

function weeklyWrite(projects) {
  const W = state.wu, me = state.me.id;
  const mine = W.rows.filter((r) => r.user_id === me);
  const row = mine.find((r) => r.project_id === W.project) || {};
  const draftKey = `${W.project}|${W.week}`;
  const draft = W.drafts[draftKey] || {};
  const autoOf = Object.fromEntries(AUTO_FIELDS.map((k) => [k, digestText(W.project, me, k)]));
  // an empty Project Update is filled from the tasks (same rule the compiled file uses)
  const val = (k) => draft[k] ?? (AUTO_FIELDS.includes(k) ? wuText(row, k) || autoOf[k] : row[k] ?? "");
  $("#wu-body").innerHTML = `
    <div class="wu-grid">
      <aside class="wu-projects card-box">
        <h3>${icon("projects", "sm")}${tx("المشروع")}</h3>
        ${projects.map((p) => { const done = mine.some((r) => r.project_id === p.id && wuFields().some(([k]) => wuText(r, k))); return `<button class="wu-proj ${p.id === W.project ? "on" : ""}" data-wproj="${p.id}" style="--c:${esc(p.color || "#0B6FC4")}"><i></i><span>${esc(p.name)}</span>${done ? `<em title="${tx("اتكتب")}">${icon("check", "sm")}</em>` : ""}</button>`; }).join("")}
      </aside>
      <form class="card-box wu-form" id="wu-form">
        <div class="wu-form-head"><div><h3>${esc(project(W.project)?.name || "")}</h3><small>${weekLabel(W.week)}</small></div>
          ${row.updated_at ? `<span class="wu-st ok">${tx("اتحفظ {t}", { t: timeAgo(row.updated_at) })}</span>` : `<span class="wu-st no">${tx("لسه ماتكتبش")}</span>`}</div>
        ${wuFields().map(([k, label, hint]) => `
          <label class="field wu-field f-${k}"><span><b class="wu-tag">${label}</b> ${tx(hint)}</span>
            <textarea class="input" name="${k}" rows="4" maxlength="5000" placeholder="${k === "project_update" ? tx("مفيش تاسكات خلصت أو قربت تخلص ليك في المشروع ده الفترة دي — اكتب اللي عملته") : tx("كل نقطة في سطر لوحدها")}">${esc(val(k))}</textarea>
            ${autoOf[k] ? `<span class="wu-auto">${icon(k === "lows" ? "flame" : "tasks", "sm")}${tx(k === "lows" ? "{n} تاسك متأخرة من قائمة مهامك" : "{n} تاسك من قائمة مهامك", { n: digestItems(W.project, me, k).length })} <button type="button" class="wu-link" data-refill="${k}">${tx("املاها تاني من التاسكات")}</button></span>` : ""}</label>`).join("")}
        <p class="err" id="wu-err"></p>
        <div class="modal-foot">
          ${row.id ? `<button type="button" class="btn danger ghost" id="wu-del">${icon("trash", "sm")}${tx("مسح تحديثاتي للمشروع ده")}</button>` : ""}
          <span class="spacer"></span>
          <button class="btn primary" type="submit">${icon("check", "sm")}${row.id ? tx("حفظ التعديل") : tx("حفظ التحديثات")}</button>
        </div>
      </form>
    </div>`;
  $$("[data-wproj]").forEach((b) => b.onclick = () => { W.project = b.dataset.wproj; weeklyWrite(projects); });
  const form = $("#wu-form");
  form.oninput = () => { W.drafts[draftKey] = Object.fromEntries(wuFields().map(([k]) => [k, form.elements[k].value])); };
  $$("[data-refill]", form).forEach((b) => b.onclick = () => { const k = b.dataset.refill; form.elements[k].value = autoOf[k]; form.oninput(); form.elements[k].focus(); });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const vals = Object.fromEntries(wuFields().map(([k]) => [k, form.elements[k].value.trim()]));
    if (!Object.values(vals).some(Boolean)) { $("#wu-err").textContent = tx("اكتب في خانة واحدة على الأقل"); return; }
    const btn = e.submitter; btn.disabled = true;
    const { error } = await sb.from("weekly_updates").upsert({ project_id: W.project, week_start: W.week, user_id: me, ...vals }, { onConflict: "project_id,week_start,user_id" });
    btn.disabled = false;
    if (error) { $("#wu-err").textContent = friendly(error); return; }
    delete W.drafts[draftKey];
    await loadWeekly(W.week);
    toast(tx("اتحفظت تحديثات {p}", { p: project(W.project)?.name || "" }));
    weeklyWrite(projects);
  };
  const del = $("#wu-del");
  if (del) del.onclick = async () => {
    const ok = await confirmDialog({ title: tx("تمسح تحديثاتك للمشروع ده؟"), ok: "مسح" }); if (!ok) return;
    const { error } = await sb.from("weekly_updates").delete().eq("id", row.id);
    if (error) return toast(friendly(error), true);
    delete W.drafts[draftKey]; await loadWeekly(W.week); weeklyWrite(projects);
  };
}

const wuLines = (text) => text.split(/\n+/).map((l) => l.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean);
function weeklyCompiled(projects) {
  const W = state.wu;
  const nameOf = (uid) => profile(uid)?.full_name || "";
  return projects.map((p) => {
    const rows = W.rows.filter((r) => r.project_id === p.id && wuFields().some(([k]) => wuText(r, k)))
      .sort((a, b) => nameOf(a.user_id).localeCompare(nameOf(b.user_id), "ar"));
    // anyone who left Project Update / Lows empty gets lines generated from their tasks
    // (one line per task, all of its assignees named)
    const people = new Set(rows.map((r) => r.user_id));
    const autoFor = (k) => {
      const wrote = new Set(rows.filter((r) => wuText(r, k)).map((r) => r.user_id));
      const byTask = new Map();
      for (const d of digestItems(p.id, null, k)) {
        if (wrote.has(d.user_id)) continue;
        people.add(d.user_id);
        const e = byTask.get(d.task_id) || { d, who: [] };
        e.who.push(nameOf(d.user_id)); byTask.set(d.task_id, e);
      }
      return [...byTask.values()].map(({ d, who }) => ({ t: digestLine(d), who: who.filter(Boolean).join("، "), auto: true }));
    };
    const fields = wuFields(), keys = fields.map(([k]) => k);
    const auto = Object.fromEntries(AUTO_FIELDS.filter((k) => keys.includes(k)).map((k) => [k, autoFor(k)]));
    const sections = fields.map(([k, label]) => ({ k, label, items: [
      ...rows.flatMap((r) => wuLines(r[k] || "").map((t) => ({ t, who: nameOf(r.user_id) }))),
      ...(auto[k] || []),
    ] }));
    const autoN = Object.values(auto).reduce((n, a) => n + a.length, 0);
    return { p, rows, auto: autoN, people: people.size, sections };
  }).filter((x) => x.rows.length || x.auto);
}

function weeklyFile(projects) {
  const W = state.wu;
  W.fileProjects ||= "all";
  const data = weeklyCompiled(projects).filter((x) => W.fileProjects === "all" || x.p.id === W.fileProjects);
  const contributors = new Set(W.rows.map((r) => r.user_id));
  $("#wu-body").innerHTML = `
    <div class="wu-file-bar">
      <label class="field" style="margin:0"><span>${tx("المشاريع")}</span><select class="input" id="wu-fp"><option value="all">${tx("كل المشاريع")}</option>${projects.map((p) => `<option value="${p.id}" ${W.fileProjects === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <span class="meta" style="margin:0">${tx("{n} شاركوا في الأسبوع ده", { n: contributors.size })}</span>
      <span class="spacer"></span>
      <button class="btn ghost" id="wu-doc" ${data.length ? "" : "disabled"}>${icon("download", "sm")}${tx("تحميل Word")}</button>
      <button class="btn ghost" id="wu-ppt" ${data.length ? "" : "disabled"}>${icon("board", "sm")}${tx("تحميل PowerPoint")}</button>
      <button class="btn primary" id="wu-pdf" ${data.length ? "" : "disabled"}>${icon("printer", "sm")}${tx("تحميل PDF")}</button>
    </div>
    ${data.length ? `<div class="card-box wu-preview">${weeklyDocHtml(data, false)}</div>`
      : `<div class="empty"><div class="ill">${icon("report")}</div><b>${tx("لسه محدش كتب تحديثات للأسبوع ده")}</b>${tx("أول ما حد يكتب من تبويب «تحديثاتي» هتظهر هنا.")}</div>`}`;
  $("#wu-fp").onchange = (e) => { W.fileProjects = e.target.value; weeklyFile(projects); };
  const fname = `Weekly-Report-${W.week}_to_${periodOf(W.week).end}`;
  $("#wu-pdf").onclick = () => printDoc(weeklyDocHtml(data, true), fname);
  $("#wu-doc").onclick = () => downloadWord(weeklyDocHtml(data, true, true), fname);
  $("#wu-ppt").onclick = async (e) => {
    const b = e.currentTarget, html = b.innerHTML; b.disabled = true; b.innerHTML = `<span class="spinner sm"></span>${tx("بيتجهز…")}`;
    try { await downloadWeeklyPptx(data, fname); toast(tx("اتحمّل ملف الباوربوينت")); }
    catch (ex) { console.error(ex); toast(friendly(ex), true); }
    b.disabled = false; b.innerHTML = html;
  };
}

/* ---------- Weekly report → PowerPoint (built in the browser with PptxGenJS) ---------- */
const PPTX_SRC = "https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js";
let pptxLib = null;
function loadPptx() {
  if (window.PptxGenJS) return Promise.resolve(window.PptxGenJS);
  return pptxLib ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = PPTX_SRC; s.onload = () => res(window.PptxGenJS); s.onerror = () => { pptxLib = null; rej(new Error(tx("مقدرناش نحمّل أداة الباوربوينت، جرّب تاني"))); };
    document.head.append(s);
  });
}
const toDataUrl = (url) => fetch(url).then((r) => r.blob()).then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }));
// the header's brand gradient, painted once as a slide background
function brandBackdrop(rtl, accent = null) {
  const c = document.createElement("canvas"); c.width = 1920; c.height = 1080;
  const g = c.getContext("2d");
  const lin = g.createLinearGradient(0, 0, 1920, 700);
  [[0, "#052B57"], [.4, "#0656A3"], [.72, "#0870C8"], [1, "#2F6ACB"]].forEach(([o, col]) => lin.addColorStop(o, col));
  g.fillStyle = lin; g.fillRect(0, 0, 1920, 1080);
  const glow = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, 1920, 1080); };
  glow(rtl ? 1650 : 270, -120, 900, "rgba(255,255,255,.20)");
  glow(rtl ? 380 : 1540, 1250, 900, "rgba(124,92,230,.38)");
  if (accent) glow(rtl ? 300 : 1620, 300, 700, accent + "55");
  // faint sun rays (the Ibnsina symbol)
  const cx = rtl ? 300 : 1620, cy = 540;
  g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 10; g.lineCap = "round";
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170); g.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420); g.stroke(); }
  return c.toDataURL("image/jpeg", 0.86);
}

async function downloadWeeklyPptx(data, fname) {
  const Pptx = await loadPptx();
  const rtl = document.documentElement.dir === "rtl";
  const pres = new Pptx();
  pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
  pres.author = state.me.full_name; pres.company = "Ibnsina Pharma"; pres.title = tx("التقرير الأسبوعي");
  pres.rtlMode = rtl;
  const W = 13.333, H = 7.5, M = 0.7;
  const FONT = rtl ? "Segoe UI" : "Segoe UI";
  const INK = "142037", MUTED = "6B7A93", LINE = "E4EAF2";
  const hasAr = (t) => /[؀-ۿ]/.test(t);
  const dirOf = (t) => (hasAr(t) || (rtl && !/[A-Za-z]/.test(t))) ? { align: "right", rtlMode: true } : { align: "left", rtlMode: false };
  const pageAlign = rtl ? "right" : "left";
  const hex = (c) => (c || "#0B6FC4").replace("#", "").slice(0, 6).toUpperCase();
  const period = weekLabel(state.wu.week);
  const [logo, bgTitle] = await Promise.all([toDataUrl("assets/logo-white.png"), Promise.resolve(brandBackdrop(rtl))]);
  const SEC = { project_update: "6D28D9", highs: "128257", lows: "C9303B", sprint: "0472C4", bugs: "B45309" };
  let pageNo = 0;
  const footer = (s, projName) => {
    pageNo++;
    s.addShape(pres.ShapeType.line, { x: M, y: H - 0.62, w: W - 2 * M, h: 0, line: { color: LINE, width: 0.75 } });
    s.addText(`${projName ? projName + "  ·  " : ""}${period}`, { x: M, y: H - 0.55, w: W - 2 * M - 1, h: 0.35, fontFace: FONT, fontSize: 10, color: MUTED, align: pageAlign, rtlMode: rtl });
    s.addText(String(pageNo), { x: rtl ? M : W - M - 0.8, y: H - 0.55, w: 0.8, h: 0.35, fontFace: FONT, fontSize: 10, bold: true, color: MUTED, align: rtl ? "left" : "right" });
  };

  // 1) cover
  {
    const s = pres.addSlide(); pageNo++;
    s.background = { data: bgTitle };
    s.addImage({ data: logo, x: rtl ? W - M - 2.6 : M, y: 0.6, w: 2.6, h: 2.6 * 162 / 440 });
    s.addText(tx("التقرير الأسبوعي"), { x: M, y: 2.55, w: W - 2 * M, h: 1.1, fontFace: FONT, fontSize: 48, bold: true, color: "FFFFFF", align: pageAlign, rtlMode: rtl });
    s.addText(period, { x: M, y: 3.6, w: W - 2 * M, h: 0.6, fontFace: FONT, fontSize: 22, color: "D6E6FA", align: pageAlign, rtlMode: rtl });
    s.addShape(pres.ShapeType.roundRect, { x: rtl ? W - M - 1.2 : M, y: 4.45, w: 1.2, h: 0.08, fill: { color: "FFFFFF", transparency: 25 }, rectRadius: 0.04, line: { type: "none" } });
    const people = new Set(data.flatMap((d) => d.sections.flatMap((x) => x.items.map((i) => i.who))).filter(Boolean)).size;
    s.addText(tx("{p} مشروع  ·  {n} مشارك", { p: data.length, n: people }), { x: M, y: 4.75, w: W - 2 * M, h: 0.45, fontFace: FONT, fontSize: 15, color: "BFD6F2", align: pageAlign, rtlMode: rtl });
    s.addText("Digital Team Tasks Tracker", { x: M, y: H - 0.9, w: W - 2 * M, h: 0.4, fontFace: FONT, fontSize: 11, color: "9EBBE0", align: pageAlign, charSpacing: 2 });
  }

  // 2) agenda
  {
    const s = pres.addSlide(); s.background = { color: "FFFFFF" };
    s.addText(tx("المحتوى"), { x: M, y: 0.55, w: W - 2 * M, h: 0.8, fontFace: FONT, fontSize: 30, bold: true, color: INK, align: pageAlign, rtlMode: rtl });
    s.addShape(pres.ShapeType.roundRect, { x: rtl ? W - M - 0.9 : M, y: 1.35, w: 0.9, h: 0.07, fill: { color: "0656A3" }, rectRadius: 0.03, line: { type: "none" } });
    const cols = data.length > 6 ? 2 : 1, perCol = Math.ceil(data.length / cols), colW = (W - 2 * M - (cols - 1) * 0.5) / cols;
    data.forEach(({ p, people }, i) => {
      const c = Math.floor(i / perCol), r = i % perCol;
      const x = rtl ? W - M - (c + 1) * colW - c * 0.5 : M + c * (colW + 0.5), y = 1.85 + r * 0.78;
      s.addShape(pres.ShapeType.roundRect, { x, y, w: colW, h: 0.64, fill: { color: "F6F8FC" }, line: { color: LINE, width: 0.75 }, rectRadius: 0.1 });
      s.addShape(pres.ShapeType.roundRect, { x: rtl ? x + colW - 0.62 : x + 0.14, y: y + 0.12, w: 0.48, h: 0.4, fill: { color: hex(p.color) }, rectRadius: 0.08, line: { type: "none" } });
      s.addText(String(i + 1).padStart(2, "0"), { x: rtl ? x + colW - 0.62 : x + 0.14, y: y + 0.12, w: 0.48, h: 0.4, fontFace: FONT, fontSize: 13, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
      s.addText(p.name, { x: rtl ? x + 1.6 : x + 0.8, y, w: colW - 2.45, h: 0.64, fontFace: FONT, fontSize: 16, bold: true, color: INK, valign: "middle", ...dirOf(p.name) });
      s.addText(tx("{n} شاركوا", { n: people }), { x: rtl ? x + 0.15 : x + colW - 1.6, y, w: 1.45, h: 0.64, fontFace: FONT, fontSize: 11, color: MUTED, valign: "middle", align: rtl ? "left" : "right", rtlMode: rtl });
    });
    footer(s);
  }

  // 3) per project: a title slide, then its sections (long sections continue on the next slide)
  for (const { p, people, sections } of data) {
    const col = hex(p.color);
    {
      const s = pres.addSlide(); pageNo++;
      s.background = { data: brandBackdrop(rtl, "#" + col) };
      s.addShape(pres.ShapeType.roundRect, { x: rtl ? W - M - 0.16 : M, y: 2.35, w: 0.16, h: 2.3, fill: { color: col }, rectRadius: 0.06, line: { type: "none" } });
      const tx0 = rtl ? M : M + 0.45, tw = W - 2 * M - 0.45;
      s.addText(tx("المشروع"), { x: tx0, y: 2.25, w: tw, h: 0.45, fontFace: FONT, fontSize: 14, color: "BFD6F2", align: pageAlign, rtlMode: rtl, charSpacing: 1 });
      s.addText(p.name, { x: tx0, y: 2.7, w: tw, h: 1.3, fontFace: FONT, fontSize: 44, bold: true, color: "FFFFFF", valign: "top", fit: "shrink", ...dirOf(p.name), align: pageAlign });
      const lead = profile(p.lead_id)?.full_name;
      // one fact per line so Arabic and English names never get mixed up in one line
      [period, lead ? `${tx("المسؤول")}: ${lead}` : null, tx("{n} شاركوا", { n: people })].filter(Boolean).forEach((line, i) =>
        s.addText(line, { x: tx0, y: 4.1 + i * 0.42, w: tw, h: 0.4, fontFace: FONT, fontSize: 15, color: i ? "BFD6F2" : "D6E6FA", align: pageAlign, rtlMode: rtl }));
      s.addImage({ data: logo, x: rtl ? M : W - M - 1.5, y: H - 0.95, w: 1.5, h: 1.5 * 162 / 440 });
    }
    const filled = sections.filter((x) => x.items.length);
    const empty = sections.filter((x) => !x.items.length);
    for (const sec of filled) {
      // paginate by an estimate of wrapped lines
      const pages = []; let cur = [], lines = 0;
      for (const it of sec.items) {
        const n = Math.max(1, Math.ceil((it.t.length + it.who.length + 4) / 95));
        if (cur.length && lines + n > 10) { pages.push(cur); cur = []; lines = 0; }
        cur.push(it); lines += n;
      }
      if (cur.length) pages.push(cur);
      pages.forEach((items, pi) => {
        const s = pres.addSlide(); s.background = { color: "FFFFFF" };
        const sc = SEC[sec.k] || "0656A3";
        s.addShape(pres.ShapeType.rect, { x: rtl ? W - 0.12 : 0, y: 0, w: 0.12, h: H, fill: { color: col }, line: { type: "none" } });
        s.addText(p.name, { x: M, y: 0.42, w: W - 2 * M, h: 0.35, fontFace: FONT, fontSize: 12, bold: true, color: col, ...dirOf(p.name), align: pageAlign });
        s.addText(sec.label.toUpperCase() + (pages.length > 1 ? `  (${pi + 1}/${pages.length})` : ""), { x: M, y: 0.78, w: W - 2 * M, h: 0.7, fontFace: FONT, fontSize: 28, bold: true, color: INK, align: pageAlign, charSpacing: 1 });
        s.addShape(pres.ShapeType.roundRect, { x: rtl ? W - M - 0.9 : M, y: 1.5, w: 0.9, h: 0.07, fill: { color: sc }, rectRadius: 0.03, line: { type: "none" } });
        const paras = [];
        items.forEach((it, i) => {
          const d = dirOf(it.t);
          paras.push({ text: it.t, options: { ...d, bullet: { code: "25CF", indent: 18 }, color: INK, fontSize: 16, breakLine: false, paraSpaceBefore: i ? 9 : 0 } });
          paras.push({ text: `   — ${it.who}${it.auto ? " · " + tx("تلقائي") : ""}`, options: { ...d, color: MUTED, fontSize: 12, breakLine: true } });
        });
        s.addText(paras, { x: M, y: 1.85, w: W - 2 * M, h: H - 2.65, fontFace: FONT, valign: "top", lineSpacingMultiple: 1.12, fit: "shrink" });
        footer(s, p.name);
      });
    }
    if (empty.length && filled.length) {
      // one calm line at the end of the project for sections nobody filled
      const last = pres.addSlide(); last.background = { color: "FFFFFF" };
      last.addShape(pres.ShapeType.rect, { x: rtl ? W - 0.12 : 0, y: 0, w: 0.12, h: H, fill: { color: col }, line: { type: "none" } });
      last.addText(p.name, { x: M, y: 0.42, w: W - 2 * M, h: 0.35, fontFace: FONT, fontSize: 12, bold: true, color: col, ...dirOf(p.name), align: pageAlign });
      last.addText(tx("أقسام من غير تحديثات الفترة دي"), { x: M, y: 0.78, w: W - 2 * M, h: 0.7, fontFace: FONT, fontSize: 24, bold: true, color: INK, align: pageAlign, rtlMode: rtl });
      empty.forEach((e, i) => {
        const x = rtl ? W - M - (i + 1) * 2.55 + 0.25 : M + i * 2.55;
        last.addShape(pres.ShapeType.roundRect, { x, y: 1.9, w: 2.3, h: 0.7, fill: { color: "F6F8FC" }, line: { color: LINE, width: 0.75 }, rectRadius: 0.12 });
        last.addText(e.label, { x, y: 1.9, w: 2.3, h: 0.7, fontFace: FONT, fontSize: 14, bold: true, color: SEC[e.k] || INK, align: "center", valign: "middle" });
      });
      footer(last, p.name);
    }
  }

  // 4) closing
  {
    const s = pres.addSlide(); s.background = { data: bgTitle };
    s.addImage({ data: logo, x: (W - 3) / 2, y: 2.3, w: 3, h: 3 * 162 / 440 });
    s.addText(tx("شكراً"), { x: M, y: 3.6, w: W - 2 * M, h: 0.9, fontFace: FONT, fontSize: 36, bold: true, color: "FFFFFF", align: "center", rtlMode: rtl });
    s.addText(`Digital Team  ·  ${period}`, { x: M, y: 4.45, w: W - 2 * M, h: 0.5, fontFace: FONT, fontSize: 14, color: "BFD6F2", align: "center", rtlMode: rtl });
  }
  await pres.writeFile({ fileName: fname + ".pptx" });
}

// one document: project name, then its 4 sections with everyone's points
function weeklyDocHtml(data, forFile, word = false) {
  const head = `<div class="pd-head">${word ? "" : `<img src="assets/logo-white.png" alt="">`}<div><b>${tx("التقرير الأسبوعي")}</b><span>${weekLabel(state.wu.week)}</span></div>${forFile ? `<small>${tx("اتطبع {date}", { date: new Date().toLocaleString(LOCALE(), { dateStyle: "medium", timeStyle: "short" }) })}</small>` : ""}</div>`;
  return (forFile ? head : "") + data.map(({ p, people, sections }) => `
    <section class="wu-proj-sec">
      <h2 class="wu-ph" style="--c:${esc(p.color || "#0B6FC4")}">${esc(p.name)}<small>${tx("{n} شاركوا", { n: people })}</small></h2>
      ${sections.map((s) => `
        <div class="wu-sec s-${s.k}">
          <h4>${s.label}</h4>
          ${s.items.length ? `<ul>${s.items.map((i) => `<li><span dir="auto">${esc(i.t)}</span> <em>— ${esc(i.who)}${i.auto ? ` · ${tx("تلقائي")}` : ""}</em></li>`).join("")}</ul>` : `<p class="wu-none">—</p>`}
        </div>`).join("")}
    </section>`).join("");
}

function downloadWord(bodyHtml, name) {
  const rtl = document.documentElement.dir === "rtl";
  const html = `<!DOCTYPE html><html dir="${rtl ? "rtl" : "ltr"}" lang="${LANG}"><head><meta charset="utf-8"><title>${esc(name)}</title>
  <style>
    body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#142037;font-size:11pt;direction:${rtl ? "rtl" : "ltr"}}
    .pd-head{background:#0472C4;color:#fff;padding:12pt 14pt;margin-bottom:10pt}
    .pd-head b{display:block;font-size:16pt}.pd-head span,.pd-head small{font-size:10pt}
    h2{font-size:15pt;color:#0B3B66;border-bottom:2pt solid #0472C4;padding-bottom:3pt;margin:18pt 0 6pt}
    h2 small{font-size:9pt;color:#6B7A93;font-weight:normal;margin:0 8pt}
    h4{font-size:12pt;margin:10pt 0 3pt;color:#0472C4}
    ul{margin:0 0 4pt;padding-${rtl ? "right" : "left"}:18pt} li{margin:2pt 0} em{color:#6B7A93;font-style:normal;font-size:9.5pt}
    .s-project_update h4{color:#6D28D9}.s-highs h4{color:#128257}.s-lows h4{color:#C9303B}.s-sprint h4{color:#0472C4}.s-bugs h4{color:#B45309}
  </style></head><body>${bodyHtml}</body></html>`;
  const blob = new Blob(["﻿", html], { type: "application/msword" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name + ".doc";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function renderSettings() {
  const themes = [
    ["light", "فاتح", ""],
    ["dark", "داكن", ""],
    ["system", "حسب الجهاز", "بيتبع إعدادات جهازك تلقائيًا."],
  ];
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>الإعدادات</h1><p>تخصيص شكل ولغة النظام.</p></div></div>
    <div class="settings">
      <section class="set-card">
        <div class="set-head"><div class="ico">${icon("globe")}</div><div><h3>اللغة</h3><p>اختار لغة الواجهة.</p></div></div>
        <div class="choice-grid two" role="radiogroup" aria-label="اللغة">
          <button class="choice ${LANG === "ar" ? "on" : ""}" data-lang="ar" role="radio" aria-checked="${LANG === "ar"}">
            <span class="glyph" lang="ar">ع</span><b lang="ar">العربية</b>${LANG === "ar" ? `<span class="tick">${icon("check", "sm")}</span>` : ""}</button>
          <button class="choice ${LANG === "en" ? "on" : ""}" data-lang="en" role="radio" aria-checked="${LANG === "en"}">
            <span class="glyph" lang="en">Aa</span><b lang="en">English</b>${LANG === "en" ? `<span class="tick">${icon("check", "sm")}</span>` : ""}</button>
        </div>
      </section>
      <section class="set-card">
        <div class="set-head"><div class="ico">${icon("palette")}</div><div><h3>المظهر</h3><p>${THEME === "system" ? "بيتبع إعدادات جهازك تلقائيًا." : ""}</p></div></div>
        <div class="choice-grid three" role="radiogroup" aria-label="المظهر">
          ${themes.map(([k, l]) => `
            <button class="choice theme ${THEME === k ? "on" : ""}" data-theme-pick="${k}" role="radio" aria-checked="${THEME === k}">
              <span class="preview p-${k}" aria-hidden="true"><i class="pv-side"></i><i class="pv-line"></i><i class="pv-line short"></i><i class="pv-card"></i></span>
              <b>${l}</b>${THEME === k ? `<span class="tick">${icon("check", "sm")}</span>` : ""}</button>`).join("")}
        </div>
      </section>
      ${navLayoutCardHtml()}
      <section class="set-card">
        <div class="set-head"><div class="ico">${icon("user")}</div><div><h3>حسابي</h3><p></p></div></div>
        <div class="me-row">
          ${avatar(state.me, "lg")}
          <div class="grow"><b>${esc(state.me.full_name)}</b><small>${esc(state.me.job_title || "")} · <span dir="ltr">${esc(state.me.username)}</span></small></div>
          ${"birth_date" in state.me ? `<label class="bd-field"><span>${tx("تاريخ الميلاد")}</span><input class="input sm" type="date" id="set-bday" value="${esc(state.me.birth_date || "")}" max="${cairoToday()}" min="1930-01-01"></label>` : ""}
          <button class="btn sm" id="set-photo">${icon("user", "sm")}<span>تغيير صورتي</span></button>
          <button class="btn sm" id="set-pass">${icon("lock", "sm")}<span>تغيير كلمة السر</span></button>
        </div>
      </section>
      <section class="set-card">
        <div class="set-head"><div class="ico">${icon("bell")}</div><div><h3>إشعارات الجهاز</h3><p>توصلك الرسايل والمهام الجديدة حتى والسستم مقفول.</p></div></div>
        <div class="push-row" id="push-row"></div>
      </section>
      ${calendarCardHtml()}
      ${workCalCardHtml()}
      <p class="meta">الإعدادات دي محفوظة مع حسابك، وبتطبق على أي جهاز تدخل منه.</p>
    </div>`;
  fillPushRow();
  wireCalendarCard();
  const wco = $("#wc-open"); if (wco) wco.onclick = () => openWorkCalendar();
  $$("[data-nav-pick]").forEach((b) => b.onclick = () => { if (b.getAttribute("aria-checked") !== "true") setNavPref(b.dataset.navPick); });
  $$("[data-lang]").forEach((b) => b.onclick = () => {
    if (b.dataset.lang === LANG) return;
    setLang(b.dataset.lang);
    savePrefs();
    renderShell();
    toast(tx("اتحفظت الإعدادات"));
  });
  $$("[data-theme-pick]").forEach((b) => b.onclick = () => {
    setTheme(b.dataset.themePick);
    savePrefs();
    state.animate = false; route();
    toast(tx("اتحفظت الإعدادات"));
  });
  $("#set-pass").onclick = () => openPasswordModal(state.me);
  const sbd = $("#set-bday");
  if (sbd) sbd.onchange = async () => {
    const v = sbd.value || null;
    const { error } = await sb.from("profiles").update({ birth_date: v }).eq("id", state.me.id);
    if (error) return toast(friendly(error), true);
    state.me.birth_date = v; await loadProfiles(); state.me = profile(state.me.id); renderBirthday();
    toast(v ? tx("اتحفظ تاريخ ميلادك 🎂") : tx("اتشال تاريخ الميلاد"));
  };
  $("#set-photo").onclick = () => pickPhoto(async (file) => {
    try { await uploadAvatar(state.me.id, file); await loadProfiles(); state.animate = false; route(); toast("اتغيرت الصورة"); }
    catch (e) { toast(friendly(e), true); }
  });
}

/* =====================================================================
   Team performance
   ===================================================================== */
function statsFor(userId) {
  const mine = state.tasks.filter((t) => t.assignees.includes(userId));
  const done = mine.filter((t) => t.status === "done");
  const open = mine.filter((t) => t.status !== "done");
  const withDl = done.filter((t) => t.deadline);
  const onTime = withDl.filter((t) => t.completed_at && lateDays(t.deadline, ymd(new Date(t.completed_at))) === 0);
  const avg = open.length ? Math.round(open.reduce((s, t) => s + t.progress, 0) / open.length) : null;
  const projects = [...new Set(open.map((t) => t.project_id).filter(Boolean))].map(project).filter(Boolean);
  return {
    done: done.length, open: open.length, overdue: open.filter(isOverdue).length, avg, projects,
    onTimeRate: withDl.length ? Math.round((onTime.length / withDl.length) * 100) : null,
    blocked: open.filter((t) => t.status === "blocked").length,
  };
}

function renderTeam() {
  const me = state.me;
  let members = me.is_admin ? state.profiles.filter((p) => p.id !== me.id) : descendants(me.id);
  if (state.teamDirectOnly) members = members.filter((p) => p.manager_id === me.id);
  const rows = members.map((p) => ({ p, s: statsFor(p.id) }));
  const tot = rows.reduce((a, { s }) => ({ open: a.open + s.open, overdue: a.overdue + s.overdue, done: a.done + s.done, blocked: a.blocked + s.blocked }), { open: 0, overdue: 0, done: 0, blocked: 0 });
  rows.sort((a, b) => b.s.overdue - a.s.overdue || b.s.open - a.s.open);

  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>أداء الفريق</h1><p>${tx(state.teamDirectOnly ? "{n} موظف تحت إدارتك المباشرة" : "{n} موظف تحت إدارتك", { n: members.length })}</p></div>
      <label class="check" style="margin:0"><input type="checkbox" id="direct" ${state.teamDirectOnly ? "checked" : ""}> المباشرين فقط</label>
    </div>
    <div class="stats">
      <div class="stat"><div class="ico">${icon("inbox")}</div><b data-count="${tot.open}">${tot.open}</b><span>مهام مفتوحة</span></div>
      <div class="stat t-bad"><div class="ico">${icon("flame")}</div><b data-count="${tot.overdue}">${tot.overdue}</b><span>متأخرة</span></div>
      <div class="stat t-rev"><div class="ico">${icon("pause")}</div><b data-count="${tot.blocked}">${tot.blocked}</b><span>متوقفة</span></div>
      <div class="stat t-ok"><div class="ico">${icon("check")}</div><b data-count="${tot.done}">${tot.done}</b><span>مكتملة</span></div>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="t">
      <thead><tr><th>الموظف</th><th>شغال على</th><th>مفتوحة</th><th>متأخرة</th><th>مكتملة</th><th style="width:170px">متوسط الإنجاز</th><th>الالتزام بالمواعيد</th></tr></thead>
      <tbody>${rows.map(({ p, s }) => `
        <tr class="click ${p.active ? "" : "inactive"}" data-user="${p.id}" tabindex="0">
          <td><div class="person">${avatar(p)}<div><b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")}${profile(p.manager_id) ? " · " + esc(profile(p.manager_id).full_name) : ""}</small></div></div></td>
          <td><div style="display:flex;flex-direction:column;gap:3px">${s.projects.slice(0, 3).map(projChip).join("") || '<span class="meta" style="margin:0">—</span>'}</div></td>
          <td class="num">${s.open}</td>
          <td class="num ${s.overdue ? "bad" : ""}">${s.overdue}</td>
          <td class="num">${s.done}</td>
          <td>${s.avg === null ? `<span class="meta">—</span>` : `<span class="progress"><span class="bar"><i style="width:${s.avg}%"></i></span><span class="num">${s.avg}%</span></span>`}</td>
          <td class="num">${s.onTimeRate === null ? "—" : s.onTimeRate + "%"}</td>
        </tr>`).join("")}</tbody></table></div>`
      : `<div class="empty"><div class="ill">${icon("users")}</div><b>مفيش موظفين تحت إدارتك لسه</b>أضف موظفين من صفحة الموظفين.</div>`}`;

  $("#direct").onchange = (e) => { state.teamDirectOnly = e.target.checked; state.animate = true; route(); };
  $$("tr[data-user]").forEach((tr) => {
    const go = () => { state.view.status = "all"; state.view.project = ""; location.hash = `#/tasks?user=${tr.dataset.user}`; };
    tr.onclick = go;
    tr.onkeydown = (e) => { if (e.key === "Enter") go(); };
  });
}

/* =====================================================================
   Org chart
   ===================================================================== */
// someone with no team shows in the team of their direct manager (or the nearest manager above who has one)
const chartTeam = (p) => { let x = p, n = 0; while (x && n++ < 20) { if (x.team_id && teamById(x.team_id)) return x.team_id; x = profile(x.manager_id); } return null; };
// org chart by teams (DB v36): the company → each team → its manager → the members
function orgTeamsHtml(collapsed, levels) {
  const me = state.me.id;
  const card = (p) => {
    const see = canViewTasksOf(p.id);
    const open = see ? state.tasks.filter((t) => t.assignees.includes(p.id) && t.status !== "done").length : null;
    const late = see ? state.tasks.filter((t) => t.assignees.includes(p.id) && isOverdue(t)).length : 0;
    const stats = [open !== null ? `<span title="${tx("مهام مفتوحة")}">${icon("inbox", "sm")}${open}</span>` : "", late ? `<span class="bad" title="${tx("متأخرة")}">${icon("flame", "sm")}${late}</span>` : ""].join("");
    return `<div class="org-card ${p.id === me ? "me" : ""} ${p.active ? "" : "inactive"} ${see ? "link" : ""}" data-person="${p.id}" ${see ? 'tabindex="0" role="link"' : ""} dir="${LANG === "en" ? "ltr" : "rtl"}">
      ${p.id === me ? `<span class="me-tag">${p.gender === "female" ? "أنتِ" : "أنت"}</span>` : ""}
      ${avatar(p, "lg")}<b>${esc(p.full_name)}</b><small>${esc(p.job_title || "—")}</small>${stats ? `<div class="org-stats">${stats}</div>` : ""}</div>`;
  };
  const byName = (a, b) => a.full_name.localeCompare(b.full_name, "ar");
  const people = state.profiles.filter((p) => p.active);
  // someone with no team shows in the team of their direct manager (or the nearest manager above who has one)
  const membersOf = (tid) => people.filter((p) => chartTeam(p) === tid);
  // a team box → its manager → the people under them as in the reporting lines (manager_id),
  // with the teams below hanging under whoever their manager reports to (DB v37)
  const group = (key, name, color, mgr, members, subs = [], depth = 0) => {
    const inTeam = new Set(members.map((p) => p.id));
    const top = mgr;
    const kidsOf = (id) => members.filter((p) => p.manager_id === id && p.id !== top?.id).sort(byName);
    // people whose own manager isn't in this team hang under the team manager
    const loose = members.filter((p) => p.id !== top?.id && (!p.manager_id || p.manager_id === top?.id || p.manager_id === p.id || !inTeam.has(p.manager_id))).sort(byName);
    const subsUnder = new Map();
    subs.forEach((t) => { const m = profile(t.manager_id); const host = m && m.manager_id && inTeam.has(m.manager_id) && m.manager_id !== top?.id ? m.manager_id : "top"; if (!subsUnder.has(host)) subsUnder.set(host, []); subsUnder.get(host).push(t); });
    const subHtml = (list) => (list || []).map((t) => group(t.id, t.name, t.color, profile(t.manager_id), membersOf(t.id), depth < 20 ? subTeams(t.id).sort((a, b) => a.name.localeCompare(b.name, "ar")) : [], depth + 1)).join("");
    const seen = new Set();
    const person = (p, d = 0) => {
      if (seen.has(p.id) || d > 30) return ""; seen.add(p.id);
      const below = kidsOf(p.id).map((k) => person(k, d + 1)).join("") + subHtml(subsUnder.get(p.id));
      return `<li>${card(p)}${below ? `<ul>${below}</ul>` : ""}</li>`;
    };
    const roots = loose.map((p) => person(p)).join("");
    const rest = members.filter((p) => p.id !== top?.id && !seen.has(p.id)).filter((p, _, arr) => !arr.some((q) => q.id === p.manager_id)).map((p) => person(p)).join("") + members.filter((p) => p.id !== top?.id && !seen.has(p.id)).map((p) => person(p)).join(""); // anyone left by a loop
    const below = roots + rest + subHtml(subsUnder.get("top"));
    const total = members.length + subs.reduce((a, t) => a + membersOf(t.id).length + teamDescendants(t.id).reduce((b, x) => b + membersOf(x.id).length, 0), 0);
    const isCol = collapsed.has(key) && (members.length || subs.length);
    (levels[depth + 1] = levels[depth + 1] || []).push(key);
    const inner = top ? `<li>${card(top)}${below ? `<ul>${below}</ul>` : ""}</li>` : below;
    return `<li class="${isCol ? "collapsed" : ""}">
      <div class="org-team ${depth ? "sub" : ""}" style="--tc:${esc(color)}" dir="${LANG === "en" ? "ltr" : "rtl"}"><span class="team-dot"></span><b>${esc(name)}</b><small>${tx("{n} عضو", { n: members.length })}${subs.length ? ` · ${tx("{n} تيم تابع", { n: subs.length })}` : ""}${top ? ` · ${tx("المدير: {name}", { name: esc(top.full_name) })}` : ""}</small></div>
      ${inner ? `<button class="org-toggle" data-toggle="${key}" data-count="${total}" aria-expanded="${!isCol}">${isCol ? `+${total}` : "−"}</button><ul>${inner}</ul>` : ""}
    </li>`;
  };
  const tops = state.teams.filter((t) => !t.parent_id || !teamById(t.parent_id)).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  // people with no team stay out of the chart
  levels[0] = [1];
  return `<li><div class="org-team org-root" dir="${LANG === "en" ? "ltr" : "rtl"}"><b>Ibnsina Pharma</b><small>${tx("{n} تيم · {m} موظف", { n: state.teams.length, m: people.filter((p) => chartTeam(p)).length })}</small></div>
    <ul>${tops.map((t) => group(t.id, t.name, t.color, profile(t.manager_id), membersOf(t.id), subTeams(t.id).sort((a, b) => a.name.localeCompare(b.name, "ar")))).join("")}</ul></li>`;
}
function renderOrg() {
  const me = state.me.id;
  const byTeams = state.teamsReady && state.teams.length > 0;
  const roots = state.profiles.filter((p) => !p.manager_id || !profile(p.manager_id));
  const collapsed = state.orgCollapsed || (state.orgCollapsed = new Set());
  const canSeeWork = (p) => canViewTasksOf(p.id);
  const levels = [];

  const node = (p, depth = 0) => {
    if (depth > 30) return "";
    (levels[depth] = levels[depth] || []).push(p);
    const kids = [...(state.children.get(p.id) || [])].sort((a, b) =>
      (state.children.get(b.id)?.length || 0) - (state.children.get(a.id)?.length || 0) || a.full_name.localeCompare(b.full_name, "ar"));
    const team = descendants(p.id).length;
    const isCol = collapsed.has(p.id) && kids.length;
    const open = canSeeWork(p) ? state.tasks.filter((t) => t.assignees.includes(p.id) && t.status !== "done").length : null;
    const late = canSeeWork(p) ? state.tasks.filter((t) => t.assignees.includes(p.id) && isOverdue(t)).length : 0;
    const stats = [
      team ? `<span title="عدد الفريق">${icon("users", "sm")}${team}</span>` : "",
      open !== null ? `<span title="مهام مفتوحة">${icon("inbox", "sm")}${open}</span>` : "",
      late ? `<span class="bad" title="متأخرة">${icon("flame", "sm")}${late}</span>` : "",
    ].join("");
    return `<li class="${isCol ? "collapsed" : ""}" style="--d:${depth}">
      <div class="org-card ${p.id === me ? "me" : ""} ${p.active ? "" : "inactive"} ${canSeeWork(p) ? "link" : ""}" data-person="${p.id}" ${canSeeWork(p) ? 'tabindex="0" role="link"' : ""} dir="${LANG === "en" ? "ltr" : "rtl"}">
        ${p.id === me ? `<span class="me-tag">${p.gender === "female" ? "أنتِ" : "أنت"}</span>` : ""}
        ${avatar(p, "lg")}
        <b>${esc(p.full_name)}</b>
        <small>${esc(p.job_title || "—")}</small>
        ${stats ? `<div class="org-stats">${stats}</div>` : ""}
      </div>
      ${kids.length ? `<button class="org-toggle" data-toggle="${p.id}" aria-expanded="${!isCol}" aria-label="${tx(isCol ? "إظهار فريق {name}" : "إخفاء فريق {name}", { name: esc(p.full_name) })}">${isCol ? `+${team}` : "−"}</button>
        <ul>${kids.map((k) => node(k, depth + 1)).join("")}</ul>` : ""}
    </li>`;
  };
  const treeHtml = byTeams ? orgTeamsHtml(collapsed, levels) : roots.map((r) => node(r)).join("");
  const managers = state.profiles.filter((p) => (state.children.get(p.id) || []).length).length;

  $("#view").innerHTML = `
    <div class="page-head hero">
      <div><h1>الهيكل التنظيمي</h1><p>${byTeams ? tx("{n} تيم · {m} موظف", { n: state.teams.length, m: state.profiles.filter((p) => p.active && chartTeam(p)).length }) : tx("{n} موظف · {m} مدير · {l} مستويات", { n: state.profiles.length, m: managers, l: levels.length })}</p></div>
      <div class="org-tools">
        <button class="btn sm" id="org-expand">${icon("expand", "sm")}فتح الكل</button>
        <button class="btn sm" id="org-collapse">${icon("collapse", "sm")}طي الكل</button>
        <span class="zoom">
          <button class="icon-btn" id="zoom-out" aria-label="تصغير">${icon("zoomOut", "sm")}</button>
          <output id="zoom-val">${Math.round((state.orgZoom || 1) * 100)}%</output>
          <button class="icon-btn" id="zoom-in" aria-label="تكبير">${icon("zoomIn", "sm")}</button>
        </span>
      </div>
    </div>
    <div class="org-viewport" id="org-vp" dir="ltr">
      <div class="tree ${state.animate ? "grow" : ""}" id="org-tree" style="zoom:${state.orgZoom || 1}"><ul>${treeHtml}</ul></div>
    </div>
    <p class="meta" style="margin-top:10px">اسحب بالماوس عشان تتحرك في الهيكل، واضغط على أي شخص في فريقك عشان تشوف مهامه.</p>`;

  const vp = $("#org-vp"), tree = $("#org-tree");
  const center = () => { vp.scrollLeft = Math.max(0, (vp.scrollWidth - vp.clientWidth) / 2); };
  requestAnimationFrame(() => {
    if (!state.orgZoom) {
      const natural = tree.scrollWidth;
      const fit = natural > vp.clientWidth ? Math.max(.5, Math.floor((vp.clientWidth / natural) * 10) / 10) : 1;
      tree.style.zoom = fit;
      $("#zoom-val").textContent = Math.round(fit * 100) + "%";
      state.orgZoomFit = fit;
    }
    center();
  });

  $$("[data-toggle]", vp).forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const id = b.dataset.toggle, li = b.closest("li");
    const nowCol = !li.classList.contains("collapsed");
    li.classList.toggle("collapsed", nowCol);
    nowCol ? collapsed.add(id) : collapsed.delete(id);
    b.setAttribute("aria-expanded", String(!nowCol));
    b.textContent = nowCol ? `+${b.dataset.count || descendants(id).length}` : "−";
  });
  $("#org-expand").onclick = () => { collapsed.clear(); state.animate = true; route(); };
  $("#org-collapse").onclick = () => {
    if (byTeams) { state.teams.forEach((t) => collapsed.add(t.id)); state.animate = true; return route(); }
    roots.forEach((r) => (state.children.get(r.id) || []).forEach((k) => { if ((state.children.get(k.id) || []).length) collapsed.add(k.id); }));
    state.animate = true; route();
  };
  const setZoom = (z) => {
    state.orgZoom = Math.min(1.4, Math.max(.5, Math.round(z * 10) / 10));
    tree.style.zoom = state.orgZoom;
    $("#zoom-val").textContent = Math.round(state.orgZoom * 100) + "%";
  };
  const cur = () => state.orgZoom || state.orgZoomFit || 1;
  $("#zoom-in").onclick = () => { setZoom(cur() + .1); center(); };
  $("#zoom-out").onclick = () => { setZoom(cur() - .1); center(); };

  $$(".org-card.link", vp).forEach((c) => {
    const go = () => { location.hash = `#/tasks?user=${c.dataset.person}`; };
    c.onclick = () => { if (!vp.dataset.dragged) go(); };
    c.onkeydown = (e) => { if (e.key === "Enter") go(); };
  });

  // drag to pan
  let drag = null;
  vp.onpointerdown = (e) => {
    if (e.button !== 0 || e.target.closest("button")) return;
    drag = { x: e.clientX, y: e.clientY, l: vp.scrollLeft, t: vp.scrollTop, moved: false };
    delete vp.dataset.dragged;
  };
  vp.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true; vp.classList.add("dragging"); vp.dataset.dragged = "1";
    vp.scrollLeft = drag.l - dx; vp.scrollTop = drag.t - dy;
  };
  const end = () => { drag = null; vp.classList.remove("dragging"); setTimeout(() => delete vp.dataset.dragged, 60); };
  vp.onpointerup = end; vp.onpointerleave = end;
}

/* =====================================================================
   Users (managers / admin)
   ===================================================================== */
function renderUsers() {
  const list = manageable();
  $("#view").innerHTML = `
    <div class="page-head">
      <div><h1>الموظفين</h1><p>${state.me.is_admin ? "إدارة كل حسابات الفريق" : "الموظفين تحت إدارتك"}</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${V38() && state.me.is_admin ? `<button class="btn ghost" id="ob-items">${icon("checklist")}${tx("خطة التعريف")}</button>` : ""}<button class="btn primary" id="add-user">${icon("plus")}إضافة موظف</button></div>
    </div>
    ${list.length ? `<div class="table-wrap"><table class="t">
      <thead><tr><th>الموظف</th><th>اسم المستخدم</th><th>النوع</th><th>المدير المباشر</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${list.map((p) => `
        <tr class="${p.active ? "" : "inactive"}">
          <td><div class="person">${avatar(p)}<div><b>${esc(p.full_name)}${p.is_admin ? ` <span class="pill s-review">أدمن</span>` : ""}</b><small>${esc(p.job_title || "")}</small></div></div></td>
          <td dir="ltr" style="text-align:start">${esc(p.username)}</td>
          <td>${genderPill(p.gender)}</td>
          <td>${esc(profile(p.manager_id)?.full_name || "—")}</td>
          <td>${p.active ? `<span class="pill s-done">نشط</span>` : `<span class="pill s-blocked">موقوف</span>`}</td>
          <td><button class="btn sm" data-edit="${p.id}">${icon("edit", "sm")}تعديل</button></td>
        </tr>`).join("")}</tbody></table></div>`
      : `<div class="empty"><div class="ill">${icon("users")}</div><b>مفيش موظفين لسه</b>اضغط "إضافة موظف" وابدأ تبني فريقك.</div>`}`;
  $("#add-user").onclick = () => openUserModal();
  const obi = $("#ob-items"); if (obi) obi.onclick = () => openOnboardingItems();
  $$("[data-edit]").forEach((b) => b.onclick = () => openUserModal(profile(b.dataset.edit)));
}

function managerOptions(user) {
  const exclude = new Set(user ? [user.id, ...descendants(user.id).map((p) => p.id)] : []);
  const base = state.me.is_admin ? state.profiles : [state.me, ...descendants(state.me.id)];
  const opts = base.filter((p) => !exclude.has(p.id));
  const current = user ? user.manager_id : state.me.id;
  return `${state.me.is_admin ? `<option value="">— بدون مدير (أعلى الهيكل) —</option>` : ""}
    ${opts.map((p) => `<option value="${p.id}" ${p.id === current ? "selected" : ""}>${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}`;
}

function openUserModal(user = null) {
  const isNew = !user;
  let photo = null;
  const ov = openModal(`
    <h2>${isNew ? "إضافة موظف" : "تعديل بيانات الموظف"}</h2>
    <form id="uf">
      <div class="avatar-pick">
        <span id="uf-av">${user ? avatar(user, "lg") : `<span class="av lg" style="background:var(--line);color:var(--ink-3)">${icon("plus")}</span>`}</span>
        <button type="button" class="btn sm" id="uf-photo">${user?.avatar_url ? "تغيير الصورة" : "إضافة صورة"}</button>
      </div>
      <label class="field"><span>الاسم بالكامل</span><input class="input" name="full_name" value="${esc(user?.full_name || "")}" required></label>
      <div class="row2">
        <label class="field"><span>المسمى الوظيفي</span><input class="input" name="job_title" value="${esc(user?.job_title || "")}"></label>
        <div class="field"><span>النوع</span>
          <div class="seg" role="radiogroup" aria-label="النوع">
            ${Object.entries(GENDER).map(([k, l]) => `<label><input type="radio" name="gender" value="${k}" ${user?.gender === k ? "checked" : ""}><span>${k === "female" ? "♀" : "♂"} ${l}</span></label>`).join("")}
          </div></div>
      </div>
      <div class="${"birth_date" in state.me ? "row2" : ""}"><label class="field"><span>المدير المباشر</span><select class="input" name="manager_id">${managerOptions(user)}</select></label>
      ${"birth_date" in state.me ? `<label class="field"><span>${tx("تاريخ الميلاد")} <em class="hint-inline">${tx("اختياري")}</em></span><input class="input" type="date" name="birth_date" value="${esc(user?.birth_date || "")}" max="${cairoToday()}" min="1930-01-01"></label>` : ""}</div>
      ${isNew ? `
      <div class="row2">
        <label class="field"><span>اسم المستخدم</span><input class="input" name="username" dir="ltr" autocapitalize="none" autocomplete="off" placeholder="ahmed.ali" required></label>
        <label class="field"><span>كلمة السر</span><input class="input" name="password" dir="ltr" autocomplete="new-password" minlength="8" placeholder="8 حروف على الأقل" required></label>
      </div>` : `<p class="meta">اسم المستخدم: <b dir="ltr">${esc(user.username)}</b></p>`}
      ${isNew && V38() ? `<label class="check"><input type="checkbox" name="onboard" checked> ${tx("ابدأ خطة التعريف (مهام أول أسبوع) للموظف ده")}</label>` : ""}
      ${state.me.is_admin && (!user || user.id !== state.me.id) ? `<label class="check"><input type="checkbox" name="is_admin" ${user?.is_admin ? "checked" : ""}> صلاحية أدمن (يدير كل الموظفين ويشوف كل المهام)</label>` : ""}
      <p class="err" id="uf-err"></p>
      <div class="modal-foot">
        ${!isNew && user.id !== state.me.id ? `
          ${state.me.is_admin ? `<button type="button" class="btn sm" id="uf-pass">تغيير كلمة السر</button>` : ""}
          <button type="button" class="btn sm" id="uf-active">${user.active ? "إيقاف الحساب" : "تفعيل الحساب"}</button>
          <button type="button" class="btn sm danger ghost" id="uf-del">حذف</button>
          <span class="spacer"></span>` : ""}
        <button type="button" class="btn ghost" data-close>إلغاء</button>
        <button class="btn primary" type="submit">${isNew ? "إنشاء الحساب" : "حفظ"}</button>
      </div>
    </form>`, { label: isNew ? "إضافة موظف" : "تعديل بيانات الموظف" });
  $("[data-close]", ov).onclick = closeModal;
  $("#uf-photo", ov).onclick = () => pickPhoto((file) => {
    photo = file;
    $("#uf-av", ov).innerHTML = `<img class="av lg" src="${URL.createObjectURL(file)}" alt="">`;
  });
  const err = (m) => { $("#uf-err", ov).textContent = ""; requestAnimationFrame(() => $("#uf-err", ov).textContent = m); };
  $$("input[name=gender]", ov).forEach((r) => r.onchange = () => {
    if (photo || user?.avatar_url) return;
    const name = $("input[name=full_name]", ov).value.trim() || "?";
    $("#uf-av", ov).innerHTML = avatar({ id: user?.id || "new", full_name: name, gender: r.value }, "lg");
  });

  $("#uf", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const full_name = String(f.get("full_name")).trim();
    const job_title = String(f.get("job_title")).trim() || null;
    const manager_id = f.get("manager_id") || null;
    const gender = f.get("gender") || null;
    if (!gender) return err("اختار النوع");
    if (!full_name) return err("اكتب الاسم");
    const btn = e.submitter; btn.disabled = true;
    try {
      let id = user?.id;
      if (isNew) {
        const username = String(f.get("username")).trim().toLowerCase();
        const password = String(f.get("password"));
        if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error("اسم المستخدم: حروف إنجليزية صغيرة وأرقام و . _ - (من 3 لـ 30)");
        if (password.length < 8) throw new Error("كلمة السر 8 حروف على الأقل");
        const r = await adminCall({ action: "create", username, password, full_name, job_title, manager_id });
        id = r.id;
        const { error: ge } = await sb.from("profiles").update({ gender, ...("birth_date" in state.me ? { birth_date: f.get("birth_date") || null } : {}) }).eq("id", id);
        if (ge) throw ge;
      } else {
        const { error } = await sb.from("profiles").update({ full_name, job_title, manager_id, gender, ...("birth_date" in state.me ? { birth_date: f.get("birth_date") || null } : {}) }).eq("id", id);
        if (error) throw error;
      }
      if (state.me.is_admin && f.has("is_admin") !== !!user?.is_admin && (!user || user.id !== state.me.id)) {
        const { error } = await sb.from("profiles").update({ is_admin: f.has("is_admin") }).eq("id", id);
        if (error) throw error;
      }
      if (photo) await uploadAvatar(id, photo);
      let onb = 0;
      if (isNew && f.has("onboard")) { const r2 = await sb.rpc("start_onboarding", { p_user: id }); if (r2.error) toast(friendly(r2.error), true); else { onb = r2.data || 0; await loadTasks(); } }
      await loadProfiles(); closeModal(); route();
      if (onb) setTimeout(() => toast(tx("واتسندله {n} مهام التعريف", { n: onb })), 2600);
      toast(isNew ? "اتعمل الحساب، ابعت للموظف اسم المستخدم وكلمة السر" : "اتحفظت البيانات");
    } catch (ex) { err(friendly(ex)); btn.disabled = false; }
  };

  if (!isNew && user.id !== state.me.id) {
    const up = $("#uf-pass", ov); if (up) up.onclick = () => openPasswordModal(user);
    $("#uf-active", ov).onclick = async () => {
      const go = async () => {
        try { await adminCall({ action: "set_active", user_id: user.id, active: !user.active }); await Promise.all([loadProfiles(), loadTasks()]); closeModal(); route(); toast("اتحدثت حالة الحساب"); }
        catch (ex) { toast(friendly(ex), true); }
      };
      if (user.active && V38()) { closeModal(); return openTransfer(user, (ok) => { if (ok) go(); }); }
      if (!confirm(tx(user.active ? "إيقاف حساب {name}؟ مش هيقدر يدخل السستم." : "تفعيل حساب {name}؟", { name: user.full_name }))) return;
      go();
    };
    $("#uf-del", ov).onclick = async () => {
      if (!confirm(tx("حذف {name} نهائيًا؟ الموظفين اللي تحته هيتنقلوا لمديره.", { name: user.full_name }))) return;
      try { await adminCall({ action: "delete", user_id: user.id }); await Promise.all([loadProfiles(), loadTasks()]); closeModal(); route(); toast("اتحذف الموظف"); }
      catch (ex) { err(friendly(ex)); }
    };
  }
}

function openPasswordModal(user) {
  const self = user.id === state.me.id;
  const ov = openModal(`
    <h2>${self ? "تغيير كلمة السر" : tx("كلمة سر جديدة لـ {name}", { name: esc(user.full_name) })}</h2>
    <form id="pf">
      <label class="field"><span>كلمة السر الجديدة</span><input class="input" name="p1" type="password" dir="ltr" minlength="8" autocomplete="new-password" required></label>
      <label class="field"><span>تأكيد كلمة السر</span><input class="input" name="p2" type="password" dir="ltr" minlength="8" autocomplete="new-password" required></label>
      <p class="err" id="pf-err"></p>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>إلغاء</button><button class="btn primary" type="submit">حفظ كلمة السر</button></div>
    </form>`, { label: "تغيير كلمة السر" });
  $("[data-close]", ov).onclick = closeModal;
  const err = (m) => { $("#pf-err").textContent = ""; requestAnimationFrame(() => $("#pf-err").textContent = m); };
  $("#pf", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const p1 = String(f.get("p1")), p2 = String(f.get("p2"));
    if (p1.length < 8) return err("8 حروف على الأقل");
    if (p1 !== p2) return err("كلمتين السر مش متطابقين");
    try {
      if (self) { const { error } = await sb.auth.updateUser({ password: p1 }); if (error) throw error; }
      else await adminCall({ action: "set_password", user_id: user.id, password: p1 });
      closeModal(); toast("اتغيرت كلمة السر");
    } catch (ex) { err(friendly(ex)); }
  };
}

init();

/* =====================================================================
   v38 — workload, approval, recurring tasks, stand-ups, timeline, search,
          analytics, quarterly review, calendar feed, hand-over, onboarding
   ===================================================================== */
const V38 = () => state.v38 === true;
const isoAdd = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const isoDiff = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
const canApprove = (t) => state.me.is_admin || t.created_by === state.me.id || (t.created_by && isAncestor(state.me.id, t.created_by));

async function loadV38() {
  const { data, error } = await sb.rpc("workload");
  state.v38 = !error;
  state.workload = new Map((data || []).map((r) => [r.user_id, r]));
  if (state.v38) await Promise.all([loadStandups().catch(() => {}), loadRecurrences().catch(() => {})]);
}
async function loadWorkload() {
  if (!V38()) return;
  const { data, error } = await sb.rpc("workload");
  if (!error) state.workload = new Map((data || []).map((r) => [r.user_id, r]));
}
async function loadStandups() {
  const { data, error } = await sb.from("standups").select("*").gte("day", isoAdd(cairoToday(), -21)).order("day", { ascending: false });
  if (!error) state.standups = data || [];
}
async function loadRecurrences() {
  const { data, error } = await sb.from("task_recurrences").select("*").order("created_at");
  if (!error) state.recurs = data || [];
}
const wlChip = (uid) => {
  const w = state.workload?.get(uid);
  if (!w) return "";
  const tone = w.overdue ? "bad" : w.open_count >= 8 ? "warn" : w.open_count <= 2 ? "ok" : "";
  return `<span class="wl ${tone}" title="${tx("ضغط الشغل الحالي")}">${tx("{n} مفتوحة", { n: w.open_count })}${w.overdue ? ` · ${tx("{n} متأخرة", { n: w.overdue })}` : ""}</span>`;
};

/* ---------- recurring tasks ---------- */
const REPEAT = { daily: "كل يوم عمل", weekly: "كل أسبوع", monthly: "كل شهر" };
function recurNext(freq, wd, md, fromIso) {
  let d = isoAdd(fromIso, 1);
  const dow = (iso) => new Date(iso + "T12:00:00").getDay();
  if (freq === "daily") { let n = 0; while (!isWorkday(d) && n++ < 60) d = isoAdd(d, 1); return d; }
  if (freq === "weekly") { while (dow(d) !== Number(wd ?? 0)) d = isoAdd(d, 1); return d; }
  const [y, m] = fromIso.split("-").map(Number);
  let cand = `${y}-${String(m).padStart(2, "0")}-${String(md || 1).padStart(2, "0")}`;
  if (cand <= fromIso) { const nm = m === 12 ? 1 : m + 1, ny = m === 12 ? y + 1 : y; cand = `${ny}-${String(nm).padStart(2, "0")}-${String(md || 1).padStart(2, "0")}`; }
  return cand;
}
const repeatText = (r) => r.freq === "weekly" ? tx("كل {d}", { d: tx(WEEKDAYS[r.weekday ?? 0]) }) : r.freq === "monthly" ? tx("يوم {n} في كل شهر", { n: r.monthday }) : tx("كل يوم عمل");
function repeatFieldsHtml() {
  if (!V38()) return "";
  return `<div class="row2 rep-row">
    <label class="field"><span>${icon("rotate", "sm")} ${tx("تتكرر؟")}</span><select class="input" name="repeat">
      <option value="">${tx("لأ، مرة واحدة")}</option>${Object.entries(REPEAT).map(([k, l]) => `<option value="${k}">${tx(l)}</option>`).join("")}</select></label>
    <label class="field" data-rep-day hidden><span>${tx("في يوم")}</span><select class="input" name="rep_day"></select></label>
  </div>
  <label class="bl-toggle appr-toggle"><input type="checkbox" name="needs_approval"><i></i>${tx("محتاجة موافقتي قبل ما تتقفل")}<em class="hint-inline">${tx("النقط بتتحسب بعد ما توافق")}</em></label>`;
}
function wireRepeatFields(ov) {
  const sel = $("select[name=repeat]", ov); if (!sel) return;
  const box = $("[data-rep-day]", ov), day = $("select[name=rep_day]", ov);
  sel.onchange = () => {
    const f = sel.value, t = new Date(cairoToday() + "T12:00:00");
    box.hidden = !(f === "weekly" || f === "monthly");
    if (f === "weekly") day.innerHTML = WEEKDAYS.map((w, i) => `<option value="${i}" ${i === t.getDay() ? "selected" : ""}>${tx(w)}</option>`).join("");
    if (f === "monthly") day.innerHTML = Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${i + 1 === Math.min(28, t.getDate()) ? "selected" : ""}>${i + 1}</option>`).join("");
  };
}
// the task made now is the first one; the rule starts with the next matching day
async function saveRecurrence(f, assignees) {
  const freq = f.get("repeat"); if (!freq) return;
  const wd = freq === "weekly" ? Number(f.get("rep_day")) : null, md = freq === "monthly" ? Number(f.get("rep_day")) : null;
  const start = f.get("start_date") || cairoToday(), dl = f.get("deadline");
  const { error } = await sb.from("task_recurrences").insert({
    title: String(f.get("title")).trim(), description: String(f.get("description") || "").trim() || null,
    priority: f.get("priority"), project_id: f.get("project_id") || null, assignees, needs_approval: f.has("needs_approval"),
    freq, weekday: wd, monthday: md, due_days: dl ? Math.max(0, Math.min(60, isoDiff(start, dl))) : 0,
    next_run: recurNext(freq, wd, md, cairoToday()),
  });
  if (error) throw error;
  await loadRecurrences();
}
function openRecurrences() {
  const mine = (state.recurs || []).filter((r) => r.created_by === state.me.id || state.me.is_admin || isAncestor(state.me.id, r.created_by) || r.assignees.includes(state.me.id));
  const canEdit = (r) => r.created_by === state.me.id || state.me.is_admin;
  const ov = openModal(`
    <h2>${icon("rotate")} ${tx("المهام المتكررة")}</h2>
    <p class="meta">${tx("السيستم بيعمل المهمة لوحده الساعة 5:30 الصبح في يومها، وبيسندها لنفس الناس. تقدر توقفها أو تمسحها من هنا.")}</p>
    ${mine.length ? `<div class="rec-list">${mine.map((r) => `
      <div class="rec-row ${r.active ? "" : "off"}">
        <span class="rec-ic">${icon("rotate", "sm")}</span>
        <div class="rec-main"><b>${esc(r.title)}</b>
          <small>${repeatText(r)} · ${r.active ? tx("الجاية {d}", { d: fmtDayShort(r.next_run) }) : tx("موقوفة")}${project(r.project_id) ? " · " + esc(project(r.project_id).name) : ""}${r.needs_approval ? " · " + tx("بموافقة") : ""}</small>
          <span class="rec-people">${r.assignees.map(profile).filter(Boolean).map((p) => avatar(p, "sm")).join("")}</span></div>
        ${canEdit(r) ? `<div class="rec-acts"><button class="btn sm ghost" data-rtog="${r.id}">${r.active ? icon("pause", "sm") + tx("وقّف") : icon("play", "sm") + tx("شغّل")}</button>
          <button class="btn sm danger ghost" data-rdel="${r.id}" aria-label="${tx("مسح")}">${icon("trash", "sm")}</button></div>` : ""}
      </div>`).join("")}</div>`
      : `<div class="empty sm"><div class="ill">${icon("rotate")}</div><b>${tx("مفيش مهام متكررة لسه")}</b>${tx("وانت بتعمل مهمة جديدة اختار «تتكرر؟» وحدد كل قد إيه.")}</div>`}
    <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("قفل")}</button><button type="button" class="btn primary" id="rec-new">${icon("plus", "sm")}${tx("مهمة متكررة جديدة")}</button></div>`, { label: tx("المهام المتكررة") });
  $("[data-close]", ov).onclick = closeModal;
  $("#rec-new", ov).onclick = () => { closeModal(); setTimeout(() => openNewTask("todo", null, { repeat: "weekly" }), 200); };
  $$("[data-rtog]", ov).forEach((b) => b.onclick = async () => {
    const r = state.recurs.find((x) => x.id === b.dataset.rtog);
    const { error } = await sb.from("task_recurrences").update({ active: !r.active }).eq("id", r.id);
    if (error) return toast(friendly(error), true);
    await loadRecurrences(); openRecurrences(); toast(r.active ? tx("اتوقفت") : tx("اشتغلت تاني"));
  });
  $$("[data-rdel]", ov).forEach((b) => b.onclick = async () => {
    const r = state.recurs.find((x) => x.id === b.dataset.rdel);
    if (!(await confirmDialog({ title: tx("تمسح «{t}»؟", { t: r.title }), body: tx("المهام اللي اتعملت قبل كده هتفضل زي ما هي، بس مش هتتعمل مهام جديدة."), ok: tx("امسح") }))) return;
    const { error } = await sb.from("task_recurrences").delete().eq("id", r.id);
    if (error) return toast(friendly(error), true);
    await loadRecurrences(); openRecurrences(); toast(tx("اتمسحت"));
  });
}

/* ---------- approval ---------- */
function approvalBanner(t) {
  if (!V38() || t.archived_at) return "";
  if (t.approval_state === "pending") {
    const who = profile(t.created_by);
    return `<div class="req-note appr-note">${icon("eye")}
      <div><b>${canApprove(t) ? tx("خلصت ومستنية موافقتك على التسليم") : tx("مستنية موافقة {name} على التسليم", { name: esc(who?.full_name || "") })}</b>
      <span>${canApprove(t) ? tx("وافق عشان تتحسب، أو رجّعها بملاحظة.") : tx("النقط هتتحسب بعد الموافقة.")}</span></div>
      ${canApprove(t) ? `<div class="req-acts"><button type="button" class="btn sm ghost" id="ap-no">${icon("restore", "sm")}${tx("رجّعها")}</button><button type="button" class="btn sm primary" id="ap-yes">${icon("check", "sm")}${tx("موافقة")}</button></div>` : ""}</div>`;
  }
  if (t.approval_state === "returned" && t.status !== "done") return `<div class="req-note ret-note">${icon("restore")}
      <div><b>${tx("اترجعت بعد التسليم")}</b><span><bdi>${esc(t.approval_note || "")}</bdi></span></div></div>`;
  return "";
}
async function decideApproval(t, ok) {
  let note = null;
  if (!ok) { note = await promptDialog({ title: tx("ترجّع «{t}»؟", { t: t.title }), label: tx("محتاجة إيه عشان تتقفل؟"), ok: tx("رجّعها"), ic: "restore", max: 1000 }); if (note == null) return; }
  const { error } = await sb.rpc("decide_approval", { p_task: t.id, p_ok: ok, p_note: note });
  if (error) return toast(friendly(error), true);
  await loadTasks(); closeModal(); route();
  toast(ok ? tx("اتوافق على التسليم") : tx("اترجعت للمسؤولين"));
}
const approvalChip = (t) => V38() && t.approval_state === "pending" ? `<span class="pill appr-pill">${icon("eye", "sm")}${tx("مستنية موافقة")}</span>` : "";

/* ---------- hand-over before stopping an account, onboarding plan ---------- */
const WORK_LABELS = { tasks: "مهمة مفتوحة", okrs: "هدف", milestones: "هدف مرحلي", reports: "موظف تحته", projects: "مشروع مسؤول عنه", teams: "تيم بيديره", series: "اجتماع فردي متكرر", recurring: "مهمة متكررة" };
async function openTransfer(user, after) {
  const { data: sum, error } = await sb.rpc("work_summary", { p_user: user.id });
  if (error) { toast(friendly(error), true); return after?.(false); }
  const items = Object.entries(sum || {}).filter(([, n]) => n > 0);
  if (!items.length) return after?.(true);
  const people = state.profiles.filter((p) => p.active && p.id !== user.id);
  const def = profile(user.manager_id)?.active ? user.manager_id : state.me.id;
  const ov = openModal(`
    <h2>${icon("users")} ${tx("قبل ما توقف حساب {name}", { name: esc(user.full_name) })}</h2>
    <p class="meta">${tx("عنده شغل مفتوح لو اتوقف من غير ما يتنقل هيفضل متعلق:")}</p>
    <div class="xfer-grid">${items.map(([k, n]) => `<div class="xfer-it"><b>${n}</b><span>${tx(WORK_LABELS[k] || k)}</span></div>`).join("")}</div>
    <label class="field"><span>${tx("انقل كل ده لـ")}</span><select class="input" name="to">${people.map((p) => `<option value="${p.id}" ${p.id === def ? "selected" : ""}>${esc(p.full_name)}${p.job_title ? " — " + esc(p.job_title) : ""}</option>`).join("")}</select></label>
    <p class="meta">${tx("المهام المفتوحة والأهداف هتتسند للشخص ده، واللي تحته هيبقوا تحته، والاجتماعات الفردية المتكررة هتتوقف.")}</p>
    <p class="err" id="xf-err"></p>
    <div class="modal-foot"><button type="button" class="btn ghost" id="xf-skip">${tx("أوقفه من غير نقل")}</button><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${tx("رجوع")}</button><button type="button" class="btn primary" id="xf-go">${icon("check", "sm")}${tx("انقل وأوقف الحساب")}</button></div>`, { label: tx("نقل الشغل") });
  $("[data-close]", ov).onclick = () => { closeModal(); after?.(false); };
  $("#xf-skip", ov).onclick = () => { closeModal(); after?.(true); };
  $("#xf-go", ov).onclick = async (e) => {
    e.target.disabled = true;
    const { data, error: e2 } = await sb.rpc("transfer_work", { p_from: user.id, p_to: $("select[name=to]", ov).value });
    if (e2) { $("#xf-err", ov).textContent = friendly(e2); e.target.disabled = false; return; }
    const moved = Object.entries(data || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${tx(WORK_LABELS[k] || k)}`).join("، ");
    closeModal(); toast(moved ? tx("اتنقل: {x}", { x: moved }) : tx("مفيش حاجة اتنقلت"));
    after?.(true);
  };
}
async function openOnboardingItems() {
  const { data, error } = await sb.from("onboarding_items").select("*").order("position").order("created_at");
  if (error) return toast(friendly(error), true);
  const items = data || [];
  const ov = openModal(`
    <h2>${icon("checklist")} ${tx("خطة التعريف للموظف الجديد")}</h2>
    <p class="meta">${tx("المهام دي بتتسند للموظف الجديد أول ما تعمل حسابه (لو اخترت كده). «بعد كام يوم» هو ميعاد تسليم كل مهمة من أول يوم.")}</p>
    <div class="ob-list">${items.map((it, i) => `<div class="ob-row" data-id="${it.id}"><span class="ob-no">${i + 1}</span>
      <input class="input" data-f="title" value="${esc(it.title)}" maxlength="300" aria-label="${tx("المهمة")}">
      <label class="ob-days"><input class="input" type="number" min="0" max="90" data-f="days" value="${it.days}" aria-label="${tx("بعد كام يوم")}"><small>${tx("يوم")}</small></label>
      <button type="button" class="sub-del" data-obdel="${it.id}" aria-label="${tx("مسح")}">${icon("close", "sm")}</button></div>`).join("")}</div>
    <div class="sub-add"><input class="input" id="ob-new" placeholder="${tx("مهمة جديدة في الخطة")}" maxlength="300"><button type="button" class="btn sm" id="ob-add">${icon("plus", "sm")}${tx("إضافة")}</button></div>
    <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("قفل")}</button><button type="button" class="btn primary" id="ob-save">${icon("check", "sm")}${tx("حفظ")}</button></div>`, { label: tx("خطة التعريف") });
  $("[data-close]", ov).onclick = closeModal;
  $$("[data-obdel]", ov).forEach((b) => b.onclick = async () => { await sb.from("onboarding_items").delete().eq("id", b.dataset.obdel); openOnboardingItems(); });
  $("#ob-add", ov).onclick = async () => {
    const v = $("#ob-new", ov).value.trim(); if (!v) return;
    const { error: e } = await sb.from("onboarding_items").insert({ title: v, days: 7, position: items.length + 1 });
    if (e) return toast(friendly(e), true); openOnboardingItems();
  };
  $("#ob-save", ov).onclick = async () => {
    for (const row of $$(".ob-row", ov)) {
      const title = $('[data-f="title"]', row).value.trim(), days = Math.max(0, Math.min(90, Number($('[data-f="days"]', row).value) || 0));
      if (title) await sb.from("onboarding_items").update({ title, days }).eq("id", row.dataset.id);
    }
    closeModal(); toast(tx("اتحفظت الخطة"));
  };
}

/* ---------- written stand-ups ---------- */
const myStandup = (day = cairoToday()) => (state.standups || []).find((s) => s.user_id === state.me.id && s.day === day);
// people whose stand-ups I follow: my team (and sub-teams I lead), everyone under me; admins see all
function standupCircle() {
  const me = state.me, ids = new Set([me.id]);
  const t = myTeam(); if (t) teamMembers(t.id).forEach((p) => ids.add(p.id));
  ledTeams().forEach((tm) => teamMembers(tm.id).forEach((p) => ids.add(p.id)));
  descendants(me.id).forEach((p) => p.active && ids.add(p.id));
  if (me.is_admin) state.profiles.filter((p) => p.active).forEach((p) => ids.add(p.id));
  return state.profiles.filter((p) => ids.has(p.id) && p.active);
}
function standupFormHtml(s, compact = false) {
  return `<form class="su-form ${compact ? "compact" : ""}" id="su-form">
    <label class="field"><span>${tx("عملت إيه امبارح؟")}</span><textarea class="input" name="yesterday" rows="2" maxlength="2000">${esc(s?.yesterday || "")}</textarea></label>
    <label class="field"><span>${tx("هتعمل إيه النهارده؟")}</span><textarea class="input" name="today" rows="2" maxlength="2000">${esc(s?.today || "")}</textarea></label>
    <label class="field"><span>${tx("فيه حاجة معطلاك؟")} <em class="hint-inline">${tx("لو كتبت هنا مديرك هيوصله إشعار")}</em></span><textarea class="input" name="blockers" rows="${compact ? 1 : 2}" maxlength="2000" placeholder="${tx("سيبها فاضية لو مفيش")}">${esc(s?.blockers || "")}</textarea></label>
    <div class="su-foot">${!compact ? `<button type="button" class="btn sm ghost" id="su-suggest">${icon("checklist", "sm")}${tx("املاها من مهامي")}</button>` : ""}<span class="spacer"></span>
      <button class="btn primary ${compact ? "sm" : ""}" type="submit">${icon("send", "sm")}${s ? tx("تحديث") : tx("ابعت")}</button></div>
  </form>`;
}
function wireStandupForm(root, after) {
  const form = $("#su-form", root); if (!form) return;
  const sug = $("#su-suggest", root);
  if (sug) sug.onclick = () => {
    const me = state.me.id, y = isoAdd(cairoToday(), -1);
    const doneY = state.tasks.filter((t) => t.assignees.includes(me) && t.completed_at && t.completed_at.slice(0, 10) >= y).map((t) => "• " + t.title);
    const open = sortTasks(state.tasks.filter((t) => t.assignees.includes(me) && !["done", "backlog"].includes(t.status))).slice(0, 4).map((t) => "• " + t.title);
    const yt = $("[name=yesterday]", form), tt = $("[name=today]", form);
    if (!yt.value.trim() && doneY.length) yt.value = doneY.join("\n");
    if (!tt.value.trim() && open.length) tt.value = open.join("\n");
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form), row = { user_id: state.me.id, day: cairoToday() };
    ["yesterday", "today", "blockers"].forEach((k) => { row[k] = String(f.get(k) || "").trim() || null; });
    if (!row.yesterday && !row.today) return toast(tx("اكتب عملت إيه أو هتعمل إيه"), true);
    const btn = e.submitter; if (btn) btn.disabled = true;
    const { error } = await sb.from("standups").upsert(row, { onConflict: "user_id,day" });
    if (btn) btn.disabled = false;
    if (error) return toast(friendly(error), true);
    await loadStandups(); toast(row.blockers ? tx("اتبعت، ومديرك عرف إن فيه حاجة معطلاك") : tx("اتبعت الاستاند أب"));
    after?.();
  };
}
function homeStandupHtml() {
  if (!V38()) return "";
  const s = myStandup();
  return `<section class="lb-card hm-card su-card">
    <header class="hm-head"><h2>${icon("mic")}<span>${tx("الاستاند أب بتاعي")}</span></h2>${s ? `<span class="spill ok">${icon("check", "sm")}${tx("اتبعت")}</span>` : `<span class="spill warn">${tx("لسه ما كتبتش")}</span>`}</header>
    ${s ? `<div class="su-done">${s.today ? `<p><b>${tx("النهارده")}:</b> <bdi>${esc(s.today)}</bdi></p>` : ""}${s.blockers ? `<p class="su-blk"><b>${tx("معطلني")}:</b> <bdi>${esc(s.blockers)}</bdi></p>` : ""}<a class="see-all" href="#/standup">${tx("تعديل وشوف الفريق")}</a></div>`
      : standupFormHtml(null, true)}
  </section>`;
}
function renderStandup() {
  if (!V38()) { $("#view").innerHTML = `<div class="empty"><div class="ill">${icon("mic")}</div><b>${tx("الاستاند أب المكتوب لسه مش متفعل")}</b></div>`; return; }
  if (!state.suDay) state.suDay = cairoToday();
  const day = state.suDay, isToday = day === cairoToday();
  const circle = standupCircle();
  const byUser = new Map((state.standups || []).filter((s) => s.day === day).map((s) => [s.user_id, s]));
  const written = circle.filter((p) => byUser.has(p.id) && p.id !== state.me.id), missing = circle.filter((p) => !byUser.has(p.id) && p.id !== state.me.id);
  const blockers = written.filter((p) => byUser.get(p.id).blockers);
  const days = Array.from({ length: 7 }, (_, i) => isoAdd(cairoToday(), -i));
  const card = (p) => { const s = byUser.get(p.id); return `<article class="su-entry ${s.blockers ? "blk" : ""}">
      <header>${avatar(p)}<div><b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")} · ${new Date(s.updated_at).toLocaleTimeString(LOCALE(), { hour: "numeric", minute: "2-digit" })}</small></div></header>
      ${s.yesterday ? `<div class="su-sec"><small>${tx("امبارح")}</small><p><bdi>${esc(s.yesterday)}</bdi></p></div>` : ""}
      ${s.today ? `<div class="su-sec"><small>${tx("النهارده")}</small><p><bdi>${esc(s.today)}</bdi></p></div>` : ""}
      ${s.blockers ? `<div class="su-sec su-blk"><small>${icon("alert", "sm")}${tx("معطله")}</small><p><bdi>${esc(s.blockers)}</bdi></p></div>` : ""}
    </article>`; };
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("الاستاند أب")}</h1><p>${tx("كل واحد بيكتب في دقيقة: عمل إيه، هيعمل إيه، وإيه اللي معطله.")}</p></div></div>
    <div class="su-days" role="tablist">${days.map((d) => `<button class="${d === day ? "on" : ""}" data-day="${d}">${d === cairoToday() ? tx("النهارده") : d === isoAdd(cairoToday(), -1) ? tx("امبارح") : fmtDayShort(d)}</button>`).join("")}</div>
    <div class="su-layout">
      <section class="lb-card su-mine"><header class="hm-head"><h2>${icon("mic")}<span>${isToday ? tx("بتاعي النهارده") : tx("بتاعي")}</span></h2></header>
        ${isToday ? standupFormHtml(myStandup()) : byUser.get(state.me.id) ? card(state.me) : `<p class="meta">${tx("ما كتبتش اليوم ده.")}</p>`}</section>
      <div class="su-feed">
        <div class="su-stats"><span class="spill ok">${tx("{n} كتبوا", { n: written.length })}</span><span class="spill">${tx("{n} لسه", { n: missing.length })}</span>${blockers.length ? `<span class="spill bad">${icon("alert", "sm")}${tx("{n} عندهم حاجة معطلاهم", { n: blockers.length })}</span>` : ""}</div>
        ${written.length ? `<div class="su-grid">${[...blockers, ...written.filter((p) => !blockers.includes(p))].map(card).join("")}</div>` : `<div class="empty sm"><div class="ill">${icon("mic")}</div><b>${tx("محدش كتب لسه")}</b></div>`}
        ${missing.length ? `<div class="nodata"><h4>${tx("لسه ما كتبوش")}</h4><div class="nodata-list">${missing.map((p) => `<span class="nd-chip">${avatar(p, "sm")}${esc(p.full_name)}</span>`).join("")}</div></div>` : ""}
      </div>
    </div>`;
  $$("[data-day]").forEach((b) => b.onclick = () => { state.suDay = b.dataset.day; state.animate = false; renderStandup(); });
  wireStandupForm($("#view"), () => { state.animate = false; renderStandup(); });
  loadStandups().then(() => { if (currentRoute().page === "standup" && !$("#su-form textarea:focus")) { const before = JSON.stringify(byUser.size); const now = (state.standups || []).filter((s) => s.day === day).length; if (String(now) !== before) { state.animate = false; renderStandup(); } } });
}

/* ---------- timeline ---------- */
function renderTimeline() {
  const tl = state.tl || (state.tl = { span: 42, from: isoAdd(cairoToday(), -7), project: "", mine: false });
  const to = isoAdd(tl.from, tl.span - 1), N = tl.span;
  const visible = state.tasks.filter((t) => t.status !== "backlog" && (t.deadline || t.start_date) && (!tl.project || t.project_id === tl.project) && (!tl.mine || t.assignees.includes(state.me.id)));
  const inRange = visible.filter((t) => { const s = t.start_date || t.deadline, e = t.deadline || t.start_date; return e >= tl.from && s <= to; });
  const mss = (state.milestones || []).filter((m) => m.due_date && m.due_date >= tl.from && m.due_date <= to && (!tl.project || planPath(m).o?.project_id === tl.project));
  const pos = (iso) => Math.max(0, Math.min(N, isoDiff(tl.from, iso)));
  const groups = new Map();
  inRange.forEach((t) => { const k = t.project_id || ""; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); });
  const order = [...groups.keys()].sort((a, b) => (state.projects.findIndex((p) => p.id === a) + 1 || 999) - (state.projects.findIndex((p) => p.id === b) + 1 || 999));
  const todayX = isoDiff(tl.from, cairoToday());
  const months = []; for (let i = 0; i < N; i++) { const d = isoAdd(tl.from, i); if (i === 0 || d.endsWith("-01")) months.push([i, new Date(d + "T12:00:00").toLocaleDateString(LOCALE(), { month: "long", year: "numeric" })]); }
  const dayCells = Array.from({ length: N }, (_, i) => { const d = new Date(isoAdd(tl.from, i) + "T12:00:00"); const iso = isoAdd(tl.from, i), hol = state.workCal?.holidays?.get(iso); return `<span class="tl-d ${!isWorkday(iso) ? "we" : ""} ${hol ? "hol" : ""} ${i === todayX ? "today" : ""}" ${hol ? `title="${esc(hol)}"` : ""}>${N <= 60 ? d.getDate() : ""}</span>`; }).join("");
  const bar = (t) => {
    const s = t.start_date && t.start_date <= (t.deadline || t.start_date) ? t.start_date : (t.deadline || t.start_date), e = t.deadline || t.start_date;
    const a = pos(s), b = pos(e) + 1, late = isOverdue(t), done = t.status === "done";
    return `<div class="tl-row"><button class="tl-lbl" data-open="${t.id}">${tnoHtml(t)}<b>${esc(t.title)}</b><span class="tl-av">${t.assignees.slice(0, 3).map(profile).filter(Boolean).map((p) => avatar(p, "sm")).join("")}</span></button>
      <div class="tl-track"><button class="tl-bar st-${t.status} ${late ? "late" : ""} ${done ? "done" : ""} ${s < tl.from ? "cut-s" : ""} ${e > to ? "cut-e" : ""}" data-open="${t.id}" style="--a:${a};--b:${b}" title="${esc(t.title)} · ${fmtDate(s)} → ${fmtDate(e)}"><span>${t.progress && b - a >= 3 ? t.progress + "%" : ""}</span><i style="width:${done ? 100 : t.progress || 0}%"></i></button></div></div>`;
  };
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("الجدول الزمني")}</h1><p>${tx("المهام والأهداف المرحلية على محور الوقت، من تاريخ البداية لتاريخ التسليم.")}</p></div>
      <div class="head-tools">
        <select class="input sm" id="tl-proj"><option value="">${tx("كل المشاريع")}</option>${state.projects.filter((p) => p.status !== "archived").map((p) => `<option value="${p.id}" ${tl.project === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
        <label class="bl-toggle"><input type="checkbox" id="tl-mine" ${tl.mine ? "checked" : ""}><i></i>${tx("مهامي بس")}</label>
        <div class="seg seg-sm">${[[14, "أسبوعين"], [42, "6 أسابيع"], [90, "3 شهور"]].map(([n, l]) => `<label><input type="radio" name="tl-span" value="${n}" ${tl.span === n ? "checked" : ""}><span>${tx(l)}</span></label>`).join("")}</div>
        <div class="tl-nav"><button class="icon-btn flip" id="tl-prev" aria-label="${tx("قبل")}">${icon("chev", "sm")}</button><button class="btn sm ghost" id="tl-today">${tx("النهارده")}</button><button class="icon-btn" id="tl-next" aria-label="${tx("بعد")}">${icon("chev", "sm")}</button></div>
      </div></div>
    <div class="tl-card" style="--n:${N}">
      <div class="tl-head"><div class="tl-corner">${tx("{n} مهمة", { n: inRange.length })}</div>
        <div class="tl-scale"><div class="tl-months">${months.map(([i, l]) => `<span style="--a:${i}">${esc(l)}</span>`).join("")}</div><div class="tl-days">${dayCells}</div></div></div>
      <div class="tl-body">
        ${todayX >= 0 && todayX < N ? `<span class="tl-now" style="--a:${todayX}"></span>` : ""}
        ${mss.length ? `<div class="tl-group"><div class="tl-gh">${icon("flag", "sm")}${tx("الأهداف المرحلية")}</div>${mss.map((m) => `<div class="tl-row"><button class="tl-lbl" data-ms="${m.id}"><b>${esc(m.title)}</b><small>${msProgress(m)}%</small></button><div class="tl-track"><button class="tl-ms ${msProgress(m) >= 100 ? "done" : m.due_date < cairoToday() ? "late" : ""}" data-ms="${m.id}" style="--a:${pos(m.due_date)}" title="${esc(m.title)} · ${fmtDate(m.due_date)}"></button></div></div>`).join("")}</div>` : ""}
        ${order.map((k) => { const p = project(k); return `<div class="tl-group"><div class="tl-gh"><i class="dot" style="background:${esc(p?.color || "var(--ink-3)")}"></i>${esc(p?.name || tx("من غير مشروع"))}<span class="wk-n">${groups.get(k).length}</span></div>
          ${groups.get(k).sort((a, b) => (a.start_date || a.deadline).localeCompare(b.start_date || b.deadline)).map(bar).join("")}</div>`; }).join("")}
        ${!inRange.length && !mss.length ? `<div class="empty sm"><div class="ill">${icon("calendar")}</div><b>${tx("مفيش مهام ليها مواعيد في الفترة دي")}</b>${tx("المهام بتظهر هنا لما يكون ليها تاريخ بداية أو تسليم.")}</div>` : ""}
      </div>
    </div>
    ${visible.length - inRange.length > 0 ? `<p class="meta">${tx("{n} مهمة تانية مواعيدها برّه الفترة دي.", { n: visible.length - inRange.length })}</p>` : ""}`;
  const re = () => { state.animate = false; renderTimeline(); };
  $("#tl-proj").onchange = (e) => { tl.project = e.target.value; re(); };
  $("#tl-mine").onchange = (e) => { tl.mine = e.target.checked; re(); };
  $$("input[name=tl-span]").forEach((r) => r.onchange = () => { tl.span = Number(r.value); tl.from = isoAdd(cairoToday(), -Math.round(tl.span / 6)); re(); });
  const step = Math.max(7, Math.round(N / 3));
  $("#tl-prev").onclick = () => { tl.from = isoAdd(tl.from, -step); re(); };
  $("#tl-next").onclick = () => { tl.from = isoAdd(tl.from, step); re(); };
  $("#tl-today").onclick = () => { tl.from = isoAdd(cairoToday(), -Math.round(N / 6)); re(); };
  $$("#view [data-open]").forEach((b) => b.onclick = () => openTask(b.dataset.open));
  $$("#view [data-ms]").forEach((b) => b.onclick = () => openMilestone(b.dataset.ms));
}

/* ---------- global search (Ctrl/⌘ K) ---------- */
function navPages() {
  return navModel().flatMap((x) => x.items ? x.items : [x]).concat([{ k: "settings", l: "الإعدادات", ic: "settings" }]);
}
function openSearch() {
  if ($("#cmdk")) return;
  const root = document.createElement("div");
  root.className = "overlay confirm-layer cmdk-layer"; root.id = "cmdk";
  root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", tx("بحث"));
  root.innerHTML = `<div class="cmdk"><div class="cmdk-in">${icon("search")}<input type="search" placeholder="${tx("دوّر على مهمة، رقم مهمة، مشروع، هدف، أو زميل…")}" autocomplete="off" aria-label="${tx("بحث")}"><kbd>Esc</kbd></div><div class="cmdk-list" role="listbox"></div>
    <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> ${tx("تنقل")}</span><span><kbd>Enter</kbd> ${tx("افتح")}</span></div></div>`;
  document.body.append(root);
  const input = $("input", root), list = $(".cmdk-list", root);
  let results = [], sel = 0;
  const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  const close = () => { document.removeEventListener("keydown", onKey, true); root.classList.add("closing"); setTimeout(() => root.remove(), reduceMotion ? 0 : 150); };
  const go = (r) => { close(); r.run(); };
  const build = () => {
    const q = norm(input.value.trim()), num = q.replace(/^#/, "");
    const hit = (s) => !q || norm(s).includes(q);
    const out = [];
    const tasks = state.tasks.filter((t) => (num && /^\d+$/.test(num) && String(t.task_no) === num) || (q && hit(t.title)))
      .sort((a, b) => (b.assignees.includes(state.me.id) - a.assignees.includes(state.me.id)) || (a.status === "done") - (b.status === "done")).slice(0, 7);
    if (!q) sortTasks(state.tasks.filter((t) => t.assignees.includes(state.me.id) && !["done", "backlog"].includes(t.status))).slice(0, 5).forEach((t) => tasks.push(t));
    if (tasks.length) out.push([q ? tx("المهام") : tx("مهامي المفتوحة"), tasks.map((t) => ({ ic: "tasks", html: `${tnoHtml(t)}<b>${esc(t.title)}</b>${statusPill(t)}`, run: () => openTask(t.id) }))]);
    if (q) {
      const projs = state.projects.filter((p) => hit(p.name)).slice(0, 4);
      if (projs.length) out.push([tx("المشاريع"), projs.map((p) => ({ ic: "projects", html: `<i class="dot" style="background:${esc(p.color || "var(--brand)")}"></i><b>${esc(p.name)}</b>`, run: () => { location.hash = `#/tasks?project=${p.id}`; } }))]);
      const ppl = state.profiles.filter((p) => p.active && (hit(p.full_name) || hit(p.username) || hit(p.job_title))).slice(0, 5);
      if (ppl.length) out.push([tx("الناس"), ppl.map((p) => ({ ic: "user", html: `${avatar(p, "sm")}<b>${esc(p.full_name)}</b><small>${esc(p.job_title || "")}</small>`, run: () => canViewTasksOf(p.id) ? (location.hash = `#/tasks?user=${p.id}`) : (location.hash = `#/chat?with=${p.id}`) }))]);
      const goals = [...(state.okrs || []).filter((o) => hit(o.title)).map((o) => ({ ic: "target", html: `<b>${esc(o.title)}</b><small>${okrProgress(o)}%</small>`, run: () => { location.hash = "#/okrs"; } })),
        ...(state.milestones || []).filter((m) => hit(m.title)).map((m) => ({ ic: "flag", html: `<b>${esc(m.title)}</b><small>${msProgress(m)}%</small>`, run: () => openMilestone(m.id) }))].slice(0, 5);
      if (goals.length) out.push([tx("الأهداف"), goals]);
    }
    const pages = navPages().filter((p) => hit(tx(p.l)) || hit(p.l)).slice(0, q ? 4 : 6);
    if (pages.length) out.push([tx("الصفحات"), pages.map((p) => ({ ic: p.ic, html: `<b>${tx(p.l)}</b>`, run: () => { location.hash = "#/" + p.k; } }))]);
    out.push([tx("إجراءات"), [{ ic: "plus", html: `<b>${tx("مهمة جديدة")}</b><kbd>N</kbd>`, run: () => openNewTask() }, ...(V38() ? [{ ic: "mic", html: `<b>${tx("اكتب الاستاند أب")}</b>`, run: () => { location.hash = "#/standup"; } }] : [])].filter((a) => !q || norm(a.html).includes(q))]);
    results = out.flatMap(([, items]) => items);
    sel = Math.min(sel, Math.max(0, results.length - 1));
    let i = 0;
    list.innerHTML = out.filter(([, it]) => it.length).map(([h, items]) => `<div class="cmdk-g"><h5>${h}</h5>${items.map((r) => `<button class="cmdk-it ${i === sel ? "on" : ""}" data-i="${i++}" role="option">${icon(r.ic, "sm")}<span class="cmdk-t">${r.html}</span></button>`).join("")}</div>`).join("")
      || `<p class="cmdk-empty">${tx("مفيش نتايج لـ «{q}»", { q: esc(input.value) })}</p>`;
    $$("[data-i]", list).forEach((b) => { b.onclick = () => go(results[+b.dataset.i]); b.onmousemove = () => { if (sel !== +b.dataset.i) { sel = +b.dataset.i; mark(); } }; });
  };
  const mark = () => { $$("[data-i]", list).forEach((b) => b.classList.toggle("on", +b.dataset.i === sel)); $(`[data-i="${sel}"]`, list)?.scrollIntoView({ block: "nearest" }); };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === "Enter" && results[sel]) { e.preventDefault(); go(results[sel]); }
  };
  document.addEventListener("keydown", onKey, true);
  root.addEventListener("mousedown", (e) => { if (e.target === root) close(); });
  input.oninput = () => { sel = 0; build(); };
  build();
  setTimeout(() => input.focus(), 30);
}
document.addEventListener("keydown", (e) => {
  if (!state.me || !$("#view")) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSearch(); }
  else if (e.key === "/" && !typing && !$("#modal-root").innerHTML) { e.preventDefault(); openSearch(); }
});

/* ---------- analytics: where work waits, how long things take ---------- */
const STATUS_LABEL = (k) => tx(STATUS[k] || k);
function renderInsights() {
  if (!V38()) { location.replace("#/performance"); return; }
  const st = state.ins || (state.ins = { days: 90, team: "" });
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("فين الشغل بيقف")}</h1><p>${tx("المهام بتقعد قد إيه في كل حالة، وكل واحد بياخد قد إيه من البداية للتسليم.")}</p></div>
      <div class="head-tools">${state.teamsReady && state.teams.length ? `<select class="input sm" id="in-team"><option value="">${tx("كل التيمات")}</option>${state.teams.map((t) => `<option value="${t.id}" ${st.team === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : ""}
        <div class="seg seg-sm">${[[30, "آخر 30 يوم"], [90, "آخر 3 شهور"], [180, "آخر 6 شهور"]].map(([d, l]) => `<label><input type="radio" name="in-days" value="${d}" ${st.days === d ? "checked" : ""}><span>${tx(l)}</span></label>`).join("")}</div></div></div>
    <div class="ins-grid">
      <section class="lb-card"><header class="hm-head"><h2>${icon("clock")}<span>${tx("متوسط الوقت في كل حالة")}</span></h2></header><div id="ins-flow"><div class="lb-skel">${"<i></i>".repeat(4)}</div></div></section>
      <section class="lb-card"><header class="hm-head"><h2>${icon("users")}<span>${tx("من البداية للتسليم")}</span></h2></header><div id="ins-cycle"><div class="lb-skel">${"<i></i>".repeat(4)}</div></div></section>
    </div>`;
  $$("input[name=in-days]").forEach((r) => r.onchange = () => { st.days = Number(r.value); renderInsights(); });
  const tm = $("#in-team"); if (tm) tm.onchange = () => { st.team = tm.value; renderInsights(); };
  const fmtH = (h) => h >= 48 ? tx("{n} يوم", { n: (h / 24).toFixed(1).replace(/\.0$/, "") }) : h >= 1 ? tx("{n} ساعة", { n: Math.round(h) }) : tx("أقل من ساعة");
  sb.rpc("status_flow", { p_days: st.days, p_team: st.team || null }).then(({ data, error }) => {
    const box = $("#ins-flow"); if (!box) return;
    if (error) { box.innerHTML = `<p class="err">${esc(friendly(error))}</p>`; return; }
    const order = ["backlog", "todo", "in_progress", "review", "blocked"], rows = order.map((k) => (data || []).find((r) => r.status === k)).filter(Boolean);
    const max = Math.max(1, ...rows.map((r) => Number(r.avg_hours)));
    const worst = rows.filter((r) => r.status !== "backlog").sort((a, b) => b.avg_hours - a.avg_hours)[0];
    box.innerHTML = rows.length ? `${worst ? `<div class="ins-hint">${icon("alert", "sm")}<span>${tx("أطول وقف بيحصل في «{s}»: المهمة بتقعد فيها {t} في المتوسط.", { s: STATUS_LABEL(worst.status), t: fmtH(Number(worst.avg_hours)) })}</span></div>` : ""}
      <div class="ins-bars">${rows.map((r) => `<div class="ins-bar"><span class="pill s-${r.status}">${STATUS_LABEL(r.status)}</span><div class="ib-track"><i class="s-${r.status}" style="width:${Math.max(3, (Number(r.avg_hours) / max) * 100)}%"></i></div><b>${fmtH(Number(r.avg_hours))}</b><small>${tx("النص: {m} · {n} مهمة", { m: fmtH(Number(r.median_hours)), n: r.tasks })}</small></div>`).join("")}</div>`
      : `<p class="meta">${tx("مفيش بيانات كفاية في الفترة دي.")}</p>`;
  });
  sb.rpc("cycle_times", { p_days: st.days }).then(({ data, error }) => {
    const box = $("#ins-cycle"); if (!box) return;
    if (error) { box.innerHTML = `<p class="err">${esc(friendly(error))}</p>`; return; }
    const rows = (data || []).map((r) => ({ ...r, p: profile(r.user_id) })).filter((r) => r.p && (!st.team || r.p.team_id === st.team)).sort((a, b) => b.done - a.done);
    const max = Math.max(1, ...rows.map((r) => Number(r.avg_days)));
    box.innerHTML = rows.length ? `<div class="ins-people">${rows.map((r) => `<div class="ins-p">${avatar(r.p, "sm")}<div class="ins-pn"><b>${esc(r.p.full_name)}</b><small>${tx("{n} مهمة اتسلمت", { n: r.done })}</small></div>
      <div class="ib-track sm"><i style="width:${Math.max(3, (Number(r.avg_days) / max) * 100)}%"></i></div><b class="ins-d">${tx("{n} يوم", { n: Number(r.avg_days).toFixed(1).replace(/\.0$/, "") })}</b></div>`).join("")}</div>`
      : `<p class="meta">${tx("مفيش مهام اتسلمت في الفترة دي.")}</p>`;
  });
}

/* ---------- quarterly review: one page per person ---------- */
function reviewPeople() {
  const me = state.me;
  const ids = new Set([me.id, ...descendants(me.id).map((p) => p.id)]);
  ledTeams().forEach((t) => teamMembers(t.id).forEach((p) => ids.add(p.id)));
  return state.profiles.filter((p) => p.active && (me.is_admin || ids.has(p.id))).sort((a, b) => (b.id === me.id) - (a.id === me.id) || a.full_name.localeCompare(b.full_name, "ar"));
}
async function renderReview() {
  const now = new Date(cairoToday() + "T12:00:00");
  const rv = state.rv || (state.rv = { user: state.me.id, y: now.getFullYear(), q: Math.floor(now.getMonth() / 3) + 1 });
  const from = `${rv.y}-${String((rv.q - 1) * 3 + 1).padStart(2, "0")}-01`, to = isoAdd(rv.q === 4 ? `${rv.y + 1}-01-01` : `${rv.y}-${String(rv.q * 3 + 1).padStart(2, "0")}-01`, -1);
  const p = profile(rv.user) || state.me;
  const qs = []; for (let y = now.getFullYear(); y >= now.getFullYear() - 1; y--) for (let q = 4; q >= 1; q--) if (`${y}-${String((q - 1) * 3 + 1).padStart(2, "0")}-01` <= cairoToday()) qs.push([y, q]);
  $("#view").innerHTML = `
    <div class="page-head"><div><h1>${tx("التقييم الربع سنوي")}</h1><p>${tx("كل حاجة عن الربع في صفحة واحدة: الأهداف، والنقط، والحضور، والاجتماعات الفردية، والشكر.")}</p></div>
      <div class="head-tools">
        ${reviewPeople().length > 1 ? `<select class="input sm" id="rv-user">${reviewPeople().map((x) => `<option value="${x.id}" ${x.id === p.id ? "selected" : ""}>${esc(x.full_name)}</option>`).join("")}</select>` : ""}
        <select class="input sm" id="rv-q">${qs.map(([y, q]) => `<option value="${y}-${q}" ${y === rv.y && q === rv.q ? "selected" : ""}>Q${q} ${y}</option>`).join("")}</select>
        <button class="btn sm" id="rv-print">${icon("printer", "sm")}PDF</button></div></div>
    <div id="rv-body"><div class="lb-skel">${"<i></i>".repeat(6)}</div></div>`;
  const ru = $("#rv-user"); if (ru) ru.onchange = () => { rv.user = ru.value; renderReview(); };
  $("#rv-q").onchange = (e) => { const [y, q] = e.target.value.split("-").map(Number); rv.y = y; rv.q = q; renderReview(); };
  const [pts, att, oo, aw] = await Promise.all([
    sb.rpc("points_between", { p_from: from, p_to: to }),
    sb.from("attendance").select("day,status").eq("user_id", p.id).gte("day", from).lte("day", to),
    sb.from("oo_meetings").select("scheduled_at,status,mood,workload,clarity,rating").eq("employee_id", p.id).gte("scheduled_at", from).lte("scheduled_at", to + "T23:59:59"),
    sb.from("points_awards").select("points,reason,given_by,created_at").eq("user_id", p.id).gte("created_at", from).lte("created_at", to + "T23:59:59"),
  ]);
  const box = $("#rv-body"); if (!box || state.rv.user !== p.id) return;
  const pr = (pts.data || []).find((r) => r.user_id === p.id) || { points: 0, on_time: 0, late: 0, no_deadline: 0, done_total: 0 };
  const onTime = pr.on_time + pr.late ? Math.round((pr.on_time * 100) / (pr.on_time + pr.late)) : null;
  const absent = (att.data || []).filter((r) => r.status === "absent").length, present = (att.data || []).filter((r) => r.status !== "absent").length;
  const meets = (oo.data || []).filter((m) => m.status === "done");
  const avg = (k) => { const v = meets.map((m) => m[k]).filter((x) => x != null); return v.length ? (v.reduce((a, b) => a + Number(b), 0) / v.length).toFixed(1) : "—"; };
  const okrs = (state.okrs || []).filter((o) => o.members.includes(p.id) && o.start_date <= to && o.end_date >= from);
  const myTasks = state.tasks.filter((t) => t.assignees.includes(p.id));
  const lateNow = myTasks.filter(isOverdue).length;
  const thanks = aw.data || [];
  const stat = (v, l, tone = "") => `<div class="rv-stat ${tone}"><b>${v}</b><span>${l}</span></div>`;
  box.innerHTML = `<div class="rv-doc" id="rv-doc">
    <header class="rv-head">${avatar(p, "lg")}<div><h2>${esc(p.full_name)}</h2><p>${esc(p.job_title || "")}${teamOf(p.id) ? " · " + esc(teamOf(p.id).name) : ""}</p></div><div class="rv-q"><b>Q${rv.q} ${rv.y}</b><small>${fmtDate(from)} — ${fmtDate(to)}</small></div></header>
    <section class="rv-sec"><h3>${icon("chart", "sm")}${tx("المهام والنقط")}</h3><div class="rv-stats">
      ${stat(pr.done_total, tx("مهمة اتسلمت"))}${stat(onTime === null ? "—" : onTime + "%", tx("في ميعادها"), onTime !== null && onTime < 60 ? "bad" : "ok")}${stat(pr.points, tx("نقطة أداء"))}${stat(lateNow, tx("متأخرة دلوقتي"), lateNow ? "bad" : "")}</div></section>
    <section class="rv-sec"><h3>${icon("target", "sm")}${tx("الأهداف")}</h3>
      ${okrs.length ? okrs.map((o) => { const pc = okrProgress(o); return `<div class="rv-goal"><div class="hm-gt"><b>${esc(o.title)}</b><span class="hm-pct">${pc}%</span></div><div class="hm-bar"><span style="width:${pc}%"></span></div>${Number(o.kr_target) ? `<small>${esc(o.kr_label || tx("النتيجة المستهدفة"))}: <b dir="ltr">${Number(o.kr_current)} / ${Number(o.kr_target)} ${esc(o.kr_unit || "")}</b></small>` : ""}</div>`; }).join("") : `<p class="meta">${tx("مفيش أهداف في الربع ده.")}</p>`}</section>
    <section class="rv-sec"><h3>${icon("trophy", "sm")}${tx("الحضور")}</h3><div class="rv-stats">${stat(present, tx("حضور"), "ok")}${stat(absent, tx("غياب"), absent >= 3 ? "bad" : "")}${stat(present + absent ? Math.round((present * 100) / (present + absent)) + "%" : "—", tx("نسبة الحضور"))}</div></section>
    <section class="rv-sec"><h3>${icon("meet", "sm")}${tx("الاجتماعات الفردية")}</h3>${meets.length ? `<div class="rv-stats">${stat(meets.length, tx("اجتماع"))}${stat(avg("mood"), tx("متوسط الحالة (من 5)"))}${stat(avg("workload"), tx("متوسط ضغط الشغل"))}${stat(avg("clarity"), tx("وضوح الأهداف (من 5)"))}</div>` : `<p class="meta">${tx("مفيش اجتماعات فردية اتعملت في الربع ده، أو مش من حقك تشوفها.")}</p>`}</section>
    <section class="rv-sec"><h3>${icon("trophy", "sm")}${tx("الشكر")}</h3>${thanks.length ? `<div class="rv-thanks">${thanks.map((a) => `<div class="rv-th"><b>+${a.points}</b><span><bdi>${esc(a.reason || "")}</bdi></span><small>${esc(profile(a.given_by)?.full_name || "")} · ${fmtDate(a.created_at)}</small></div>`).join("")}</div>` : `<p class="meta">${tx("مفيش نقط شكر في الربع ده.")}</p>`}</section>
    <section class="rv-sec rv-notes"><h3>${icon("edit", "sm")}${tx("ملاحظات المدير")}</h3><div class="rv-lines"></div></section>
  </div>`;
  $("#rv-print").onclick = () => printDoc(`<div class="rv-print">${$("#rv-doc").outerHTML}</div>`, `${tx("التقييم الربع سنوي")} — ${p.full_name} Q${rv.q} ${rv.y}`);
}

/* ---------- calendar feed ---------- */
const calendarUrl = (token) => `${SUPABASE_URL}/functions/v1/calendar?t=${token}`;
function calendarCardHtml() {
  if (!V38()) return "";
  return `<section class="set-card">
    <div class="set-head"><div class="ico">${icon("calendar")}</div><div><h3>${tx("ربط بالكاليندر")}</h3><p>${tx("مواعيد تسليم مهامك واجتماعاتك الفردية تظهر في Google Calendar أو Outlook، وبتتحدث لوحدها.")}</p></div></div>
    <div id="cal-box"><button class="btn" id="cal-get">${icon("link", "sm")}${tx("اعمل اللينك بتاعي")}</button></div>
  </section>`;
}
function wireCalendarCard() {
  const btn = $("#cal-get"); if (!btn) return;
  const show = (token) => {
    const url = calendarUrl(token);
    $("#cal-box").innerHTML = `<div class="cal-link"><input class="input" readonly dir="ltr" value="${esc(url)}" aria-label="${tx("لينك الكاليندر")}"><button class="btn sm primary" id="cal-copy">${icon("copy", "sm")}${tx("نسخ")}</button></div>
      <ol class="cal-steps"><li>${tx("Google Calendar: من «Other calendars» اختار «+» ثم «From URL» والصق اللينك.")}</li><li>${tx("Outlook: «Add calendar» ثم «Subscribe from web» والصق اللينك.")}</li></ol>
      <p class="meta">${tx("اللينك ده خاص بيك، ما تبعتهوش لحد. لو اتسرّب اعمل واحد جديد والقديم هيقف.")} <button class="btn-link" id="cal-reset">${tx("لينك جديد")}</button></p>`;
    $("#cal-copy").onclick = () => navigator.clipboard?.writeText(url).then(() => toast(tx("اتنسخ اللينك")), () => {});
    $("#cal-reset").onclick = async () => { if (!(await confirmDialog({ title: tx("تعمل لينك جديد؟"), body: tx("اللينك القديم هيبطل يشتغل، ولازم تحط الجديد في الكاليندر تاني."), ok: tx("لينك جديد"), danger: false }))) return; const { data, error } = await sb.rpc("calendar_token", { p_reset: true }); if (error) return toast(friendly(error), true); show(data); toast(tx("اتعمل لينك جديد")); };
  };
  btn.onclick = async () => { const { data, error } = await sb.rpc("calendar_token", { p_reset: false }); if (error) return toast(friendly(error), true); show(data); };
}
function navLayoutCardHtml() {
  const cur = document.body.classList.contains("nav-side") ? "side" : "top";
  return `<section class="set-card">
    <div class="set-head"><div class="ico">${icon("rows")}</div><div><h3>${tx("مكان القايمة")}</h3><p>${tx("القايمة فوق ولا على الجنب.")}</p></div></div>
    <div class="choice-grid two" role="radiogroup">
      ${[["top", "فوق"], ["side", "على الجنب"]].map(([k, l]) => `<button class="choice theme nav-pick ${cur === k ? "on" : ""}" data-nav-pick="${k}" role="radio" aria-checked="${cur === k}">
        <span class="preview nv-${k}" aria-hidden="true"><i class="pv-bar"></i><i class="pv-line"></i><i class="pv-line short"></i><i class="pv-card"></i></span><b>${tx(l)}</b>${cur === k ? `<span class="tick">${icon("check", "sm")}</span>` : ""}</button>`).join("")}
    </div></section>`;
}
function applyNavLayout(v) {
  const side = v === "side" && !matchMedia("(max-width: 960px)").matches;
  document.body.classList.toggle("nav-side", v === "side");
  document.body.classList.toggle("nav-top", v !== "side");
  return side;
}
const navPref = () => state.me?.pref_nav || localStorage.getItem("dtt.nav") || "top";

async function suRealtime() {
  await loadStandups();
  if (currentRoute().page === "standup" && !$("#su-form textarea:focus") && !$("#modal-root").innerHTML) { state.animate = false; renderStandup(); }
}

/* ---------- birthdays (DB v39): a banner all day + balloons on the day ---------- */
function isBirthday(p, day = cairoToday()) {
  if (!p?.birth_date) return false;
  const md = p.birth_date.slice(5), [y, m, d] = day.split("-").map(Number);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return md === day.slice(5) || (md === "02-29" && !leap && m === 2 && d === 28);
}
const ageOn = (p) => { const b = p.birth_date, t = cairoToday(); if (!b || b.startsWith("1900")) return null; return Number(t.slice(0, 4)) - Number(b.slice(0, 4)); };
function renderBirthday() {
  const host = $("#bday"); if (!host) return;
  const me = state.me;
  if (!isBirthday(me)) { host.hidden = true; host.innerHTML = ""; return; }
  const first = me.full_name.split(" ")[0], f = me.gender === "female";
  host.hidden = false;
  host.innerHTML = `<div class="bday-in">
    <span class="bday-cake" aria-hidden="true">🎂</span>
    <div class="bday-t"><b>${f ? tx("كل سنة وانتي طيبة يا {name}!", { name: esc(first) }) : tx("كل سنة وانت طيب يا {name}!", { name: esc(first) })}</b>
      <span>${tx("عيد ميلاد سعيد 🎉 الفريق كله بيتمنالك سنة حلوة مليانة نجاح وفرحة.")}</span></div>
    <button type="button" class="bday-btn" id="bday-again" aria-label="${tx("بلالين تاني")}" title="${tx("بلالين تاني")}">🎈</button>
  </div>`;
  $("#bday-again").onclick = () => balloons();
  const key = "dtt.bday." + cairoToday();
  if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); setTimeout(balloons, 500); }
}
function balloons() {
  if (reduceMotion) return;
  $("#balloons")?.remove();
  const box = document.createElement("div"); box.id = "balloons"; box.setAttribute("aria-hidden", "true");
  const colors = ["#0B6FC4", "#2B8BE0", "#E2457A", "#F2B705", "#17996A", "#7A4FD0", "#F2762E", "#4A5DA8"];
  let html = "";
  for (let i = 0; i < 26; i++) {
    const c = colors[i % colors.length], x = Math.round(Math.random() * 96), dur = (6 + Math.random() * 5).toFixed(2), delay = (Math.random() * 2.6).toFixed(2), sc = (0.7 + Math.random() * 0.6).toFixed(2), sway = Math.round(20 + Math.random() * 50);
    html += `<span class="bl" style="--x:${x}vw;--c:${c};--d:${dur}s;--w:${delay}s;--s:${sc};--sw:${sway}px"><i></i></span>`;
  }
  for (let i = 0; i < 40; i++) {
    const c = colors[i % colors.length], x = Math.round(Math.random() * 100), dur = (2.6 + Math.random() * 2.4).toFixed(2), delay = (Math.random() * 1.2).toFixed(2), r = Math.round(Math.random() * 360);
    html += `<span class="cf" style="--x:${x}vw;--c:${c};--d:${dur}s;--w:${delay}s;--r:${r}deg"></span>`;
  }
  box.innerHTML = html;
  document.body.append(box);
  box.addEventListener("click", () => box.remove());
  setTimeout(() => box.remove(), 14000);
}
// colleagues with a birthday today (home)
function homeBirthdaysHtml() {
  const list = state.profiles.filter((p) => p.active && p.id !== state.me.id && isBirthday(p));
  if (!list.length) return "";
  return `<section class="lb-card hm-card bday-card">
    <header class="hm-head"><h2><span aria-hidden="true">🎂</span><span>${tx("أعياد ميلاد النهارده")}</span></h2></header>
    <div class="bday-list">${list.map((p) => `<div class="bday-p">${avatar(p, "sm")}<b>${esc(p.full_name)}</b><a class="btn sm" href="#/chat?with=${p.id}">${tx("قوله كل سنة وانت طيب")}</a></div>`).join("")}</div>
  </section>`;
}

/* ---------- working days & official holidays (DB v40) ---------- */
async function loadWorkCal() {
  const [ws, hs] = await Promise.all([sb.from("work_settings").select("weekend").eq("id", 1).maybeSingle(), sb.from("holidays").select("day,name").order("day")]);
  if (ws.error && hs.error) return;
  state.workCal = { ready: true, weekend: ws.data?.weekend || [5, 6], holidays: new Map((hs.data || []).map((h) => [h.day, h.name])) };
}
function workCalCardHtml() {
  if (!state.workCal?.ready) return "";
  const wc = state.workCal, up = [...wc.holidays.entries()].filter(([d]) => d >= cairoToday()).slice(0, 4);
  return `<section class="set-card">
    <div class="set-head"><div class="ico">${icon("calendar")}</div><div><h3>${tx("أيام الشغل والإجازات")}</h3><p>${tx("أيام الإجازة الأسبوعية والإجازات الرسمية ما بتتحسبش أيام تأخير.")}</p></div></div>
    <p class="wc-sum">${tx("الإجازة الأسبوعية")}: <b>${wc.weekend.map((d) => tx(WEEKDAYS[d])).join(" و ") || tx("مفيش")}</b></p>
    ${up.length ? `<ul class="wc-up">${up.map(([d, n]) => `<li><b>${esc(n)}</b><span>${fmtDate(d)}</span></li>`).join("")}</ul>` : `<p class="meta">${tx("مفيش إجازات رسمية جاية متسجلة.")}</p>`}
    <button class="btn ${state.me.is_admin ? "" : "ghost"}" id="wc-open">${icon(state.me.is_admin ? "edit" : "calendar", "sm")}${state.me.is_admin ? tx("تعديل الإجازات") : tx("كل الإجازات")}</button>
  </section>`;
}
function openWorkCalendar(month) {
  const wc = state.workCal, admin = state.me.is_admin;
  const m0 = month || cairoToday().slice(0, 7) + "-01";
  const first = new Date(m0 + "T12:00:00"), y = first.getFullYear(), mo = first.getMonth();
  const daysIn = new Date(y, mo + 1, 0).getDate(), lead = first.getDay();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span class="wc-d pad"></span>`);
  for (let d = 1; d <= daysIn; d++) {
    const iso = `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, hol = wc.holidays.get(iso), off = wc.weekend.includes(new Date(iso + "T12:00:00").getDay());
    cells.push(`<button type="button" class="wc-d ${off ? "off" : ""} ${hol ? "hol" : ""} ${iso === cairoToday() ? "today" : ""}" data-day="${iso}" ${admin && !off ? "" : hol ? "" : "disabled"} title="${esc(hol || (off ? tx("إجازة أسبوعية") : ""))}"><b>${d}</b>${hol ? `<small>${esc(hol)}</small>` : ""}</button>`);
  }
  const monthName = first.toLocaleDateString(LOCALE(), { month: "long", year: "numeric" });
  const prev = new Date(y, mo - 1, 15).toISOString().slice(0, 7) + "-01", next = new Date(y, mo + 1, 15).toISOString().slice(0, 7) + "-01";
  const inMonth = [...wc.holidays.entries()].filter(([d]) => d.startsWith(m0.slice(0, 7)));
  const ov = openModal(`
    <h2>${icon("calendar")} ${tx("أيام الشغل والإجازات")}</h2>
    <p class="meta">${tx("التأخير بيتحسب بأيام الشغل بس: مهمة ميعادها الخميس واتسلمت الحد بتبقى متأخرة يوم واحد.")}</p>
    <div class="wc-sec"><h4>${tx("الإجازة الأسبوعية")}</h4>
      <div class="wc-week">${WEEKDAYS.map((w, i) => `<label class="wc-wd"><input type="checkbox" value="${i}" ${wc.weekend.includes(i) ? "checked" : ""} ${admin ? "" : "disabled"}><span>${tx(w)}</span></label>`).join("")}</div></div>
    <div class="wc-sec"><div class="wc-mhead"><h4>${tx("الإجازات الرسمية")}</h4>
      <div class="tl-nav"><button class="icon-btn flip" id="wc-prev" aria-label="${tx("الشهر اللي فات")}">${icon("chev", "sm")}</button><b class="wc-mname">${esc(monthName)}</b><button class="icon-btn" id="wc-next" aria-label="${tx("الشهر الجاي")}">${icon("chev", "sm")}</button></div></div>
      ${admin ? `<p class="meta">${tx("دوس على أي يوم عشان تخليه إجازة رسمية، ودوس على الإجازة تاني عشان تشيلها.")}</p>` : ""}
      <div class="wc-grid">${WEEKDAYS.map((w) => `<span class="wc-h">${LANG === "en" ? tx(w).slice(0, 3) : w.replace(/^ال/, "")}</span>`).join("")}${cells.join("")}</div>
      ${inMonth.length ? `<ul class="wc-up">${inMonth.map(([d, n]) => `<li><b>${esc(n)}</b><span>${fmtDate(d)}</span></li>`).join("")}</ul>` : ""}
    </div>
    ${admin ? `<form class="wc-sec wc-range" id="wc-range"><h4>${tx("إجازة كذا يوم مرة واحدة")}</h4>
      <div class="row3"><label class="field"><span>${tx("اسمها")}</span><input class="input" name="name" maxlength="80" required placeholder="${tx("مثلاً: عيد الفطر")}"></label>
      <label class="field"><span>${tx("من")}</span><input class="input" type="date" name="from" required></label>
      <label class="field"><span>${tx("لحد")}</span><input class="input" type="date" name="to" required></label></div>
      <p class="err" id="wc-err"></p><button class="btn primary sm" type="submit">${icon("plus", "sm")}${tx("ضيف الإجازة")}</button></form>` : ""}
    <div class="modal-foot"><button type="button" class="btn ghost" data-close>${tx("قفل")}</button></div>`, { label: tx("أيام الشغل والإجازات") });
  $("[data-close]", ov).onclick = closeModal;
  const reopen = async (mm = m0) => { await loadWorkCal(); openWorkCalendar(mm); };
  $("#wc-prev", ov).onclick = () => openWorkCalendar(prev);
  $("#wc-next", ov).onclick = () => openWorkCalendar(next);
  if (!admin) return;
  $$(".wc-wd input", ov).forEach((c) => c.onchange = async () => {
    const weekend = $$(".wc-wd input", ov).filter((x) => x.checked).map((x) => Number(x.value));
    if (weekend.length > 3) { c.checked = false; return toast(tx("مينفعش أكتر من 3 أيام إجازة في الأسبوع"), true); }
    const { error } = await sb.from("work_settings").update({ weekend, updated_by: state.me.id, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) return toast(friendly(error), true);
    toast(tx("اتحفظت الإجازة الأسبوعية")); reopen();
  });
  $$(".wc-d[data-day]:not([disabled])", ov).forEach((b) => b.onclick = async () => {
    const day = b.dataset.day, hol = wc.holidays.get(day);
    if (hol) {
      if (!(await confirmDialog({ title: tx("تشيل «{n}»؟", { n: hol }), body: tx("يوم {d} هيرجع يوم شغل عادي.", { d: fmtDate(day) }), ok: tx("شيلها") }))) return;
      const { error } = await sb.from("holidays").delete().eq("day", day);
      if (error) return toast(friendly(error), true);
    } else {
      const name = await promptDialog({ title: tx("إجازة يوم {d}", { d: fmtDate(day) }), label: tx("اسم الإجازة"), ok: tx("ضيف"), ic: "calendar", max: 80 });
      if (!name) return;
      const { error } = await sb.from("holidays").insert({ day, name: name.trim() });
      if (error) return toast(friendly(error), true);
    }
    reopen();
  });
  $("#wc-range", ov).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), name = String(f.get("name")).trim(), from = f.get("from"), to = f.get("to");
    if (to < from) return ($("#wc-err", ov).textContent = tx("تاريخ النهاية قبل البداية"));
    if (isoDiff(from, to) > 30) return ($("#wc-err", ov).textContent = tx("أقصى حاجة 31 يوم مرة واحدة"));
    const rows = []; for (let d = from; d <= to; d = isoAdd(d, 1)) rows.push({ day: d, name });
    const { error } = await sb.from("holidays").upsert(rows, { onConflict: "day" });
    if (error) return ($("#wc-err", ov).textContent = friendly(error));
    toast(tx("اتضافت {n} أيام إجازة", { n: rows.length })); reopen(from.slice(0, 7) + "-01");
  };
}
