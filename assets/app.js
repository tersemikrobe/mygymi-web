(function () {
  // 1. Theme & Mobile Nav
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("mygymi_theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    root.setAttribute("data-theme", savedTheme);
  }

  const themeBtn = document.getElementById("theme-toggle");
  function syncThemeIcon() {
    if (!themeBtn) return;
    const explicit = root.getAttribute("data-theme");
    const isDark = explicit
      ? explicit === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    themeBtn.setAttribute("aria-label", isDark ? "Hellen Modus aktivieren" : "Dunklen Modus aktivieren");
    themeBtn.innerHTML = isDark
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  }
  syncThemeIcon();

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const explicit = root.getAttribute("data-theme");
      const currentDark = explicit
        ? explicit === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches;
      const next = currentDark ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("mygymi_theme", next);
      syncThemeIcon();
    });
  }

  const menuToggle = document.getElementById("menu-toggle");
  const navLinks = document.getElementById("nav-links");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", function () {
      const expanded = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(expanded));
    });
  }

  // 2. Interactive iPhone Live Demo
  const phoneMount = document.getElementById("demo-phone");
  if (phoneMount) {
    const state = {
      tab: "heute",
      sbbMode: "verbindungen",
      returnTrip: false,
      sheetItem: null,
      semester: "HS",
      combineMuBg: true,
      whatIfGrade: 5.5,
      whatIfWeight: 1.0,
      targetGrade: 5.5,
      dayIndex: 1,
      timetableFilter: "mein",
      absenceFilter: "all"
    };

    const sbbConnections = {
      hin: [
        {
          id: "c1",
          dep: "07:34",
          delay: 1,
          arr: "07:42",
          inMin: 3,
          line: "Tram 8",
          bg: "#A8B51F",
          fg: "#111111",
          dir: "Zürich, Kirche Fluntern",
          platform: "Kante F",
          duration: "8 Min.",
          transfers: "Direkt",
          stops: ["07:36 Zürich, Kunsthaus", "07:38 Zürich, Kantonsschule"]
        },
        {
          id: "c2",
          dep: "07:38",
          delay: 0,
          arr: "07:47",
          inMin: 7,
          line: "Tram 9",
          bg: "#11296F",
          fg: "#FFFFFF",
          dir: "Zürich, Hirzenbach",
          platform: "Kante B",
          duration: "9 Min.",
          transfers: "Direkt",
          stops: ["07:41 Zürich, Kunsthaus", "07:44 Zürich, ETH/Universitätsspital"]
        }
      ],
      rueck: [
        {
          id: "c3",
          dep: "16:14",
          delay: 2,
          arr: "16:28",
          inMin: 4,
          line: "S12",
          bg: "#2660D8",
          fg: "#FFFFFF",
          dir: "Brugg AG (ab Stadelhofen)",
          platform: "Gl. 2",
          duration: "14 Min.",
          transfers: "1x Umsteigen",
          stops: ["16:18 Zürich Stadelhofen", "16:22 Zürich HB"]
        },
        {
          id: "c4",
          dep: "16:19",
          delay: 0,
          arr: "16:27",
          inMin: 9,
          line: "Tram 5",
          bg: "#8B5CF6",
          fg: "#FFFFFF",
          dir: "Zürich, Laubegg",
          platform: "Kante A",
          duration: "8 Min.",
          transfers: "Direkt",
          stops: ["16:22 Zürich, Kunsthaus", "16:25 Zürich, Bellevue"]
        }
      ]
    };

    const stationboard = [
      { id: "s1", dep: "07:34", delay: 1, inMin: 3, line: "Tram 8", bg: "#A8B51F", fg: "#111111", dir: "Zürich, Kirche Fluntern", platform: "Kante F", stops: ["07:36 Kunsthaus", "07:38 Kantonsschule", "07:41 Kirche Fluntern"] },
      { id: "s2", dep: "07:38", delay: 0, inMin: 7, line: "Tram 9", bg: "#11296F", fg: "#FFFFFF", dir: "Zürich, Hirzenbach", platform: "Kante B", stops: ["07:41 Kunsthaus", "07:44 ETH/Unispital", "07:49 Seilbahn Rigiblick"] },
      { id: "s3", dep: "07:42", delay: 0, inMin: 11, line: "Bus 31", bg: "#0EA5E9", fg: "#FFFFFF", dir: "Zürich, Hegibachplatz", platform: "Kante C", stops: ["07:45 Kunsthaus", "07:48 Kreuzplatz"] }
    ];

    const gradesData = {
      HS: {
        courses: [
          { code: "MA", name: "Mathematik", grades: [4.5, 5.0, 5.25], hasWhatIf: true },
          { code: "DE", name: "Deutsch", grades: [5.0, 5.0] },
          { code: "EN", name: "Englisch", grades: [5.5, 5.25, 5.5] },
          { code: "MU", name: "Musik", grades: [5.5] },
          { code: "BG", name: "Bildnerisches Gestalten", grades: [5.0] }
        ]
      },
      FS: {
        courses: [
          { code: "MA", name: "Mathematik", grades: [5.0, 5.5], hasWhatIf: true },
          { code: "DE", name: "Deutsch", grades: [4.75, 5.25] },
          { code: "EN", name: "Englisch", grades: [5.5] },
          { code: "MU", name: "Musik", grades: [5.25] },
          { code: "BG", name: "Bildnerisches Gestalten", grades: [5.25] }
        ]
      }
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

    function avg(arr) {
      return arr.reduce((a, b) => a + b, 0) / arr.length;
    }

    function roundHalf(val) {
      return Math.round(val * 2) / 2;
    }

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
        `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${i === pts.length - 1 ? "#16A34A" : "#2660D8"}" />`
      ).join("");
      return `<svg width="100%" viewBox="0 0 ${w} ${h}" style="display:block; margin-top:6px;">
        <polyline fill="none" stroke="#2660D8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
        ${circles}
      </svg>`;
    }

    function renderPhone() {
      const titles = { heute: "Heute", noten: "Noten", stundenplan: "Stundenplan", absenzen: "Absenzen" };
      let bodyHTML = "";

      if (state.tab === "heute") {
        const list = state.returnTrip ? sbbConnections.rueck : sbbConnections.hin;
        const transitRows = state.sbbMode === "verbindungen"
          ? list.map((c) => `
              <button class="ios-row ios-row-btn" data-open-sbb="${c.id}">
                <div>
                  <div style="font-weight:700; font-variant-numeric:tabular-nums;">
                    ${c.dep} ${c.delay > 0 ? `<span style="color:#DC2626; font-size:0.74rem;">+${c.delay}'</span>` : ""}
                    <span style="color:var(--text-muted); font-weight:400;">→ ${c.arr}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:4px;">
                    <span class="ios-pill" style="background:${c.bg}; color:${c.fg};">${c.line}</span>
                    <span style="font-size:0.76rem; font-weight:500;">Richtung ${c.dir}</span>
                  </div>
                  <div style="font-size:0.7rem; color:var(--text-muted); margin-top:2px;">${c.platform} · ${c.duration} · ${c.transfers}</div>
                </div>
                <span class="ios-pill" style="background:rgba(38,96,216,0.13); color:var(--brand-blue);">in ${c.inMin}'</span>
              </button>
            `).join("")
          : stationboard.map((s) => `
              <button class="ios-row ios-row-btn" data-open-sbb="${s.id}">
                <div>
                  <div style="font-weight:700; font-variant-numeric:tabular-nums;">
                    ${s.dep} ${s.delay > 0 ? `<span style="color:#DC2626; font-size:0.74rem;">+${s.delay}'</span>` : ""}
                    <span style="font-size:0.72rem; color:var(--text-muted); font-weight:500;">${s.platform}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:4px;">
                    <span class="ios-pill" style="background:${s.bg}; color:${s.fg};">${s.line}</span>
                    <span style="font-size:0.76rem; font-weight:500;">Richtung ${s.dir}</span>
                  </div>
                </div>
                <span class="ios-pill" style="background:rgba(38,96,216,0.13); color:var(--brand-blue);">in ${s.inMin}'</span>
              </button>
            `).join("");

        bodyHTML = `
          <div class="ios-section-label">Status</div>
          <div class="ios-card">
            <div class="ios-row" style="justify-content:flex-start; gap:10px;">
              <span style="width:4px; height:36px; border-radius:2px; background:#EF4444; flex-shrink:0;"></span>
              <div>
                <div style="font-size:0.7rem; font-weight:700; color:#EF4444;">AUSFALL HEUTE</div>
                <div style="font-weight:700;">PH entfällt</div>
                <div style="font-size:0.74rem; color:var(--text-muted);">10:15 – 11:00 · Physik</div>
              </div>
            </div>
          </div>

          <div class="ios-section-label">Offene Absenzen</div>
          <div class="ios-card">
            <button class="ios-row ios-row-btn" data-jump-absences="1">
              <div>
                <div style="font-weight:700;">1 offene Absenz</div>
                <div style="font-size:0.74rem; color:var(--text-muted);">Deutsch · Di, 08.12. (Abwesend)</div>
              </div>
              <span style="color:var(--text-muted); font-size:0.8rem;">›</span>
            </button>
          </div>

          <div class="ios-section-label">
            <span>SBB Abfahrten</span>
            <button class="ios-mini-btn" data-toggle-trip="1">⇄ ${state.returnTrip ? "Rückweg" : "Hinweg"}</button>
          </div>
          <div class="ios-card">
            <div class="ios-row" style="padding:8px 10px;">
              <div class="ios-segmented" style="width:100%;">
                <button class="${state.sbbMode === "verbindungen" ? "active" : ""}" data-sbb-mode="verbindungen">Verbindung</button>
                <button class="${state.sbbMode === "tafel" ? "active" : ""}" data-sbb-mode="tafel">Abfahrtstafel</button>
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
              <span class="ios-pill" style="background:rgba(249,115,22,0.14); color:#EA580C;">in 2 Tagen</span>
            </div>
            <div class="ios-row">
              <div>
                <div style="font-weight:600;">EN · Essay Analysis</div>
                <div style="font-size:0.72rem; color:var(--text-muted);">Mo, 15.12. · 13:15 · B301</div>
              </div>
              <span class="ios-pill" style="background:rgba(249,115,22,0.14); color:#EA580C;">in 5 Tagen</span>
            </div>
          </div>
        `;
      } else if (state.tab === "noten") {
        const sem = gradesData[state.semester];
        const maBase = sem.courses[0].grades;
        const maWithWhatIf = (maBase.reduce((a, b) => a + b, 0) + state.whatIfGrade * state.whatIfWeight) / (maBase.length + state.whatIfWeight);
        const neededForTarget = ((state.targetGrade * (maBase.length + state.whatIfWeight)) - maBase.reduce((a, b) => a + b, 0)) / state.whatIfWeight;

        let averages = [];
        const rowsHTML = [];
        const mu = sem.courses.find((c) => c.code === "MU");
        const bg = sem.courses.find((c) => c.code === "BG");

        sem.courses.forEach((c) => {
          if (state.combineMuBg && (c.code === "MU" || c.code === "BG")) return;
          const val = c.hasWhatIf ? maWithWhatIf : avg(c.grades);
          averages.push(roundHalf(val));
          rowsHTML.push(`
            <div class="ios-row">
              <div>
                <span style="font-weight:700; color:var(--brand-blue); font-size:0.76rem; margin-right:6px;">${c.code}</span>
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
                <span style="font-weight:700; color:#5842C3; font-size:0.74rem; margin-right:6px;">MU+BG</span>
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
                <div style="font-size:0.7rem; font-weight:700; color:var(--text-muted);">ZEUGNISSCHNITT</div>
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
              <input type="range" min="1.5" max="6.0" step="0.25" value="${state.whatIfGrade}" data-whatif-slider="1" style="width:100%; accent-color:#2660D8;">
              <div style="display:flex; justify-content:space-between; font-size:0.74rem; color:var(--text-muted);">
                <span>Für Zeugnis ${state.targetGrade.toFixed(1)} brauchst du:</span>
                <strong style="color:${neededForTarget > 6 ? "#DC2626" : "#16A34A"};">${neededForTarget > 6 ? "> 6.0" : Math.max(neededForTarget, 1.0).toFixed(2)}</strong>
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
            return `<div class="ios-row" style="background:rgba(249,115,22,0.08); font-size:0.76rem; color:#EA580C; font-weight:600;">
              <span>🍽 ${l.title}</span><span>${l.time}</span>
            </div>`;
          }
          const badge = l.status === "cancelled"
            ? `<span class="ios-pill" style="background:#EF4444; color:#fff;">Gestrichen</span>`
            : l.status === "moved"
              ? `<span class="ios-pill" style="background:#FACC15; color:#111;">Verschoben</span>`
              : l.status === "exam"
                ? `<span class="ios-pill" style="background:rgba(249,115,22,0.16); color:#EA580C;">Prüfung</span>`
                : `<span style="font-size:0.72rem; color:var(--text-muted);">${l.room}</span>`;

          return `<div class="ios-row ${l.status === "cancelled" ? "strike-red" : ""}">
            <div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${l.time}</div>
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
            <span class="ios-pill" style="background:${a.category === "open" ? "rgba(249,115,22,0.15)" : "rgba(22,163,74,0.15)"}; color:${a.category === "open" ? "#EA580C" : "#15803D"};">${a.status}</span>
          </div>
        `).join("");

        bodyHTML = `
          <div class="ios-card">
            <div class="ios-row">
              <div><div style="font-size:0.7rem; color:var(--text-muted);">OFFEN</div><strong style="color:#EA580C; font-size:1.1rem;">1</strong></div>
              <div><div style="font-size:0.7rem; color:var(--text-muted);">ENTSCHULDIGT</div><strong style="color:#16A34A; font-size:1.1rem;">2</strong></div>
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
              <span>Verbindung</span>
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
                    <strong>${it.dep}</strong> ${it.delay > 0 ? `<span style="color:#DC2626; font-weight:700;">+${it.delay}'</span>` : ""} · ${it.platform}
                  </div>
                </div>
              </div>
              <div class="ios-section-label">Zwischenhalte</div>
              <div class="ios-card">
                ${it.stops.map((st) => `<div class="ios-row" style="font-size:0.8rem;"><span>${st}</span></div>`).join("")}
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
              <span style="font-size:0.72rem; color:var(--text-muted);">Live-Demo</span>
            </div>
            <div class="ios-body">${bodyHTML}</div>
            <div class="ios-tabbar">
              <button class="ios-tab ${state.tab === "heute" ? "active" : ""}" data-tab="heute"><span>⌂</span><span>Heute</span></button>
              <button class="ios-tab ${state.tab === "noten" ? "active" : ""}" data-tab="noten"><span>★</span><span>Noten</span></button>
              <button class="ios-tab ${state.tab === "stundenplan" ? "active" : ""}" data-tab="stundenplan"><span>▦</span><span>Plan</span></button>
              <button class="ios-tab ${state.tab === "absenzen" ? "active" : ""}" data-tab="absenzen"><span class="ios-badge">1</span><span>!</span><span>Absenzen</span></button>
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
      phoneMount.querySelectorAll("[data-toggle-trip]").forEach((btn) => {
        btn.addEventListener("click", () => { state.returnTrip = !state.returnTrip; renderPhone(); });
      });
      phoneMount.querySelectorAll("[data-open-sbb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.openSbb;
          const all = [...sbbConnections.hin, ...sbbConnections.rueck, ...stationboard];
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
  }

  // 3. Interactive Widget Configurator
  const widgetPreview = document.getElementById("widget-preview");
  const widgetToggles = document.querySelectorAll("[data-widget-key]");
  if (widgetPreview && widgetToggles.length > 0) {
    function renderWidget() {
      const prefs = {};
      widgetToggles.forEach((el) => { prefs[el.dataset.widgetKey] = el.checked; });

      let badge = "Aktuell";
      let badgeBg = "rgba(38,96,216,0.14)";
      let badgeFg = "#2660D8";
      let title = "Keine Ausfälle heute";
      let sub = prefs.exams ? "Keine Prüfung in den nächsten 7 Tagen" : "Alles ruhig";

      if (prefs.alerts) {
        badge = "Ausfall heute";
        badgeBg = "rgba(239,68,68,0.14)";
        badgeFg = "#DC2626";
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
        badgeBg = "rgba(249,115,22,0.14)";
        badgeFg = "#EA580C";
        title = "MA: Vektorrechnung";
        sub = "Do, 11.12. 09:10 · C204";
      } else if (prefs.nextLesson) {
        badge = "Nächste Lektion";
        badgeBg = "rgba(38,96,216,0.14)";
        badgeFg = "#2660D8";
        title = "DE · Deutsch";
        sub = "13:15 – 14:00 · A112";
      } else if (prefs.absences) {
        badge = "Absenzen";
        badgeBg = "rgba(249,115,22,0.14)";
        badgeFg = "#EA580C";
        title = "1 offene Absenz";
        sub = "Deutsch · Abwesend";
      } else if (prefs.average) {
        badge = "Aktuell";
        title = "Schnitt 5.25";
        sub = "Keine Ausfälle heute";
      }

      const rightBadges = [];
      if (prefs.absences) rightBadges.push(`<span style="color:#EA580C; font-weight:700;">1 offen</span>`);
      if (prefs.average) rightBadges.push(`<span style="color:var(--text-muted); font-weight:700;">Schnitt 5.25</span>`);

      const examsStrip = prefs.exams
        ? `<div style="border-top:1px solid var(--ios-sep); margin-top:10px; padding-top:8px; display:flex; gap:14px; font-size:0.72rem; color:var(--text-secondary);">
             <span><strong style="color:#EA580C;">MA</strong> Vektorrechnung</span>
             <span><strong style="color:#EA580C;">EN</strong> Essay Analysis</span>
           </div>`
        : "";

      widgetPreview.innerHTML = `
        <div class="ios-widget-medium">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; font-size:0.72rem;">
            <span class="ios-pill" style="background:${badgeBg}; color:${badgeFg};">${badge}</span>
            <div style="display:flex; align-items:center; gap:8px;">
              ${rightBadges.join("")}
              <span style="color:var(--text-muted);">↻</span>
            </div>
          </div>
          <div style="font-size:1.08rem; font-weight:750; margin-bottom:2px;">${title}</div>
          <div style="font-size:0.84rem; color:var(--text-secondary);">${sub}</div>
          ${examsStrip}
        </div>
      `;
    }

    widgetToggles.forEach((el) => el.addEventListener("change", renderWidget));
    renderWidget();
  }
})();
