(function () {
  // 1. Midnight-Glass Default Theme Switcher & Mobile Nav
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("mygymi_theme_v3");
  if (savedTheme === "light" || savedTheme === "dark") {
    root.setAttribute("data-theme", savedTheme);
  }

  const themeBtn = document.getElementById("theme-toggle");
  function syncThemeIcon() {
    if (!themeBtn) return;
    const isLight = root.getAttribute("data-theme") === "light";
    themeBtn.setAttribute("aria-label", isLight ? "Midnight-Glass aktivieren" : "Hellen Modus aktivieren");
    themeBtn.innerHTML = isLight
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
  }
  syncThemeIcon();

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      localStorage.setItem("mygymi_theme_v3", next);
      syncThemeIcon();
    });
  }

  // Discreet Admin Shortcuts: 5 rapid clicks on brand or Shift+A
  (function initAdminShortcuts() {
    let brandClicks = 0;
    let brandTimer = null;
    document.querySelectorAll(".brand").forEach((el) => {
      el.addEventListener("click", (e) => {
        brandClicks += 1;
        clearTimeout(brandTimer);
        if (brandClicks >= 5) {
          e.preventDefault();
          brandClicks = 0;
          window.location.href = "/admin/";
          return;
        }
        brandTimer = setTimeout(() => { brandClicks = 0; }, 1400);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "A" || e.key === "a")) {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        window.location.href = "/admin/";
      }
    });
  })();

  const menuToggle = document.getElementById("menu-toggle");
  const navLinks = document.getElementById("nav-links");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", function () {
      const expanded = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(expanded));
    });
  }

  // 3. Interactive iPhone Demo + Live search.ch Feed
  const phoneMount = document.getElementById("demo-phone");
  if (phoneMount) {
    const state = {
      tab: "heute",
      school: "KSH",
      sbbMode: "tafel",
      returnTrip: false,
      sbbLiveStatus: "Lade search.ch…",
      liveStationboard: null,
      liveConnections: null,
      sheetItem: null,
      semester: "HS",
      combineMuBg: true,
      whatIfGrade: 5.5,
      targetGrade: 5.5,
      dayIndex: 1,
      timetableFilter: "mein",
      absenceFilter: "all"
    };

    const schoolRoutes = {
      KSH: { stop: "Zürich, Kantonsschule", home: "Zürich HB" },
      KZO: { stop: "Wetzikon, Kantonsschule", home: "Zürich Stadelhofen" }
    };

    const fallbackStationboard = [
      { id: "fb-s1", dep: "08:12", delay: 1, inMin: 3, line: "Tram 8", bg: "#A8B51F", fg: "#111111", dir: "Zürich, Kirche Fluntern", platform: "Kante F", stops: ["08:14 Kunsthaus", "08:16 Kantonsschule"] },
      { id: "fb-s2", dep: "08:16", delay: 0, inMin: 7, line: "Tram 9", bg: "#11296F", fg: "#FFFFFF", dir: "Zürich, Hirzenbach", platform: "Kante B", stops: ["08:19 ETH/Unispital", "08:23 Seilbahn Rigiblick"] }
    ];

    const fallbackConnections = [
      { id: "fb-c1", dep: "08:10", delay: 1, arr: "08:22", inMin: 2, line: "Tram 3", bg: "#1E8E3E", fg: "#FFFFFF", dir: "Zürich, Klusplatz", platform: "Kante A", duration: "12 Min.", transfers: "1x Umsteigen", stops: ["08:14 Zürich, Kunsthaus", "08:22 Zürich, Kantonsschule"] }
    ];

    function parseSearchChDate(str) {
      if (!str || typeof str !== "string") return null;
      const iso = str.replace(" ", "T");
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? null : d;
    }

    function fmtTime(str, dateObj) {
      if (dateObj) {
        return dateObj.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
      }
      return str ? str.slice(11, 16) : "–";
    }

    function parseDelay(raw) {
      if (!raw) return { min: 0, cancelled: false };
      const s = String(raw).trim().toUpperCase();
      if (s === "X") return { min: 0, cancelled: true };
      const n = parseInt(s.replace("+", ""), 10);
      return { min: Number.isFinite(n) && n > 0 ? n : 0, cancelled: false };
    }

    function formatLine(type, line) {
      const t = (type || "").toLowerCase();
      const l = (line || "").trim();
      if (t === "tram") return l ? `Tram ${l}` : "Tram";
      if (t === "bus" || t === "post" || t === "night_bus") return l ? `Bus ${l}` : "Bus";
      return l || "SBB";
    }

    async function loadLiveSearchCh() {
      const cfg = schoolRoutes[state.school];
      const origin = state.returnTrip ? cfg.stop : cfg.home;
      const dest = state.returnTrip ? cfg.home : cfg.stop;
      state.sbbLiveStatus = "Lade search.ch…";
      renderPhone();

      try {
        const sbUrl = `https://search.ch/timetable/api/stationboard.json?stop=${encodeURIComponent(cfg.stop)}&limit=4&show_delays=1&show_trackchanges=1&show_subsequent_stops=1`;
        const rtUrl = `https://search.ch/timetable/api/route.json?from=${encodeURIComponent(origin)}&to=${encodeURIComponent(dest)}&num=3&show_delays=1&show_trackchanges=1`;
        const [sbRes, rtRes] = await Promise.all([fetch(sbUrl), fetch(rtUrl)]);
        const [sbJson, rtJson] = await Promise.all([sbRes.json(), rtRes.json()]);

        const nowMs = Date.now();
        const sbList = (sbJson.connections || []).map((c, idx) => {
          const d = parseSearchChDate(c.time);
          const delayInfo = parseDelay(c.dep_delay);
          const colorParts = (c.color || "").split("~");
          const bg = colorParts[0] ? `#${colorParts[0]}` : "#2660D8";
          const fg = colorParts[1] ? `#${colorParts[1]}` : "#FFFFFF";
          const effMs = d ? d.getTime() + delayInfo.min * 60000 : nowMs;
          const inMin = Math.max(Math.round((effMs - nowMs) / 60000), 0);
          const cat = (c.type || "").toLowerCase();
          const platPrefix = (cat === "tram" || cat === "bus") ? "Kante" : "Gl.";
          return {
            id: `live-sb-${idx}`,
            dep: fmtTime(c.time, d),
            delay: delayInfo.min,
            cancelled: delayInfo.cancelled,
            inMin,
            line: formatLine(c.type, c.line),
            bg,
            fg,
            dir: (c.terminal && c.terminal.name) ? c.terminal.name : (c.terminal || ""),
            platform: c.track ? `${platPrefix} ${c.track}` : "",
            stops: (c.subsequent_stops || []).slice(0, 6).map((s) => `${fmtTime(s.dep || s.arr, null)} ${s.name}`)
          };
        });

        const rtList = (rtJson.connections || []).map((c, idx) => {
          const d = parseSearchChDate(c.departure);
          const a = parseSearchChDate(c.arrival);
          const legs = (c.legs || []).filter((l) => l.exit && (l.type || "").toLowerCase() !== "walk");
          const first = legs[0] || {};
          const delayInfo = parseDelay(c.dep_delay || first.dep_delay);
          const effMs = d ? d.getTime() + delayInfo.min * 60000 : nowMs;
          const inMin = Math.max(Math.round((effMs - nowMs) / 60000), 0);
          const cat = (first.type || "").toLowerCase();
          const platPrefix = (cat === "tram" || cat === "bus") ? "Kante" : "Gl.";
          const mins = Math.max(Math.round((c.duration || 600) / 60), 1);
          const bg = first.bgcolor ? `#${first.bgcolor}` : "#2660D8";
          const fg = first.fgcolor ? `#${first.fgcolor}` : "#FFFFFF";
          const stops = (first.stops || []).slice(0, 6).map((s) => `${fmtTime(s.departure || s.arrival, null)} ${s.name}`);
          return {
            id: `live-rt-${idx}`,
            dep: fmtTime(c.departure, d),
            arr: fmtTime(c.arrival, a),
            delay: delayInfo.min,
            cancelled: delayInfo.cancelled,
            inMin,
            line: formatLine(first.type, first.line),
            bg,
            fg,
            dir: first.terminal || dest,
            platform: first.track ? `${platPrefix} ${first.track}` : "",
            duration: `${mins} Min.`,
            transfers: legs.length <= 1 ? "Direkt" : `${legs.length - 1}x Umsteigen`,
            stops: stops.length ? stops : [`${fmtTime(c.arrival, a)} ${dest}`]
          };
        });

        state.liveStationboard = sbList;
        state.liveConnections = rtList;
        state.sbbLiveStatus = `LIVE · ${cfg.stop}`;
      } catch (err) {
        state.sbbLiveStatus = `Offline-Vorschau · ${cfg.stop}`;
      }
      renderPhone();
    }

    const gradesData = {
      HS: [
        { code: "MA", name: "Mathematik", grades: [4.5, 5.0, 5.25], hasWhatIf: true },
        { code: "DE", name: "Deutsch", grades: [5.0, 5.0] },
        { code: "EN", name: "Englisch", grades: [5.5, 5.25, 5.5] },
        { code: "MU", name: "Musik", grades: [5.5] },
        { code: "BG", name: "Bildnerisches Gestalten", grades: [5.0] }
      ],
      FS: [
        { code: "MA", name: "Mathematik", grades: [5.0, 5.5], hasWhatIf: true },
        { code: "DE", name: "Deutsch", grades: [4.75, 5.25] },
        { code: "EN", name: "Englisch", grades: [5.5] },
        { code: "MU", name: "Musik", grades: [5.25] },
        { code: "BG", name: "Bildnerisches Gestalten", grades: [5.25] }
      ]
    };

    const timetableData = {
      mein: {
        days: ["Mo", "Di", "Mi", "Do", "Fr"],
        lessons: [
          [
            { time: "08:05–08:50", code: "MA", title: "Mathematik", room: "C204", status: "normal" },
            { time: "09:00–09:45", code: "DE", title: "Deutsch", room: "A112", status: "normal" },
            { time: "12:15–13:10", code: "PAUSE", title: "Mittagspause (55 Min.)", room: "", status: "lunch" },
            { time: "13:15–14:45", code: "EN", title: "Englisch", room: "B301", status: "normal" }
          ],
          [
            { time: "08:05–09:45", code: "WR", title: "Wirtschaft & Recht", room: "A205", status: "normal" },
            { time: "10:15–11:00", code: "PH", title: "Physik", room: "P02", status: "cancelled" },
            { time: "12:00–13:10", code: "PAUSE", title: "Mittagspause (70 Min.)", room: "", status: "lunch" },
            { time: "13:15–14:00", code: "MA", title: "Mathematik · Vektorrechnung", room: "C204", status: "exam" }
          ],
          [
            { time: "09:00–10:35", code: "BG", title: "Bildnerisches Gestalten", room: "Z12", status: "moved" },
            { time: "10:45–12:15", code: "MU", title: "Musik", room: "M04", status: "normal" }
          ],
          [
            { time: "08:05–09:45", code: "MA", title: "Mathematik", room: "C204", status: "exam" },
            { time: "10:15–11:50", code: "DE", title: "Deutsch", room: "A112", status: "normal" }
          ],
          [
            { time: "08:05–09:45", code: "EN", title: "Englisch", room: "B301", status: "normal" },
            { time: "10:15–11:50", code: "SP", title: "Sport", room: "Halle 2", status: "normal" }
          ]
        ]
      },
      klasse4b: {
        lessons: [
          [
            { time: "08:05–09:45", code: "BI", title: "Biologie (Klasse 4b)", room: "N102", status: "normal" },
            { time: "10:15–11:50", code: "CH", title: "Chemie (Klasse 4b)", room: "N204", status: "normal" }
          ],
          [
            { time: "08:05–09:45", code: "FR", title: "Französisch (Klasse 4b)", room: "B108", status: "normal" },
            { time: "10:15–11:50", code: "GS", title: "Geschichte (Klasse 4b)", room: "A301", status: "moved" }
          ]
        ]
      },
      meier: {
        lessons: [
          [
            { time: "08:05–09:45", code: "MA", title: "Mathematik 3a (Dr. Meier)", room: "C204", status: "normal" },
            { time: "13:15–14:45", code: "MA", title: "Mathematik 4c (Dr. Meier)", room: "C208", status: "normal" }
          ],
          [
            { time: "10:15–11:50", code: "AM", title: "Anwendungen der Mathematik", room: "C204", status: "normal" }
          ]
        ]
      }
    };

    const absencesData = [
      { id: "a1", course: "Deutsch", date: "Di, 08.12.2026", status: "Abwesend", category: "open", count: "2 Lektionen" },
      { id: "a2", course: "Physik", date: "Mo, 01.12.2026", status: "Entschuldigt", category: "excused", count: "1 Lektion" },
      { id: "a3", course: "Mathematik", date: "Do, 20.11.2026", status: "Entschuldigt", category: "excused", count: "2 Lektionen" }
    ];

    function avg(arr) { return arr.reduce((a, b) => a + b, 0) / arr.length; }
    function roundHalf(val) { return Math.round(val * 2) / 2; }

    function buildSparklineSVG(values) {
      if (values.length < 2) return "";
      const w = 260, h = 44, pad = 6;
      const min = Math.min(...values, 3.5);
      const max = Math.max(...values, 6.0);
      const span = Math.max(max - min, 0.5);
      const pts = values.map((v, i) => {
        const x = pad + (i * (w - pad * 2)) / (values.length - 1);
        const y = h - pad - ((v - min) / span) * (h - pad * 2);
        return [x.toFixed(1), y.toFixed(1)];
      });
      const poly = pts.map((p) => p.join(",")).join(" ");
      const circles = pts.map((p, i) =>
        `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${i === pts.length - 1 ? "#22C55E" : "#3B82F6"}" />`
      ).join("");
      return `<svg width="100%" viewBox="0 0 ${w} ${h}" style="display:block; margin-top:6px;">
        <polyline fill="none" stroke="#3B82F6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
        ${circles}
      </svg>`;
    }

    function renderPhone() {
      const titles = { heute: "Heute", noten: "Noten", stundenplan: "Stundenplan", absenzen: "Absenzen" };
      let bodyHTML = "";

      if (state.tab === "heute") {
        const boardList = state.liveStationboard || fallbackStationboard;
        const connList = state.liveConnections || fallbackConnections;

        const transitRows = state.sbbMode === "tafel"
          ? boardList.map((s) => `
              <button class="ios-row ios-row-btn" data-open-sbb="${s.id}">
                <div>
                  <div style="font-weight:700; font-variant-numeric:tabular-nums;">
                    ${s.cancelled ? `<span class="strike-red">${s.dep}</span> <span class="ios-pill" style="background:#EF4444;color:#fff;">Ausfall</span>` : s.dep}
                    ${!s.cancelled && s.delay > 0 ? `<span style="color:#EF4444; font-size:0.74rem;">+${s.delay}'</span>` : ""}
                    ${s.platform ? `<span style="font-size:0.72rem; color:var(--text-muted); font-weight:500;">${s.platform}</span>` : ""}
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:4px;">
                    <span class="ios-pill" style="background:${s.bg}; color:${s.fg};">${s.line}</span>
                    <span style="font-size:0.75rem; font-weight:500;">Richtung ${s.dir}</span>
                  </div>
                </div>
                ${s.cancelled ? "" : `<span class="ios-pill" style="background:rgba(59,130,246,0.16); color:var(--brand-blue);">in ${s.inMin}'</span>`}
              </button>
            `).join("")
          : connList.map((c) => `
              <button class="ios-row ios-row-btn" data-open-sbb="${c.id}">
                <div>
                  <div style="font-weight:700; font-variant-numeric:tabular-nums;">
                    ${c.dep} ${c.delay > 0 ? `<span style="color:#EF4444; font-size:0.74rem;">+${c.delay}'</span>` : ""}
                    <span style="color:var(--text-muted); font-weight:400;">→ ${c.arr}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:4px;">
                    <span class="ios-pill" style="background:${c.bg}; color:${c.fg};">${c.line}</span>
                    <span style="font-size:0.75rem; font-weight:500;">Richtung ${c.dir}</span>
                  </div>
                  <div style="font-size:0.7rem; color:var(--text-muted); margin-top:2px;">${c.platform ? c.platform + " · " : ""}${c.duration} · ${c.transfers}</div>
                </div>
                <span class="ios-pill" style="background:rgba(59,130,246,0.16); color:var(--brand-blue);">in ${c.inMin}'</span>
              </button>
            `).join("");

        bodyHTML = `
          <div class="ios-section-label">Status</div>
          <div class="ios-card">
            <div class="ios-row" style="justify-content:flex-start; gap:10px;">
              <span style="width:4px; height:36px; border-radius:2px; background:#EF4444; flex-shrink:0;"></span>
              <div>
                <div style="font-size:0.69rem; font-weight:700; color:#EF4444;">AUSFALL HEUTE</div>
                <div style="font-weight:700;">PH entfällt</div>
                <div style="font-size:0.73rem; color:var(--text-muted);">10:15 – 11:00 · Physik</div>
              </div>
            </div>
          </div>

          <div class="ios-section-label">Offene Absenzen</div>
          <div class="ios-card">
            <button class="ios-row ios-row-btn" data-jump-absences="1">
              <div>
                <div style="font-weight:700;">1 offene Absenz</div>
                <div style="font-size:0.73rem; color:var(--text-muted);">Deutsch · Di, 08.12. (Abwesend)</div>
              </div>
              <span style="color:var(--text-muted); font-size:0.85rem;">›</span>
            </button>
          </div>

          <div class="ios-section-label">
            <span>SBB Abfahrten</span>
            <div style="display:flex; gap:5px;">
              <button class="ios-mini-btn" data-toggle-school="1">${state.school}</button>
              <button class="ios-mini-btn" data-toggle-trip="1">⇄ ${state.returnTrip ? "Rückweg" : "Hinweg"}</button>
            </div>
          </div>
          <div class="ios-card">
            <div class="ios-row" style="padding:8px 10px; flex-direction:column; align-items:stretch; gap:6px;">
              <div class="ios-segmented" style="width:100%;">
                <button class="${state.sbbMode === "tafel" ? "active" : ""}" data-sbb-mode="tafel">Abfahrtstafel</button>
                <button class="${state.sbbMode === "verbindungen" ? "active" : ""}" data-sbb-mode="verbindungen">Verbindung</button>
              </div>
              <div style="font-size:0.68rem; color:var(--text-muted); display:flex; align-items:center; gap:5px;">
                <span style="width:6px;height:6px;border-radius:50%;background:${state.sbbLiveStatus.startsWith("LIVE") ? "#22C55E" : "#94A3B8"};display:inline-block;"></span>
                <span>${state.sbbLiveStatus}</span>
              </div>
            </div>
            ${transitRows}
          </div>

          <div class="ios-section-label">Prüfungen (nächste 7 Tage) (2)</div>
          <div class="ios-card">
            <div class="ios-row">
              <div>
                <div style="font-weight:600;">MA · Vektorrechnung</div>
                <div style="font-size:0.72rem; color:var(--text-muted);">Do, 11.12. · 09:10 · C204</div>
              </div>
              <span class="ios-pill" style="background:rgba(249,115,22,0.16); color:#FB923C;">in 2 Tagen</span>
            </div>
            <div class="ios-row">
              <div>
                <div style="font-weight:600;">EN · Essay Analysis</div>
                <div style="font-size:0.72rem; color:var(--text-muted);">Mo, 15.12. · 13:15 · B301</div>
              </div>
              <span class="ios-pill" style="background:rgba(249,115,22,0.16); color:#FB923C;">in 5 Tagen</span>
            </div>
          </div>
        `;
      } else if (state.tab === "noten") {
        const courses = gradesData[state.semester];
        const maBase = courses[0].grades;
        const maWithWhatIf = (maBase.reduce((a, b) => a + b, 0) + state.whatIfGrade) / (maBase.length + 1);
        const needed = (state.targetGrade * (maBase.length + 1)) - maBase.reduce((a, b) => a + b, 0);

        let averages = [];
        const rowsHTML = [];
        const mu = courses.find((c) => c.code === "MU");
        const bg = courses.find((c) => c.code === "BG");

        courses.forEach((c) => {
          if (state.combineMuBg && (c.code === "MU" || c.code === "BG")) return;
          const val = c.hasWhatIf ? maWithWhatIf : avg(c.grades);
          averages.push(roundHalf(val));
          rowsHTML.push(`
            <div class="ios-row">
              <div>
                <span style="font-weight:700; color:var(--brand-blue); font-size:0.75rem; margin-right:6px;">${c.code}</span>
                <span style="font-weight:600;">${c.name}</span>
                ${c.hasWhatIf ? `<div style="font-size:0.7rem; color:var(--text-muted);">inkl. Was-wäre-wenn (${state.whatIfGrade.toFixed(2)})</div>` : ""}
              </div>
              <span style="font-weight:700; font-variant-numeric:tabular-nums;">${val.toFixed(2)}</span>
            </div>
          `);
        });

        if (state.combineMuBg && mu && bg) {
          const combined = (avg(mu.grades) + avg(bg.grades)) / 2;
          averages.push(roundHalf(combined));
          rowsHTML.push(`
            <div class="ios-row">
              <div>
                <span style="font-weight:700; color:#818CF8; font-size:0.74rem; margin-right:6px;">MU+BG</span>
                <span style="font-weight:600;">Musik &amp; BG kombiniert</span>
              </div>
              <span style="font-weight:700; font-variant-numeric:tabular-nums;">${combined.toFixed(2)}</span>
            </div>
          `);
        }

        const totalAvg = avg(averages);
        const sparkPts = [...maBase, state.whatIfGrade];

        bodyHTML = `
          <div class="ios-segmented">
            <button class="${state.semester === "HS" ? "active" : ""}" data-sem="HS">Herbstsemester (HS)</button>
            <button class="${state.semester === "FS" ? "active" : ""}" data-sem="FS">Frühlingssemester (FS)</button>
          </div>

          <div class="ios-card">
            <div class="ios-row">
              <div>
                <div style="font-size:0.69rem; font-weight:700; color:var(--text-muted);">ZEUGNISSCHNITT</div>
                <div style="font-size:1.85rem; font-weight:800; color:var(--brand-blue); font-variant-numeric:tabular-nums;">${totalAvg.toFixed(2)}</div>
              </div>
              <button class="ios-mini-btn" data-toggle-mubg="1">MU+BG: ${state.combineMuBg ? "An" : "Aus"}</button>
            </div>
          </div>

          <div class="ios-section-label">Was-wäre-wenn (Mathematik)</div>
          <div class="ios-card">
            <div class="ios-row" style="flex-direction:column; align-items:stretch; gap:8px;">
              <div style="display:flex; justify-content:space-between; font-size:0.78rem;">
                <span>Fiktive Prüfungsnote:</span>
                <strong style="color:var(--brand-blue);">${state.whatIfGrade.toFixed(2)}</strong>
              </div>
              <input type="range" min="1.5" max="6.0" step="0.25" value="${state.whatIfGrade}" data-whatif-slider="1" style="width:100%; accent-color:#3B82F6;">
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; color:var(--text-muted);">
                <span>Ziel-Note:
                  ${[4.5, 5.0, 5.5].map((t) => `<button class="ios-mini-btn" style="margin-left:3px; ${state.targetGrade === t ? "background:#2660D8;color:#fff;" : ""}" data-target="${t}">${t.toFixed(1)}</button>`).join("")}
                </span>
                <strong style="color:${needed > 6 ? "#EF4444" : "#22C55E"};">${needed > 6 ? "> 6.0" : Math.max(needed, 1.0).toFixed(2)}</strong>
              </div>
              ${buildSparklineSVG(sparkPts)}
            </div>
          </div>

          <div class="ios-section-label">Fächer</div>
          <div class="ios-card">${rowsHTML.join("")}</div>
        `;
      } else if (state.tab === "stundenplan") {
        const activePlan = state.timetableFilter === "mein"
          ? timetableData.mein.lessons[state.dayIndex % timetableData.mein.lessons.length]
          : (state.timetableFilter === "klasse4b"
            ? timetableData.klasse4b.lessons[state.dayIndex % timetableData.klasse4b.lessons.length]
            : timetableData.meier.lessons[state.dayIndex % timetableData.meier.lessons.length]);

        const dayBtns = timetableData.mein.days.map((d, i) =>
          `<button class="${state.dayIndex === i ? "active" : ""}" data-day="${i}">${d}</button>`
        ).join("");

        const rows = activePlan.map((l) => {
          if (l.status === "lunch") {
            return `<div class="ios-row" style="background:rgba(249,115,22,0.1); font-size:0.75rem; color:#FB923C; font-weight:600;">
              <span>🍽 ${l.title}</span><span>${l.time}</span>
            </div>`;
          }
          const badge = l.status === "cancelled"
            ? `<span class="ios-pill" style="background:#EF4444; color:#fff;">Gestrichen</span>`
            : l.status === "moved"
              ? `<span class="ios-pill" style="background:#FACC15; color:#111;">Verschoben</span>`
              : l.status === "exam"
                ? `<span class="ios-pill" style="background:rgba(249,115,22,0.18); color:#FB923C;">Prüfung</span>`
                : `<span style="font-size:0.72rem; color:var(--text-muted);">${l.room}</span>`;

          return `<div class="ios-row ${l.status === "cancelled" ? "strike-red" : ""}">
            <div>
              <div style="font-size:0.71rem; color:var(--text-muted);">${l.time}</div>
              <div style="font-weight:600;">${l.code} · ${l.title}</div>
            </div>
            ${badge}
          </div>`;
        }).join("");

        bodyHTML = `
          <div class="ios-segmented">
            <button class="${state.timetableFilter === "mein" ? "active" : ""}" data-tt-filter="mein">Mein Plan</button>
            <button class="${state.timetableFilter === "klasse4b" ? "active" : ""}" data-tt-filter="klasse4b">Klasse 4b</button>
            <button class="${state.timetableFilter === "meier" ? "active" : ""}" data-tt-filter="meier">Dr. Meier</button>
          </div>
          <div class="ios-segmented">${dayBtns}</div>
          <div class="ios-card">${rows}</div>
        `;
      } else if (state.tab === "absenzen") {
        const filtered = absencesData.filter((a) => state.absenceFilter === "all" || a.category === state.absenceFilter);
        const rows = filtered.map((a) => `
          <div class="ios-row">
            <div>
              <div style="font-weight:600;">${a.course}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${a.date} · ${a.count}</div>
            </div>
            <span class="ios-pill" style="background:${a.category === "open" ? "rgba(249,115,22,0.16)" : "rgba(34,197,94,0.16)"}; color:${a.category === "open" ? "#FB923C" : "#22C55E"};">${a.status}</span>
          </div>
        `).join("");

        bodyHTML = `
          <div class="ios-card">
            <div class="ios-row">
              <div><div style="font-size:0.7rem; color:var(--text-muted);">OFFEN</div><strong style="color:#FB923C; font-size:1.1rem;">1</strong></div>
              <div><div style="font-size:0.7rem; color:var(--text-muted);">ENTSCHULDIGT</div><strong style="color:#22C55E; font-size:1.1rem;">2</strong></div>
              <div><div style="font-size:0.7rem; color:var(--text-muted);">LEKTIONEN</div><strong style="font-size:1.1rem;">5</strong></div>
            </div>
          </div>
          <div class="ios-segmented">
            <button class="${state.absenceFilter === "all" ? "active" : ""}" data-abs-filter="all">Alle</button>
            <button class="${state.absenceFilter === "open" ? "active" : ""}" data-abs-filter="open">Offen</button>
            <button class="${state.absenceFilter === "excused" ? "active" : ""}" data-abs-filter="excused">Entschuldigt</button>
          </div>
          <div class="ios-card">${rows}</div>
        `;
      }

      let sheetHTML = "";
      if (state.sheetItem) {
        const it = state.sheetItem;
        sheetHTML = `
          <div class="ios-sheet">
            <div class="ios-sheet-header">
              <span>${it.arr ? "Verbindung" : "Abfahrt"}</span>
              <button class="ios-mini-btn" data-close-sheet="1">Fertig</button>
            </div>
            <div class="ios-sheet-body">
              <div class="ios-card">
                <div class="ios-row" style="flex-direction:column; align-items:flex-start; gap:6px;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="ios-pill" style="background:${it.bg}; color:${it.fg};">${it.line}</span>
                    <strong>Richtung ${it.dir}</strong>
                  </div>
                  <div style="font-size:0.86rem;">
                    <strong>${it.dep}</strong> ${it.delay > 0 ? `<span style="color:#EF4444; font-weight:700;">+${it.delay}'</span>` : ""} ${it.platform ? `· ${it.platform}` : ""}
                  </div>
                </div>
              </div>
              <div class="ios-section-label">Weitere Halte</div>
              <div class="ios-card">
                ${(it.stops || []).map((st) => `<div class="ios-row" style="font-size:0.8rem;"><span>${st}</span></div>`).join("")}
              </div>
            </div>
          </div>
        `;
      }

      phoneMount.innerHTML = `
        <div class="iphone-shell">
          <div class="iphone-screen">
            <div class="ios-statusbar">
              <span>09:41</span>
              <div class="ios-island"></div>
              <span>5G</span>
            </div>
            <div class="ios-header">
              <h3 class="ios-nav-title">${titles[state.tab]}</h3>
              <span style="font-size:0.7rem; color:var(--text-muted);">${state.school} · Demo</span>
            </div>
            <div class="ios-body">${bodyHTML}</div>
            <div class="ios-tabbar">
              <button class="ios-tab ${state.tab === "heute" ? "active" : ""}" data-tab="heute"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg><span>Heute</span></button>
              <button class="ios-tab ${state.tab === "noten" ? "active" : ""}" data-tab="noten"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg><span>Noten</span></button>
              <button class="ios-tab ${state.tab === "stundenplan" ? "active" : ""}" data-tab="stundenplan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg><span>Plan</span></button>
              <button class="ios-tab ${state.tab === "absenzen" ? "active" : ""}" data-tab="absenzen"><span class="ios-badge">1</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/></svg><span>Absenzen</span></button>
            </div>
            ${sheetHTML}
          </div>
        </div>
      `;

      phoneMount.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => { state.tab = btn.dataset.tab; state.sheetItem = null; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-sbb-mode]").forEach((btn) => {
        btn.addEventListener("click", () => { state.sbbMode = btn.dataset.sbbMode; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-toggle-school]").forEach((btn) => {
        btn.addEventListener("click", () => { state.school = state.school === "KSH" ? "KZO" : "KSH"; loadLiveSearchCh(); });
      });
      phoneMount.querySelectorAll("[data-toggle-trip]").forEach((btn) => {
        btn.addEventListener("click", () => { state.returnTrip = !state.returnTrip; loadLiveSearchCh(); });
      });
      phoneMount.querySelectorAll("[data-open-sbb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.openSbb;
          const all = [...(state.liveStationboard || fallbackStationboard), ...(state.liveConnections || fallbackConnections)];
          state.sheetItem = all.find((x) => x.id === id) || null;
          renderPhone();
        });
      });
      phoneMount.querySelectorAll("[data-close-sheet]").forEach((btn) => {
        btn.addEventListener("click", () => { state.sheetItem = null; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-jump-absences]").forEach((btn) => {
        btn.addEventListener("click", () => { state.tab = "absenzen"; state.absenceFilter = "open"; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-sem]").forEach((btn) => {
        btn.addEventListener("click", () => { state.semester = btn.dataset.sem; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-toggle-mubg]").forEach((btn) => {
        btn.addEventListener("click", () => { state.combineMuBg = !state.combineMuBg; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-whatif-slider]").forEach((input) => {
        input.addEventListener("input", () => { state.whatIfGrade = parseFloat(input.value); renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-target]").forEach((btn) => {
        btn.addEventListener("click", () => { state.targetGrade = parseFloat(btn.dataset.target); renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-tt-filter]").forEach((btn) => {
        btn.addEventListener("click", () => { state.timetableFilter = btn.dataset.ttFilter; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-day]").forEach((btn) => {
        btn.addEventListener("click", () => { state.dayIndex = parseInt(btn.dataset.day, 10); renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-abs-filter]").forEach((btn) => {
        btn.addEventListener("click", () => { state.absenceFilter = btn.dataset.absFilter; renderPhone(); });
      });
    }

    renderPhone();
    loadLiveSearchCh();
  }

  // 4. Interactive Widget Studio
  const widgetPreview = document.getElementById("widget-preview");
  const widgetToggles = document.querySelectorAll("[data-widget-key]");
  if (widgetPreview && widgetToggles.length > 0) {
    function renderWidget(spinRefresh) {
      const prefs = {};
      widgetToggles.forEach((el) => { prefs[el.dataset.widgetKey] = el.checked; });

      let badge = "Aktuell";
      let badgeBg = "rgba(0,85,184,0.12)";
      let badgeFg = "#0055B8";
      let title = "Keine Ausfälle heute";
      let sub = prefs.exams ? "Keine Prüfung in den nächsten 7 Tagen" : "Alles ruhig";

      if (prefs.alerts) {
        badge = "Ausfall heute";
        badgeBg = "rgba(217,30,24,0.12)";
        badgeFg = "#D91E18";
        title = "PH entfällt";
        sub = "10:15 – 11:00 · Physik";
      } else if (prefs.newGrades) {
        badge = "Neue Note";
        badgeBg = "rgba(22,163,74,0.14)";
        badgeFg = "#15803D";
        title = "MA: 5.5";
        sub = "Integralrechnung · heute eingetragen";
      } else if (prefs.exams) {
        badge = "Nächste Prüfung";
        badgeBg = "rgba(217,119,6,0.14)";
        badgeFg = "#B45309";
        title = "MA: Vektorrechnung";
        sub = "Do, 11.12. 09:10 · C204";
      } else if (prefs.nextLesson) {
        badge = "Nächste Lektion";
        badgeBg = "rgba(0,85,184,0.12)";
        badgeFg = "#0055B8";
        title = "DE · Deutsch";
        sub = "13:15 – 14:00 · A112";
      } else if (prefs.absences) {
        badge = "Absenzen";
        badgeBg = "rgba(217,119,6,0.14)";
        badgeFg = "#B45309";
        title = "1 offene Absenz";
        sub = "Deutsch · Abwesend";
      } else if (prefs.average) {
        badge = "Aktuell";
        title = "Schnitt 5.25";
        sub = "Keine Ausfälle heute";
      }

      const rightBadges = [];
      if (prefs.absences) rightBadges.push(`<span style="color:#B45309; font-weight:700;">1 offen</span>`);
      if (prefs.average) rightBadges.push(`<span style="color:var(--text-muted); font-weight:700;">Schnitt 5.25</span>`);

      const examsStrip = prefs.exams
        ? `<div style="border-top:1px solid var(--ios-sep); margin-top:10px; padding-top:8px; display:flex; gap:14px; font-size:0.72rem; color:var(--text-secondary);">
             <span><strong style="color:#B45309;">MA</strong> Vektorrechnung</span>
             <span><strong style="color:#B45309;">EN</strong> Essay Analysis</span>
           </div>`
        : "";

      widgetPreview.innerHTML = `
        <div class="ios-widget-medium">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; font-size:0.72rem;">
            <span class="ios-pill" style="background:${badgeBg}; color:${badgeFg};">${badge}</span>
            <div style="display:flex; align-items:center; gap:8px;">
              ${rightBadges.join("")}
              <button class="widget-refresh-btn ${spinRefresh ? "spinning" : ""}" id="widget-refresh-trigger" type="button" title="Widget neu laden">↻</button>
            </div>
          </div>
          <div style="font-size:1.08rem; font-weight:750; margin-bottom:2px;">${title}</div>
          <div style="font-size:0.84rem; color:var(--text-secondary);">${sub}</div>
          ${examsStrip}
        </div>
      `;

      const refreshBtn = document.getElementById("widget-refresh-trigger");
      if (refreshBtn) {
        refreshBtn.addEventListener("click", () => renderWidget(true));
      }
    }

    widgetToggles.forEach((el) => el.addEventListener("change", () => renderWidget(false)));
    renderWidget(false);
  }

  // 5. Broadcast Banner (reads /config/broadcast.json + /config/site.json)
  (function initBroadcastBanner() {
    const DISMISS_KEY = "mygymi_web_dismissed_broadcast_id";

    function resolveSafeUrl(rawUrl) {
      if (typeof rawUrl !== "string") return null;
      const trimmed = rawUrl.trim();
      if (!trimmed) return null;
      if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return { href: trimmed, external: false };
      }
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          return { href: parsed.toString(), external: true };
        }
      } catch (_) {
        return null;
      }
      return null;
    }

    function formatCountdown(msLeft) {
      if (msLeft <= 0) return "Jetzt live";
      const totalSec = Math.floor(msLeft / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => String(n).padStart(2, "0");
      if (d > 0) return `noch ${d}T ${h}h ${pad(m)}m`;
      return `noch ${pad(h)}:${pad(m)}:${pad(s)}`;
    }

    function renderTopBanner(data) {
      const id = typeof data.id === "string" ? data.id.trim() : "";
      const title = typeof data.title === "string" ? data.title.trim() : "";
      const body = typeof data.body === "string" ? data.body.trim() : "";
      const target = typeof data.target === "string" ? data.target.toLowerCase().trim() : "both";
      const isMaintenance = data.maintenanceMode === true;
      const isActive = data.active === true || isMaintenance;

      if (target === "app") return false;
      if (!isActive || (!title && !body)) return false;

      if (typeof data.expiresAt === "string" && data.expiresAt.trim()) {
        const expMs = Date.parse(data.expiresAt.trim());
        if (Number.isFinite(expMs) && Date.now() > expMs) return false;
      }

      if (!isMaintenance && id) {
        try {
          if (localStorage.getItem(DISMISS_KEY) === id) return false;
        } catch (_) {}
      }

      const rawStyle = typeof data.style === "string" ? data.style.toLowerCase() : "info";
      const variant = isMaintenance
        ? "urgent"
        : (rawStyle === "warning" || rawStyle === "urgent" ? rawStyle : "info");
      const badgeLabel = isMaintenance
        ? "Wartung"
        : (variant === "urgent" ? "Wichtig" : (variant === "warning" ? "Hinweis" : "Info"));

      const banner = document.createElement("div");
      banner.className = `broadcast-banner broadcast-banner--${variant}`;
      banner.setAttribute("role", "region");
      banner.setAttribute("aria-label", "Mitteilung");

      const inner = document.createElement("div");
      inner.className = "container broadcast-inner";

      const content = document.createElement("div");
      content.className = "broadcast-content";

      const badge = document.createElement("span");
      badge.className = "broadcast-badge";
      badge.textContent = badgeLabel;
      content.appendChild(badge);

      if (typeof data.schoolFilter === "string" && data.schoolFilter.trim() && data.schoolFilter.toLowerCase() !== "all") {
        const sf = document.createElement("span");
        sf.className = "broadcast-countdown";
        sf.textContent = `Nur ${data.schoolFilter.trim().toUpperCase()}`;
        content.appendChild(sf);
      }

      if (title) {
        const titleEl = document.createElement("strong");
        titleEl.className = "broadcast-title";
        titleEl.textContent = title;
        content.appendChild(titleEl);
      }

      if (body) {
        const bodyEl = document.createElement("span");
        bodyEl.className = "broadcast-body";
        bodyEl.textContent = body;
        content.appendChild(bodyEl);
      }

      let countdownTimer = null;
      if (typeof data.countdownTo === "string" && data.countdownTo.trim()) {
        const targetMs = Date.parse(data.countdownTo.trim());
        if (Number.isFinite(targetMs)) {
          const cdEl = document.createElement("span");
          cdEl.className = "broadcast-countdown";
          const tick = () => { cdEl.textContent = formatCountdown(targetMs - Date.now()); };
          tick();
          countdownTimer = setInterval(tick, 1000);
          content.appendChild(cdEl);
        }
      }

      const actions = document.createElement("div");
      actions.className = "broadcast-actions";

      const safeUrl = resolveSafeUrl(data.actionURL);
      if (safeUrl) {
        const cta = document.createElement("a");
        cta.className = "broadcast-cta";
        cta.href = safeUrl.href;
        cta.textContent = (typeof data.actionTitle === "string" && data.actionTitle.trim()) || "Mehr erfahren";
        if (safeUrl.external) {
          cta.target = "_blank";
          cta.rel = "noopener noreferrer";
        }
        actions.appendChild(cta);
      }

      if (!isMaintenance) {
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "broadcast-close";
        closeBtn.setAttribute("aria-label", "Hinweis schliessen");
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", () => {
          if (countdownTimer) clearInterval(countdownTimer);
          banner.remove();
          if (id) {
            try {
              localStorage.setItem(DISMISS_KEY, id);
            } catch (_) {}
          }
        });
        actions.appendChild(closeBtn);
      }

      inner.appendChild(content);
      inner.appendChild(actions);
      banner.appendChild(inner);

      const navbar = document.querySelector(".navbar");
      if (navbar && navbar.parentNode) {
        navbar.parentNode.insertBefore(banner, navbar);
      } else if (document.body) {
        document.body.insertBefore(banner, document.body.firstChild);
      }
      return true;
    }

    const bucket = Math.floor(Date.now() / 60000);
    Promise.all([
      fetch(`/config/broadcast.json?t=${bucket}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`/config/site.json?t=${bucket}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]).then(([broadcastData, siteData]) => {
      if (siteData && typeof siteData === "object") {
        const heroBadge = document.getElementById("hero-badge-text");
        if (heroBadge && typeof siteData.heroBadge === "string" && siteData.heroBadge.trim()) {
          heroBadge.textContent = siteData.heroBadge.trim();
        }
        const heroNotice = document.getElementById("hero-meta-text");
        if (heroNotice && typeof siteData.heroNotice === "string" && siteData.heroNotice.trim()) {
          heroNotice.textContent = siteData.heroNotice.trim();
        }
        if (siteData.showAndroidApk === false) {
          document.querySelectorAll("[data-android-block]").forEach((el) => { el.hidden = true; });
        }
        const mountWinterSnow = () => {
          if (location.pathname.startsWith("/admin") || document.getElementById("winter-snow-layer")) return;
          const layer = document.createElement("div");
          layer.id = "winter-snow-layer";
          layer.className = "winter-snow-layer";
          layer.setAttribute("aria-hidden", "true");
          for (let i = 0; i < 28; i++) {
            const f = document.createElement("span");
            f.className = "winter-flake";
            const size = 3 + ((i * 7) % 5);
            const left = (i * 3.6 + ((i % 3) * 1.1)) % 100;
            const dur = 7.5 + ((i * 1.9) % 7.5);
            const delay = -((i * 1.3) % 12);
            f.style.width = `${size}px`;
            f.style.height = `${size}px`;
            f.style.left = `${left.toFixed(1)}%`;
            f.style.opacity = (0.35 + ((i % 5) * 0.12)).toFixed(2);
            f.style.animationDuration = `${dur.toFixed(1)}s`;
            f.style.animationDelay = `${delay.toFixed(1)}s`;
            layer.appendChild(f);
          }
          document.body.appendChild(layer);
        };

        const skin = typeof siteData.themeSkin === "string" ? siteData.themeSkin : "default";
        if (skin && skin !== "default") {
          document.documentElement.setAttribute("data-skin", skin);
          if (skin === "winter") mountWinterSnow();
        } else {
          document.documentElement.removeAttribute("data-skin");
          const oldSnow = document.getElementById("winter-snow-layer");
          if (oldSnow) oldSnow.remove();
        }
        const milestoneEl = document.getElementById("milestone-badge");
        if (milestoneEl && typeof siteData.milestoneText === "string" && siteData.milestoneText.trim()) {
          milestoneEl.textContent = siteData.milestoneText.trim();
          milestoneEl.hidden = false;
        }
        const supNoticeEl = document.getElementById("support-notice-box");
        if (supNoticeEl && typeof siteData.supportNotice === "string" && siteData.supportNotice.trim()) {
          supNoticeEl.textContent = siteData.supportNotice.trim();
          supNoticeEl.hidden = false;
        }
        const testerEl = document.getElementById("tester-callout");
        if (testerEl) {
          if (siteData.testerCalloutEnabled === false) {
            testerEl.hidden = true;
          } else if (typeof siteData.testerCalloutText === "string" && siteData.testerCalloutText.trim()) {
            const p = testerEl.querySelector("p");
            if (p) p.textContent = siteData.testerCalloutText.trim();
            testerEl.hidden = false;
          }
        }
        const heroH1 = document.getElementById("hero-h1");
        if (heroH1 && siteData.abEnabled === true) {
          let variant = "A";
          try {
            variant = sessionStorage.getItem("mygymi_ab_hero") || (Math.random() < 0.5 ? "A" : "B");
            sessionStorage.setItem("mygymi_ab_hero", variant);
          } catch (_) {}
          const rawText = variant === "B" ? (siteData.abHeadlineB || "") : (siteData.abHeadlineA || "");
          if (rawText.trim()) {
            heroH1.innerHTML = "";
            rawText.split("\n").forEach((line, i) => {
              if (i > 0) heroH1.appendChild(document.createElement("br"));
              heroH1.appendChild(document.createTextNode(line));
            });
          }
          window.__mygymiABVariant = variant;
        }
      }

      const shown = broadcastData ? renderTopBanner(broadcastData) : false;
      if (!shown && siteData && siteData.emergencyMaintenance === true) {
        renderTopBanner({
          id: "site-emergency",
          active: true,
          maintenanceMode: true,
          style: "urgent",
          title: "Intranet-Wartung",
          body: siteData.emergencyText || "Das Schul-Intranet meldet aktuell Störungen."
        });
      }
    });
  })();

  // 6. Screenshot Gallery + Lightbox
  (function initGallery() {
    const gallery = document.getElementById("screen-gallery");
    const prevBtn = document.getElementById("gallery-prev");
    const nextBtn = document.getElementById("gallery-next");
    const lightbox = document.getElementById("screen-lightbox");
    const lightboxImg = document.getElementById("lightbox-img");
    const lightboxClose = document.getElementById("lightbox-close");

    if (gallery) {
      if (prevBtn) prevBtn.addEventListener("click", () => gallery.scrollBy({ left: -260, behavior: "smooth" }));
      if (nextBtn) nextBtn.addEventListener("click", () => gallery.scrollBy({ left: 260, behavior: "smooth" }));
      gallery.querySelectorAll(".screen-card").forEach((card) => {
        card.addEventListener("click", () => {
          const img = card.querySelector("img");
          if (img && lightbox && lightboxImg) {
            lightboxImg.src = img.src;
            lightboxImg.alt = img.alt;
            lightbox.hidden = false;
          }
        });
      });
    }
    if (lightbox) {
      const closeBox = () => { lightbox.hidden = true; };
      if (lightboxClose) lightboxClose.addEventListener("click", closeBox);
      lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeBox(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lightbox.hidden) closeBox(); });
    }
  })();

  // 7. Live App Store Lookup (Version & Rating)
  (function initAppStoreMeta() {
    const versionEls = document.querySelectorAll("[data-appstore-version]");
    const ratingEls = document.querySelectorAll("[data-appstore-rating]");
    if (!versionEls.length && !ratingEls.length) return;

    fetch("https://itunes.apple.com/lookup?id=6844428673&country=ch")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const app = json && json.results && json.results[0];
        if (!app) return;
        if (app.version) {
          versionEls.forEach((el) => { el.textContent = `v${app.version}`; });
        }
        if (typeof app.averageUserRating === "number" && app.userRatingCount > 0) {
          ratingEls.forEach((el) => {
            el.textContent = `★ ${app.averageUserRating.toFixed(1)} (${app.userRatingCount})`;
          });
        }
      })
      .catch(() => {});
  })();

  // 8. Desktop Download QR Code
  (function initDownloadQR() {
    const qrTarget = document.getElementById("download-qr");
    if (!qrTarget || !(window.MyGymiQR && typeof window.MyGymiQR.renderSVG === "function")) return;
    qrTarget.innerHTML = window.MyGymiQR.renderSVG("https://apps.apple.com/ch/app/mygymi/id6844428673", {
      ecc: "M",
      margin: 2,
      fg: "#070E1E",
      bg: "#FFFFFF"
    });
  })();

  // 9. Dynamic Hydration (Schools, Roadmap, Changelog, FAQ)
  (function initDynamicContent() {
    const bucket = Math.floor(Date.now() / 60000);

    const schoolsEl = document.getElementById("schools-grid");
    if (schoolsEl) {
      fetch(`/config/schools.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          schoolsEl.innerHTML = "";
          list.forEach((s) => {
            const card = document.createElement("div");
            card.className = "school-pill-card";
            const left = document.createElement("div");
            const code = document.createElement("div");
            code.className = "school-pill-code";
            code.textContent = s.acronym || "";
            const name = document.createElement("div");
            name.className = "school-pill-name";
            name.textContent = s.name || "";
            left.appendChild(code);
            left.appendChild(name);

            const dot = document.createElement("span");
            dot.className = "status-dot " + (s.status === "tested" ? "status-dot--ok" : "status-dot--info");
            dot.title = s.status === "tested" ? "Verifiziert getestet" : "Unterstützt";

            card.appendChild(left);
            card.appendChild(dot);
            schoolsEl.appendChild(card);
          });
        })
        .catch(() => {});
    }

    const roadmapEl = document.getElementById("roadmap-grid");
    if (roadmapEl) {
      fetch(`/config/roadmap.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          roadmapEl.innerHTML = "";
          list.forEach((item) => {
            const card = document.createElement("div");
            card.className = "legal-card";
            const top = document.createElement("div");
            top.style.cssText = "display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;";
            const h = document.createElement("h3");
            h.style.cssText = "margin:0; font-size:1rem;";
            h.textContent = item.title || "";
            const badge = document.createElement("span");
            const st = item.status === "done" ? "done" : (item.status === "in_progress" ? "progress" : "planned");
            badge.className = `status-badge status-badge--${st}`;
            badge.textContent = item.status === "done" ? "Fertig" : (item.status === "in_progress" ? "In Arbeit" : "Geplant");
            top.appendChild(h);
            top.appendChild(badge);
            const p = document.createElement("p");
            p.style.cssText = "margin:0; color:var(--text-secondary); font-size:0.88rem;";
            p.textContent = item.detail || "";
            card.appendChild(top);
            card.appendChild(p);
            roadmapEl.appendChild(card);
          });
        })
        .catch(() => {});
    }

    const changelogEl = document.getElementById("changelog-list");
    if (changelogEl) {
      fetch(`/config/changelog.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          changelogEl.innerHTML = "";
          list.forEach((rel) => {
            const card = document.createElement("div");
            card.className = "legal-card";
            const head = document.createElement("div");
            head.style.cssText = "display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;";
            const h = document.createElement("h2");
            h.style.cssText = "margin:0; font-size:1.15rem;";
            h.textContent = `Version ${rel.version || ""}`;
            const meta = document.createElement("span");
            meta.className = "status-badge status-badge--progress";
            meta.textContent = [rel.badge, rel.date].filter(Boolean).join(" · ");
            head.appendChild(h);
            head.appendChild(meta);
            card.appendChild(head);

            if (Array.isArray(rel.items)) {
              const ul = document.createElement("ul");
              ul.style.cssText = "margin:0; padding-left:18px; color:var(--text-secondary);";
              rel.items.forEach((txt) => {
                const li = document.createElement("li");
                li.textContent = txt;
                ul.appendChild(li);
              });
              card.appendChild(ul);
            }
            changelogEl.appendChild(card);
          });
        })
        .catch(() => {});
    }

    const faqEl = document.getElementById("faq-list");
    if (faqEl) {
      fetch(`/config/faq.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          faqEl.innerHTML = "";
          list.forEach((entry, idx) => {
            const det = document.createElement("details");
            det.className = "faq-item";
            if (idx === 0) det.open = true;
            const sum = document.createElement("summary");
            sum.textContent = entry.question || "";
            const p = document.createElement("p");
            p.textContent = entry.answer || "";
            det.appendChild(sum);
            det.appendChild(p);
            faqEl.appendChild(det);
          });
        })
        .catch(() => {});
    }

    const holidayEl = document.getElementById("holiday-pill");
    if (holidayEl) {
      fetch(`/config/holidays.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list)) return;
          const now = Date.now();
          const upcoming = list
            .map((h) => ({ name: h.name, startMs: Date.parse(h.start), endMs: Date.parse(h.end) }))
            .filter((h) => Number.isFinite(h.startMs) && (h.endMs ? now <= h.endMs : now <= h.startMs))
            .sort((a, b) => a.startMs - b.startMs)[0];
          if (!upcoming) return;
          const diffDays = Math.ceil((upcoming.startMs - now) / 86400000);
          holidayEl.textContent = diffDays <= 0 ? `Schöne ${upcoming.name}!` : `${upcoming.name} in ${diffDays} Tagen`;
          holidayEl.hidden = false;
        })
        .catch(() => {});
    }

    const testiEl = document.getElementById("testimonials-grid");
    if (testiEl) {
      fetch(`/config/testimonials.json?t=${bucket}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          testiEl.innerHTML = "";
          list.forEach((t) => {
            const card = document.createElement("div");
            card.className = "legal-card";
            const q = document.createElement("p");
            q.style.cssText = "margin:0 0 10px; color:var(--text); font-size:0.94rem;";
            q.textContent = `«${t.quote || ""}»`;
            const meta = document.createElement("div");
            meta.style.cssText = "font-size:0.8rem; color:var(--text-muted); font-family:var(--font-mono);";
            meta.textContent = [t.school, t.role].filter(Boolean).join(" · ");
            card.appendChild(q);
            card.appendChild(meta);
            testiEl.appendChild(card);
          });
        })
        .catch(() => {});
    }
  })();

  // 10. Structured Support Form (/support/)
  (function initSupportForm() {
    const form = document.getElementById("support-form");
    if (!form) return;
    const catEl = document.getElementById("sup-category");
    const schoolEl = document.getElementById("sup-school");
    const iosEl = document.getElementById("sup-ios");
    const msgEl = document.getElementById("sup-message");
    const mailBtn = document.getElementById("sup-mailto");

    function buildSummary() {
      const cat = (catEl && catEl.value) || "Fehler";
      const school = (schoolEl && schoolEl.value.trim()) || "Nicht angegeben";
      const ios = (iosEl && iosEl.value.trim()) || "iOS";
      const msg = (msgEl && msgEl.value.trim()) || "";
      const title = `[${cat}] ${school}: ${msg.slice(0, 60) || "Support-Anfrage"}`;
      const body = `Kategorie: ${cat}\nSchule: ${school}\nGerät / iOS: ${ios}\n\nBeschreibung:\n${msg}`;
      return { title, body };
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const { title, body } = buildSummary();
      const url = `https://github.com/tersemikrobe/mygymi-web/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
      window.open(url, "_blank", "noopener");
    });

    if (mailBtn) {
      mailBtn.addEventListener("click", () => {
        const { title, body } = buildSummary();
        window.location.href = `mailto:mark@sklyar.ch?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
      });
    }
  })();

  // 11. GoatCounter Download Clicks + ?src= Campaign Tracking
  document.addEventListener("click", (e) => {
    const link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link) return;
    if (!(window.goatcounter && typeof window.goatcounter.count === "function")) return;

    const href = link.getAttribute("href") || "";
    if (href.includes("apps.apple.com")) {
      window.goatcounter.count({
        path: "click-app-store",
        title: "Klick: App Store (iOS)",
        event: true
      });
      if (window.__mygymiABVariant) {
        window.goatcounter.count({
          path: `ab-click-${window.__mygymiABVariant.toLowerCase()}`,
          title: `A/B Klick Variante ${window.__mygymiABVariant}`,
          event: true
        });
      }
    } else if (href.endsWith("MyGymi.apk")) {
      window.goatcounter.count({
        path: "click-android-apk",
        title: "Klick: Android APK",
        event: true
      });
    }
  });

  (function trackCampaignSource() {
    try {
      const params = new URLSearchParams(window.location.search);
      const src = (params.get("src") || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
      if (!src) return;
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        if (window.goatcounter && typeof window.goatcounter.count === "function") {
          clearInterval(timer);
          window.goatcounter.count({
            path: `src-${src}`,
            title: `Kampagne: ${src}`,
            event: true
          });
        } else if (tries > 20) {
          clearInterval(timer);
        }
      }, 250);
    } catch (_) {}
  })();

  // Privacy-first Live-Chat (tawk.to loads only on user click; never on /admin/)
  if (!window.location.pathname.startsWith("/admin")) {
    let tawkInjected = false;
    const launcher = document.createElement("button");
    launcher.id = "mygymi-chat-launcher";
    launcher.className = "chat-launcher-btn";
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Live-Chat öffnen");
    launcher.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
      "<span>Live-Chat</span>";

    window.openMyGymiLiveChat = function () {
      if (window.Tawk_API && typeof window.Tawk_API.maximize === "function") {
        try { window.Tawk_API.maximize(); } catch (_) {}
        return;
      }
      if (tawkInjected) return;
      tawkInjected = true;
      const lbl = launcher.querySelector("span");
      if (lbl) lbl.textContent = "Verbinde…";

      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_LoadStart = new Date();
      window.Tawk_API.onLoad = function () {
        launcher.hidden = true;
        try { window.Tawk_API.maximize(); } catch (_) {}
      };

      const s1 = document.createElement("script");
      s1.async = true;
      s1.src = "https://embed.tawk.to/6b24570f2576db43c3bdc01e/1ka2v85mh";
      s1.charset = "UTF-8";
      s1.setAttribute("crossorigin", "*");
      s1.onerror = function () {
        tawkInjected = false;
        if (lbl) lbl.textContent = "Live-Chat";
      };
      document.head.appendChild(s1);
    };

    launcher.addEventListener("click", window.openMyGymiLiveChat);
    document.body.appendChild(launcher);
    document.querySelectorAll("[data-open-live-chat]").forEach((btn) => {
      btn.addEventListener("click", window.openMyGymiLiveChat);
    });
  }
})();
