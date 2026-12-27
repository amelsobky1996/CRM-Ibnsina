// =====================================================================
// Language + theme preferences, and Arabic → English translation.
//
// The UI is written in Arabic. In English mode:
//   • every rendered text node / placeholder / title / aria-label whose
//     whole text matches a key in EN is swapped automatically (observer);
//   • sentences with names or numbers go through tx("… {var} …", vars).
// Missing keys fall back to the Arabic text.
// =====================================================================

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

export let LANG = store.get("dtt.lang") === "en" ? "en" : "ar";
export let THEME = ["light", "dark"].includes(store.get("dtt.theme")) ? store.get("dtt.theme") : "system";
export const LOCALE = () => (LANG === "en" ? "en-GB" : "ar-EG");

const EN = {
  // ---------- statuses / priorities / gender
  "جديدة": "To do", "قيد التنفيذ": "In progress", "مراجعة": "In review", "متوقفة": "Blocked", "مكتملة": "Done",
  "عالية": "High", "متوسطة": "Medium", "منخفضة": "Low",
  "● عالية": "● High", "● متوسطة": "● Medium", "● منخفضة": "● Low",
  "ذكر": "Male", "أنثى": "Female", "♂ ذكر": "♂ Male", "♀ أنثى": "♀ Female",

  // ---------- app / auth
  "Digital Team Tasks Tracker": "Digital Team Tasks Tracker",
  "جاري التحميل…": "Loading…",
  "مش مسموح لك تعمل الخطوة دي": "You're not allowed to do that",
  "لا يوجد ملف موظف مرتبط بهذا الحساب": "No employee profile is linked to this account",
  "الحساب ده موقوف. كلّم مديرك.": "This account is suspended. Contact your manager.",
  "محتاج إعداد Supabase": "Supabase setup needed",
  "المشاريع والمهام والمواعيد والملفات في مكان واحد، وكل مدير شايف أداء فريقه أول بأول.":
    "Projects, tasks, deadlines and files in one place, with every manager seeing their team's progress as it happens.",
  "تسجيل الدخول": "Sign in",
  "استخدم اسم المستخدم وكلمة السر اللي اداهولك مديرك.": "Use the username and password your manager gave you.",
  "اسم المستخدم": "Username", "كلمة السر": "Password", "دخول": "Sign in",
  "اكتب اسم المستخدم وكلمة السر": "Enter your username and password",
  "اسم المستخدم أو كلمة السر غير صحيحة": "Incorrect username or password",

  // ---------- navigation / shell
  "القائمة الرئيسية": "Main menu", "المهام": "Tasks", "المشاريع": "Projects", "أداء الفريق": "Team performance",
  "الهيكل التنظيمي": "Org chart", "الموظفين": "Employees", "الإعدادات": "Settings",
  "تغيير صورتي": "Change my photo", "تغيير كلمة السر": "Change password", "تسجيل الخروج": "Sign out", "المزيد": "More", "كان {d} (إجازة)": "Was {d} (day off)", "النهارده عيد ميلاد {name} 🎂 قوله كل سنة وانت طيب!": "Today is {name}'s birthday 🎂 wish them a happy one!", "أيام الشغل والإجازات": "Working days & holidays", "أيام الإجازة الأسبوعية والإجازات الرسمية ما بتتحسبش أيام تأخير.": "Weekly days off and official holidays don't count as late days.", "الإجازة الأسبوعية": "Weekly days off", "مفيش": "None", "مفيش إجازات رسمية جاية متسجلة.": "No upcoming official holidays.", "تعديل الإجازات": "Edit holidays", "كل الإجازات": "All holidays", "إجازة أسبوعية": "Weekly day off", "التأخير بيتحسب بأيام الشغل بس: مهمة ميعادها الخميس واتسلمت الحد بتبقى متأخرة يوم واحد.": "Lateness counts working days only: a task due Thursday handed in on Sunday is one day late.", "الإجازات الرسمية": "Official holidays", "الشهر اللي فات": "Previous month", "الشهر الجاي": "Next month", "دوس على أي يوم عشان تخليه إجازة رسمية، ودوس على الإجازة تاني عشان تشيلها.": "Tap a day to make it an official holiday; tap a holiday again to remove it.", "إجازة كذا يوم مرة واحدة": "Several days at once", "اسمها": "Name", "مثلاً: عيد الفطر": "e.g. Eid al-Fitr", "ضيف الإجازة": "Add holiday", "مينفعش أكتر من 3 أيام إجازة في الأسبوع": "At most 3 days off a week", "اتحفظت الإجازة الأسبوعية": "Weekly days off saved", "تشيل «{n}»؟": "Remove «{n}»?", "يوم {d} هيرجع يوم شغل عادي.": "{d} becomes a normal working day again.", "شيلها": "Remove", "إجازة يوم {d}": "Holiday on {d}", "اسم الإجازة": "Holiday name", "ضيف": "Add", "أقصى حاجة 31 يوم مرة واحدة": "At most 31 days at once", "اتضافت {n} أيام إجازة": "{n} holiday days added", "كل سنة وانتي طيبة يا {name}!": "Happy birthday, {name}!", "كل سنة وانت طيب يا {name}!": "Happy birthday, {name}!", "عيد ميلاد سعيد 🎉 الفريق كله بيتمنالك سنة حلوة مليانة نجاح وفرحة.": "🎉 The whole team wishes you a wonderful year full of success and joy.", "بلالين تاني": "More balloons", "أعياد ميلاد النهارده": "Birthdays today", "قوله كل سنة وانت طيب": "Say happy birthday", "تاريخ الميلاد": "Birthday", "اتحفظ تاريخ ميلادك 🎂": "Your birthday is saved 🎂", "اتشال تاريخ الميلاد": "Birthday removed", "الفريق": "Team", "التخطيط": "Planning", "مستنية موافقة": "Waiting for approval", "بحث": "Search", "دوّر على أي حاجة…": "Search anything…", "القايمة": "Menu", "على الجنب": "Side", "فوق": "Top", "القايمة بقت على الجنب": "Menu moved to the side", "القايمة بقت فوق": "Menu moved to the top", "المهام المتكررة": "Recurring tasks", "المتكررة": "Recurring", "المهمة المتكررة لازم تتسند لحد، مش الباك لوج": "A recurring task needs an assignee, not the backlog", "اتعملت المهمة وهتتكرر {r}": "Task created and repeats {r}", "محتاجة موافقة {name} قبل ما تتقفل": "Needs {name}'s approval before closing", "اتسلمت، ومستنية موافقة {name}": "Handed in — waiting for {name}'s approval", "{actor} خلّص {title} — وافق أو رجّعها": "{actor} finished {title} — approve or return it", "{actor} وافق على تسليم {title}": "{actor} approved {title}", "{actor} رجّع {title}": "{actor} returned {title}", "{title} عند {who} متأخرة {n} يوم": "{title} with {who} is {n} days late", "{b} خلصت — تقدر تبدأ {title}": "{b} is done — you can start {title}", "فريقك الأسبوع ده: {d} اتسلمت، {l} متأخرة، {b} حاجة معطلاهم": "Your team this week: {d} done, {l} late, {b} blocked", "{actor} عنده حاجة معطلاه": "{actor} is blocked", "{name} خلّصها — مستنية موافقتك": "{name} finished it — waiting for your approval", "اترجعت لك بعد التسليم": "Returned to you after hand-in", "«{b}» خلصت — تقدر تبدأ": "«{b}» is done — you can start", "متأخرة {n} يوم عند {who}": "{n} days late with {who}", "{name} عنده حاجة معطلاه": "{name} is blocked", "خطة التعريف": "Onboarding plan", "ابدأ خطة التعريف (مهام أول أسبوع) للموظف ده": "Start the onboarding plan (first-week tasks) for this person", "واتسندله {n} مهام التعريف": "and {n} onboarding tasks were assigned", "ضغط الشغل الحالي": "Current workload", "كل {d}": "Every {d}", "يوم {n} في كل شهر": "Day {n} of every month", "كل يوم عمل": "Every working day", "تتكرر؟": "Repeats?", "لأ، مرة واحدة": "No, just once", "في يوم": "On", "محتاجة موافقتي قبل ما تتقفل": "Needs my approval before closing", "النقط بتتحسب بعد ما توافق": "Points count after you approve", "السيستم بيعمل المهمة لوحده الساعة 5:30 الصبح في يومها، وبيسندها لنفس الناس. تقدر توقفها أو تمسحها من هنا.": "The system creates the task by itself at 5:30 am on its day and assigns it to the same people. You can pause or delete it here.", "الجاية {d}": "Next {d}", "موقوفة": "Paused", "بموافقة": "With approval", "وقّف": "Pause", "شغّل": "Resume", "مفيش مهام متكررة لسه": "No recurring tasks yet", "وانت بتعمل مهمة جديدة اختار «تتكرر؟» وحدد كل قد إيه.": "When you create a task, pick «Repeats?» and how often.", "قفل": "Close", "مهمة متكررة جديدة": "New recurring task", "اتوقفت": "Paused", "اشتغلت تاني": "Running again", "تمسح «{t}»؟": "Delete «{t}»?", "المهام اللي اتعملت قبل كده هتفضل زي ما هي، بس مش هتتعمل مهام جديدة.": "Tasks made before stay as they are; no new ones will be created.", "امسح": "Delete", "اتمسحت": "Deleted", "خلصت ومستنية موافقتك على التسليم": "Done and waiting for your approval", "مستنية موافقة {name} على التسليم": "Waiting for {name}'s approval", "وافق عشان تتحسب، أو رجّعها بملاحظة.": "Approve so it counts, or return it with a note.", "النقط هتتحسب بعد الموافقة.": "Points count after approval.", "اترجعت بعد التسليم": "Returned after hand-in", "ترجّع «{t}»؟": "Return «{t}»?", "محتاجة إيه عشان تتقفل؟": "What's needed before it can close?", "اتوافق على التسليم": "Hand-in approved", "اترجعت للمسؤولين": "Returned to the assignees", "قبل ما توقف حساب {name}": "Before you stop {name}'s account", "عنده شغل مفتوح لو اتوقف من غير ما يتنقل هيفضل متعلق:": "They have open work that would be left hanging:", "انقل كل ده لـ": "Move all of it to", "المهام المفتوحة والأهداف هتتسند للشخص ده، واللي تحته هيبقوا تحته، والاجتماعات الفردية المتكررة هتتوقف.": "Open tasks and goals go to this person, their reports move under them, and recurring one-to-ones stop.", "أوقفه من غير نقل": "Stop without moving", "انقل وأوقف الحساب": "Move and stop the account", "نقل الشغل": "Hand over work", "اتنقل: {x}": "Moved: {x}", "مفيش حاجة اتنقلت": "Nothing was moved", "خطة التعريف للموظف الجديد": "Onboarding plan for new employees", "المهام دي بتتسند للموظف الجديد أول ما تعمل حسابه (لو اخترت كده). «بعد كام يوم» هو ميعاد تسليم كل مهمة من أول يوم.": "These tasks are assigned to a new employee as soon as you create their account (if you choose). «After how many days» is each task's due date from day one.", "بعد كام يوم": "After how many days", "يوم": "day", "مهمة جديدة في الخطة": "New task in the plan", "اتحفظت الخطة": "Plan saved", "عملت إيه امبارح؟": "What did you do yesterday?", "هتعمل إيه النهارده؟": "What will you do today?", "فيه حاجة معطلاك؟": "Anything blocking you?", "لو كتبت هنا مديرك هيوصله إشعار": "If you write here your manager gets notified", "سيبها فاضية لو مفيش": "Leave empty if nothing", "املاها من مهامي": "Fill from my tasks", "تحديث": "Update", "ابعت": "Send", "اكتب عملت إيه أو هتعمل إيه": "Write what you did or what you'll do", "اتبعت، ومديرك عرف إن فيه حاجة معطلاك": "Sent — your manager knows you're blocked", "اتبعت الاستاند أب": "Stand-up sent", "الاستاند أب بتاعي": "My stand-up", "اتبعت": "Sent", "لسه ما كتبتش": "Not written yet", "معطلني": "Blocking me", "تعديل وشوف الفريق": "Edit and see the team", "الاستاند أب المكتوب لسه مش متفعل": "Written stand-ups aren't enabled yet", "معطله": "Blocked by", "الاستاند أب": "Stand-up", "كل واحد بيكتب في دقيقة: عمل إيه، هيعمل إيه، وإيه اللي معطله.": "Everyone writes in a minute: what they did, what they'll do, and what's blocking them.", "بتاعي النهارده": "Mine today", "بتاعي": "Mine", "ما كتبتش اليوم ده.": "You didn't write that day.", "{n} كتبوا": "{n} wrote", "{n} لسه": "{n} not yet", "{n} عندهم حاجة معطلاهم": "{n} are blocked", "محدش كتب لسه": "Nobody wrote yet", "لسه ما كتبوش": "Haven't written yet", "الجدول الزمني": "Timeline", "المهام والأهداف المرحلية على محور الوقت، من تاريخ البداية لتاريخ التسليم.": "Tasks and milestones on a time axis, from start date to due date.", "مهامي بس": "My tasks only", "قبل": "Earlier", "بعد": "Later", "{n} مهمة": "{n} tasks", "من غير مشروع": "No project", "مفيش مهام ليها مواعيد في الفترة دي": "No dated tasks in this period", "المهام بتظهر هنا لما يكون ليها تاريخ بداية أو تسليم.": "Tasks show here when they have a start or due date.", "{n} مهمة تانية مواعيدها برّه الفترة دي.": "{n} more tasks fall outside this period.", "دوّر على مهمة، رقم مهمة، مشروع، هدف، أو زميل…": "Search a task, task number, project, goal or teammate…", "تنقل": "Navigate", "افتح": "Open", "مهامي المفتوحة": "My open tasks", "الناس": "People", "الصفحات": "Pages", "إجراءات": "Actions", "اكتب الاستاند أب": "Write my stand-up", "مفيش نتايج لـ «{q}»": "No results for «{q}»", "فين الشغل بيقف": "Where work waits", "المهام بتقعد قد إيه في كل حالة، وكل واحد بياخد قد إيه من البداية للتسليم.": "How long tasks sit in each status, and how long each person takes from start to hand-in.", "متوسط الوقت في كل حالة": "Average time in each status", "من البداية للتسليم": "Start to hand-in", "{n} ساعة": "{n} hours", "أقل من ساعة": "Under an hour", "أطول وقف بيحصل في «{s}»: المهمة بتقعد فيها {t} في المتوسط.": "The longest wait is in «{s}»: tasks sit there {t} on average.", "النص: {m} · {n} مهمة": "Median: {m} · {n} tasks", "مفيش بيانات كفاية في الفترة دي.": "Not enough data in this period.", "{n} مهمة اتسلمت": "{n} tasks delivered", "التقييم الربع سنوي": "Quarterly review", "كل حاجة عن الربع في صفحة واحدة: الأهداف، والنقط، والحضور، والاجتماعات الفردية، والشكر.": "Everything about the quarter on one page: goals, points, attendance, one-to-ones and thanks.", "المهام والنقط": "Tasks and points", "نقطة أداء": "performance points", "مفيش أهداف في الربع ده.": "No goals this quarter.", "الحضور": "Attendance", "اجتماع": "meetings", "متوسط الحالة (من 5)": "Average mood (of 5)", "متوسط ضغط الشغل": "Average workload", "وضوح الأهداف (من 5)": "Goal clarity (of 5)", "مفيش اجتماعات فردية اتعملت في الربع ده، أو مش من حقك تشوفها.": "No one-to-ones this quarter, or you can't see them.", "الشكر": "Thanks", "مفيش نقط شكر في الربع ده.": "No thank-you points this quarter.", "ملاحظات المدير": "Manager's notes", "ربط بالكاليندر": "Calendar sync", "مواعيد تسليم مهامك واجتماعاتك الفردية تظهر في Google Calendar أو Outlook، وبتتحدث لوحدها.": "Your task due dates and one-to-ones show in Google Calendar or Outlook and update by themselves.", "اعمل اللينك بتاعي": "Create my link", "لينك الكاليندر": "Calendar link", "نسخ": "Copy", "Google Calendar: من «Other calendars» اختار «+» ثم «From URL» والصق اللينك.": "Google Calendar: under «Other calendars» choose «+» then «From URL» and paste the link.", "Outlook: «Add calendar» ثم «Subscribe from web» والصق اللينك.": "Outlook: «Add calendar» then «Subscribe from web» and paste the link.", "اللينك ده خاص بيك، ما تبعتهوش لحد. لو اتسرّب اعمل واحد جديد والقديم هيقف.": "This link is private — don't share it. If it leaks, make a new one and the old one stops.", "لينك جديد": "New link", "اتنسخ اللينك": "Link copied", "تعمل لينك جديد؟": "Make a new link?", "اللينك القديم هيبطل يشتغل، ولازم تحط الجديد في الكاليندر تاني.": "The old link stops working; you'll need to add the new one to your calendar again.", "اتعمل لينك جديد": "New link created", "مكان القايمة": "Menu position", "القايمة فوق ولا على الجنب.": "Menu on top or on the side.", "تحديثات الفريق اليومية": "Daily team updates", "رسايل فردية وجروبات": "Direct messages and groups", "الغياب ونقاط الدورة": "Absences and cycle points", "كل تيم بمديره وأعضائه": "Each team with its manager and members", "مين تبع مين": "Who reports to whom", "الحسابات والصلاحيات": "Accounts and permissions", "أهداف ربع سنوية": "Quarterly goals", "محطات الشغل الكبيرة": "The big work checkpoints", "كل المشاريع وتقدمها": "All projects and their progress", "الوقت في كل حالة": "Time in each status", "تحديثات كل مشروع": "Updates per project", "تقرير الفريق": "Team report", "المسلّم والمتأخر": "Delivered and late", "مهام كل موظف تحتك": "Tasks of everyone under you", "صفحة لكل موظف كل ربع": "One page per person each quarter", "مهمة مفتوحة": "open task", "موظف تحته": "report", "مشروع مسؤول عنه": "project they lead", "تيم بيديره": "team they manage", "اجتماع فردي متكرر": "recurring one-to-one", "مهمة متكررة": "recurring task", "أسبوعين": "2 weeks", "6 أسابيع": "6 weeks", "3 شهور": "3 months", "آخر 6 شهور": "Last 6 months", "تصدير الحضور والنقاط": "Export attendance & points", "PDF بيفتح شاشة الطباعة (اختار «Save as PDF»)، وExcel بينزل الملف على طول.": "PDF opens the print dialog (choose “Save as PDF”); Excel downloads the file right away.",
  "تابع لتيم": "Under team", "تيم رئيسي (مش تابع لحد)": "Top-level team", "تابع لـ {t}": "Under {t}", "تحته: {t}": "Sub-teams: {t}", "{n} تيم تابع": "{n} sub-team(s)",
  "{n} تيم · {m} موظف": "{n} teams · {m} people", "المدير: {name}": "Manager: {name}",
  "ألغِ المهمة": "Cancel the task",
  "{actor} حدد معاك اجتماع فردي، أول مرة {at}": "{actor} scheduled a one-to-one with you, first on {at}", "{actor} حوّل {title} لـ {who}": "{actor} gave {title} to {who}", "{actor} رفض {title}": "{actor} refused {title}", "{actor} رفض {title} — محتاج قرارك": "{actor} refused {title} — your decision", "{actor} رفض إلغاء {title}": "{actor} rejected cancelling {title}", "{actor} شكرك": "{actor} thanked you", "{actor} طالب يلغي {title} — وافق أو ارفض": "{actor} asks to cancel {title} — approve or reject", "{actor} غيّر ميعاد الاجتماع الفردي لـ {at}": "{actor} moved the one-to-one to {at}", "{actor} لغى الاجتماع الفردي بتاع {at}": "{actor} cancelled the one-to-one on {at}", "{actor} من تيم تاني عايز يسندلك {title} — اقبل أو ارفض": "{actor} from another team wants to assign you {title} — accept or refuse", "{actor} وافق على إلغاء {title}": "{actor} approved cancelling {title}", "{a} رفض المهمة": "{a} refused the task", "{a} رفض المهمة وراحت لمدير تيمه": "{a} refused the task; it went to their team manager", "{a} رفض طلب الإلغاء": "{a} rejected the cancel request", "{a} طلب إلغاء المهمة": "{a} asked to cancel the task", "{a} طلب المهمة دي من {b}، و{b} رفضها. تقدر تسندها لحد في التيم أو ترفضها بسبب.": "{a} asked {b} for this task and {b} refused it. Give it to someone in the team or refuse it with a reason.", "{a} طلب يسند المهمة لـ {b} من تيم تاني": "{a} asked to assign the task to {b} from another team", "{a} لغى المهمة": "{a} cancelled the task", "{b} رفضها، ومستنية قرار مدير التيم": "{b} refused it; waiting for the team manager", "{name} رفض مهمة جاية من تيم تاني — محتاج قرارك": "{name} refused a task from another team — your decision", "{name} طالب يلغي المهمة دي": "{name} asks to cancel this task", "{name} طالب يلغيها — وافق أو ارفض": "{name} asks to cancel it — approve or reject", "{name} من تيم تاني عايز يسندلك مهمة — اقبل أو ارفض": "{name} from another team wants to assign you a task — accept or refuse", "{n} عضو": "{n} member(s)", "{n} مشروع": "{n} project(s)", "{title} اتقبلت، وهتبقى مع {who}": "{title} was accepted and goes to {who}", "«{title}» هتتنقل لقايمة المهام الملغية، وتقدر ترجعها بعدين. سبب الإلغاء:": "“{title}” moves to the cancelled tasks; you can restore it later. Reason for cancelling:", "أو ارفضها — السبب (إجباري للرفض)": "Or refuse it — reason (required to refuse)", "إلغاء المهمة": "Cancel task", "إلغاء المهمة {title}": "Cancel task {title}", "إنشاء التيم": "Create team", "اتبعت طلب الإلغاء لـ {name}": "Cancel request sent to {name}", "اتحفظ التيم": "Team saved", "اترفض طلب الإلغاء": "Cancel request rejected", "اترفضت": "Refused", "اترفضت المهمة": "Task refused", "اترفضت المهمة واتنقلت لقايمة المرفوضة": "Task refused and moved to the rejected list", "اترفضت، وراحت لمدير التيم يقرر": "Refused — it went to the team manager", "اتسحب طلب الإلغاء": "Cancel request withdrawn", "اتسحبت": "Withdrawn", "اتسندت المهمة لـ {name}": "Task given to {name}", "اتعمل التيم": "Team created", "اتقبلت": "Accepted", "اتلغت المهمة واتنقلت للمهام الملغية": "Task cancelled and moved to the cancelled tasks", "اجتماع فردي": "One-to-one", "اجتماعك الفردي مع {actor} {at} — ضيف نقطك": "One-to-one with {actor} {at} — add your points", "اجتماعك الفردي مع {actor} كمان أقل من ساعة": "One-to-one with {actor} in less than an hour", "اسم التيم": "Team name", "اسندها": "Assign", "اسندها لـ": "Assign to", "اضغط «تيم جديد» وحدد اسمه ومديره وأعضاءه.": "Press “New team” and set its name, manager and members.", "اكتب سبب الرفض:": "Write the reason for refusing:", "الأدمن هو اللي بيعمل التيمات.": "Admins create the teams.", "الأعضاء هيبقوا من غير تيم، والمشاريع هتفضل موجودة من غير تيم.": "Members will have no team; projects stay without a team.", "التيم": "Team", "التيمات": "Teams", "الحذف النهائي للأدمن بس": "Only admins can delete for good", "السبب": "Reason", "الطلب هيروح لـ {name} مدير التيم يقرر. اكتب سبب الرفض:": "It goes to {name}, the team manager, to decide. Write the reason for refusing:", "اللي في تيم تاني هيتنقل للتيم ده.": "Anyone in another team moves to this one.", "المهام اللي اتأرشفت. تقدر ترجعها تاني في أي وقت.": "Archived tasks. Restore them any time.", "المهام اللي اتبعتت من تيم لتيم تاني: مستنية رد، أو عند مدير التيم، أو اتقبلت.": "Tasks sent from one team to another: waiting, with the team manager, or accepted.", "المهام اللي اتلغت ومعاها سبب الإلغاء. تقدر ترجعها تاني.": "Cancelled tasks with the reason. You can restore them.", "المهام المرفوضة": "Rejected tasks", "المهام الملغية": "Cancelled tasks", "المهمة اتقبلت وبقت مع {b}": "The task was accepted and is with {b}", "المهمة دي أسندها لك {name}، فهيوصله إشعار يوافق على الإلغاء أو يرفض. سبب الإلغاء:": "This task was assigned to you by {name}; they'll be notified to approve or reject cancelling. Reason:", "المهمة دي ملغية": "This task is cancelled", "المهمة هتتنقل للمهام الملغية مع سبب الطلب، وتقدر ترجعها بعدين.": "The task moves to the cancelled tasks with the request's reason; you can restore it later.", "تحذف تيم «{t}»؟": "Delete team “{t}”?", "ترتيب النقاط في {t}": "Points ranking in {t}", "تعديل التيم": "Edit team", "توافق على الإلغاء؟": "Approve cancelling?", "تيم جديد": "New team", "تيمي": "My team", "حذف التيم": "Delete team", "خلص الاجتماع الفردي مع {actor} — {n} نقطة متفق عليها": "One-to-one with {actor} is done — {n} action item(s)", "رفض المهمة": "Refuse task", "سبب رفض {name}": "{name}'s reason", "طلب إلغاء": "Request cancel", "طلب إلغاء المهمة": "Request to cancel the task", "طلب الإلغاء بتاعك لسه مستني الموافقة": "Your cancel request is still waiting", "طلب من {a} ({team}) لـ {b}": "Request from {a} ({team}) to {b}", "طلب مهمة": "Task request", "طلب مهمة من تيم تاني": "Task request from another team", "طلبات بين التيمات": "Requests between teams", "طلبت إلغاء المهمة دي": "You asked to cancel this task", "عند مدير التيم": "With the team manager", "فيه طلب إلغاء للمهمة دي مستني الموافقة": "There's a pending cancel request for this task", "فيه طلب إلغاء مستني موافقة": "Pending cancel request", "قبلت المهمة وبقت في مهامك": "You accepted — it's in your tasks", "قبول": "Accept", "قرار المدير": "Manager's decision", "قرارك": "Your decision", "كل التيمات": "All teams", "كل تيم ليه مديره ومشاريعه وغيابه وترتيبه. المهمة اللي بتروح لتيم تاني لازم صاحبها يقبلها.": "Every team has its manager, projects, attendance and ranking. A task sent to another team needs the person to accept it.", "كلّم الأدمن يشغّل تحديث v36.": "Ask the admin to run update v36.", "لازم تكتب سبب الإلغاء": "Write the reason for cancelling", "لازم تكتب سبب الرفض": "Write the reason for refusing", "لما تأرشف مهمة هتلاقيها هنا.": "Archive a task and it shows here.", "لما تلغي مهمة هتلاقيها هنا مع سبب الإلغاء.": "Cancel a task and it shows here with the reason.", "لو قبلتها هتنزل في مهامك على طول. لو رفضتها هتروح لمدير تيمك يقرر.": "Accept and it goes straight to your tasks. Refuse and it goes to your team manager to decide.", "لو قبلتها هتنزل في مهامك. لو رفضتها هتروح لمدير تيمك.": "Accept and it's in your tasks. Refuse and it goes to your team manager.", "مثلًا: مش من شغلي أو مفيش وقت": "e.g. not my area or no time", "مثلًا: مكررة أو مبقتش مطلوبة": "e.g. duplicate or no longer needed", "مدير التيم": "Team manager", "مدير كل تيم بيسجل غياب تيمه لوحده. أيام الاستاند أب لكل تيم بتتحدد من صفحة التيمات، والأيام هنا للناس اللي من غير تيم.": "Each team manager takes their own team's attendance. Stand-up days per team are set on the Teams page; the days here are for people with no team.", "مستنية رد": "Waiting for a reply", "مستنية قبول {name}": "Waiting for {name} to accept", "مفيش تيمات لسه": "No teams yet", "مفيش طلبات بين التيمات": "No requests between teams", "مفيش مدير متحدد": "No manager set", "مفيش مهام مرفوضة": "No rejected tasks", "مفيش مهام ملغية": "No cancelled tasks", "ملغية": "Cancelled", "من غير تيم": "No team", "من غير مدير": "No manager", "مهام اتبعتت لتيم تاني ومدير التيم رفضها، ومعاها سبب الرفض.": "Tasks sent to another team and refused by its manager, with the reason.", "مهمة": "Task", "موافق، ألغيها": "Yes, cancel it", "ناس من غير تيم ({n})": "People without a team ({n})",
  "فات ميعاده": "Overdue", "بعد {n} أيام": "In {n} days", "متجدول ولسه ما حصلش": "Scheduled, hasn't happened yet", "الاجتماعات الجاية": "Upcoming meetings", "الاجتماعات اللي فاتت": "Past meetings",
  "1 = وحش · 5 = ممتاز": "1 = bad · 5 = great", "{name} شكرك": "{name} thanked you", "{n} اجتماع خلص آخر 30 يوم": "{n} meeting(s) done in the last 30 days", "{n} دقيقة": "{n} min", "{n} نقطة في الأجندة": "{n} agenda point(s)", "آخر مرة": "Last time", "أجندة المدير": "Manager's agenda", "أجندة الموظف": "Employee's agenda", "أول اجتماع": "First meeting", "أول اجتماع لموظف جديد": "New-joiner first meeting", "إجابة مكتوبة": "Written answer", "إزاي بتحب تشتغل وتتواصل؟": "How do you like to work and communicate?", "إعدادات الاجتماع الفردي": "One-to-one settings", "إلغاء المرة دي": "Cancel this one", "إنهاء": "Finish", "إنهاء الاجتماع": "Finish meeting", "إيه أحسن حاجة حصلت معاك الفترة دي؟": "What was the best thing that happened lately?", "إيه أكتر حاجة ضايقتك أو استهلكت طاقتك؟": "What frustrated you or drained your energy most?", "إيه أهم 3 حاجات هتشتغل عليها الفترة الجاية؟": "What are your top 3 things for the coming period?", "إيه أهم حاجة طالع بيها من الاجتماع؟": "What's the main thing you're taking away from this meeting?", "إيه اللي محتاجه عشان تبدأ صح؟": "What do you need to start well?", "إيه اللي معطلك أو محتاج مساعدة فيه؟": "What's blocking you or where do you need help?", "إيه توقعاتك مننا؟": "What do you expect from us?", "اتأجل، والموظف وصله إشعار": "Moved — the employee was notified", "اتجدول الاجتماع، والموظف وصله إشعار": "Meeting scheduled — the employee was notified", "اتحفظ القالب": "Template saved", "اتعملت مهمة لـ {name}": "Task created for {name}", "اتكلم معاه": "Talk to them", "اتلغى": "Cancelled", "اتلغى، والموظف وصله إشعار": "Cancelled — the employee was notified", "اجتماع أسبوعي": "Weekly meeting", "اجتماع شهري للتطوير": "Monthly growth meeting", "اجتماع فردي مع {name}": "One-to-one with {name}", "اجتماع منتظم بين المدير وكل موظف: أجندة مشتركة، ملخص تلقائي للفترة، ونقاط متفق عليها بتتحول لمهام.": "A regular meeting between a manager and each person: shared agenda, an automatic summary of the period, and agreed action items that become tasks.", "اجتماعاتي مع مديري": "My meetings with my manager", "اجتماعك الفردي مع {name} قرب": "Your one-to-one with {name} is coming up", "اجتماعك مع {name} {c} يوم {d} الساعة {t}": "Your meeting with {name} {c} on {d} at {t}", "احكيلي عن نفسك وخبرتك قبل كده": "Tell me about yourself and your past experience", "اختار الموظف": "Choose the employee", "اختار زميل": "Choose a colleague", "اسم القالب": "Template name", "اسم القسم": "Section name", "اشكره": "Thank them", "اضغط «جدولة اجتماع» واختار الموظف.": "Press “Schedule meeting” and pick the person.", "اقتراح المدير: كورس أو مهمة تساعدك فيها": "Manager's suggestion: a course or task to help", "الأجندة هتترحل للاجتماع الجاي، والتكرار هيفضل شغال.": "The agenda moves to the next meeting and the series keeps going.", "الأحد": "Sunday", "الأربع": "Wednesday", "الأساسي: الحالة، الملخص، الأولويات، نقط الاتنين. أقسام التطوير والأفكار ورأيك في مديرك بتظهر أول اجتماع في الشهر بس.": "The core: check-in, recap, priorities, both sides' points. Growth, ideas and feedback-for-your-manager show only in the first meeting of the month.", "الأفكار": "Ideas", "الأفكار اللي فريقك بيقولها في الاجتماعات الفردية بتتجمع هنا.": "Ideas your team raises in one-to-ones are collected here.", "الأقسام {n} دقيقة": "Sections {n} min", "الأهداف والتوجيهات واضحة ليك؟": "Are your goals and directions clear?", "الأولويات": "Priorities", "الاتنين": "Both", "الإثنين": "Monday", "الاجتماع": "Meeting", "الاجتماع الجاي: {d}": "Next meeting: {d}", "الاجتماع الفردي": "One-to-one", "الاجتماع كان مفيد؟": "Was the meeting useful?", "الاجتماعات الفردية": "One-to-ones", "الاجتماعات اللي اتعملت بيه هتفضل زي ما هي، والجديدة هتستخدم الاجتماع الأسبوعي.": "Meetings that used it stay as they are; new ones will use the weekly meeting.", "الاجتماعات اللي خلصت بتفضل في السجل، والجاية هتتلغي.": "Finished meetings stay in the history; upcoming ones get cancelled.", "الاجتماعات شغالة": "Meetings are on", "البداية": "Check-in", "التطوير والمسار المهني": "Growth & career", "التعارف": "Getting to know you", "التعديل بيسري من الاجتماع الجاي اللي لسه ما اتعملش.": "Changes apply from the next meeting that hasn't happened yet.", "التلات": "Tuesday", "التوقعات": "Expectations", "الجاي": "Upcoming", "الجمعة": "Friday", "الحالة في آخر الاجتماعات": "Mood in recent meetings", "الختام": "Wrap-up", "الخميس": "Thursday", "الدقايق": "Minutes", "السؤال": "Question", "الساعة": "Time", "السبت": "Saturday", "السجل": "History", "الشغل مع الفريق": "Working with the team", "القالب": "Template", "القوالب": "Templates", "المدة": "Duration", "المدير": "Manager", "المطلوب منك في أول 30 / 60 / 90 يوم": "What's expected from you in your first 30 / 60 / 90 days", "الملخص هيتحفظ، والنقط اللي ما اتكلمتوش فيها هتترحل للاجتماع الجاي، والاتنين هيوصلهم ملخص.": "The summary is saved, undiscussed points move to the next meeting, and both of you get a summary.", "المنحنى بيظهر بعد اجتماعين على الأقل.": "The chart shows after at least two meetings.", "الميعاد الجديد": "New time", "الميعاد مش مظبوط": "That time isn't valid", "النقاط المتفق عليها": "Action items", "النقاط المتفق عليها المرة اللي فاتت ({d})": "Action items from last time ({d})", "انسخ وعدّل": "Copy & edit", "بتشوف هنا مواعيد الاجتماعات الفردية اللي بتحصل تحتك وحالتها بس، من غير محتواها.": "Here you see only the dates and status of one-to-ones happening under you, not their content.", "بيتكرر": "Repeats", "بيشوفها الاتنين": "Visible to both", "تأجيل": "Postpone", "تأجيل الاجتماع": "Postpone meeting", "تحب تاخد دور أكبر في مشروع معين؟": "Would you like a bigger role in a specific project?", "تحذف القالب «{t}»؟": "Delete the template “{t}”?", "تعارف وتوقعات أول 90 يوم.": "Introductions and 90-day expectations.", "تعديل القالب": "Edit template", "تقييم من 1 لـ 5": "Rating from 1 to 5", "تلغي الاجتماع ده بس؟": "Cancel just this meeting?", "تنهي الاجتماع؟": "Finish the meeting?", "توقف الاجتماعات الفردية مع {name} وتحذفها؟": "Stop the one-to-ones with {name} and delete them?", "جاهز": "Ready-made", "جاي": "Upcoming", "جدولة": "Schedule", "جدولة اجتماع": "Schedule meeting", "جدولة اجتماع فردي": "Schedule a one-to-one", "حاجة تحسنها": "Something to improve", "حاجة كويسة تكمل فيها": "Something good to keep doing", "حاسس إزاي الفترة دي؟": "How have you been feeling lately?", "حاسس إزاي في أول أيامك؟": "How do you feel in your first days?", "حاسس إنك واخد التقدير الكافي على شغلك؟": "Do you feel your work gets enough recognition?", "حالة {name} نازلة في آخر الاجتماعات": "{name}'s mood has been dropping in recent meetings", "حالته نازلة": "Mood dropping", "خلص": "Done", "خلص الاجتماع، والملخص اتبعت": "Meeting finished — summary sent", "خليها مهمة": "Make it a task", "خلّص": "Done", "د": "min", "رأيك في مديرك": "Feedback for your manager", "سؤال": "Question", "سجل الاجتماعات مع {name}": "Meeting history with {name}", "شايف نفسك فين بعد سنة؟": "Where do you see yourself in a year?", "شكره على إيه؟": "Thanks for what?", "شهري": "Monthly", "ضغط الشغل": "Workload", "ضغط الشغل عليك": "Your workload", "ضيف نقطة عايز تتكلم فيها…": "Add a point you want to discuss…", "ضيف نقطك لاجتماعك الفردي مع {name}": "Add your points for your one-to-one with {name}", "عندك فكرة تحسن الشغل أو المنتج أو طريقة شغل الفريق؟": "Any idea to improve the work, the product or how the team works?", "فايدة الاجتماع": "Meeting usefulness", "فيه حاجة أعملها بشكل مختلف عشان أساعدك أكتر؟": "Anything I could do differently to help you more?", "فيه حاجة شاغلاك برا الشغل أو جواه تحب تقولها؟": "Anything on your mind, at work or outside, you'd like to share?", "فيه حاجة شايف إنها مش مهمة وممكن نوقفها؟": "Anything you think isn't important and we could stop?", "فيه حد في الفريق ساعدك وتحب تشكره؟": "Someone on the team helped you and you'd like to thank them?", "فيه مشكلة في التواصل أو التسليم مع حد أو قسم تاني؟": "Any communication or hand-off problem with someone or another team?", "قالب جديد": "New template", "قالبك": "Your template", "قايمة نقط": "Bullet list", "قسم جديد": "New section", "قليل": "Low", "كتير": "High", "كل أسبوع": "Every week", "كل أسبوعين": "Every 2 weeks", "كل الأقسام كل مرة، مع تركيز أكبر على المسار المهني.": "Every section every time, with more focus on career growth.", "كل شهر": "Every month", "كلّم الأدمن يشغّل تحديث v35.": "Ask the admin to run update v35.", "لسه": "Not yet", "ليك إنت بس، الموظف مش بيشوفها": "Only you — the employee can't see these", "متابعة المديرين": "Managers' follow-up", "متوقف": "Paused", "محتاج حاجة من فريق تاني ومش عارف توصلها؟": "Need something from another team and don't know how to get it?", "مديرك هو اللي بيحدد ميعادها.": "Your manager sets the schedule.", "مرة في الشهر": "Once a month", "مش لاقي الاجتماع ده": "Can't find that meeting", "مع مين؟": "With whom?", "مفيش أفكار لسه": "No ideas yet", "مفيش اجتماع جاي متجدول": "No upcoming meeting scheduled", "مفيش اجتماع متجدول": "No meeting scheduled", "مفيش اجتماعات فردية ليك لسه": "No one-to-ones for you yet", "مفيش حد تحتك لسه": "No one reports to you yet", "مفيش نقاط متفق عليها.": "No action items.", "مفيش نقط لسه.": "No points yet.", "ملاحظات مشتركة": "Shared notes", "ملاحظاتي": "My notes", "ملاحظاتي الخاصة": "My private notes", "ملخص الفترة اللي فاتت": "Recap of the last period", "من {d} ({n} يوم)": "Since {d} ({n} days)", "من الاجتماع الفردي يوم {d}": "From the one-to-one on {d}", "من المرة اللي فاتت": "From last time", "مناسب": "Right", "منحنى الحالة": "Mood chart", "مهارة عايز تطورها": "A skill you want to grow", "نسختي": "My copy", "نقط المدير": "Manager's points", "نقط الموظف": "Employee's points", "نقطة في كل سطر": "One point per line", "نقطة متفق عليها…": "Action item…", "وصله شكرك": "They got your thanks", "وضوح الأهداف": "Goal clarity", "يجاوب المدير": "Manager answers", "يجاوب الموظف": "Employee answers",
  "{name} حط لك هدف جديد": "{name} set you a new OKR", "{name} ضافك على هدف مرحلي": "{name} added you to a milestone",
  "{actor} حط لك هدف جديد {title}": "{actor} set you a new OKR {title}", "{actor} ضافك على الهدف المرحلي {title}": "{actor} added you to the milestone {title}",
  "اختار المشروع": "Choose a project",
  "الهدف التابعة له": "Parent OKR", "تبع أنهي مُخرج؟": "Which deliverable?", "وزن الهدف المرحلي جوه المُخرج بيحدده المدير من صفحة الأهداف. المهام اللي بتتعمل جوه الهدف المرحلي بتنزل الباك لوج.": "The milestone's weight inside its deliverable is set by the manager on the OKRs page. Tasks created inside a milestone go to the backlog.", "كل هدف ربع سنوي، تحته مُخرجات، وتحت كل مُخرج أهدافه المرحلية ومهامها": "Quarterly OKRs, split into deliverables, each with its milestones and tasks", "الربع": "Quarter", "كل الأرباع": "All quarters", "السنة": "Year", "اضغط «هدف جديد» وقسّمه لمُخرجات وأهداف مرحلية.": "Press “New OKR” and split it into deliverables and milestones.", "الوزن جوه المُخرج": "Weight inside the deliverable", "الأوزان مش مقفولة على 100%": "Weights don't add up to 100%", "الوزن جوه الهدف": "Weight inside the OKR", "مُخرج": "Deliverable", "{n} هدف مرحلي": "{n} milestone(s)", "مفيش أهداف مرحلية في المُخرج ده لسه.": "No milestones in this deliverable yet.", "مفيش مُخرجات لسه.": "No deliverables yet.", "ضيف مُخرجات": "Add deliverables", "أهداف مرحلية من غير مُخرج": "Milestones without a deliverable", "المُخرجات هتتمسح، والأهداف المرحلية ومهامها هيفضلوا موجودين بس هيتفكّوا من الهدف.": "Deliverables will be deleted; milestones and their tasks stay but get unlinked from the OKR.", "نتيجة مستهدفة برقم (اختياري)": "Numeric key result (optional)", "المُخرجات والأهداف المرحلية": "Deliverables & milestones", "أوزان المُخرجات مجموعها 100%، وأوزان الأهداف المرحلية جوه كل مُخرج مجموعها 100%": "Deliverable weights add up to 100%, and milestone weights inside each deliverable add up to 100%", "وزّع المُخرجات بالتساوي": "Split deliverables evenly", "مجموع المُخرجات: {w}%": "Deliverables total: {w}%", "مجموع الأهداف المرحلية: {w}%": "Milestones total: {w}%", "اسم المُخرج — مثلًا: صفحة تسجيل جديدة": "Deliverable name — e.g. New sign-up page", "اسم المُخرج": "Deliverable name", "وزن المُخرج": "Deliverable weight", "شيل المُخرج": "Remove deliverable", "بالتساوي": "Evenly", "مجموع أوزان المُخرجات لازم يبقى 100%": "Deliverable weights must add up to 100%", "مجموع أوزان الأهداف المرحلية في «{t}» لازم يبقى 100%": "Milestone weights in “{t}” must add up to 100%",
  "محتاج منك": "Needs you", "{name} طالب يحذفها — وافق أو ارفض": "{name} asked to delete it — approve or decline", "مستنية مراجعتك": "Waiting for your review", "{name} عمل لك منشن": "{name} mentioned you", "{name} علّق": "{name} commented", "{name} أسندها لك": "{name} assigned it to you", "متوقفة — شوف إيه اللي موقفها": "Blocked — check what's holding it", "مفيش حاجة مستنياك. كله تمام!": "Nothing is waiting on you. All good!",
  "الأداء": "Performance", "كل مهمة بتخلصها بتجيب نقط، والتأخير بيقلل النقط بس مش بيمسحها. كل ما تنجز أكتر تطلع لفوق.": "Every task you finish earns points; being late cuts them, it doesn't wipe them. The more you deliver, the higher you rank.", "إزاي بنحسب النقط؟": "How points work", "في ميعادها": "On time", "عالية 15 · متوسطة 10 · منخفضة 6": "High 15 · Medium 10 · Low 6", "اتسلمت متأخر أو من غير ميعاد": "Delivered late or without a deadline", "نص النقط": "Half the points", "متأخرة دلوقتي ولسه مفتوحة": "Overdue and still open", "-2 لكل مهمة": "-2 per task", "المهمة اللي متسندة لأكتر من شخص بتتحسب لكل واحد فيهم. مهام الباك لوج مش بتتحسب.": "A task with several assignees counts for each of them. Backlog tasks don't count.", "متأخر أو من غير ميعاد": "Late or no deadline", "نسبة الالتزام بالمواعيد": "On-time rate", "{n}% في الميعاد": "{n}% on time", "مهمة اتسلمت": "tasks delivered", "لسه مفيش مهام اتسلمت في الفترة دي.": "No tasks delivered in this period yet.", "لسه مسلموش مهام في الفترة دي": "Nothing delivered in this period yet", "أسبوعي": "My week", "باقي الأسبوع": "Rest of the week", "+{n} كمان": "+{n} more", "مفيش حاجة مطلوبة منك الأسبوع ده": "Nothing due from you this week", "{n} مهمة بعد الأسبوع ده": "{n} due after this week", "{n} مهمة من غير ميعاد": "{n} without a deadline", "تقدم أهدافي": "My goals", "كل الأهداف": "All OKRs", "ضغط الشغل على فريقك": "Your team's workload", "المهام المفتوحة دلوقتي": "Open tasks right now", "{n} الأسبوع ده": "{n} this week", "نقاط أدائك (30 يوم)": "Your performance points (30 days)",
  "فيه {n} مهمة تانية لزمايلك في الهدف المرحلي ده مش ظاهرة ليك.": "{n} more task(s) in this milestone belong to colleagues and aren't visible to you.",
  "الهدف": "OKR", "الهدف المرحلي": "Milestone",
  "هدف مرحلي": "Milestone", "هدف مرحلي جديد": "New milestone", "هدف جديد": "New OKR", "إنشاء الهدف": "Create OKR", "اتعمل الهدف": "OKR created", "اتعمل الهدف المرحلي": "Milestone created", "اسم الهدف المرحلي": "Milestone name", "اضغط «هدف جديد» وحدّد النتيجة المستهدفة والأهداف المرحلية وأوزانها.": "Click “New OKR” and set the objective, its milestones and their weights.", "اعمل هدف مرحلي واربط بيه المهام اللي بتوصّل ليه.": "Create a milestone and link the tasks that lead to it.", "الأهداف ونتايجها، ومعاها الأهداف المرحلية اللي بتوصّل ليها": "Objectives and key results, with the milestones that get there", "الهدف المرحلي ده مبقاش موجود": "This milestone no longer exists", "الأهداف المرحلية ومهامها هيفضلوا موجودين، بس هيتفكّوا من الهدف.": "Its milestones and their tasks stay; they’ll just be unlinked from the OKR.", "المهام نفسها مش هتتمسح، بس هتتفك من الهدف المرحلي.": "The tasks stay; they’ll just be unlinked from the milestone.", "بدون هدف مرحلي": "No milestone", "تابعة للهدف المرحلي: {m}": "Part of milestone: {m}", "تحديث النتيجة المستهدفة": "Update key result", "تحذف الهدف «{t}»؟": "Delete the OKR “{t}”?", "تعديل الهدف المرحلي": "Edit milestone", "تعديل الهدف": "Edit OKR", "فك الربط بالهدف المرحلي": "Unlink from milestone", "مديرك هو اللي بيحدد أهدافك.": "Your manager sets your OKRs.", "مفيش أهداف مرحلية لسه.": "No milestones yet.", "مفيش أهداف مرحلية هنا لسه": "No milestones here yet", "مفيش أهداف لفريقك لسه": "No OKRs for your team yet", "مفيش أهداف ليك لسه": "No OKRs for you yet", "مفيش مهام في الهدف المرحلي ده لسه.": "No tasks in this milestone yet.", "من غير هدف": "No OKR", "نصيبه من الهدف": "Its share of the OKR", "وزن الهدف المرحلي جوه الهدف بيحدده المدير من صفحة الأهداف.": "A milestone’s weight in its OKR is set by the manager on the OKRs page.", "الأهداف المرحلية": "Milestones", "الأهداف": "OKRs", "هدف": "OKR", "النتيجة المستهدفة": "Key Result", "الأهداف المرحلية للهدف": "Milestones", "دي محطات الشغل الكبيرة، وكل واحدة جواها مهامها": "Big checkpoints of the work, each with its own tasks", "محطات الشغل الكبيرة، وكل واحد جواه مهامه": "Big checkpoints of the work, each with its own tasks", "مجموع أوزان الأهداف المرحلية لازم يبقى 100%": "Milestone weights must add up to 100%", "اكتب اسم الهدف المرحلي": "Enter the milestone name", "نقل المهام للباك لوج": "Move tasks to backlog", "تنقل {n} مهمة للباك لوج؟": "Move {n} task(s) to the backlog?", "المهام اللي لسه مخلصتش هتتشال من عند المسؤولين عنها وتستنى في الباك لوج لحد ما تتسند تاني.": "Unfinished tasks will be unassigned and wait in the backlog until they are assigned again.", "انقلها": "Move", "اتنقلت {n} مهمة للباك لوج": "Moved {n} task(s) to the backlog", "مفيش مهام تتنقل للباك لوج": "No tasks to move to the backlog",
  "Milestone": "Milestone", "Milestone جديدة": "New milestone", "OKR جديد": "New OKR", "{d} من {n} مهمة": "{d} of {n} tasks", "أنشأها {name}": "Created by {name}", "أهداف فريقي": "My team’s OKRs", "أهدافي": "My OKRs", "إلى": "To", "إنشاء الـ OKR": "Create OKR", "اتحدّث": "Updated", "اتحذف": "Deleted", "اتحذفت": "Deleted", "اتحفظ": "Saved", "اتحفظت": "Saved", "اتربطت {n} مهمة": "Linked {n} task(s)", "اتعمل الـ OKR": "OKR created", "اتعملت الـ Milestone": "Milestone created", "احذف": "Delete", "اسم الـ Milestone": "Milestone name", "اضغط «OKR جديد» وحدّد الهدف والـ Milestones وأوزانها.": "Click “New OKR” and set the objective, its milestones and their weights.", "اعمل Milestone واربط بيها المهام اللي بتوصّل ليها.": "Create a milestone and link the tasks that lead to it.", "اكتب رقم صحيح": "Enter a valid number", "الأهداف ونتايجها، ومعاها الـ Milestones اللي بتوصّل ليها": "Objectives and key results, with the milestones that get there", "الأوزان لازم مجموعها يبقى 100%": "Weights must add up to 100%", "الاسم": "Name", "الـ Milestone دي مبقتش موجودة": "This milestone no longer exists", "الـ Milestones ومهامها هيفضلوا موجودين، بس هيتفكّوا من الـ OKR.": "Its milestones and their tasks stay; they’ll just be unlinked from the OKR.", "الفترة خلصت": "Period ended", "المجموع: {w}%": "Total: {w}%", "المحقق": "Achieved", "المستهدف": "Target", "المستهدف {n}": "target {n}", "المهام نفسها مش هتتمسح، بس هتتفك من الـ Milestone.": "The tasks stay; they’ll just be unlinked from the milestone.", "الميزة دي محتاجة تحديث قاعدة البيانات": "This feature needs a database update", "الهدف (Objective)": "Objective", "الوحدة": "Unit", "الوزن": "Weight", "بتوعي": "Mine", "بدون Milestone": "No milestone", "بيتقاس بإيه؟": "Measured by", "تابعة لـ Milestone: {m}": "Part of milestone: {m}", "تحديث الرقم": "Update number", "تحديث الـ Key Result": "Update key result", "تحذف «{t}»؟": "Delete “{t}”?", "تحذف الـ OKR «{t}»؟": "Delete the OKR “{t}”?", "تعديل الـ Milestone": "Edit milestone", "تعديل الـ OKR": "Edit OKR", "دوّر بالاسم أو رقم المهمة": "Search by name or task number", "ربط": "Link", "ربط مهام": "Link tasks", "ربط مهام بـ «{t}»": "Link tasks to “{t}”", "ربط مهمة موجودة": "Link existing task", "ظبط الأوزان": "Fix weights", "فاضل {n} يوم": "{n} days left", "فريقي": "My team", "فك الربط بالـ Milestone": "Unlink from milestone", "كلّم الأدمن يشغّل تحديث v29.": "Ask the admin to run update v29.", "لمين؟": "For whom?", "مثلًا: إطلاق النسخة التانية": "e.g. Launch version 2", "مثلًا: عدد التحميلات": "e.g. Number of downloads", "مثلًا: نكبّر استخدام تطبيق الصيدليات": "e.g. Grow usage of the pharmacy app", "مجموع الأوزان {w}% مش 100%": "Weights total {w}%, not 100%", "محطات الشغل الكبيرة، وكل واحدة جواها مهامها": "Big checkpoints of the work, each with its own tasks", "مديرك هو اللي بيحدد الـ OKRs بتاعتك.": "Your manager sets your OKRs.", "مفيش Milestones لسه.": "No milestones yet.", "مفيش Milestones هنا لسه": "No milestones here yet", "مفيش OKRs لفريقك لسه": "No OKRs for your team yet", "مفيش OKRs ليك لسه": "No OKRs for you yet", "مفيش مهام تقدر تربطها.": "No tasks you can link.", "مفيش مهام في الـ Milestone دي لسه.": "No tasks in this milestone yet.", "من غير OKR": "No OKR", "نصيبها من الـ OKR": "Its share of the OKR", "وزن الـ Milestone جوه الـ OKR بيحدده المدير من صفحة OKRs.": "A milestone’s weight in its OKR is set by the manager on the OKRs page.", "وزنها {w}%": "weight {w}%", "وزّعها بالتساوي": "Split evenly", "اكتب اسم الـ Milestone": "Enter the milestone name", "اكتب الهدف": "Enter the objective", "مجموع أوزان الـ Milestones لازم يبقى 100%": "Milestone weights must add up to 100%", "تاريخ النهاية قبل البداية": "End date is before the start date", "اختياري": "optional",
  "باك لوج": "Backlog", "دوّر في الباك لوج": "Search the backlog", "الأفكار والمهام اللي لسه محدش اتسندله تتحط هنا": "Ideas and tasks nobody is assigned to yet go here", "ترجّع #{n} للباك لوج؟": "Move #{n} back to the backlog?", "هتتشال من عند المسؤولين عنها ({n})، وتتسند تاني لما تطلع من الباك لوج.": "It will be unassigned from its {n} assignee(s) and assigned again when it leaves the backlog.", "رجّعها": "Move back", "رجعت للباك لوج": "Moved back to the backlog", "إسناد المهمة": "Assign task", "إسناد ونقل": "Assign & move", "اختار موظف واحد على الأقل": "Pick at least one person", "اتسندت لـ {who}": "Assigned to {who}", "المهمة في الباك لوج ومش مسندة لحد. لما تتنقل لـ «جديدة» تتسند لأي موظف.": "This task is in the backlog and not assigned. Moving it to “New” lets you assign it to anyone.", "إسناد ونقل لـ «جديدة»": "Assign & move to “New”", "حطها في الباك لوج من غير إسناد": "Put it in the backlog, unassigned", "المهمة هتستنى في الباك لوج. لما تتنقل لـ «جديدة» تقدر تسندها لأي موظف.": "The task will wait in the backlog. When it moves to “New” you can assign it to anyone.",
  "اختار الموظف المسؤول…": "Choose who's responsible…", "مفيش موظف بالاسم ده": "No one matches that name",
  "انت خرجت من المجموعة": "You left the group", "انت شلت {a} من المجموعة": "You removed {a}", "{by} شالك من المجموعة": "{by} removed you", "انت ضفت {who}": "You added {who}", "انت خلّيت {u} مشرف": "You made {u} an admin", "{a} خلّاك مشرف": "{a} made you an admin", "انت شلت الإشراف من {u}": "You removed {u} as admin", "{a} شال الإشراف منك": "{a} removed you as admin", "انت بقيت مشرف المجموعة": "You're now the group admin",
  "{a} خرج من المجموعة": "{a} left the group", "المجموعة من غير مشرف دلوقتي": "The group has no admin now", "{by} شال {a} من المجموعة": "{by} removed {a}", "{a} ضاف {who}": "{a} added {who}", "{a} خلّى {u} مشرف": "{a} made {u} an admin", "{a} شال الإشراف من {u}": "{a} removed {u} as admin", "{a} بقى مشرف المجموعة": "{a} is now the group admin", "انت خرجت من المجموعة دي، تقدر تشوف الرسايل القديمة بس": "You left this group. You can only read the old messages.", "إزالة من عندي": "Remove from my list", "خليني المشرف": "Make me admin", "المجموعة ليها مشرف خلاص": "The group already has an admin", "بقيت مشرف المجموعة": "You're now the group admin", "إزالة «{name}» من عندك؟": "Remove «{name}» from your list?", "المجموعة ورسايلها القديمة هتختفي من قايمتك.": "The group and its old messages will disappear from your list.", "إزالة": "Remove", "مش هتقدر تكتب في المجموعة تاني، بس هتفضل شايف الرسايل القديمة.": "You won't be able to write in the group anymore, but you'll still see the old messages.", "انت المشرف الوحيد، فأي عضو هيقدر يخلّي نفسه مشرف بعدك.": "You're the only admin, so any member will be able to make themselves admin after you.",
  "صورة المجموعة": "Group photo", "تغيير صورة المجموعة": "Change group photo",
  "رسالة صوتية": "Voice message", "سجّل رسالة صوتية": "Record a voice message", "إلغاء التسجيل": "Cancel recording", "إرسال الرسالة الصوتية": "Send voice message", "التسجيل قصير أوي": "Recording too short", "الرسالة الصوتية أكبر من 1.5 ميجا": "Voice message is larger than 1.5 MB", "لازم تسمح للمتصفح يستخدم المايك": "Allow the browser to use the microphone", "وصلت لأقصى مدة ({n} دقايق)، هبعتها": "Max length reached ({n} min), sending it", "تشغيل": "Play", "مقدرتش أشغّل الرسالة": "Couldn't play the message", "تعديل الرسالة": "Edit message", "التعديل متاح لحد ما الرسالة تتقري": "You can edit until the message is read", "حد في المجموعة قرا الرسالة، مينفعش تتعدل": "Someone in the group already read it, it can't be edited", "الرسالة اتقرت خلاص، مينفعش تتعدل": "The message was already read, it can't be edited", "اتعدلت الرسالة": "Message edited", "معدلة": "edited",
  "تصغير لفقاعة": "Minimize to bubble",
  "فتح في المحادثات": "Open in Chats",
  "صورة": "Photo", "ابعت صورة بس (JPG أو PNG)": "Send an image (JPG or PNG)", "الصورة أكبر من 1.5 ميجا": "The image is larger than 1.5 MB", "فتح الصورة": "Open image", "شيل الصورة": "Remove image", "ابعت صورة": "Send a photo", "ابعت صورة (لحد 1.5 ميجا)": "Send a photo (up to 1.5 MB)", "رسالة من {name}": "Message from {name}", "رسالة جديدة": "New message",
  "بتشوف المهمة دي للعرض بس، التعديل والتعليقات للمسؤولين عنها": "You're viewing this task read-only. Editing and comments are for the people on it.",
  "ظبط الصورة": "Adjust photo", "اسحب الصورة عشان تحركها، وكبّر أو صغّر لحد ما وشك يبقى في نص الدايرة": "Drag to move the photo and zoom until your face sits in the circle", "اسحب الصورة عشان تحركها": "Drag to move the photo", "لف الصورة": "Rotate", "حفظ الصورة": "Save photo", "الصورة دي مش مدعومة، جرّب صورة JPG أو PNG": "This image isn't supported. Try a JPG or PNG.",
  "المهام المؤرشفة": "Archived tasks", "المهام اللي اتأرشفت أو اتحذفت. تقدر ترجعها تاني أو تحذفها نهائيًا.": "Tasks that were archived or deleted. Restore them or delete them for good.", "رجوع للمهام": "Back to tasks", "فيه طلب حذف مستني موافقة": "A delete request is waiting for approval", "أرشفة": "Archive", "مفيش مهام مؤرشفة": "No archived tasks", "لما تأرشف أو تحذف مهمة هتلاقيها هنا.": "Tasks you archive or delete show up here.", "«{title}» هتتنقل للمهام المؤرشفة، وتقدر ترجعها من هناك في أي وقت.": "«{title}» will move to Archived tasks. You can restore it any time.", "طلب الحذف بتاعك لسه مستني الموافقة": "Your delete request is still waiting for approval", "فيه طلب حذف للمهمة دي مستني الموافقة": "There's already a delete request waiting for approval", "طلب حذف المهمة": "Request to delete task", "المهمة دي أسندها لك {name}، فهيوصله إشعار يوافق على الحذف أو يرفض. سبب الحذف (اختياري):": "{name} assigned you this task, so they'll get a notification to approve or reject. Reason (optional):", "الأدمن": "the admin", "مثلًا: المهمة اتلغت أو مكررة": "e.g. cancelled or duplicate", "ابعت الطلب": "Send request", "أرشفة المهمة؟": "Archive task?", "«{title}» هتختفي من المهام وتتنقل للمهام المؤرشفة، وتقدر ترجعها في أي وقت.": "«{title}» will leave your tasks and move to Archived tasks. You can restore it any time.", "اتبعت طلب الحذف لـ {name}": "Delete request sent to {name}", "اتحذفت المهمة واتنقلت للمهام المؤرشفة": "Task deleted and moved to Archived tasks", "اتأرشفت المهمة": "Task archived", "رجعت المهمة للمهام": "Task restored", "حذف نهائي؟": "Delete for good?", "«{title}» هتتحذف نهائيًا مع كل ملفاتها وتعليقاتها، ومش هتقدر ترجعها.": "«{title}» will be deleted for good with all its files and comments. This can't be undone.", "حذف نهائي": "Delete for good", "توافق على الحذف؟": "Approve deletion?", "المهمة هتتنقل للمهام المؤرشفة كمحذوفة، وتقدر ترجعها بعدين.": "The task moves to Archived tasks as deleted. You can restore it later.", "موافق، احذفها": "Yes, delete it", "اترفض طلب الحذف": "Delete request rejected", "اتلغى طلب الحذف": "Delete request cancelled", "محذوفة": "Deleted", "مؤرشفة": "Archived", "{name} · {when}": "{name} · {when}", "استرجاع": "Restore", "المهمة دي محذوفة": "This task was deleted", "المهمة دي مؤرشفة": "This task is archived", "طلبت حذف المهمة دي": "You asked to delete this task", "{name} طالب يحذف المهمة دي": "{name} asks to delete this task", "وافق أو ارفض": "Approve or reject", "مستني موافقة {name}": "Waiting for {name} to approve", "رفض": "Reject", "موافقة": "Approve", "إلغاء الطلب": "Cancel request", "طلب حذف": "Request delete", "{actor} طالب يحذف {title} — وافق أو ارفض": "{actor} asks to delete {title} — approve or reject", "{actor} وافق على حذف {title}": "{actor} approved deleting {title}", "{actor} رفض حذف {title}": "{actor} rejected deleting {title}", "{a} أرشف المهمة": "{a} archived the task", "{a} حذف المهمة (اتنقلت للأرشيف)": "{a} deleted the task (moved to the archive)", "{a} رجّع المهمة من الأرشيف": "{a} restored the task from the archive", "{a} طلب حذف المهمة": "{a} asked to delete the task", "{a} رفض طلب الحذف": "{a} rejected the delete request",
  "نص الخطوة": "Step text",
  "اكتب نص الخطوة": "Write the step text",
  "اتعدلت الخطوة": "Step updated",
  "اسحب عشان تغيّر الترتيب": "Drag to reorder",
  "تعديل الخطوة": "Edit step",
  "الخطوات (اختياري)": "Steps (optional)",
  "كل مهام الموظفين": "All employees' tasks",
  "ترتيب المشاريع": "Project order",
  "اسحب المشروع أو استخدم الأسهم. الترتيب ده هيظهر بيه في كل السستم: المهام، والتقرير الأسبوعي، والملفات.": "Drag a project or use the arrows. This order is used everywhere: tasks, the weekly report and its files.",
  "حفظ الترتيب": "Save order",
  "لفوق": "Move up",
  "لتحت": "Move down",
  "اتحفظ ترتيب المشاريع": "Project order saved",
  "اكتب @ عشان تعمل منشن لحد": "Type @ to mention someone",
  "اتعمل منشن لـ": "Mentioned:",
  "عملولك منشن": "You're mentioned",
  "تدقيق": "Check",
  "تدقيق إملائي ولغوي (عربي وإنجليزي)": "Spelling & grammar check (Arabic & English)",
  "تدقيق إملائي ولغوي": "Spelling & grammar",
  "النص طويل أوي للتدقيق مرة واحدة": "The text is too long to check at once",
  "بيراجع النص…": "Checking…",
  "استخدمت التدقيق كتير في دقيقة واحدة، استنى شوية وجرّب تاني": "Too many checks in a minute — wait a bit and try again",
  "خدمة التدقيق مش متاحة دلوقتي": "The checking service isn't available right now",
  "صحّح الكل": "Fix all",
  "مفيش اقتراح": "No suggestion",
  "تجاهل": "Ignore",
  "مفيش أخطاء، الكلام سليم": "No issues found",
  "النص اتغيّر، دوس تدقيق تاني": "The text changed — run the check again",
  "اتصلّح {n} خطأ": "Fixed {n} issues",
  "التدقيق الإملائي": "Spell check",
  "عربي وإنجليزي في كل خانات الكتابة.": "Arabic and English in every text field.",
  "زرار «تدقيق» الذكي": "Smart “Check” button",
  "بيظهر جوه الخانة وانت بتكتب، ويراجع الإملاء والقواعد عن طريق LanguageTool (النص بيتبعت لسيرفرهم عشان يتراجع).": "Shows inside the field while you type and checks spelling and grammar with LanguageTool (the text is sent to their server for checking).",
  "إزاي أشغّل الخط الأحمر تحت الكلمات الغلط بالعربي؟": "How do I turn on red underlines for Arabic?",
  "الإعدادات ← اللغات ← التدقيق الإملائي ← فعّل «العربية» و«English».": "Settings → Languages → Spell check → enable Arabic and English.",
  "الإعدادات ← اللغات ← فعّل التدقيق الإملائي واختار العربية والإنجليزية.": "Settings → Languages → turn on spell check and pick Arabic and English.",
  "كليك يمين جوه أي خانة ← اللغات ← «إضافة قواميس» ونزّل القاموس العربي.": "Right-click in any field → Languages → Add Dictionaries, then install Arabic.",
  "الموبايل": "Mobile",
  "الكيبورد بيصحح لوحده، اتأكد إن العربي متضاف في لغات الكيبورد.": "The keyboard corrects as you type — make sure Arabic is added to its languages.",
  "المسؤول": "Lead",
  "فلتر": "Filter",
  "مسح الفلتر": "Clear filter",
  "تحميل PowerPoint": "Download PowerPoint",
  "بيتجهز…": "Preparing…",
  "اتحمّل ملف الباوربوينت": "PowerPoint downloaded",
  "مقدرناش نحمّل أداة الباوربوينت، جرّب تاني": "Couldn't load the PowerPoint tool, please try again",
  "{p} مشروع  ·  {n} مشارك": "{p} projects  ·  {n} contributors",
  "المحتوى": "Contents",
  "أقسام من غير تحديثات الفترة دي": "Sections with no updates this period",
  "شكراً": "Thank you",
  "تغيير الصورة الشخصية": "Change profile photo",
  "اخترت {n}": "{n} selected",
  "مختارتش حد لسه": "No one selected",
  "تاريخ البداية": "Start date",
  "تاريخ النهاية": "End date",
  "تاريخ النهاية لازم يكون بعد تاريخ البداية أو في نفس اليوم": "The end date must be on or after the start date",
  "المهمة وصلت 100%": "This task reached 100%",
  "تنقلها لخانة المكتملة؟": "Move it to the Done column?",
  "أيوه، انقلها": "Yes, move it",
  "لأ، سيبها مكانها": "No, leave it",
  "مفيش عمود للمهام المكتملة في المشروع ده": "This project has no Done column",
  "متأخرة يوم": "1 day late",
  "متأخرة يومين": "2 days late",
  "متأخرة {n} أيام": "{n} days late",
  "متوقفة على": "Blocked by",
  "مستنياها": "Blocking",
  "تكميلية لـ": "Follow-up of",
  "ليها تكملة": "Followed by",
  "مفيش مهمة بالرقم أو الاسم ده": "No task with that number or name",
  "نوع الربط": "Link type",
  "رقم المهمة أو اسمها": "Task number or name",
  "المهمة دي متوقفة على {list} اللي لسه ماخلصتش": "This task is blocked by {list}, which isn't done yet",
  "مهمة مش متاحة": "Unavailable task",
  "فك الربط": "Unlink",
  "مش مرتبطة بأي مهمة. اربطها بمهمة متوقفة عليها أو بتكمّلها.": "Not linked to any task. Link it to a task it depends on or continues.",
  "المهمتين مربوطين ببعض بالفعل": "These two tasks are already linked",
  "اتربطت المهمة": "Task linked",
  "ابحث بالاسم أو رقم المهمة": "Search by name or task number",
  "نسخ رقم المهمة": "Copy task number",
  "اتنسخ رقم المهمة": "Task number copied",
  "المهام المرتبطة": "Linked tasks",
  "ربط بمهمة تانية (اختياري)": "Link to another task (optional)",
  "اتعملت المهمة #{n}": "Task #{n} created",
  "اتقفلت، بس خلي بالك: كانت متوقفة على {list} ولسه ماخلصتش": "Done — but note it was blocked by {list}, which isn't finished yet",
  "إيه المشاكل أو اللي اتأخر؟ التاسكات المتأخرة بتتكتب هنا لوحدها": "What went wrong or slipped? Overdue tasks are added here automatically",
  "{n} تاسك متأخرة من قائمة مهامك": "{n} overdue tasks from your task list",
  "التاسكات اللي خلصت أو قربت تخلص — بتتملى لوحدها من المهام وتقدر تعدّل فيها": "Tasks finished or due soon — filled in automatically from your tasks, edit freely",
  "اتقفلت {date}": "done {date}",
  "الموعد {date}": "due {date}",
  "مفيش تاسكات خلصت أو قربت تخلص ليك في المشروع ده الفترة دي — اكتب اللي عملته": "No tasks of yours finished or due in this project this period — write what you did",
  "{n} تاسك من قائمة مهامك": "{n} tasks from your task list",
  "املاها تاني من التاسكات": "Refill from tasks",
  "تلقائي": "auto",
  "كل واحد يكتب تحديثاته لكل مشروع، والسستم بيجمعها في ملف واحد. الأسبوع من الاتنين للاتنين، إلا لو الأدمن حدد فترة تانية.": "Everyone writes their updates per project and the system compiles them into one file. Weeks run Monday to Monday unless an admin sets a different period.",
  "الفترات": "Periods",
  "جاية": "upcoming",
  "الحالية": "Current",
  "خلصت": "Ended",
  "فترات التقرير": "Report periods",
  "الافتراضي إن التقرير أسبوعي من الاتنين للاتنين. لو عايز تغيّر التوقيت (سبرنت أسبوعين مثلاً، أو أسبوع بيبدأ يوم تاني) حدد الفترة هنا وهتحل محل الأسابيع اللي بتتقاطع معاها.": "By default the report is weekly, Monday to Monday. To change the timing (e.g. a two-week sprint, or a week starting on another day) define a period here; it replaces the weeks it overlaps.",
  "فترة جديدة": "New period",
  "تعديل الفترة": "Edit period",
  "فترة بدون اسم": "Unnamed period",
  "{n} يوم": "{n} days",
  "مفيش فترات مخصّصة": "No custom periods",
  "التقرير ماشي بالأسبوع العادي من الاتنين للاتنين.": "The report follows the standard Monday-to-Monday week.",
  "تمسح الفترة دي؟": "Delete this period?",
  "التحديثات اللي اتكتبت فيها مش هتتمسح، والأيام دي هترجع للأسبوع العادي.": "Updates written in it are kept; those days go back to standard weeks.",
  "اتمسحت الفترة": "Period deleted",
  "اسم الفترة (اختياري)": "Period name (optional)",
  "مثلاً: Sprint 12": "e.g. Sprint 12",
  "من": "From",
  "لـ": "To",
  "لو غيّرت يوم البداية، التحديثات اللي اتكتبت في الفترة دي هتتنقل معاها.": "If you change the start day, updates already written in this period move with it.",
  "إضافة الفترة": "Add period",
  "تاريخ النهاية لازم يبقى بعد البداية": "End date must be after the start date",
  "الفترة مينفعش تزيد عن 3 شهور": "A period can't be longer than 3 months",
  "الفترة دي متداخلة مع فترة تانية متحددة": "This period overlaps another defined period",
  "فيه حد كاتب تحديثات في نفس اليوم ده، اختار يوم بداية تاني": "Updates already exist starting on that day; pick another start day",
  "مش مسموح لك": "Not allowed",
  "اتضافت الفترة": "Period added",
  "اتحفظت الفترة": "Period saved",
  "من {a} لـ {b}": "{a} → {b}",
  "كل واحد يكتب تحديثاته لكل مشروع، والسستم بيجمعها في ملف واحد. الأسبوع من الاتنين للاتنين.": "Everyone writes their updates per project and the system compiles them into one file. Weeks run Monday to Monday.",
  "تحديثاتي": "My updates",
  "الملف المجمّع": "Compiled file",
  "من الاتنين {a} لـ الاتنين {b}": "Mon {a} → Mon {b}",
  "الحالي": "current",
  "اللي فات": "last week",
  "اعمل مشروع الأول من صفحة المشاريع.": "Create a project first from the Projects page.",
  "اتكتب": "Written",
  "اتحفظ {t}": "Saved {t}",
  "لسه ماتكتبش": "Not written yet",
  "إيه اللي مشي كويس الأسبوع ده؟": "What went well this week?",
  "إيه المشاكل أو اللي اتأخر؟": "What went wrong or slipped?",
  "التقدم في السبرنت والمهام اللي اتعملت": "Sprint progress and completed work",
  "البجز اللي اتحلت أو اللي لسه مفتوحة": "Bugs fixed or still open",
  "كل نقطة في سطر لوحدها": "One point per line",
  "مسح تحديثاتي للمشروع ده": "Delete my updates for this project",
  "حفظ التحديثات": "Save updates",
  "اكتب في خانة واحدة على الأقل": "Fill in at least one field",
  "اتحفظت تحديثات {p}": "Updates saved for {p}",
  "تمسح تحديثاتك للمشروع ده؟": "Delete your updates for this project?",
  "{n} شاركوا في الأسبوع ده": "{n} contributed this week",
  "تحميل Word": "Download Word",
  "تحميل PDF": "Download PDF",
  "لسه محدش كتب تحديثات للأسبوع ده": "No updates for this week yet",
  "أول ما حد يكتب من تبويب «تحديثاتي» هتظهر هنا.": "Once someone writes from the “My updates” tab, they’ll show up here.",
  "{n} شاركوا": "{n} contributors", "انت": "You", "و{n} كمان": "and {n} more", "بيانات المجموعة": "Group info", "{n} أعضاء": "{n} members", "عضو سابق": "Former member", "رد على {name} في الخاص": "Reply to {name} privately", "الرسالة هتتمسح عند كل أعضاء المجموعة، وهيظهر مكانها إنها اتمسحت.": "The message will be removed for every member and replaced with a “deleted” note.", "مجموعة جديدة": "New group", "مشرف": "Admin", "شيل الإشراف": "Remove admin", "خليه مشرف": "Make admin", "شيل من المجموعة": "Remove from group", "اسم المجموعة": "Group name", "مثلاً: فريق التصميم": "e.g. Design team", "الأعضاء ({n})": "Members ({n})", "الأعضاء": "Members", "إضافة أعضاء": "Add members", "خروج من المجموعة": "Leave group", "حذف المجموعة": "Delete group", "إنشاء المجموعة": "Create group", "اكتب اسم المجموعة": "Enter a group name", "اختار عضو واحد على الأقل": "Pick at least one member", "اتعملت المجموعة": "Group created", "اتحفظت المجموعة": "Group saved", "تخرج من «{name}»؟": "Leave “{name}”?", "مش هتوصلك رسايل المجموعة تاني، ومحدش يقدر يرجعك غير المشرف.": "You'll stop getting this group's messages; only an admin can add you back.", "خروج": "Leave", "خرجت من المجموعة": "You left the group", "حذف «{name}» نهائيًا؟": "Delete “{name}” permanently?", "المجموعة وكل رسايلها هتتمسح عند كل الأعضاء.": "The group and all its messages will be deleted for everyone.", "اتحذفت المجموعة": "Group deleted", "مجموعة": "Group", "ابحث باسم الموظف أو المجموعة": "Search people or groups", "خيارات العمود": "Column options", "إضافة عمود": "Add column", "عمود جديد": "New column", "تعديل العمود": "Edit column", "اسم الحالة": "Status name", "مثلاً: تصميم، اختبار، جاهز للنشر": "e.g. Design, Testing, Ready to ship", "لون تاني": "Custom color", "بتتحسب في التقارير كـ": "Counts in reports as", "المهام اللي في عمود من نوع «مكتملة» بتتحسب مخلّصة.": "Tasks in a “Done”-type column count as completed.", "إضافة العمود": "Add column", "مش مسموح لك تعدّل الأعمدة": "You're not allowed to edit columns", "اتضاف العمود": "Column added", "اتحفظ العمود": "Column saved", "حرّكه يمين": "Move right", "حرّكه شمال": "Move left", "تعديل الاسم واللون": "Edit name & color", "مسح العمود": "Delete column", "مسح عمود «{name}»؟": "Delete the “{name}” column?", "فيه {n} مهمة — تتنقل لعمود:": "It has {n} task(s) — move them to:", "العمود فاضي، مفيش مهام هتتأثر.": "The column is empty; no tasks are affected.", "اتمسح العمود": "Column deleted", "منشن لحد": "Mention someone", "{actor} عمل لك منشن في {title}": "{actor} mentioned you on {title}", "على الآيفون: ضيف السستم للشاشة الرئيسية الأول وافتحه من هناك": "On iPhone: add the app to your Home Screen first and open it from there", "المتصفح ده مش بيدعم الإشعارات": "This browser doesn't support notifications", "الإشعارات مقفولة من إعدادات المتصفح": "Notifications are blocked in the browser settings", "تمام، الإشعارات هتوصلك حتى والسستم مقفول": "Done — you'll get notifications even when the app is closed", "فعّل الإشعارات على الجهاز ده": "Turn on notifications on this device", "على الآيفون: من زرار المشاركة اختار «Add to Home Screen»، وافتح السستم من الأيقونة، وبعدين فعّل الإشعارات.": "On iPhone: tap Share → “Add to Home Screen”, open the app from that icon, then turn notifications on.", "عشان توصلك الرسايل والمهام الجديدة حتى والسستم مقفول.": "So new messages and tasks reach you even when the app is closed.", "تفعيل": "Turn on", "مش دلوقتي": "Not now", "إشعارات الجهاز": "Device notifications", "توصلك الرسايل والمهام الجديدة حتى والسستم مقفول.": "Get new messages and tasks even when the app is closed.", "الإشعارات مقفولة من إعدادات المتصفح. افتحها من إعدادات الموقع وارجع هنا.": "Notifications are blocked in the browser. Allow them in the site settings and come back here.", "شغالة على الجهاز ده": "On for this device", "مقفولة على الجهاز ده": "Off for this device", "إيقاف": "Turn off", "اتقفلت الإشعارات على الجهاز ده": "Notifications turned off on this device", "إضافة مهمة": "Add a task", "تقرير الحضور والنقاط": "Attendance & points report", "دورة {range}": "Cycle {range}", "اتطبع {date}": "Printed {date}", "القواعد: الرصيد بيبدأ {base} نقطة كل دورة (من يوم 16 لـ يوم 15) · الغياب {a} · مع كل 3 غيابات في نفس الدورة {r} إضافية · نقاط الشكر بتتضاف.": "Rules: balance starts at {base} each cycle (16th to 15th) · absence {a} · every 3 absences in a cycle {r} extra · thank-you points are added.", "استاند أب متسجل": "Stand-ups recorded", "مرات حضور": "Times present", "مرات غياب": "Times absent", "نسبة الحضور": "Attendance rate", "نقاط الموظفين": "Employee points", "حضور": "Present", "خصم الغياب": "Absence deductions", "خصم التكرار": "Repeat penalty", "الرصيد": "Balance", "صافي التغيير": "Net change", "تفاصيل النقاط": "Points details", "اليوم": "Day", "البند": "Item", "النقاط": "Points", "مفيش خصومات أو نقاط شكر في الفترة دي.": "No deductions or thank-you points in this period.", "سجل الاستاند أب": "Stand-up log", "الغايبين": "Absent", "مفيش استاند أب متسجل في الفترة دي.": "No stand-ups recorded in this period.", "تصدير الحضور والنقاط PDF": "Export attendance & points (PDF)", "دورة نقاط": "Points cycle", "فترة مخصصة": "Custom range", "من": "From", "لحد": "To", "كل الموظفين": "All employees", "هيفتح شاشة الطباعة، اختار منها «Save as PDF» أو «حفظ كـ PDF».": "The print dialog will open — choose “Save as PDF”.", "حدد بداية ونهاية الفترة": "Pick a start and end date", "تصدير PDF": "Export PDF", "من {a} لـ {b}": "{a} – {b}", "الحالية": "current", "الدورة": "Cycle", "الدورة الحالية {range}": "Current cycle {range}", "إضافية مع كل 3 غيابات في نفس الدورة": "extra for every 3 absences in the same cycle", "رصيد البداية كل دورة (من يوم 16 لـ يوم 15)": "starting balance each cycle (16th to 15th)", "خصم تكرار الغياب ({n} غيابات في الدورة)": "Repeated-absence penalty ({n} absences this cycle)", "رصيدك في الدورة دي": "Your balance this cycle", "رصيدك في آخر الدورة": "Your balance at cycle end", "خصم التكرار — الغياب الجاي عليه −10": "Repeat penalty — the next absence costs −10 extra", "خصم تكرار الغياب": "Repeat-absence penalty", "رصيد بداية الدورة": "Cycle starting balance", "من {n} نقطة": "of {n} points", "{actor} اداك {pts} نقطة شكر": "{actor} gave you {pts} thank-you points", "{n} حاضر": "{n} present", "{n} غايب": "{n} absent", "إضافية مع كل 3 غيابات في نفس الشهر": "extra for every 3 absences in the same month", "اتحفظت أيام الاستاند أب": "Stand-up days saved", "اتسجل غياب {day}": "Attendance saved for {day}", "اتسجلت غايب عن استاند أب {day} ({pts} نقاط)": "You were marked absent from the {day} stand-up ({pts} points)", "اتضافت {n} نقطة لـ {name}": "{n} points added for {name}", "اتمسح": "Deleted", "اختار موظف…": "Choose an employee…", "الأدمن يقدر يسجل الغياب دايمًا. ضيف هنا أي حد تاني يسجله ويعدّله بأثر رجعي.": "The admin can always take attendance. Add anyone else who should record and edit it, including past days.", "الإعدادات والشكر": "Settings & thanks", "الترتيب": "Ranking", "الترتيب كامل": "Full ranking", "الحضور والغياب بتوع اليوم ده هيتمسحوا والنقاط هتتحسب من غيرهم.": "That day's attendance will be removed and points recalculated without it.", "الحضور والنقاط": "Attendance & points", "السبب (اختياري)": "Reason (optional)", "الكل حضر": "Everyone attended", "الموظف…": "Employee…", "اليوم ده مش من أيام الاستاند أب": "Not a stand-up day", "بقى مسؤول غياب": "Now an attendance taker", "تسجيل الغياب": "Take attendance", "تسجيل جديد": "New record", "تفاصيل نقاطي": "My points details", "حاضر": "Present", "حضور {n}": "Present {n}", "حضور الاستاند أب": "Stand-up attendance", "حفظ الأيام": "Save days", "حفظ التعديل": "Save changes", "حفظ الغياب": "Save attendance", "خصم تكرار الغياب ({n} غيابات الشهر ده)": "Repeated-absence penalty ({n} absences this month)", "دوس على الشخص عشان تغيّره لغايب. الكل حاضر في الأول.": "Tap a person to mark them absent. Everyone starts as present.", "رصيد النقاط": "Points balance", "رصيدك": "Your balance", "سجل الغياب": "Attendance log", "سجّله {name}": "Recorded by {name}", "شكر {n}": "Thanks {n}", "شيل": "Remove", "عدد النقاط": "Points", "غايب": "Absent", "غياب": "Absence", "غياب {n}": "Absent {n}", "غياب الشهر ده": "Absences this month", "غياب الشهر ده — الجاي عليه −10": "Absences this month — the next one costs −10 extra", "غياب عن الاستاند أب": "Missed the stand-up", "لسه مفيش غياب متسجل": "No attendance recorded yet", "لسه مفيش نقاط. أول استاند أب هيتسجل هيظهر هنا.": "No points yet. Your first recorded stand-up will show here.", "متسجل قبل كده — بتعدّل": "Already recorded — editing", "مرات الحضور": "Times present", "مرات الغياب": "Times absent", "مسؤول الغياب هو اللي بيسجله بعد كل استاند أب.": "The attendance taker records it after each stand-up.", "مسح تسجيل {day}؟": "Delete the {day} record?", "مسح نقاط الشكر دي؟": "Delete these thank-you points?", "مفيش أيام متحددة": "No days set", "مفيش مسؤولين غيرك لسه.": "No other takers yet.", "مقدرتش أمسح": "Couldn't delete", "نقاط شكر": "Thank-you points", "نقاط شكر من الإدارة": "Thank-you points from management", "نقاطي": "My points", "نقطة": "points", "يوم الاستاند أب": "Stand-up day", "الاستاند أب: {days}": "Stand-up: {days}", "أيام الاستاند أب": "Stand-up days", "مسؤولين الغياب": "Attendance takers", "إضافة النقاط": "Add points", "ترتيب النقاط": "Points ranking", "سجل نقاطي": "My points history", "مسح تسجيل اليوم ده": "Delete this day's record", "مسح المحادثة عندي": "Clear chat for me", "المحادثة فاضية أصلاً": "This chat is already empty", "مسح المحادثة مع {name}؟": "Clear your chat with {name}?", "الرسايل هتتمسح عندك انت بس، و{name} هيفضل شايفها.": "Messages are removed for you only — {name} will still see them.", "مسح": "Delete", "اتمسحت المحادثة": "Chat cleared", "اتمسحت الرسالة دي": "This message was deleted", "انت مسحت الرسالة دي": "You deleted this message", "خيارات الرسالة": "Message options", "نسخ النص": "Copy text", "مسح عندي": "Delete for me", "مسح عند الكل": "Delete for everyone", "اتنسخ": "Copied", "مقدرتش أنسخ": "Couldn't copy", "مسح الرسالة عند الكل؟": "Delete for everyone?", "الرسالة هتتمسح عندك وعند {name}، وهيظهر مكانها إنها اتمسحت.": "The message will be removed for you and {name}, and replaced with a \"deleted\" note.", "مقدرتش أمسح الرسالة": "Couldn't delete the message", "اتمسحت عند الكل": "Deleted for everyone", "اتمسحت عندك": "Deleted for you", "مراسلة": "Message", "اكتب رسالة": "Type a message", "المحادثات": "Chats", "كلّم أي حد في الفريق مباشرة.": "Message anyone on the team directly.", "اختار حد تكلمه": "Pick someone to chat with", "الرسايل نصية بس، ومحدش يقدر يشوفها غيركم انتم الاتنين.": "Text messages only, visible just to the two of you.", "باقي الفريق": "Rest of the team", "ابدأ محادثة": "Start a chat", "مفيش نتايج": "No results", "رجوع": "Back", "اكتب رسالة…": "Type a message…", "ابدأ المحادثة برسالة.": "Say hello to start the conversation.", "امبارح": "Yesterday", "انت: ": "You: ", "اتقرت": "Read", "اتبعتت": "Sent", "مااتبعتتش — اضغط تعيد": "Not sent — tap to retry", "الرسالة طويلة أوي": "Message is too long", "رسالة من {name}: {text}": "Message from {name}: {text}", "مش مسموح لك تحذف المشروع ده": "You're not allowed to delete this project",
  "اتغيرت الصورة": "Photo updated",

  // ---------- tasks list
  "بدون موعد": "No deadline", "النهارده": "Today", "بكرة": "Tomorrow", "بدون مشروع": "No project",
  "مسندة لي": "Assigned to me", "أنشأتها": "Created by me", "مهام فريقي": "My team's tasks", "الكل": "All",
  "مهام المشروع": "Project tasks", "مهمة جديدة": "New task",
  "مفتوحة": "Open", "متأخرة": "Overdue", "خلال 7 أيام": "Due in 7 days",
  "إلغاء الفلتر": "Clear filter", "المشروع": "Project", "كل المشاريع": "All projects", "ابحث في المهام": "Search tasks",
  "الحالة": "Status", "المهمة": "Task", "المسؤولين": "Assignees", "الموعد": "Deadline", "الإنجاز": "Progress",
  "حذف المهمة": "Delete task", "مفيش مهام هنا": "No tasks here",
  "أي مهمة تتسند لك هتظهر في القائمة دي.": "Tasks assigned to you will show up here.",
  "غيّر الفلتر أو أضف مهمة جديدة.": "Change the filter or add a new task.",
  "ابحث باسم الموظف": "Search by name",

  // ---------- task form / drawer
  "عنوان المهمة": "Task title", "التفاصيل": "Details", "الموعد النهائي": "Deadline", "الأولوية": "Priority",
  "إسناد إلى": "Assign to", "إلغاء": "Cancel", "إنشاء المهمة": "Create task",
  "اكتب عنوان المهمة": "Enter a task title", "اختار شخص واحد على الأقل": "Pick at least one person",
  "جاري الحفظ…": "Saving…", "اتعملت المهمة": "Task created",
  "تحميل": "Download", "حذف الملف": "Delete file", "حذف": "Delete", "مفيش ملفات مرفقة لسه.": "No files attached yet.",
  "اتحذف الملف": "File deleted", "المهمة مش موجودة": "Task not found", "إغلاق": "Close",
  "نسبة الإنجاز": "Progress", "المسؤولين عن المهمة": "Assignees", "تعديل المسؤولين": "Edit assignees",
  "حفظ التغييرات": "Save changes", "الملفات": "Files",
  "اترفعت الملفات": "Files uploaded", "اترفع الملف": "File uploaded", "العنوان مطلوب": "Title is required",
  "لازم يفضل شخص واحد مسؤول على الأقل": "At least one assignee is required",
  "برافو! المهمة اكتملت": "Nice! Task completed", "اتحفظت التغييرات": "Changes saved",
  "تأكيد": "Confirm", "حذف المهمة؟": "Delete task?", "اتحذفت المهمة": "Task deleted",
  "مش مسموح لك تحذف المهمة دي، اللي أنشأها أو مديره بس": "You can't delete this task. Only its creator or their manager can.",

  // ---------- projects
  "إظهار المؤرشفة": "Show archived", "مشروع جديد": "New project", "تعديل المشروع": "Edit project",
  "مشروع مؤرشف": "Archived project", "بدون وصف": "No description", "بدون مسؤول": "No lead",
  "مفيش مشاريع لسه": "No projects yet",
  'اضغط "مشروع جديد" وابدأ تنظم مهام الفريق.': 'Click "New project" to start organizing your team\'s work.',
  "المدير هو اللي بيضيف المشاريع.": "Projects are added by managers.",
  "اسم المشروع": "Project name", "الوصف": "Description", "المسؤول عن المشروع": "Project lead", "بدون": "None",
  "اللون": "Color", "لون المشروع": "Project color",
  "مشروع مؤرشف (مش هيظهر في اختيارات المهام الجديدة)": "Archived (hidden when creating new tasks)",
  "حذف المشروع": "Delete project", "إنشاء المشروع": "Create project", "حفظ": "Save",
  "اكتب اسم المشروع": "Enter a project name", "اتعمل المشروع": "Project created",
  "اتحفظ المشروع": "Project saved", "اتحذف المشروع": "Project deleted",

  // ---------- team performance
  "المباشرين فقط": "Direct reports only", "مهام مفتوحة": "Open tasks", "الموظف": "Employee",
  "شغال على": "Working on", "متوسط الإنجاز": "Avg. progress", "الالتزام بالمواعيد": "On-time rate",
  "مفيش موظفين تحت إدارتك لسه": "No one reports to you yet",
  "أضف موظفين من صفحة الموظفين.": "Add people from the Employees page.",

  // ---------- org chart
  "عدد الفريق": "Team size", "أنتِ": "You", "أنت": "You", "فتح الكل": "Expand all", "طي الكل": "Collapse all",
  "تصغير": "Zoom out", "تكبير": "Zoom in",
  "اسحب بالماوس عشان تتحرك في الهيكل، واضغط على أي شخص في فريقك عشان تشوف مهامه.":
    "Drag to move around the chart. Click anyone on your team to see their tasks.",

  // ---------- employees
  "إدارة كل حسابات الفريق": "Manage all team accounts", "الموظفين تحت إدارتك": "People who report to you",
  "إضافة موظف": "Add employee", "النوع": "Gender", "المدير المباشر": "Direct manager", "أدمن": "Admin",
  "نشط": "Active", "موقوف": "Suspended", "تعديل": "Edit", "مفيش موظفين لسه": "No employees yet",
  'اضغط "إضافة موظف" وابدأ تبني فريقك.': 'Click "Add employee" to start building your team.',
  "— بدون مدير (أعلى الهيكل) —": "— No manager (top level) —",
  "تعديل بيانات الموظف": "Edit employee", "تغيير الصورة": "Change photo", "إضافة صورة": "Add photo",
  "الاسم بالكامل": "Full name", "المسمى الوظيفي": "Job title", "8 حروف على الأقل": "At least 8 characters",
  "اسم المستخدم:": "Username:",
  "صلاحية أدمن (يدير كل الموظفين ويشوف كل المهام)": "Admin access (manages everyone and sees all tasks)",
  "إيقاف الحساب": "Suspend account", "تفعيل الحساب": "Reactivate account", "إنشاء الحساب": "Create account",
  "اختار النوع": "Choose a gender", "اكتب الاسم": "Enter a name",
  "اسم المستخدم: حروف إنجليزية صغيرة وأرقام و . _ - (من 3 لـ 30)": "Username: 3–30 lowercase letters, numbers, or . _ -",
  "كلمة السر 8 حروف على الأقل": "Password must be at least 8 characters",
  "اتعمل الحساب، ابعت للموظف اسم المستخدم وكلمة السر": "Account created. Send the employee their username and password.",
  "اتحفظت البيانات": "Details saved", "اتحدثت حالة الحساب": "Account status updated", "اتحذف الموظف": "Employee deleted",
  "كلمة السر الجديدة": "New password", "تأكيد كلمة السر": "Confirm password", "حفظ كلمة السر": "Save password",
  "كلمتين السر مش متطابقين": "Passwords don't match", "اتغيرت كلمة السر": "Password changed",

  // ---------- server / database messages
  "تقدر تضيف موظفين تحت إدارتك فقط": "You can only add people who report to you",
  "اسم المستخدم ده مستخدم قبل كده": "That username is already taken",
  "تغيير كلمة سر الموظفين متاح للمدير الرئيسي بس": "Only the main admin can change employees' passwords",
  "غير مسموح": "Not allowed", "مش هينفع توقف حسابك": "You can't suspend your own account",
  "مش هينفع تحذف حسابك": "You can't delete your own account",
  "كلمة السر لازم تكون 8 حروف على الأقل": "Password must be at least 8 characters",
  "اكتب اسم الموظف": "Enter the employee's name", "يلزم تسجيل الدخول": "Sign-in required",
  "الحساب غير مفعّل": "This account isn't active",
  "اسم المستخدم من 3 إلى 30 حرف: حروف إنجليزية صغيرة وأرقام و . _ -": "Username: 3–30 lowercase letters, numbers, or . _ -",
  "لا يمكن أن يكون الموظف مديرًا لمديره": "An employee can't manage their own manager",

  // ---------- settings
  "تخصيص شكل ولغة النظام على الجهاز ده.": "Personalize how the app looks on this device.",
  "اللغة": "Language", "اختار لغة الواجهة.": "Choose the interface language.",
  "المظهر": "Appearance", "فاتح": "Light", "داكن": "Dark", "حسب الجهاز": "System",
  "بيتبع إعدادات جهازك تلقائيًا.": "Follows your device setting automatically.",
  "حسابي": "My account", "اتحفظت الإعدادات": "Settings saved",
  "الإعدادات دي محفوظة على الجهاز ده بس.": "These settings are saved on this device only.",

  // ---------- templates with values (used through tx)
  "الملف أكبر من {mb} ميجا": "File is larger than {mb} MB",
  "متأخرة {n} يوم": "{n}d overdue",
  "(مؤرشف)": "(archived)",
  "أهلاً {name}، عندك {n} مهمة مفتوحة.": "Hi {name}, you have {n} open tasks.",
  "مهام {name}": "{name}'s tasks",
  "من {name}": "by {name}",
  "حذف المهمة {title}": "Delete task {title}",
  "(أنا)": "(me)",
  "{file}: الحد الأقصى {mb} ميجا للملف": "{file}: max {mb} MB per file",
  "إرفاق ملفات (اختياري، حتى {mb} ميجا للملف)": "Attach files (optional, up to {mb} MB each)",
  "حذف «{name}»؟": "Delete “{name}”?",
  "اسحب الملفات هنا أو اضغط للاختيار (حتى {mb} ميجا)": "Drop files here or click to choose (up to {mb} MB)",
  "أنشأها {name} · {date}": "Created by {name} · {date}",
  "اكتملت {date}": "completed {date}",
  "«{title}» هتتحذف نهائيًا مع كل ملفاتها.": "“{title}” will be permanently deleted with all its files.",
  "{n} مشروع نشط": "{n} active projects", "{n} مؤرشف": "{n} archived",
  "{n} مفتوحة": "{n} open", "{n} مكتملة": "{n} done", "{n} متأخرة": "{n} overdue",
  "المسؤول: {name}": "Lead: {name}",
  "حذف مشروع «{name}»؟": "Delete project “{name}”?",
  "المهام ({n}) مش هتتحذف، هتفضل من غير مشروع.": "Its {n} tasks will be kept without a project.",
  "{n} موظف تحت إدارتك المباشرة": "{n} direct reports", "{n} موظف تحت إدارتك": "{n} people under you",
  "إظهار فريق {name}": "Show {name}'s team", "إخفاء فريق {name}": "Hide {name}'s team",
  "{n} موظف · {m} مدير · {l} مستويات": "{n} people · {m} managers · {l} levels",
  "إيقاف حساب {name}؟ مش هيقدر يدخل السستم.": "Suspend {name}'s account? They won't be able to sign in.",
  "تفعيل حساب {name}؟": "Reactivate {name}'s account?",
  "حذف {name} نهائيًا؟ الموظفين اللي تحته هيتنقلوا لمديره.": "Permanently delete {name}? Their reports will move to their manager.",
  "كلمة سر جديدة لـ {name}": "New password for {name}",
  // ---------- v4: navigation, notifications
  "الرئيسية": "Home", "التقارير": "Reports", "الإشعارات": "Notifications", "تحديد الكل كمقروء": "Mark all as read",
  "مفيش إشعارات": "No notifications",
  "هتوصلك هنا لما حد يسند لك مهمة أو يعلّق عليها أو موعد يقرّب.": "You'll see updates here when someone assigns you a task, comments on it, or a deadline is near.",
  "المهمة دي مبقتش موجودة": "This task no longer exists", "حد من الفريق": "A teammate", "النظام": "System",
  "{actor} أسند لك مهمة {title}": "{actor} assigned you {title}",
  "{actor} علّق على {title}": "{actor} commented on {title}",
  "{actor} خلّص مهمة {title}": "{actor} completed {title}",
  "موعد تسليم {title} بكرة": "{title} is due tomorrow",
  "دلوقتي": "just now", "من {n} دقيقة": "{n}m ago", "من {n} ساعة": "{n}h ago", "من {n} يوم": "{n}d ago",

  // ---------- v4: drawer
  "بتتحسب تلقائيًا من الخطوات": "Calculated from the checklist", "الخطوات": "Checklist",
  "أضف خطوة واضغط Enter": "Add a step and press Enter", "خطوة جديدة": "New step", "إضافة": "Add",
  "حذف الخطوة": "Delete step",
  "مفيش خطوات لسه. قسّم المهمة لخطوات صغيرة ونسبة الإنجاز هتتحسب لوحدها.": "No steps yet. Break the task into small steps and progress will update automatically.",
  "التعليقات": "Comments", "سجل النشاط": "Activity", "اكتب تعليق…": "Write a comment…", "إرسال": "Send",
  "حذف التعليق": "Delete comment", "مفيش تعليقات لسه. ابدأ النقاش هنا.": "No comments yet. Start the conversation here.",
  "مفيش نشاط مسجل.": "No activity yet.",
  "{a} أنشأ المهمة": "{a} created the task",
  "{a} غيّر الحالة من {from} إلى {to}": "{a} changed status from {from} to {to}",
  "{a} حدّث الإنجاز إلى {n}%": "{a} updated progress to {n}%",
  "{a} غيّر الموعد إلى {d}": "{a} changed the deadline to {d}",
  "{a} شال الموعد النهائي": "{a} removed the deadline",
  "{a} غيّر العنوان إلى {t}": "{a} renamed the task to {t}",
  "{a} غيّر الأولوية إلى {p}": "{a} set priority to {p}",
  "{a} نقل المهمة لمشروع {p}": "{a} moved the task to {p}",
  "{a} شال المهمة من المشروع": "{a} removed the task from its project",
  "{a} أسند المهمة إلى {u}": "{a} assigned {u}",
  "{a} شال {u} من المهمة": "{a} removed {u} from the task",
  "{a} رفع ملف {f}": "{a} uploaded {f}", "{a} حذف ملف {f}": "{a} deleted {f}",
  "{a} أضاف خطوة {s}": "{a} added step {s}", "{a} خلّص خطوة {s}": "{a} completed step {s}",
  "{a} رجّع خطوة {s} لغير مكتملة": "{a} reopened step {s}",

  // ---------- v4: kanban
  "طريقة العرض": "View", "قائمة": "List", "كانبان": "Board", "اسحب مهمة هنا": "Drag a task here",

  // ---------- v4: home
  "صباح الخير": "Good morning", "مساء الخير": "Good evening", "{g}، {name}": "{g}, {name}",
  "عندك {n} مهمة متأخرة، ابدأ بيها.": "You have {n} overdue tasks. Start with those.",
  "عندك {n} مهمة مفتوحة ومفيش حاجة متأخرة. كمّل كده!": "You have {n} open tasks and nothing overdue. Keep it up!",
  "مفيش مهام مفتوحة عندك دلوقتي.": "You have no open tasks right now.",
  "مهامك المفتوحة": "Your open tasks", "مطلوبة النهارده": "Due today", "التزامك بالمواعيد": "Your on-time rate",
  "أداء الفريق في المواعيد": "Team on-time delivery",
  "النسبة = المهام اللي اتسلمت في ميعادها ÷ (اللي اتسلمت + اللي اتأخرت أو لسه متأخرة)": "Score = tasks delivered on time ÷ (delivered + late or still overdue)",
  "الفترة": "Period", "آخر 30 يوم": "Last 30 days", "آخر 3 شهور": "Last 3 months", "من الأول": "All time",
  "مهامك الجاية": "Up next", "كل مهامك": "All your tasks", "مفيش مهام مفتوحة. استمتع بيومك!": "Nothing open. Enjoy your day!",
  "إزاي بنقيس؟": "How it's scored", "ممتاز": "Excellent", "جيد جدًا": "Very good", "جيد": "Good", "يحتاج تحسين": "Needs improvement",
  "{n}% أو أكتر": "{n}% or more", "أقل من 60%": "Below 60%",
  "لسه مفيش مهام بمواعيد اتسلمت": "No delivered tasks with deadlines yet",
  "لسه مفيش بيانات كفاية": "Not enough data yet",
  "الفريق ملتزم بالمواعيد بنسبة {n}%": "The team delivers on time {n}% of the time",
  "{a} مهمة اتسلمت في ميعادها · {b} اتسلمت متأخر · {c} متأخرة دلوقتي": "{a} delivered on time · {b} delivered late · {c} overdue now",
  "{a} في الموعد · {b} اتأخرت · {c} متأخرة دلوقتي": "{a} on time · {b} late · {c} overdue now",

  // ---------- v4: reports
  "التقرير الأسبوعي": "Weekly report", "كل الفريق": "Whole team", "الأسبوع": "Week",
  "مهام اتسلمت": "Tasks delivered", "اتسلمت متأخر": "Delivered late", "متأخرة دلوقتي": "Overdue now",
  "ملخص الموظفين": "By employee", "مهام جديدة": "New tasks", "اتسلمت": "Delivered", "في الموعد": "On time", "متأخر": "Late",
  "اتسلمت الأسبوع ده": "Delivered this week", "مفيش مهام اتسلمت في الفترة دي.": "Nothing was delivered in this period.",
  "مفيش مهام متأخرة. ممتاز!": "Nothing overdue. Great!", "اتنزل ملف الإكسل": "Excel file downloaded",
  "الأسبوع ده ({r})": "This week ({r})", "الأسبوع اللي فات ({r})": "Last week ({r})", "الموعد كان {d}": "Was due {d}",
  "الملخص": "Summary", "اتسلمت يوم": "Delivered on", "أيام التأخير": "Days late",
  "مقدرناش نحمّل مكتبة Excel، جرّب تاني.": "Couldn't load the Excel library. Try again.",

  // ---------- person hover card
  "أعلى الهيكل": "Top of the chart", "عرض المهام": "View tasks",

  // ---------- v4: settings
  "تخصيص شكل ولغة النظام.": "Personalize how the app looks.",
  "الإعدادات دي محفوظة مع حسابك، وبتطبق على أي جهاز تدخل منه.": "Saved to your account and applied on any device you sign in from.",
};

/** Translate an Arabic source string (with optional {vars}). */
export function tx(ar, vars) {
  let s = LANG === "en" ? (EN[ar] ?? ar) : ar;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
  return s;
}

const AR_RE = /[؀-ۿ]/;
function trText(s) {
  const k = s.trim();
  if (!k || !AR_RE.test(k)) return s;
  const v = EN[k];
  return v === undefined ? s : s.replace(k, v);
}

const ATTRS = ["placeholder", "title", "aria-label"];
function translateNode(root) {
  if (LANG !== "en" || !root) return;
  if (root.nodeType === 3) { const n = trText(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n; return; }
  if (root.nodeType !== 1) return;
  const els = [root, ...root.querySelectorAll("*")];
  for (const el of els) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && AR_RE.test(v)) { const n = trText(v); if (n !== v) el.setAttribute(a, n); }
    }
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const v = trText(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
}

let observer = null;
export function startTranslator() {
  if (observer) return;
  observer = new MutationObserver((muts) => {
    if (LANG !== "en") return;
    for (const m of muts) for (const n of m.addedNodes) translateNode(n);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  translateNode(document.body);
  const nativeConfirm = window.confirm.bind(window);
  window.confirm = (msg) => nativeConfirm(LANG === "en" ? trText(String(msg)) : msg);
}

export function applyPrefs() {
  const html = document.documentElement;
  html.lang = LANG;
  html.dir = LANG === "en" ? "ltr" : "rtl";
  if (THEME === "system") delete html.dataset.theme; else html.dataset.theme = THEME;
  const dark = THEME === "dark" || (THEME === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0C1322" : "#0B6FC4");
  document.title = (LANG === "en" ? "Ibnsina · " : "ابن سينا · ") + "Digital Team Tasks Tracker";
}

export function setLang(l) { LANG = l === "en" ? "en" : "ar"; store.set("dtt.lang", LANG); applyPrefs(); }
export function setTheme(th) { THEME = ["light", "dark"].includes(th) ? th : "system"; store.set("dtt.theme", THEME); applyPrefs(); }
