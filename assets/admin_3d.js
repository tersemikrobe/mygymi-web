(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const A = () => window.MyGymiAdmin;

  const PRESETS = {
    apple: { frameColor: "natural", lighting: "studio", scrollIntensity: 1.0, floatStrength: 1.0, floatingCards: true, allowDragOrbit: true, autoIdleSpin: true },
    kino: { frameColor: "black", lighting: "midnight", scrollIntensity: 1.15, floatStrength: 1.1, floatingCards: true, allowDragOrbit: true, autoIdleSpin: true },
    ice: { frameColor: "white", lighting: "ice", scrollIntensity: 1.0, floatStrength: 1.2, floatingCards: true, allowDragOrbit: true, autoIdleSpin: true },
    minimal: { frameColor: "blue", lighting: "studio", scrollIntensity: 0.8, floatStrength: 0.4, floatingCards: false, allowDragOrbit: true, autoIdleSpin: false }
  };

  const SCREEN_OPTIONS = [
    ["01_start.png", "Start & Übersicht"],
    ["02_noten.png", "Noten & Pluspunkte"],
    ["03_stundenplan.png", "Stundenplan & Ausfälle"],
    ["04_oev_pruefungen.png", "Live-ÖV & Prüfungen"],
    ["05_freie_zimmer.png", "Freie Schulzimmer"],
    ["06_absenzen.png", "Absenzen & PDF"]
  ];

  let scene3dData = null;

  function renderChapters() {
    const box = $("s3d-chapters-box");
    if (!box || !scene3dData) return;
    const chapters = Array.isArray(scene3dData.chapters) ? scene3dData.chapters : [];
    box.innerHTML = "";

    chapters.forEach((ch, idx) => {
      const card = document.createElement("div");
      card.className = "admin-subcard";
      card.style.marginBottom = "12px";

      const head = document.createElement("div");
      head.className = "admin-row";
      head.style.justifyContent = "space-between";
      head.style.marginBottom = "8px";
      head.innerHTML = `<strong>Kapitel ${idx + 1}</strong>`;

      const scrSel = document.createElement("select");
      scrSel.className = "admin-select";
      scrSel.style.width = "210px";
      SCREEN_OPTIONS.forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        if ((ch.screen || "01_start.png") === val) opt.selected = true;
        scrSel.appendChild(opt);
      });
      scrSel.addEventListener("change", () => { ch.screen = scrSel.value; });
      head.appendChild(scrSel);

      const kicker = document.createElement("input");
      kicker.className = "admin-input";
      kicker.placeholder = "Kicker (z. B. Noten & Pluspunkte)";
      kicker.value = ch.kicker || "";
      kicker.style.marginBottom = "8px";
      kicker.addEventListener("input", () => { ch.kicker = kicker.value; });

      const title = document.createElement("textarea");
      title.className = "admin-textarea";
      title.rows = 2;
      title.placeholder = "Überschrift (Zeilenumbruch mit Enter)";
      title.value = ch.title || "";
      title.style.marginBottom = "8px";
      title.addEventListener("input", () => { ch.title = title.value; });

      const body = document.createElement("textarea");
      body.className = "admin-textarea";
      body.rows = 2;
      body.placeholder = "Beschreibung";
      body.value = ch.body || "";
      body.addEventListener("input", () => { ch.body = body.value; });

      card.append(head, kicker, title, body);
      box.appendChild(card);
    });
  }

  function syncForm() {
    if (!scene3dData) return;
    $("s3d-enabled").checked = scene3dData.enabled !== false;
    $("s3d-cards").checked = scene3dData.floatingCards !== false;
    $("s3d-orbit").checked = scene3dData.allowDragOrbit !== false;
    $("s3d-spin").checked = scene3dData.autoIdleSpin !== false;
    if ($("s3d-fullpage")) $("s3d-fullpage").checked = scene3dData.fullPage3D !== false;
    $("s3d-frame").value = scene3dData.frameColor || "natural";
    $("s3d-light").value = scene3dData.lighting || "studio";
    $("s3d-mobile").value = scene3dData.mobileMode || "full";
    $("s3d-scroll").value = String(scene3dData.scrollIntensity ?? 1.0);
    $("s3d-float").value = String(scene3dData.floatStrength ?? 1.0);
    renderChapters();
  }

  async function loadScene3D() {
    const res = await A().readRepoJSON("config/scene3d.json", {
      enabled: true,
      frameColor: "natural",
      lighting: "studio",
      scrollIntensity: 1.0,
      floatStrength: 1.0,
      floatingCards: true,
      allowDragOrbit: true,
      autoIdleSpin: true,
      mobileMode: "full",
      chapters: []
    });
    scene3dData = res.data || {};
    syncForm();
  }

  document.querySelectorAll("[data-s3d-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = PRESETS[btn.getAttribute("data-s3d-preset")];
      if (!p || !scene3dData) return;
      Object.assign(scene3dData, p);
      syncForm();
      A().toast("3D-Preset geladen – zum Übernehmen noch speichern.", "info");
    });
  });

  $("btn-save-s3d").addEventListener("click", async () => {
    const btn = $("btn-save-s3d");
    btn.disabled = true;
    A().setStatus($("s3d-status"), "Speichere 3D-Studio…", "");
    try {
      scene3dData.enabled = $("s3d-enabled").checked;
      scene3dData.floatingCards = $("s3d-cards").checked;
      scene3dData.allowDragOrbit = $("s3d-orbit").checked;
      scene3dData.autoIdleSpin = $("s3d-spin").checked;
      if ($("s3d-fullpage")) scene3dData.fullPage3D = $("s3d-fullpage").checked;
      scene3dData.frameColor = $("s3d-frame").value;
      scene3dData.lighting = $("s3d-light").value;
      scene3dData.mobileMode = $("s3d-mobile").value;
      scene3dData.scrollIntensity = Number($("s3d-scroll").value || 1.0);
      scene3dData.floatStrength = Number($("s3d-float").value || 1.0);

      await A().writeRepoJSON("config/scene3d.json", scene3dData, "chore(3d): update 3D studio configuration");
      A().audit(`3D-Studio gespeichert (${scene3dData.frameColor}, ${scene3dData.lighting})`);
      A().setStatus($("s3d-status"), "3D-Studio gespeichert. Website aktualisiert in ~30–45 Sek.", "ok");
    } catch (e) {
      A().setStatus($("s3d-status"), e.message, "err");
    } finally {
      btn.disabled = false;
    }
  });

  $("btn-reload-s3d").addEventListener("click", () => {
    loadScene3D().then(() => A().toast("3D-Einstellungen neu geladen.", "info"));
  });

  document.addEventListener("click", (e) => {
    const tabBtn = e.target.closest("[data-admin-tab='studio3d']");
    if (tabBtn && !scene3dData) {
      loadScene3D();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(() => { if (!scene3dData && A()) loadScene3D().catch(() => {}); }, 800);
    });
  } else {
    setTimeout(() => { if (!scene3dData && A()) loadScene3D().catch(() => {}); }, 800);
  }
})();
