// Ibnsina Digital Team Tasks Tracker — calendar Edge Function
// رابط اشتراك (ICS) لكل موظف: مواعيد تسليم مهامه المفتوحة واجتماعاته الفردية الجاية.
// الرابط فيه توكن سري خاص بالموظف (calendar_tokens) بدل تسجيل الدخول، عشان Google / Outlook يقدروا يقروه.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const APP_URL = Deno.env.get("APP_URL") ?? "https://ibnsina-tasks.vercel.app";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const esc = (s: string) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let s = line; while (new TextEncoder().encode(s).length > 73) { let i = 73; while (new TextEncoder().encode(s.slice(0, i)).length > 73) i--; out.push(s.slice(0, i)); s = " " + s.slice(i); } out.push(s); return out.join("\r\n"); };
const ymd = (d: string) => d.replace(/-/g, "");
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const plusDay = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response("not found", { status: 404 });
  const { data: tok } = await sb.from("calendar_tokens").select("user_id").eq("token", token).maybeSingle();
  if (!tok) return new Response("not found", { status: 404 });
  const uid = tok.user_id;
  const { data: me } = await sb.from("profiles").select("full_name, active, pref_lang").eq("id", uid).single();
  if (!me?.active) return new Response("not found", { status: 404 });
  const en = me.pref_lang === "en";

  const { data: rows } = await sb.from("task_assignees").select("tasks(id, task_no, title, description, deadline, status, archived_at, priority)").eq("user_id", uid).eq("state", "accepted");
  const tasks = (rows ?? []).map((r: any) => r.tasks).filter((t: any) => t && t.deadline && !t.archived_at && !["done", "backlog"].includes(t.status));
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const { data: meets } = await sb.from("oo_meetings").select("id, scheduled_at, status, manager_id, employee_id, oo_series(duration)").or(`manager_id.eq.${uid},employee_id.eq.${uid}`).eq("status", "scheduled").gte("scheduled_at", since);
  const ids = [...new Set((meets ?? []).flatMap((m: any) => [m.manager_id, m.employee_id]))];
  const { data: ppl } = ids.length ? await sb.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = (id: string) => (ppl ?? []).find((p: any) => p.id === id)?.full_name ?? "";

  const now = utc(new Date().toISOString());
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ibnsina Pharma//Digital Team Tasks Tracker//AR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(en ? "My tasks — Ibnsina" : "مهامي — ابن سينا")}`, "X-WR-TIMEZONE:Africa/Cairo", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const t of tasks) {
    L.push("BEGIN:VEVENT", `UID:task-${t.id}@ibnsina-tasks`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${ymd(t.deadline)}`, `DTEND;VALUE=DATE:${ymd(plusDay(t.deadline))}`,
      `SUMMARY:${esc((en ? "Due: " : "تسليم: ") + (t.task_no ? `#${t.task_no} ` : "") + t.title)}`,
      `DESCRIPTION:${esc((t.description ? t.description + "\n\n" : "") + `${APP_URL}/#/tasks?task=${t.id}`)}`, `URL:${APP_URL}/#/tasks?task=${t.id}`, "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "TRIGGER:-PT15H", "ACTION:DISPLAY", `DESCRIPTION:${esc(t.title)}`, "END:VALARM", "END:VEVENT");
  }
  for (const m of meets ?? []) {
    const dur = (m as any).oo_series?.duration ?? 30, end = new Date(new Date(m.scheduled_at).getTime() + dur * 60000).toISOString();
    const other = m.manager_id === uid ? name(m.employee_id) : name(m.manager_id);
    L.push("BEGIN:VEVENT", `UID:oo-${m.id}@ibnsina-tasks`, `DTSTAMP:${now}`, `DTSTART:${utc(m.scheduled_at)}`, `DTEND:${utc(end)}`,
      `SUMMARY:${esc((en ? "One-to-one with " : "اجتماع فردي مع ") + other)}`, `URL:${APP_URL}/#/oneonone?m=${m.id}`, `DESCRIPTION:${esc(`${APP_URL}/#/oneonone?m=${m.id}`)}`,
      "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", `DESCRIPTION:${esc(other)}`, "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return new Response(L.map(fold).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=600", "Content-Disposition": 'inline; filename="ibnsina-tasks.ics"' },
  });
});
