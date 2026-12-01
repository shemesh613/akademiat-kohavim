/* ==================== 🕎 חנוכשנון — משימות חנוכה מהבית ====================
 * פעיל רק בימי חנוכה תשפ״ז (HK_START..HK_END). מחוץ לטווח הטאב פשוט לא מופיע.
 * בדיקה לפני חנוכה: להוסיף לקישור  &hk=test  (או ?hk=test) — פותח הכל, בלי חסימת שבת.
 *
 * זרימה:
 *  1. התלמיד מסמן "✓ עשיתי" → נכתב פריט נפרד לתיבת דואר בענן (cps_hanukkah_inbox/<id>).
 *     כתיבה נפרדת לכל פריט = שום תלמיד לא דורס בקשה של תלמיד אחר.
 *  2. מסך המורה מושך את התיבה כל כמה שניות, מכניס את הפריטים לתור האישורים
 *     הרגיל (state.pending, type:'points'), שומר לענן ורק אז מוחק מהתיבה.
 *  3. המורה מאשר ✓ → הנקודות נכנסות (awardApprovedPoints) והמשימה מסומנת
 *     אצל התלמיד כ"אושר" (student.hanukkahDone[key]). דוחה ✗ → אפשר לשלוח שוב.
 */
(function () {
  'use strict';

  // ---------- תאריכים (זמן מקומי של המכשיר) ----------
  // נר ראשון: ליל שישי 4.12.2026. יום א׳ של חנוכה = שבת 5.12, יום ח׳ = שבת 12.12.
  var HK_START = new Date(2026, 11, 4, 0, 0, 0);     // הטאב מופיע מיום שישי
  var HK_END = new Date(2026, 11, 12, 23, 59, 59);   // נסגר בסוף מוצאי שבת האחרונה
  var DAY1 = new Date(2026, 11, 5);                   // היום הראשון בדף
  var TEST = /(^|[?&])hk=test(&|$)/.test(location.search);

  var INBOX = 'cps_hanukkah_inbox';

  // ---------- תוכן הדף ----------
  var DAYS = [
    { n: 1, candle: 'נר ראשון', day: 'שבת קודש', ref: 'א׳, א׳–ז׳' },
    { n: 2, candle: 'נר שני', day: 'יום ראשון', ref: 'ב׳, א׳–י׳' },
    { n: 3, candle: 'נר שלישי', day: 'יום שני', ref: 'ג׳, א׳–ו׳' },
    { n: 4, candle: 'נר רביעי', day: 'יום שלישי', ref: 'ז׳, י״ד–י״ח' },
    { n: 5, candle: 'נר חמישי', day: 'יום רביעי', ref: 'ח׳, א׳–ו׳' },
    { n: 6, candle: 'נר שישי', day: 'יום חמישי', ref: 'י׳, כ״א–כ״ג' },
    { n: 7, candle: 'נר שביעי', day: 'יום שישי', ref: 'י״ב, א׳–ו׳' },
    { n: 8, candle: 'נר שמיני', day: 'שבת קודש', ref: 'י״ב, כ״ט–ל״ג' }
  ];

  // ניקוד: אפשר לשנות כאן. group: 'sheet' = מהדף, 'extra' = משימות טובות נוספות.
  var TASKS = [
    { id: 'shin1', group: 'sheet', icon: '📖', label: function (d) { return 'שינון בחומש שמות ' + d.ref + ' — פעם 1'; }, points: 10 },
    { id: 'shin2', group: 'sheet', icon: '📖', label: function (d) { return 'שינון בחומש שמות ' + d.ref + ' — פעם 2'; }, points: 10 },
    { id: 'shin3', group: 'sheet', icon: '📖', label: function (d) { return 'שינון בחומש שמות ' + d.ref + ' — פעם 3'; }, points: 10 },
    { id: 'shacharit', group: 'sheet', icon: '🙏', label: 'תפילת שחרית', points: 5 },
    { id: 'alhanisim', group: 'sheet', icon: '🕎', label: 'אמרתי ״על הניסים״', points: 5 },
    { id: 'hallel', group: 'sheet', icon: '🎶', label: 'הלל שלם', points: 5 },
    { id: 'tov', group: 'sheet', icon: '💛', label: 'מעשה טוב במיוחד', points: 10 },
    { id: 'candles', group: 'extra', icon: '🕯️', label: 'הדלקתי נרות עם המשפחה', points: 5 },
    { id: 'read', group: 'extra', icon: '📚', label: 'קראתי בספר', points: 5 },
    { id: 'help', group: 'extra', icon: '🏠', label: 'עזרתי בבית', points: 5 },
    { id: 'teeth', group: 'extra', icon: '🦷', label: 'צחצחתי שיניים בוקר וערב', points: 5 },
    { id: 'bed', group: 'extra', icon: '🛏️', label: 'סידרתי את המיטה', points: 5 },
    { id: 'table', group: 'extra', icon: '🍽️', label: 'פיניתי מהשולחן', points: 5 },
    { id: 'sport', group: 'extra', icon: '💪', label: 'התעמלות / תנועה', points: 5 },
    { id: 'parents', group: 'extra', icon: '✍️', label: 'ההורים חתמו לי על הדף', points: 5 }
  ];

  function taskLabel(t, d) { return typeof t.label === 'function' ? t.label(d) : t.label; }
  function key(dayN, taskId) { return 'd' + dayN + '_' + taskId; }
  function esc(s) { return typeof escapeHtml === 'function' ? escapeHtml(s) : String(s); }
  function toast(msg) { try { if (window.AK && AK.toast) AK.toast(msg); } catch (e) {} }
  function dbUrl(path) { return FIREBASE_DB + '/' + path + '.json'; }

  // ---------- חלונות זמן ----------
  function isActive(now) {
    if (TEST) return true;
    now = now || new Date();
    return now >= HK_START && now <= HK_END;
  }
  // שבת: משישי 15:45 עד מוצ״ש 17:30 (בערך, לחורף בארץ) — לא מסמנים.
  function isShabbat(now) {
    if (TEST) return false;
    now = now || new Date();
    var wd = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
    return (wd === 5 && mins >= 15 * 60 + 45) || (wd === 6 && mins < 17 * 60 + 30);
  }
  // יום N נפתח בתאריך שלו; ימים שעברו נשארים פתוחים להשלמה.
  function dayOpen(n, now) {
    if (TEST) return true;
    now = now || new Date();
    var d = new Date(DAY1.getFullYear(), DAY1.getMonth(), DAY1.getDate() + (n - 1));
    return now >= d;
  }
  function todayN(now) {
    now = now || new Date();
    var best = 1;
    for (var n = 1; n <= 8; n++) if (dayOpen(n, now)) best = n;
    return best;
  }

  // ---------- צד תלמיד ----------
  var inbox = {};          // מה שיש כרגע בתיבה בענן (פריטים שהמורה עוד לא משך)
  var selDay = null;
  var sending = {};
  var pollTimer = null;

  function fetchInbox() {
    return fetch(dbUrl(INBOX) + '?_=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { inbox = d && typeof d === 'object' ? d : {}; return inbox; })
      .catch(function () { return inbox; });
  }

  function statusOf(stu, k) {
    if (stu.hanukkahDone && stu.hanukkahDone[k]) return 'done';
    if ((state.pending || []).some(function (p) { return p.hanukkah && p.studentId === stu.id && p.hkey === k; })) return 'pending';
    for (var id in inbox) { var it = inbox[id]; if (it && it.studentId === stu.id && it.hkey === k) return 'pending'; }
    if (sending[stu.id + '|' + k]) return 'pending';
    return 'open';
  }

  function dayStats(stu, n) {
    var done = 0, pend = 0;
    TASKS.forEach(function (t) {
      var s = statusOf(stu, key(n, t.id));
      if (s === 'done') done++; else if (s === 'pending') pend++;
    });
    return { done: done, pend: pend, total: TASKS.length };
  }

  function approvedPoints(stu) {
    var sum = 0, dn = stu.hanukkahDone || {};
    for (var k in dn) { if (dn[k]) sum += Number(dn[k]) || 0; }
    return sum;
  }

  function render(body, stu) {
    if (!body || !stu) return;
    if (!isActive()) {
      body.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-dim)">משימות חנוכה פתוחות רק בימי החנוכה 🕎</div>';
      return;
    }
    if (selDay == null || !dayOpen(selDay)) selDay = todayN();
    var d = DAYS[selDay - 1];
    var shabbat = isShabbat();

    var chips = DAYS.map(function (x) {
      var open = dayOpen(x.n), st = dayStats(stu, x.n), on = x.n === selDay;
      var flames = '';
      for (var i = 0; i < x.n; i++) flames += '🔥';
      return '<button class="btn' + (on ? ' btn-primary' : '') + '" ' + (open ? 'onclick="HK.pickDay(' + x.n + ')"' : 'disabled') +
        ' style="min-width:92px;padding:8px 6px;line-height:1.25;' + (open ? '' : 'opacity:.45;cursor:not-allowed') + '" aria-pressed="' + on + '">' +
        '<div style="font-weight:900">' + (open ? '' : '🔒 ') + x.candle + '</div>' +
        '<div style="font-size:.72em;opacity:.85">' + x.day + '</div>' +
        '<div style="font-size:.7em;letter-spacing:-2px;margin-top:2px">' + flames + '</div>' +
        (open ? '<div style="font-size:.72em;margin-top:2px">✅ ' + st.done + (st.pend ? ' · ⏳ ' + st.pend : '') + '</div>' : '') +
        '</button>';
    }).join('');

    function card(t) {
      var k = key(selDay, t.id), s = statusOf(stu, k);
      var action;
      if (s === 'done') action = '<div style="color:var(--neon-green);font-weight:900">✅ אושר! +' + t.points + '</div>';
      else if (s === 'pending') action = '<div style="color:#ff8c00;font-weight:900">⏳ ממתין לאישור המורה</div>';
      else if (shabbat) action = '<div style="color:var(--text-dim);font-weight:900">🕯️ במוצאי שבת</div>';
      else action = '<button class="btn btn-primary" style="width:100%;font-size:1.05em" onclick="HK.submit(' + selDay + ',\'' + t.id + '\')">✓ עשיתי</button>';
      return '<div class="shop-item' + (s !== 'open' ? ' owned' : '') + '" style="display:flex;flex-direction:column;align-items:center;text-align:center;padding:14px 10px;gap:6px">' +
        '<div style="font-size:2.3em">' + t.icon + '</div>' +
        '<div style="font-weight:900;font-size:1em">' + esc(taskLabel(t, d)) + '</div>' +
        '<div style="color:var(--neon-yellow);font-weight:900">+' + t.points + ' נק׳</div>' + action + '</div>';
    }
    var grid = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px';

    body.innerHTML =
      '<div style="text-align:center;padding:4px 4px 12px">' +
        '<div style="font-size:1.6em;font-weight:900;color:var(--neon-yellow)">🕎 חֲנֻכָּשְׁנוּן</div>' +
        '<div style="color:var(--text-dim);font-size:1em">סמנו מה עשיתם — זה נשלח למורה, והנקודות נכנסות <b>רק אחרי אישור</b> ✅</div>' +
        '<div style="margin-top:6px;font-weight:900">⭐ אושרו לך בחנוכה: <span style="color:var(--neon-green)">' + approvedPoints(stu) + '</span> נק׳</div>' +
      '</div>' +
      (shabbat ? '<div style="margin:0 0 12px;padding:12px;border-radius:12px;background:rgba(255,230,0,.12);border:1px solid rgba(255,230,0,.4);text-align:center;font-weight:900">🕯️ שבת קודש — אין לסמן בשבת. משלימים במוצאי שבת!</div>' : '') +
      '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:12px">' + chips + '</div>' +
      '<div style="font-weight:900;font-size:1.15em;margin:6px 2px 8px">📜 מהדף — ' + d.candle + ' (' + d.day + ')</div>' +
      '<div style="' + grid + '">' + TASKS.filter(function (t) { return t.group === 'sheet'; }).map(card).join('') + '</div>' +
      '<div style="font-weight:900;font-size:1.15em;margin:18px 2px 8px">🌟 משימות טובות נוספות</div>' +
      '<div style="' + grid + '">' + TASKS.filter(function (t) { return t.group === 'extra'; }).map(card).join('') + '</div>' +
      '<div style="text-align:center;margin-top:16px;color:var(--text-dim)">כָּל מִשְׁבֶּצֶת שֶׁצְּבַעְתֶּם מוֹסִיפָה אוֹר! 🕯️ את הדף המודפס מגישים בסוף החופשה.</div>';
  }

  function rerender() {
    if (typeof studentTab === 'undefined' || studentTab !== 'hanukkah') return;
    var f = findStudent(studentSelectedId);
    if (f) render(document.getElementById('studentBody'), f.student);
  }

  function startStudentPoll() {
    if (pollTimer) return;
    pollTimer = setInterval(function () {
      if (document.hidden || typeof studentTab === 'undefined' || studentTab !== 'hanukkah') return;
      fetchInbox().then(rerender);
    }, 8000);
  }

  function pickDay(n) {
    if (!dayOpen(n)) return;
    selDay = n;
    rerender();
  }

  function submit(dayN, taskId) {
    if (APP_MODE !== 'student' || !isActive() || isShabbat() || !dayOpen(dayN)) return;
    var f = findStudent(studentSelectedId);
    if (!f) return;
    var t = TASKS.filter(function (x) { return x.id === taskId; })[0];
    if (!t) return;
    var k = key(dayN, taskId);
    if (statusOf(f.student, k) !== 'open') return;
    var d = DAYS[dayN - 1];
    var id = 'hk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    var item = {
      id: id, ts: Date.now(), type: 'points', hanukkah: true, hkey: k, hday: dayN,
      studentId: f.student.id, classId: f.cls.id,
      itemId: 'hk_' + taskId, icon: t.icon,
      label: '🕎 ' + d.candle + ' · ' + taskLabel(t, d),
      points: t.points
    };
    var sk = f.student.id + '|' + k;
    sending[sk] = true;
    rerender();
    fetch(dbUrl(INBOX + '/' + id), { method: 'PUT', body: JSON.stringify(item), headers: { 'Content-Type': 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        inbox[id] = item;
        try { playSound('buy'); } catch (e) {}
        try { burstConfetti(window.innerWidth / 2, window.innerHeight / 2, 14); } catch (e) {}
      })
      .catch(function () { toast('❌ השליחה נכשלה — בדקו אינטרנט ונסו שוב'); })
      .then(function () { delete sending[sk]; rerender(); });
  }

  // ---------- צד מורה: משיכת התיבה לתור האישורים ----------
  var merging = false;
  function teacherMerge() {
    if (merging || document.hidden || typeof cloudReady === 'undefined' || !cloudReady) return;
    merging = true;
    fetch(dbUrl(INBOX) + '?_=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (box) {
        if (!box || typeof box !== 'object') return;
        var ids = Object.keys(box);
        if (!ids.length) return;
        state.pending = state.pending || [];
        var added = 0;
        ids.forEach(function (id) {
          var it = box[id];
          if (!it || !it.hkey) return;
          var f = findStudent(it.studentId);
          if (!f) return;
          if (f.student.hanukkahDone && f.student.hanukkahDone[it.hkey]) return; // כבר אושר
          if (state.pending.some(function (p) { return p.id === it.id || (p.hanukkah && p.studentId === it.studentId && p.hkey === it.hkey); })) return;
          state.pending.push(it);
          added++;
        });
        var after = function () {
          return Promise.all(ids.map(function (id) { return fetch(dbUrl(INBOX + '/' + id), { method: 'DELETE' }).catch(function () {}); }));
        };
        if (!added) return after();
        localStorage.setItem('cps_state_v2', JSON.stringify(state));
        // קודם שומרים לענן, ורק אחרי זה מוחקים מהתיבה — כך שום בקשה לא הולכת לאיבוד
        return cloudSave(state).then(function () {
          if (lastCloudHash !== JSON.stringify(state)) return; // השמירה לא הצליחה — ננסה בסבב הבא
          try { renderApprovalBanner(); } catch (e) {}
          var modal = document.getElementById('studentModal');
          if (modal && modal.classList.contains('show') && document.getElementById('hkApproveAll')) { try { openApprovalModal(); } catch (e) {} }
          return after();
        });
      })
      .catch(function (e) { console.warn('hanukkah merge failed', e); })
      .then(function () { merging = false; });
  }

  // נקרא מ-approvePending: מסמן את המשימה כמאושרת אצל התלמיד
  function onApproved(p, stu) {
    if (!p || !p.hanukkah || !stu) return;
    stu.hanukkahDone = stu.hanukkahDone || {};
    stu.hanukkahDone[p.hkey] = Number(p.points) || 1;
  }

  function approveAll() {
    var list = (state.pending || []).filter(function (p) { return p.hanukkah; });
    if (!list.length) return;
    if (!confirm('לאשר את כל ' + list.length + ' משימות החנוכה שבתור?')) return;
    suspendSave();
    try {
      list.forEach(function (p) {
        var cls = state.classes.find(function (c) { return c.id === p.classId; });
        var stu = cls && cls.students.find(function (s) { return s.id === p.studentId; });
        if (stu) { awardApprovedPoints(stu, cls, p.points || 0); onApproved(p, stu); }
      });
      var ids = {};
      list.forEach(function (p) { ids[p.id] = 1; });
      state.pending = state.pending.filter(function (p) { return !ids[p.id]; });
    } finally { resumeSave(); }
    save();
    try { playSound('point'); } catch (e) {}
    renderAll(); openApprovalModal();
  }

  function approveStudent(sid) {
    var list = (state.pending || []).filter(function (p) { return p.hanukkah && p.studentId === sid; });
    if (!list.length) return;
    suspendSave();
    try {
      list.forEach(function (p) {
        var cls = state.classes.find(function (c) { return c.id === p.classId; });
        var stu = cls && cls.students.find(function (s) { return s.id === p.studentId; });
        if (stu) { awardApprovedPoints(stu, cls, p.points || 0); onApproved(p, stu); }
      });
      var ids = {};
      list.forEach(function (p) { ids[p.id] = 1; });
      state.pending = state.pending.filter(function (p) { return !ids[p.id]; });
    } finally { resumeSave(); }
    save();
    try { playSound('point'); } catch (e) {}
    renderAll(); openApprovalModal();
  }

  // כפתורי "אשר הכל" בראש תור האישורים
  function approvalHeader() {
    var list = (state.pending || []).filter(function (p) { return p.hanukkah; });
    if (!list.length) return '';
    var by = {};
    list.forEach(function (p) { by[p.studentId] = (by[p.studentId] || 0) + 1; });
    var btns = Object.keys(by).map(function (sid) {
      var f = findStudent(sid);
      return f ? '<button class="btn" style="font-size:.85em" onclick="HK.approveStudent(\'' + sid + '\')">✓ ' + esc(f.student.name) + ' (' + by[sid] + ')</button>' : '';
    }).join('');
    return '<div id="hkApproveAll" style="padding:12px;background:rgba(255,230,0,.1);border:1px solid rgba(255,230,0,.35);border-radius:12px;margin-bottom:12px">' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">' +
      '<b style="flex:1">🕎 ' + list.length + ' משימות חנוכה ממתינות</b>' +
      '<button class="btn btn-primary" onclick="HK.approveAll()">✓ אשר את כולן</button></div>' +
      '<div style="font-size:.85em;color:var(--text-dim);margin-bottom:6px">או אשר לפי תלמיד:</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + btns + '</div></div>';
  }

  window.HK = {
    isActive: isActive,
    render: function (body, stu) { render(body, stu); fetchInbox().then(rerender); startStudentPoll(); },
    pickDay: pickDay,
    submit: submit,
    onApproved: onApproved,
    approveAll: approveAll,
    approveStudent: approveStudent,
    approvalHeader: approvalHeader
  };

  if (typeof APP_MODE !== 'undefined' && APP_MODE === 'teacher') {
    setInterval(teacherMerge, 6000);
    setTimeout(teacherMerge, 2500);
  }
})();
