(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const A = () => window.MyGymiAdmin;

  // #62 Swiss Gymi Grades & Pluspunkte
  $("btn-calc-grades").addEventListener("click", () => {
    const nums = ($("u-grades").value || "").split(",").map((s) => parseFloat(s.trim())).filter((n) => Number.isFinite(n) && n >= 1 && n <= 6);
    if (!nums.length) { A().toast("Keine gültigen Noten (1–6) gefunden.", "err"); return; }
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    const plus = nums.reduce((acc, n) => {
      const r = Math.round(n * 2) / 2;
      return acc + (r >= 4.0 ? (r - 4.0) : (r - 4.0) * 2);
    }, 0);
    $("u-grades-out").textContent = `Schnitt: ${avg.toFixed(2)} (${nums.length} Noten) · Pluspunkte-Bilanz: ${plus >= 0 ? "+" : ""}${plus.toFixed(1)}`;
    A().toast("Notenschnitt & Pluspunkte berechnet.", "ok");
  });

  // #63 What-If Exam Calculator
  $("btn-calc-whatif").addEventListener("click", () => {
    const cur = parseFloat($("u-w-cur").value), n = parseFloat($("u-w-n").value), target = parseFloat($("u-w-target").value), w = parseFloat($("u-w-weight").value);
    if (![cur, n, target, w].every(Number.isFinite) || w <= 0) { A().toast("Ungültige Zahlen.", "err"); return; }
    const needed = (target * (n + w) - cur * n) / w;
    $("u-whatif-out").textContent = needed > 6 ? `Nicht direkt erreichbar (bräuchte ${needed.toFixed(2)}).` : `Benötigte Note: ${Math.max(1, needed).toFixed(2)}`;
    A().toast("Wunschnote berechnet.", "ok");
  });

  // #64 School Bell Countdown
  function updateBell() {
    const el = $("u-bell-status");
    if (!el) return;
    const slots = [
      ["Lektion 1", "07:55", "08:40"], ["Lektion 2", "08:50", "09:35"], ["Grosse Pause", "09:35", "09:55"],
      ["Lektion 3", "09:55", "10:40"], ["Lektion 4", "10:50", "11:35"], ["Lektion 5", "11:45", "12:30"],
      ["Mittag", "12:30", "13:15"], ["Lektion 6", "13:15", "14:00"], ["Lektion 7", "14:10", "14:55"],
      ["Lektion 8", "15:05", "15:50"], ["Lektion 9", "16:00", "16:45"]
    ];
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
    const active = slots.find((s) => mins >= toMin(s[1]) && mins < toMin(s[2]));
    if (active) {
      el.textContent = `${active[0]} läuft – noch ${toMin(active[2]) - mins} Min.`;
    } else {
      const next = slots.find((s) => toMin(s[1]) > mins);
      el.textContent = next ? `Pause – ${next[0]} in ${toMin(next[1]) - mins} Min.` : "Schulschluss für heute.";
    }
  }
  setInterval(updateBell, 15000);
  updateBell();

  // #65 Excuse PDF Preview
  $("btn-print-excuse").addEventListener("click", () => {
    const name = $("u-exc-name").value.trim() || "Vorname Nachname · Klasse";
    const info = $("u-exc-date").value.trim() || "Datum · Grund";
    const win = window.open("", "_blank");
    if (!win) { A().toast("Pop-up vom Browser blockiert.", "err"); return; }
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Entschuldigung</title><style>body{font-family:Georgia,serif;padding:28mm;line-height:1.6;color:#111}h2{margin-bottom:20px}.sig{margin-top:40px;border-top:1px solid #333;width:240px;padding-top:6px}</style></head><body><h2>Absenzen-Entschuldigung</h2><p><strong>Schüler/in:</strong> ${name}</p><p><strong>Absenz / Grund:</strong> ${info}</p><p>Hiermit entschuldige ich die oben genannte Absenz vom Unterricht.</p><div class="sig">Unterschrift</div><script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
    A().toast("Entschuldigungs-PDF geöffnet.", "ok");
  });

  // #66 Smart Stack Widget Preview
  const widgetCards = [
    "Übersicht · Nächste Lektion: MA (C204) · 1 offene Absenz",
    "Stunde & Pause · Noch 18 Min. bis Grosse Pause",
    "Noten & Schnitt · Gesamtschnitt 5.25 (+3.5 Pluspunkte)",
    "Prüfungen · MA Vektorrechnung (in 2 Tagen)",
    "Ausfälle & Absenzen · PH heute 10:40 entfällt"
  ];
  function syncWidget() {
    $("u-widget-preview").textContent = widgetCards[Number($("u-widget-card").value || 0)] || "";
  }
  $("u-widget-card").addEventListener("change", () => { syncWidget(); A().toast("Widget-Karte gewechselt.", "info"); });
  syncWidget();

  // #67 SHA-256 Hash Generator
  $("btn-sha256").addEventListener("click", async () => {
    const raw = $("u-sha-in").value;
    if (!raw) { A().toast("Bitte benutzer:passwort eingeben.", "err"); return; }
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    $("u-sha-out").textContent = hex;
    try { await navigator.clipboard.writeText(hex); } catch (_) {}
    A().toast("SHA-256 Hash berechnet & kopiert.", "ok");
  });

  // #68 JSON Diff
  $("btn-run-diff").addEventListener("click", async () => {
    const path = $("u-diff-file").value;
    const live = await A().readRepoJSON(path, {});
    const leftLines = JSON.stringify(live.data, null, 2).split("\n");
    let rightLines = [];
    try {
      rightLines = JSON.stringify(JSON.parse($("u-diff-right").value || "{}"), null, 2).split("\n");
    } catch (e) {
      A().toast("Vergleichs-JSON ist ungültig.", "err");
      return;
    }
    const max = Math.max(leftLines.length, rightLines.length);
    const diffs = [];
    for (let i = 0; i < max; i++) {
      if (leftLines[i] !== rightLines[i]) diffs.push(`Z.${i + 1}: - ${leftLines[i] || ""} | + ${rightLines[i] || ""}`);
    }
    $("u-diff-out").textContent = diffs.length ? diffs.join("\n") : "Keine Unterschiede.";
    A().toast(diffs.length ? `${diffs.length} Unterschied(e) gefunden.` : "JSONs sind identisch.", "info");
  });

  // #69 Release Notes & #70 Checklist
  $("u-rel-notes").addEventListener("input", () => {
    $("u-rel-count").textContent = `${$("u-rel-notes").value.length} / 4000`;
  });
  const relItems = ["Build-Nummer erhöht", "Xcode Archive fehlerfrei", "Screenshots geprüft (ohne Privatadresse)", "What's New Text ausgefüllt", "Admin-Demo geprüft"];
  const CL_KEY = "mygymi_rel_checklist_v1";
  function renderChecklist() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CL_KEY) || "{}"); } catch (_) {}
    const box = $("u-checklist");
    box.innerHTML = "";
    relItems.forEach((txt, idx) => {
      const lbl = document.createElement("label");
      lbl.className = "admin-item-row admin-check";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!saved[idx];
      cb.addEventListener("change", () => {
        saved[idx] = cb.checked;
        localStorage.setItem(CL_KEY, JSON.stringify(saved));
        A().toast("Checkliste aktualisiert.", "ok");
      });
      const sp = document.createElement("span");
      sp.textContent = txt;
      lbl.appendChild(cb);
      lbl.appendChild(sp);
      box.appendChild(lbl);
    });
  }
  renderChecklist();

  // #71 Live SBB/ZVV Route Finder
  $("btn-find-route").addEventListener("click", async () => {
    const from = $("u-ov-from").value.trim(), to = $("u-ov-to").value.trim();
    const box = $("u-route-out");
    box.innerHTML = "<div class='admin-item-row'>Suche…</div>";
    try {
      const r = await fetch(`https://search.ch/timetable/api/route.json?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&num=4`);
      const j = await r.json();
      box.innerHTML = "";
      (j.connections || []).forEach((c) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.textContent = `${(c.departure || "").slice(11, 16)} → ${(c.arrival || "").slice(11, 16)} (${Math.round((c.duration || 0) / 60)} Min.)`;
        box.appendChild(row);
      });
      A().toast("ÖV-Verbindungen geladen.", "ok");
    } catch (_) {
      box.innerHTML = "";
      A().toast("search.ch Abfrage fehlgeschlagen.", "err");
    }
  });

  // #72 Live Accent Color Tester
  $("btn-apply-color").addEventListener("click", () => {
    document.documentElement.style.setProperty("--accent", $("u-color-accent").value);
    A().toast("Akzentfarbe live getestet.", "ok");
  });
  $("btn-reset-color").addEventListener("click", () => {
    document.documentElement.style.removeProperty("--accent");
    A().toast("Akzentfarbe zurückgesetzt.", "info");
  });

  // #73 & #74 URL / Base64 Codec
  $("btn-url-dec").addEventListener("click", () => {
    try { $("u-codec-out").textContent = decodeURIComponent($("u-codec-in").value); A().toast("URL dekodiert.", "ok"); } catch (_) { A().toast("Ungültige URL.", "err"); }
  });
  $("btn-b64-enc").addEventListener("click", () => {
    const bytes = new TextEncoder().encode($("u-codec-in").value);
    let bin = ""; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    $("u-codec-out").textContent = btoa(bin);
    A().toast("Base64 kodiert.", "ok");
  });
  $("btn-b64-dec").addEventListener("click", () => {
    try {
      const bin = atob($("u-codec-in").value.trim());
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      $("u-codec-out").textContent = new TextDecoder().decode(arr);
      A().toast("Base64 dekodiert.", "ok");
    } catch (_) { A().toast("Ungültiges Base64.", "err"); }
  });

  // #75 Kanti & Subject Dictionary
  const dict = [
    ["BG", "Bildnerisches Gestalten"], ["B", "Biologie"], ["C", "Chemie"], ["D", "Deutsch"], ["E", "Englisch"],
    ["F", "Französisch"], ["GG", "Geografie"], ["GuSt", "Geschichte und Staatskunde"], ["M", "Mathematik"],
    ["MU", "Musik"], ["P", "Physik"], ["WR", "Wirtschaft und Recht"], ["PAM", "Physik & Angewandte Mathematik"],
    ["KSH", "Kantonsschule Hottingen"], ["KZO", "Kantonsschule Zürcher Oberland"], ["RG", "Realgymnasium Rämibühl"],
    ["MNG", "Mathematisch-Naturwissenschaftliches Gymnasium"]
  ];
  function renderDict(q) {
    const box = $("u-dict-out");
    box.innerHTML = "";
    const term = (q || "").trim().toLowerCase();
    dict.filter((d) => !term || d[0].toLowerCase().includes(term) || d[1].toLowerCase().includes(term)).forEach((d) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.innerHTML = `<strong></strong><span></span>`;
      row.querySelector("strong").textContent = d[0];
      row.querySelector("span").textContent = d[1];
      box.appendChild(row);
    });
  }
  $("u-dict-q").addEventListener("input", (e) => renderDict(e.target.value));
  renderDict("");

  // #76 Rate Limit & #79 DNS Check
  $("btn-sys-checks").addEventListener("click", async () => {
    try {
      const [rl, dns] = await Promise.all([
        A().ghFetch("https://api.github.com/rate_limit").then((r) => r.json()),
        fetch("https://cloudflare-dns.com/dns-query?name=www.mygymi.ch&type=CNAME", { headers: { Accept: "application/dns-json" } }).then((r) => r.json())
      ]);
      const core = rl && rl.resources && rl.resources.core;
      $("u-rate-out").textContent = core ? `GitHub API: ${core.remaining} / ${core.limit} Anfragen übrig` : "Rate-Limit unbekannt";
      const ans = (dns && dns.Answer && dns.Answer[0] && dns.Answer[0].data) || "Kein CNAME gefunden";
      $("u-dns-out").textContent = `DNS www.mygymi.ch → ${ans}`;
      A().toast("Rate-Limit & DNS geprüft.", "ok");
    } catch (_) {
      A().toast("System-Check fehlgeschlagen.", "err");
    }
  });

  // #77 Repo File Explorer
  $("btn-load-tree").addEventListener("click", async () => {
    const box = $("u-tree-list");
    box.innerHTML = "<div class='admin-item-row'>Lade Baum…</div>";
    try {
      const c = await A().ghFetch("https://api.github.com/repos/tersemikrobe/mygymi-web/commits/main").then((r) => r.json());
      const t = await A().ghFetch(`https://api.github.com/repos/tersemikrobe/mygymi-web/git/trees/${c.commit.tree.sha}?recursive=1`).then((r) => r.json());
      const q = ($("u-tree-q").value || "").trim().toLowerCase();
      box.innerHTML = "";
      (t.tree || []).filter((i) => i.type === "blob" && (!q || i.path.toLowerCase().includes(q))).slice(0, 40).forEach((i) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.textContent = `${i.path} (${Math.round((i.size || 0) / 1024)} KB)`;
        box.appendChild(row);
      });
      A().toast("Repo-Dateien geladen.", "ok");
    } catch (_) {
      box.innerHTML = "";
      A().toast("Datei-Explorer fehlgeschlagen.", "err");
    }
  });

  // #78 Scheduled Broadcast Drafts
  async function loadDrafts() {
    const box = $("u-drafts-list");
    if (!box) return;
    const res = await A().readRepoJSON("config/scheduled_broadcasts.json", []);
    const list = Array.isArray(res.data) ? res.data : [];
    box.innerHTML = "";
    list.forEach((d) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      const txt = document.createElement("div");
      txt.innerHTML = "<strong></strong><div style='font-size:0.8rem; color:var(--text-secondary);'></div>";
      txt.querySelector("strong").textContent = d.title || "";
      txt.querySelector("div").textContent = d.body || "";
      const btn = document.createElement("button");
      btn.className = "btn btn-primary btn-sm";
      btn.type = "button";
      btn.textContent = "Jetzt live schalten";
      btn.addEventListener("click", async () => {
        const msg = Object.assign({}, d, { id: "msg-" + Math.floor(Date.now() / 1000), active: true, updatedAt: new Date().toISOString() });
        await A().writeRepoJSON("config/broadcast.json", msg, `chore: activate scheduled broadcast (${msg.id})`);
        A().audit(`Entwurf aktiviert: ${d.title}`);
        A().toast(`Banner «${d.title}» live geschaltet.`, "ok");
      });
      row.appendChild(txt);
      row.appendChild(btn);
      box.appendChild(row);
    });
  }

  // #80 Conversion & #81 30-Day Growth Forecast
  $("btn-calc-growth").addEventListener("click", () => {
    const v = Math.max(1, Number($("u-conv-views").value || 1)), c = Number($("u-conv-clicks").value || 0), i = Number($("u-conv-inst").value || 0);
    const ctr = ((c / v) * 100).toFixed(1), cr = c > 0 ? ((i / c) * 100).toFixed(1) : "0.0";
    $("u-growth-out").textContent = `CTR: ${ctr}% · Install-Rate: ${cr}% · 30-Tage-Prognose bei 1 Video/Tag: ~${i * 30} Installs`;
    A().toast("Prognose berechnet.", "ok");
  });

  // #82 Hashtags & #83 Social Hooks
  const hooks = [
    "POV: Du gehst an eine Zürcher Kanti und nutzt noch Safari fürs Intranet.",
    "07:15 – Physik fällt aus. Und du weisst es vor deiner ganzen Klasse.",
    "Welche Note brauchst du in der nächsten Prüfung für eine 5.0?",
    "Freistunde und kein Zimmer frei? So findest du in 2 Sekunden einen Raum.",
    "Warum immer mehr Kanti-Schüler vom TAM-Browser auf diese iOS-App wechseln."
  ];
  $("btn-gen-tags").addEventListener("click", async () => {
    const tags = "#mygymi #gymi #kanti #kantonsschule #zürich #schweiz #ksh #kzo #tamintranet #iosapp #schulalltag";
    $("u-social-out").value = tags;
    try { await navigator.clipboard.writeText(tags); } catch (_) {}
    A().toast("Hashtags gemixt & kopiert.", "ok");
  });
  $("btn-gen-hook").addEventListener("click", async () => {
    const pick = hooks[Math.floor(Math.random() * hooks.length)];
    $("u-social-out").value = pick;
    try { await navigator.clipboard.writeText(pick); } catch (_) {}
    A().toast("Neuer Hook generiert & kopiert.", "ok");
  });

  // #84 Quick Issue Creator
  $("btn-create-issue").addEventListener("click", async () => {
    const title = $("u-new-iss-t").value.trim(), body = $("u-new-iss-b").value.trim();
    if (!title) { A().toast("Bitte Titel eingeben.", "err"); return; }
    try {
      const r = await A().ghFetch("https://api.github.com/repos/tersemikrobe/mygymi-web/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, body: body })
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      $("u-new-iss-t").value = ""; $("u-new-iss-b").value = "";
      A().audit(`Ticket erstellt: ${title}`);
      A().toast("GitHub-Ticket erstellt.", "ok");
    } catch (e) {
      A().toast(e.message, "err");
    }
  });

  // #85 Config Reset & #89 Backup Import
  $("btn-reset-cfg").addEventListener("click", async () => {
    const path = $("u-reset-pick").value;
    const defaults = {
      "config/broadcast.json": { id: "reset-" + Date.now(), active: false, title: "", body: "", style: "info", actionTitle: "", actionURL: "", updatedAt: new Date().toISOString() },
      "config/features.json": { freeRooms: true, studentIdCard: true, homework: true, liveTransit: true, gradeWhatIf: true, absencesPdf: true }
    };
    await A().writeRepoJSON(path, defaults[path] || {}, `chore: reset ${path}`);
    A().audit(`Reset: ${path}`);
    A().toast(`${path} zurückgesetzt.`, "ok");
  });

  $("u-import-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !parsed.files) throw new Error("Ungültiges Backup-Format.");
      const keys = Object.keys(parsed.files);
      for (const k of keys) {
        if (parsed.files[k] !== null) await A().writeRepoJSON(k, parsed.files[k], `chore: restore ${k} from backup`);
      }
      A().audit("Backup wiederhergestellt");
      A().toast(`Backup (${keys.length} Dateien) wiederhergestellt.`, "ok");
    } catch (err) {
      A().toast(err.message, "err");
    }
  });

  // #86 LocalStorage Inspector
  function renderLS() {
    const box = $("u-ls-list");
    box.innerHTML = "";
    Object.keys(localStorage).forEach((k) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.innerHTML = `<span style="font-size:0.78rem; font-family:var(--font-mono);"></span><button class="btn btn-secondary btn-sm" type="button">×</button>`;
      row.querySelector("span").textContent = `${k} (${(localStorage.getItem(k) || "").length} B)`;
      row.querySelector("button").addEventListener("click", () => {
        localStorage.removeItem(k);
        renderLS();
        A().toast(`Key «${k}» gelöscht.`, "warn");
      });
      box.appendChild(row);
    });
  }
  $("btn-load-ls").addEventListener("click", () => { renderLS(); A().toast("Browser-Speicher geladen.", "info"); });

  // #87 Density Toggle, #88 Shortcuts Modal, #90 Auto-Lock
  $("btn-density").addEventListener("click", () => {
    const compact = $("admin-panel").classList.toggle("admin-compact");
    $("btn-density").textContent = compact ? "Komfort" : "Kompakt";
    A().toast(compact ? "Kompakt-Ansicht aktiv." : "Komfort-Ansicht aktiv.", "info");
  });
  $("btn-shortcuts").addEventListener("click", () => { $("shortcuts-modal").hidden = false; });
  $("btn-close-shortcuts").addEventListener("click", () => { $("shortcuts-modal").hidden = true; });
  $("shortcuts-modal").addEventListener("click", (e) => { if (e.target === $("shortcuts-modal")) $("shortcuts-modal").hidden = true; });

  $("btn-extend-lock").addEventListener("click", () => A().extendAutoLock(900));
  document.querySelectorAll("[data-autolock-min]").forEach((b) => b.addEventListener("click", () => A().setAutoLockMinutes(b.getAttribute("data-autolock-min"))));

  const tabOrder = ["overview", "broadcasts", "content", "flags", "studio", "tickets", "marketing", "tools", "system"];
  document.addEventListener("keydown", (e) => {
    if ($("admin-panel").hidden) return;
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "?") { $("shortcuts-modal").hidden = false; }
    else if (e.key === "Escape" && !$("shortcuts-modal").hidden) { $("shortcuts-modal").hidden = true; }
    else if (e.key >= "1" && e.key <= "9") { A().switchTab(tabOrder[Number(e.key) - 1]); }
  });

  window.MyGymiAdminUltra = {
    onUnlock: () => { loadDrafts(); },
    onTab: (t) => { if (t === "system") { loadDrafts(); renderLS(); } }
  };
})();
