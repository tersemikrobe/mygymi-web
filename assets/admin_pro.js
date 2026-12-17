(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const A = () => window.MyGymiAdmin;
  const NOTES_KEY = "mygymi_admin_notes_vault_v1";
  const AUDIT_KEY = "mygymi_admin_audit_v1";
  const APP_STORE_URL = "https://apps.apple.com/ch/app/mygymi/id6844428673";

  let featuresData = {};
  let socialPlanData = { reels: [], viewsLog: [] };
  let notesData = [];

  // #31 Remote Feature-Flags
  async function loadFlags() {
    const defaults = {
      timetable: true,
      grades: true,
      absences: true,
      freeRooms: true,
      studentIdCard: true,
      homework: true,
      liveTransit: true,
      gradeWhatIf: true,
      absencesPdf: true,
      maintenanceNote: ""
    };
    const res = await A().readRepoJSON("config/features.json", defaults);
    const raw = res.data || {};
    featuresData = { ...defaults, ...raw };
    Object.keys(defaults).forEach((k) => {
      if (k === "maintenanceNote") {
        featuresData[k] = typeof featuresData[k] === "string" ? featuresData[k] : "";
      } else {
        featuresData[k] = featuresData[k] !== false;
      }
    });

    const labels = {
      timetable: "Tab: Stundenplan",
      grades: "Tab: Noten",
      absences: "Tab: Absenzen",
      freeRooms: "Freie Schulzimmer",
      studentIdCard: "Digitaler Legi (QR)",
      homework: "Hausaufgaben-Tracker",
      liveTransit: "Live SBB/ZVV-ÖV",
      gradeWhatIf: "Was-wäre-wenn-Notenrechner",
      absencesPdf: "Absenzen PDF-Export"
    };
    const box = $("flags-grid");
    if (!box) return;
    box.innerHTML = "";
    Object.keys(labels).forEach((k) => {
      const card = document.createElement("label");
      card.className = "admin-stat-card admin-check";
      const inp = document.createElement("input");
      inp.type = "checkbox";
      inp.checked = featuresData[k] !== false;
      inp.addEventListener("change", () => { featuresData[k] = inp.checked; });
      const sp = document.createElement("span");
      sp.textContent = labels[k];
      card.appendChild(inp);
      card.appendChild(sp);
      box.appendChild(card);
    });
    if ($("flags-maintenance-note")) {
      $("flags-maintenance-note").value = featuresData.maintenanceNote || "";
    }
  }

  $("btn-save-flags").addEventListener("click", async () => {
    const btn = $("btn-save-flags");
    btn.disabled = true;
    A().setStatus($("flags-status"), "Speichere Feature-Flags…", "");
    try {
      if ($("flags-maintenance-note")) {
        featuresData.maintenanceNote = $("flags-maintenance-note").value.trim();
      }
      await A().writeRepoJSON("config/features.json", featuresData, "chore: update remote feature flags");
      A().audit("Feature-Flags gespeichert");
      A().setStatus($("flags-status"), "Feature-Flags gespeichert.", "ok");
    } catch (e) {
      A().setStatus($("flags-status"), e.message, "err");
    } finally {
      btn.disabled = false;
    }
  });

  // #40 Live search.ch Stop Tester
  $("btn-test-ov").addEventListener("click", async () => {
    const stop = ($("ov-stop-input").value || "").trim();
    const box = $("ov-results");
    if (!stop) return;
    box.innerHTML = "<div class='admin-item-row'>Lade search.ch…</div>";
    try {
      const r = await fetch(`https://search.ch/timetable/api/stationboard.json?stop=${encodeURIComponent(stop)}&limit=6&show_delays=1`);
      const j = await r.json();
      box.innerHTML = "";
      const list = j.connections || [];
      if (!list.length) { box.innerHTML = "<div class='admin-item-row'>Keine Abfahrten gefunden.</div>"; return; }
      list.forEach((c) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.innerHTML = `<strong></strong><span class="admin-pill"></span>`;
        row.querySelector("strong").textContent = `${c.line || c.type || "ÖV"} → ${c.terminal ? c.terminal.name : ""}`;
        row.querySelector("span").textContent = `${(c.time || "").slice(11, 16)}${c.dep_delay ? " (+" + c.dep_delay + "')" : ""}`;
        box.appendChild(row);
      });
    } catch (_) {
      box.innerHTML = "<div class='admin-item-row'>Abfrage fehlgeschlagen.</div>";
    }
  });

  // #41 Browser Slide Generator
  function renderSlideCanvas() {
    const canvas = $("slide-canvas");
    if (!canvas) return;
    const isVert = $("sl-format").value === "1080x1920";
    const W = 1080, H = isVert ? 1920 : 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#070E1E");
    grad.addColorStop(0.55, "#0D1D3E");
    grad.addColorStop(1, "#071024");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, H * 0.55);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.25)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Badge pill
    const badge = $("sl-badge").value.trim();
    ctx.font = "600 28px -apple-system, BlinkMacSystemFont, sans-serif";
    const bw = ctx.measureText(badge).width + 64;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect((W - bw) / 2, isVert ? 150 : 75, bw, 56, 28);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(badge, W / 2, (isVert ? 150 : 75) + 38);

    // Headline + Subtitle
    ctx.font = "700 70px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText($("sl-title").value.trim(), W / 2, isVert ? 305 : 220, W - 120);
    ctx.font = "500 32px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText($("sl-sub").value.trim(), W / 2, isVert ? 375 : 285, W - 140);

    const shot = $("sl-shot").value;
    if (shot) {
      const img = new Image();
      img.onload = () => {
        const sw = isVert ? 560 : 500;
        const sh = sw * (img.height / img.width);
        const sx = (W - sw) / 2;
        const sy = isVert ? 480 : 350;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sh, 44);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh);
        ctx.restore();
      };
      img.src = `../assets/images/screens/${shot}`;
    }
  }
  ["sl-format", "sl-badge", "sl-shot", "sl-title", "sl-sub"].forEach((id) => {
    $(id).addEventListener("input", renderSlideCanvas);
    $(id).addEventListener("change", renderSlideCanvas);
  });
  $("btn-render-slide").addEventListener("click", renderSlideCanvas);
  $("btn-dl-slide").addEventListener("click", () => {
    const a = document.createElement("a");
    a.download = `mygymi-slide-${$("sl-format").value}.png`;
    a.href = $("slide-canvas").toDataURL("image/png");
    a.click();
    A().audit("Browser-Slide heruntergeladen");
  });

  // #42 Message Templates
  const templates = {
    klasse: `Hey zusammen, MyGymi fürs TAM Intranet ist jetzt kostenlos im App Store (aktuell für iOS/iPhone) – Stundenplan, Notenrechner, Ausfälle & freie Zimmer:\n${APP_STORE_URL}`,
    so: `Hey! Ich habe eine kostenlose iPhone-App fürs TAM Intranet entwickelt (MyGymi – Notenrechner, Stundenplan, Ausfälle, ÖV & freie Zimmer, 100% lokal ohne Werbung). Vielleicht wäre das etwas für eure Story?\n${APP_STORE_URL}`,
    update: `Kurzes Update zu MyGymi: Neue Version ist live! Falls etwas nicht klappt oder ein Wunsch fehlt, meldet euch gern über www.mygymi.ch/support.`
  };
  function syncTpl() { $("tpl-text").value = templates[$("tpl-pick").value] || ""; }
  $("tpl-pick").addEventListener("change", syncTpl);
  syncTpl();
  $("btn-copy-tpl").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("tpl-text").value);
      A().setStatus($("studio-status"), "Vorlage kopiert.", "ok");
    } catch (_) {}
  });

  // #43 & #44 Social Plan + Views Growth Chart
  function renderViewsChart() {
    const canvas = $("views-chart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#070E1E";
    ctx.fillRect(0, 0, W, H);

    const log = socialPlanData.viewsLog || [];
    if (!log.length) return;
    const maxVal = Math.max(100, ...log.map((x) => Math.max(Number(x.tiktok || 0), Number(x.instagram || 0))));
    const pad = 34;

    function drawLine(key, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      log.forEach((pt, idx) => {
        const x = pad + (log.length === 1 ? (W - pad * 2) / 2 : (idx / (log.length - 1)) * (W - pad * 2));
        const y = H - pad - ((Number(pt[key] || 0) / maxVal) * (H - pad * 2));
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      log.forEach((pt, idx) => {
        const x = pad + (log.length === 1 ? (W - pad * 2) / 2 : (idx / (log.length - 1)) * (W - pad * 2));
        const y = H - pad - ((Number(pt[key] || 0) / maxVal) * (H - pad * 2));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    drawLine("tiktok", "#38BDF8");
    drawLine("instagram", "#F472B6");
    ctx.fillStyle = "#B0C0DF";
    ctx.font = "12px monospace";
    ctx.fillText(`Max: ${maxVal} · Blau = TikTok · Pink = Instagram`, pad, 20);
  }

  function renderSocialChecklist() {
    const box = $("social-checklist");
    if (!box) return;
    box.innerHTML = "";
    (socialPlanData.reels || []).forEach((r) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.innerHTML = `<span style="font-size:0.84rem; flex:1; min-width:180px;"></span>
        <label class="admin-check"><input type="checkbox" data-k="ig"><span>IG</span></label>
        <label class="admin-check"><input type="checkbox" data-k="tt"><span>TikTok</span></label>`;
      row.querySelector("span").textContent = r.title;
      const ig = row.querySelector('[data-k="ig"]');
      const tt = row.querySelector('[data-k="tt"]');
      ig.checked = !!r.igDone;
      tt.checked = !!r.ttDone;
      ig.addEventListener("change", () => { r.igDone = ig.checked; });
      tt.addEventListener("change", () => { r.ttDone = tt.checked; });
      box.appendChild(row);
    });
    renderViewsChart();
  }

  async function loadSocialPlan() {
    const res = await A().readRepoJSON("config/social_plan.json", { reels: [], viewsLog: [] });
    socialPlanData = res.data || { reels: [], viewsLog: [] };
    if ($("vw-date")) $("vw-date").value = new Date().toISOString().slice(0, 10);
    renderSocialChecklist();
  }

  $("btn-add-views").addEventListener("click", () => {
    const date = $("vw-date").value || new Date().toISOString().slice(0, 10);
    const tt = parseInt($("vw-tt").value || "0", 10);
    const ig = parseInt($("vw-ig").value || "0", 10);
    socialPlanData.viewsLog = socialPlanData.viewsLog || [];
    socialPlanData.viewsLog.push({ date: date, tiktok: tt, instagram: ig });
    renderViewsChart();
  });

  $("btn-save-social").addEventListener("click", async () => {
    const btn = $("btn-save-social");
    btn.disabled = true;
    A().setStatus($("studio-status"), "Speichere Posting-Plan & Views…", "");
    try {
      await A().writeRepoJSON("config/social_plan.json", socialPlanData, "chore: update social plan and views");
      A().audit("Social-Plan gespeichert");
      A().setStatus($("studio-status"), "Posting-Plan & Views gespeichert.", "ok");
    } catch (e) {
      A().setStatus($("studio-status"), e.message, "err");
    } finally {
      btn.disabled = false;
    }
  });

  // #45 Share Card og:image (1200x630)
  function renderOgCanvas() {
    const canvas = $("og-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = 1200, H = 630;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#070E1E");
    g.addColorStop(1, "#0D1D3E");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 72px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("MyGymi", 80, 230);
    ctx.fillStyle = "#38BDF8";
    ctx.font = "600 32px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("TAM / IN2 Intranet fürs iPhone", 80, 290);
    ctx.fillStyle = "#B0C0DF";
    ctx.font = "500 28px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Notenrechner · Stundenplan · Live-ÖV · Freie Zimmer", 80, 355);
    ctx.fillText("Kostenlos im App Store · www.mygymi.ch", 80, 520);
    const logo = new Image();
    logo.onload = () => ctx.drawImage(logo, 880, 185, 220, 220);
    logo.src = "../assets/images/mygymi-logo.png";
  }
  $("btn-dl-og").addEventListener("click", () => {
    const a = document.createElement("a");
    a.download = "mygymi-og-share.png";
    a.href = $("og-canvas").toDataURL("image/png");
    a.click();
  });
  $("btn-push-og").addEventListener("click", async () => {
    A().setStatus($("studio-status"), "Lade og-share.png hoch…", "");
    try {
      const b64 = $("og-canvas").toDataURL("image/png").split(",")[1];
      await A().writeRepoBase64("assets/images/og-share.png", b64, "chore: update og share image");
      A().audit("og-share.png hochgeladen");
      A().setStatus($("studio-status"), "assets/images/og-share.png hochgeladen.", "ok");
    } catch (e) {
      A().setStatus($("studio-status"), e.message, "err");
    }
  });

  // #46 Shortlink Generator
  $("btn-create-go").addEventListener("click", async () => {
    const slug = ($("go-slug").value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const target = ($("go-target").value || "").trim();
    if (!slug || !target) return A().setStatus($("studio-status"), "Slug und Ziel-URL angeben.", "err");
    A().setStatus($("studio-status"), `Erstelle /go/${slug}/…`, "");
    const html = `<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}"><title>MyGymi Weiterleitung</title><script data-goatcounter="https://mygymi.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script></head><body><p>Weiterleitung zu <a href="${target}">${target}</a>…</p><script>window.location.replace(${JSON.stringify(target)});</script></body></html>\n`;
    try {
      const bytes = new TextEncoder().encode(html);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      await A().writeRepoBase64(`go/${slug}/index.html`, btoa(bin), `feat(go): add shortlink /go/${slug}`);
      A().audit(`Kurzlink /go/${slug} erstellt`);
      A().setStatus($("studio-status"), `Kurzlink https://www.mygymi.ch/go/${slug} erstellt (in 1–2 Min. aktiv).`, "ok");
    } catch (e) {
      A().setStatus($("studio-status"), e.message, "err");
    }
  });

  // #47 4-on-A4 QR Cards
  $("btn-print-cards4").addEventListener("click", () => {
    const qrCanvas = $("qr-canvas");
    if (!qrCanvas) return;
    const dataUrl = qrCanvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) return;
    const card = `<div class="c"><h3>MyGymi (iOS)</h3><img src="${dataUrl}" alt="QR"><p>TAM Stundenplan, Noten &amp; freie Zimmer · Gratis im App Store</p></div>`;
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>4er QR-Kärtchen</title><style>body{font-family:-apple-system,sans-serif;margin:18mm}.g{display:grid;grid-template-columns:1fr 1fr;gap:14mm}.c{border:1px dashed #64748b;border-radius:12px;padding:12mm;text-align:center}img{width:46mm;height:46mm}h3{margin:0 0 6mm}p{font-size:11pt;margin:4mm 0 0;color:#334155}</style></head><body><div class="g">${card}${card}${card}${card}</div><script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  });

  // #48 ASO Checker
  function syncASO() {
    const sub = $("aso-sub").value || "";
    const kw = $("aso-kw").value || "";
    const list = kw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const dups = list.filter((v, i) => list.indexOf(v) !== i);
    $("aso-report").textContent = `Subtitle: ${sub.length}/30 · Keywords: ${kw.length}/100 · Duplikate: ${dups.length ? dups.join(", ") : "keine"}`;
  }
  $("aso-sub").addEventListener("input", syncASO);
  $("aso-kw").addEventListener("input", syncASO);
  syncASO();

  // #51 & #52 Raw JSON Editor + 1-Click Rollback
  async function loadRawAndHistory() {
    const path = $("raw-file-pick").value;
    const res = await A().readRepoJSON(path, {});
    $("raw-json-area").value = JSON.stringify(res.data, null, 2);

    const box = $("rollback-list");
    box.innerHTML = "<div class='admin-item-row'>Lade Datei-Historie…</div>";
    try {
      const r = await A().ghFetch(`https://api.github.com/repos/tersemikrobe/mygymi-web/commits?path=${encodeURIComponent(path)}&per_page=5`);
      const commits = r.ok ? await r.json() : [];
      box.innerHTML = "";
      commits.forEach((c) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        const left = document.createElement("span");
        left.style.fontSize = "0.82rem";
        left.textContent = `${(c.sha || "").slice(0, 7)} · ${c.commit.message.split("\n")[0]}`;
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary btn-sm";
        btn.type = "button";
        btn.textContent = "Wiederherstellen";
        btn.addEventListener("click", async () => {
          const oldRes = await A().ghFetch(`https://api.github.com/repos/tersemikrobe/mygymi-web/contents/${path}?ref=${c.sha}`);
          const oldObj = await oldRes.json();
          const decoded = JSON.parse(A().base64ToUtf8(oldObj.content));
          await A().writeRepoJSON(path, decoded, `revert(${path}): restore ${c.sha.slice(0, 7)}`);
          $("raw-json-area").value = JSON.stringify(decoded, null, 2);
          A().audit(`Rollback ${path} -> ${c.sha.slice(0, 7)}`);
          A().setStatus($("mission-status"), `${path} auf ${c.sha.slice(0, 7)} zurückgesetzt.`, "ok");
        });
        row.appendChild(left);
        row.appendChild(btn);
        box.appendChild(row);
      });
    } catch (_) {
      box.innerHTML = "";
    }
  }
  $("btn-raw-load").addEventListener("click", loadRawAndHistory);
  $("btn-raw-save").addEventListener("click", async () => {
    const btn = $("btn-raw-save");
    const path = $("raw-file-pick").value;
    btn.disabled = true;
    try {
      const parsed = JSON.parse($("raw-json-area").value);
      await A().writeRepoJSON(path, parsed, `chore: edit ${path} via raw JSON editor`);
      A().audit(`Raw JSON gespeichert: ${path}`);
      A().setStatus($("mission-status"), `${path} validiert & gespeichert.`, "ok");
    } catch (e) {
      A().setStatus($("mission-status"), e.message, "err");
    } finally {
      btn.disabled = false;
    }
  });

  // #53 App Store Ranking Checker
  $("btn-check-rank").addEventListener("click", async () => {
    const term = ($("rank-term").value || "").trim();
    if (!term) return;
    $("rank-result").textContent = "Suche im CH App Store…";
    try {
      const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=ch&entity=software&limit=50`);
      const j = await r.json();
      const idx = (j.results || []).findIndex((x) => String(x.trackId) === "6844428673");
      $("rank-result").textContent = idx >= 0
        ? `MyGymi steht bei «${term}» auf Platz #${idx + 1} (von ${(j.results || []).length} Treffern).`
        : `MyGymi ist für «${term}» aktuell nicht unter den Top 50.`;
    } catch (_) {
      $("rank-result").textContent = "App Store Suche fehlgeschlagen.";
    }
  });

  // #54 Competitor Monitor
  $("btn-check-comp").addEventListener("click", async () => {
    const box = $("comp-list");
    box.innerHTML = "<div class='admin-item-row'>Lade CH-Schul-Apps…</div>";
    try {
      const r = await fetch("https://itunes.apple.com/search?term=TAM+Intranet&country=ch&entity=software&limit=5");
      const j = await r.json();
      box.innerHTML = "";
      (j.results || []).forEach((app) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.innerHTML = `<strong></strong><span class="admin-pill"></span>`;
        row.querySelector("strong").textContent = app.trackName || "";
        row.querySelector("span").textContent = `v${app.version} · ${(app.currentVersionReleaseDate || "").slice(0, 10)}`;
        box.appendChild(row);
      });
    } catch (_) {
      box.innerHTML = "<div class='admin-item-row'>Konnte Daten nicht laden.</div>";
    }
  });

  // #55 Multi-Repo Commits
  $("btn-load-multirepo").addEventListener("click", async () => {
    const box = $("multirepo-list");
    box.innerHTML = "<div class='admin-item-row'>Lade Commits…</div>";
    const repos = ["tersemikrobe/mygymi-web", "tersemikrobe/ksh-noten-mac"];
    box.innerHTML = "";
    for (const repo of repos) {
      try {
        const r = await A().ghFetch(`https://api.github.com/repos/${repo}/commits?per_page=3`);
        if (!r.ok) throw new Error();
        const list = await r.json();
        list.forEach((c) => {
          const row = document.createElement("div");
          row.className = "admin-item-row";
          row.textContent = `[${repo.split("/")[1]}] ${c.commit.message.split("\n")[0]}`;
          row.style.fontSize = "0.82rem";
          box.appendChild(row);
        });
      } catch (_) {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.textContent = `[${repo.split("/")[1]}] Nicht lesbar (Token gilt nur für mygymi-web).`;
        row.style.fontSize = "0.82rem";
        box.appendChild(row);
      }
    }
  });

  // #56 Encrypted Notes
  async function loadNotes() {
    const box = $("notes-list");
    if (!box) return;
    try {
      const vault = JSON.parse(localStorage.getItem(NOTES_KEY) || "null");
      if (vault && A().getPassword()) {
        notesData = JSON.parse(await A().decryptWithPassword(vault, A().getPassword()));
      } else {
        notesData = [];
      }
    } catch (_) { notesData = []; }
    renderNotes();
  }
  async function saveNotes() {
    if (!A().getPassword()) return;
    const vault = await A().encryptWithPassword(JSON.stringify(notesData), A().getPassword());
    localStorage.setItem(NOTES_KEY, JSON.stringify(vault));
  }
  function renderNotes() {
    const box = $("notes-list");
    box.innerHTML = "";
    notesData.forEach((n, idx) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      const lbl = document.createElement("label");
      lbl.className = "admin-check";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!n.done;
      cb.addEventListener("change", async () => { n.done = cb.checked; await saveNotes(); renderNotes(); });
      const sp = document.createElement("span");
      sp.textContent = n.text;
      if (n.done) sp.style.textDecoration = "line-through";
      lbl.appendChild(cb);
      lbl.appendChild(sp);
      const del = document.createElement("button");
      del.className = "btn btn-secondary btn-sm";
      del.type = "button";
      del.textContent = "×";
      del.addEventListener("click", async () => { notesData.splice(idx, 1); await saveNotes(); renderNotes(); });
      row.appendChild(lbl);
      row.appendChild(del);
      box.appendChild(row);
    });
  }
  $("btn-add-note").addEventListener("click", async () => {
    const txt = ($("note-input").value || "").trim();
    if (!txt) return;
    notesData.unshift({ text: txt, done: false });
    $("note-input").value = "";
    await saveNotes();
    renderNotes();
  });

  // #58 Audit Log
  function renderAudit() {
    const box = $("audit-list");
    if (!box) return;
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]"); } catch (_) {}
    box.innerHTML = "";
    arr.slice(0, 25).forEach((e) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.style.fontSize = "0.8rem";
      row.textContent = `${e.time} · ${e.action}`;
      box.appendChild(row);
    });
  }
  $("btn-clear-audit").addEventListener("click", () => {
    localStorage.removeItem(AUDIT_KEY);
    renderAudit();
  });

  // #59 Live Mobile & Desktop Preview
  $("btn-refresh-frames").addEventListener("click", () => {
    $("prev-mobile").src = "/?t=" + Date.now();
    $("prev-desktop").src = "/?t=" + Date.now();
  });

  // #60 1-Click Diagnostic Report
  $("btn-diag-report").addEventListener("click", async () => {
    const report = [
      `MyGymi Diagnose (${new Date().toLocaleString("de-CH")})`,
      `App Store: ${($("appstore-monitor") && $("appstore-monitor").textContent) || "?"}`,
      `Pages Deploy: ${($("deploy-status") && $("deploy-status").textContent) || "?"}`,
      `Token: ${($("token-info") && $("token-info").textContent) || "Tab Sicherheit öffnen"}`,
      `Reels erledigt: ${(socialPlanData.reels || []).filter((r) => r.igDone || r.ttDone).length}/${(socialPlanData.reels || []).length}`
    ].join("\n");
    $("diag-output").value = report;
    try { await navigator.clipboard.writeText(report); } catch (_) {}
    A().setStatus($("mission-status"), "Diagnose-Report kopiert.", "ok");
  });

  // #57 Command Palette (Cmd+K / Ctrl+K)
  const commands = [
    { label: "Tab: Übersicht", hint: "Status & Analysen", run: () => A().switchTab("overview") },
    { label: "Tab: Broadcasts", hint: "Banner & Verlauf", run: () => A().switchTab("broadcasts") },
    { label: "Tab: Website-Inhalte", hint: "Startseite, FAQ, Schulen", run: () => A().switchTab("content") },
    { label: "Tab: App-Flags & ÖV", hint: "Feature-Flags & search.ch", run: () => A().switchTab("flags") },
    { label: "Tab: Studio & Growth", hint: "Slides, Views, Kurzlinks", run: () => A().switchTab("studio") },
    { label: "Tab: Tickets", hint: "GitHub Issues", run: () => A().switchTab("tickets") },
    { label: "Tab: Marketing & QR", hint: "QR-Code & Poster", run: () => A().switchTab("marketing") },
    { label: "Tab: Dev & Mission Control", hint: "JSON, Rollback, Ranking", run: () => A().switchTab("mission") },
    { label: "Tab: Sicherheit & Backup", hint: "Passwort & Backup", run: () => A().switchTab("security") },
    { label: "Aktion: 1-Klick Wartungsmodus", hint: "Kill-Switch", run: () => $("btn-killswitch").click() },
    { label: "Aktion: Admin sperren", hint: "Lock", run: () => A().lockNow() }
  ];

  function openCmdk() {
    const modal = $("cmdk-modal");
    if (!modal || $("admin-panel").hidden) return;
    modal.hidden = false;
    $("cmdk-input").value = "";
    renderCmdk("");
    $("cmdk-input").focus();
  }
  function renderCmdk(q) {
    const list = $("cmdk-list");
    list.innerHTML = "";
    const term = q.trim().toLowerCase();
    commands.filter((c) => !term || c.label.toLowerCase().includes(term) || c.hint.toLowerCase().includes(term)).forEach((c) => {
      const btn = document.createElement("button");
      btn.className = "cmdk-item";
      btn.type = "button";
      btn.innerHTML = `<span></span><span style="font-size:0.78rem; color:var(--text-muted);"></span>`;
      btn.querySelector("span:first-child").textContent = c.label;
      btn.querySelector("span:last-child").textContent = c.hint;
      btn.addEventListener("click", () => { $("cmdk-modal").hidden = true; c.run(); });
      list.appendChild(btn);
    });
  }
  $("btn-cmdk").addEventListener("click", openCmdk);
  $("cmdk-input").addEventListener("input", (e) => renderCmdk(e.target.value));
  $("cmdk-modal").addEventListener("click", (e) => { if (e.target === $("cmdk-modal")) $("cmdk-modal").hidden = true; });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCmdk();
    } else if (e.key === "Escape" && !$("cmdk-modal").hidden) {
      $("cmdk-modal").hidden = true;
    }
  });

  window.MyGymiAdminPro = {
    onUnlock: () => {
      loadFlags();
      loadSocialPlan();
      loadNotes();
      renderAudit();
      renderOgCanvas();
      renderSlideCanvas();
    },
    onTab: (tab) => {
      if (tab === "studio") { renderSlideCanvas(); renderOgCanvas(); renderViewsChart(); }
      if (tab === "mission") { renderAudit(); }
    }
  };
})();
