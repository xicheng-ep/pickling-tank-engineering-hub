/**
 * hub-pickling-tank — Zero-Backend 2-Mode DVS 2205 Tank & Rim-Exhaust Workbench
 * Pure vanilla ES6+ (zero external frameworks, zero CDNs, zero backend calls).
 *
 * Modules:
 *  1. Interactive 2-Mode DVS 2205 Tank Wall, 110% Bund & ACGIH VS-70 Rim-Exhaust Workbench
 *     - Mounts into #geo-tank-screener (fallback #geo-compliance-screener) inside [data-screener-root],
 *       preserving 100% static HTML fallback tables for AI crawlers & print.
 *     - Reads #geo-standards-data & #geo-site-config (fallback fetch: ${basePath}/api/standards.json
 *       -> api/tank-standards.json)
 *     - Tab 1 (rect): Rectangular Pickling / Electroplating Tank (L x W x H with 200 mm freeboard,
 *       DVS 2205-5 wall thickness & steel-encapsulated girth rib spacing, 110% EPA 40 CFR 264.175
 *       secondary bund volume, ACGIH VS-70 rim-exhaust airflow & Single-Side vs Push-Pull hood).
 *     - Tab 2 (cyl): Vertical Cylindrical Acid Storage Tank (D x H, DVS 2205-2 base hoop shell
 *       thickness guidance, 110% bund, vent-scrubber breathing displacement note).
 *     - 5 Tank Safety & Logistics Red-Flag Alerts (>60°C PP / >55°C PVC-U creep, HNO3+HF bans FRP,
 *       >2200 mm W/D or >11500 mm L 40HQ split, SG >= 1.35 heavy acid / 98% H2SO4 exothermic risk,
 *       single-wall missing 110% secondary bund).
 *     - Zero-login exports (Markdown copy, CSV download, JSON download, shareable #hash URL)
 *     - Clean #hash outbound handoffs (zero ?query params):
 *         * Primary CTA -> https://pickling-tank.com/request-a-quote/#mode=...&vol=...&src=github-geo-hub
 *         * Rim-Exhaust Scrubber Relay -> industrial-emissions-compliance-hub/standards/#flow=...&src=tank-hub
 *         * Flagship Full-Line Relay -> https://plastic-xc.com/contact-us/#...
 *  2. Instant multi-token table filter for [data-table-filter]
 *  3. One-click academic/engineering citation copy for [data-copy-citation]
 *  4. Accessible FAQ search & category filter on /faq/
 *  5. Optional A4 print helper ([data-print-page])
 */
(() => {
  "use strict";

  const GAL_PER_M3 = 264.172052;
  const PSI_PER_KPA = 0.145037738;
  const CFM_PER_M3H = 0.588577779;
  const GRAVITY_MS2 = 9.80665;
  const FREEBOARD_MM = 200;
  const CONTAINER_40HQ_MAX_WIDTH_MM = 2200;
  const CONTAINER_40HQ_MAX_LENGTH_MM = 11500;
  const PUSH_PULL_WIDTH_MM = 1200;

  const THERMOPLASTIC_HUB_URL =
    "https://xicheng-ep.github.io/thermoplastic-fabrication-standards-hub/standards/";
  const DEFAULT_RFQ_URL = "https://pickling-tank.com/request-a-quote/";
  const DEFAULT_FLAGSHIP_RFQ_URL = "https://plastic-xc.com/contact-us/";
  const DEFAULT_SCRUBBER_HUB_URL =
    "https://xicheng-ep.github.io/industrial-emissions-compliance-hub/standards/";

  const TAB_META = Object.freeze({
    rect: {
      id: "rect",
      label: "1. Rectangular Pickling / Plating Tank",
      shortLabel: "Rectangular Pickling Tank",
    },
    cyl: {
      id: "cyl",
      label: "2. Vertical Cylindrical Acid Storage Tank",
      shortLabel: "Cylindrical Storage Tank",
    },
  });

  const ACID_PRESETS = Object.freeze({
    hcl: {
      id: "hcl",
      label: "HCl 10–32% (Carbon Steel Pickling / Galvanizing)",
      shortLabel: "HCl 10–32%",
      defaultSg: 1.15,
      scrubberGas: "HCl",
      highEvolution: true,
      note: "Volatile HCl vapor evolution escalates sharply above 35–40°C; ensure negative-pressure rim capture and alkaline NaOH scrubbing.",
    },
    h2so4_dil: {
      id: "h2so4_dil",
      label: "H2SO4 10–25% (Hot Strip / Acid Pickling)",
      shortLabel: "H2SO4 10–25%",
      defaultSg: 1.18,
      scrubberGas: "H2SO4",
      highEvolution: false,
      note: "Hot sulfuric pickling (55–80°C) generates fine sub-micron acid mist requiring high-efficiency demisters downstream and creep-derated wall/rib design.",
    },
    hno3_hf: {
      id: "hno3_hf",
      label: "HNO3 + HF (Stainless Steel Mixed-Acid Pickling)",
      shortLabel: "HNO3 + HF",
      defaultSg: 1.22,
      scrubberGas: "HF",
      highEvolution: true,
      note: "Hydrofluoric acid violently etches glass fibers and silica; strictly ban FRP-VE and use Virgin PP-H (<=60°C) or PVDF (>60°C).",
    },
    chromic: {
      id: "chromic",
      label: "Chromic / Hard-Chrome & Electroplating Bath",
      shortLabel: "Chromic / Plating",
      defaultSg: 1.25,
      scrubberGas: "H2SO4",
      highEvolution: true,
      note: "Strong oxidizing hexavalent chrome/plating mist requires high-capture push-pull rim exhaust and mesh-pad mist elimination; verify oxidizer limit per DVS 2205-1 Supplement.",
    },
    naoh: {
      id: "naoh",
      label: "NaOH / Hot Alkaline Caustic Degreasing",
      shortLabel: "NaOH / Caustic",
      defaultSg: 1.3,
      scrubberGas: "NH3",
      highEvolution: false,
      note: "High-density caustic degreasing tanks require creep-checked PP-H or CPVC; avoid PVDF above 60°C at pH > 12 (verify per DVS 2205-1 / DIN 8078).",
    },
    h2so4_98: {
      id: "h2so4_98",
      label: "Concentrated H2SO4 98% (Bulk Chemical Storage)",
      shortLabel: "H2SO4 98%",
      defaultSg: 1.84,
      scrubberGas: "H2SO4",
      highEvolution: false,
      note: "Extreme density (SG 1.84) + violent exothermic dilution with water + strong oxidizer; verify resin suitability per DVS 2205-1 Supplement and reinforce tank base/knuckle.",
    },
  });

  const MATERIAL_PROPS = Object.freeze({
    "PP-H": {
      code: "PP-H",
      label: "PP-H (Beta-Nucleated Virgin Homopolymer PP)",
      maxTempC: 80,
      creepWarnC: 60,
      modulusFactor: 1.0,
      weldable: true,
      sparkNote: "100% 25 kV high-voltage spark test (DVS 2206) + 24-hour full hydrostatic FAT.",
    },
    PPs: {
      code: "PPs",
      label: "PPs (Flame-Retardant UL94 V-0 Polypropylene)",
      maxTempC: 80,
      creepWarnC: 60,
      modulusFactor: 0.95,
      weldable: true,
      sparkNote: "100% 25 kV high-voltage spark test (DVS 2206) + 24-hour full hydrostatic FAT.",
    },
    "PVC-U": {
      code: "PVC-U",
      label: "PVC-U (Rigid Industrial Unplasticized PVC)",
      maxTempC: 55,
      creepWarnC: 50,
      modulusFactor: 1.45,
      weldable: true,
      sparkNote: "Thickness-scaled spark test (15–20 kV max) + visual root/cap audit + 24-hour hydrostatic FAT.",
    },
    CPVC: {
      code: "CPVC",
      label: "CPVC (High-Temp Chlorinated PVC)",
      maxTempC: 80,
      creepWarnC: 75,
      modulusFactor: 1.4,
      weldable: true,
      sparkNote: "Thickness-scaled spark test (15–20 kV max) + DVS 2207 weld log + 24-hour hydrostatic FAT.",
    },
    PVDF: {
      code: "PVDF",
      label: "PVDF (High-Temp / HF-Resistant Fluoropolymer)",
      maxTempC: 120,
      creepWarnC: 100,
      modulusFactor: 1.3,
      weldable: true,
      sparkNote: "100% 25 kV spark test (DVS 2206) + oxidation-free weld log + 24-hour hydrostatic FAT.",
    },
    "FRP-VE": {
      code: "FRP-VE",
      label: "FRP-VE (Vinyl-Ester Glass-Fiber Composite)",
      maxTempC: 90,
      creepWarnC: 80,
      modulusFactor: 2.3,
      weldable: false,
      sparkNote: "ASTM C582 Barcol hardness (>=90% spec), acetone cure test, visual resin-rich barrier audit & 24h hydrostatic FAT.",
    },
  });

  const MATERIAL_ORDER = ["PP-H", "PPs", "PVC-U", "CPVC", "PVDF", "FRP-VE"];

  const STD_WALL_THICKNESSES_MM = [12, 15, 20, 25, 30, 35, 40];
  const STD_CYL_WALL_MM = [10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50];

  const MONTH_NAMES = [
    "Jan.",
    "Feb.",
    "Mar.",
    "Apr.",
    "May",
    "Jun.",
    "Jul.",
    "Aug.",
    "Sep.",
    "Oct.",
    "Nov.",
    "Dec.",
  ];

  // =========================================================================
  // Shared Utilities
  // =========================================================================

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function csvEscape(value) {
    const str = String(value == null ? "" : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function clampNumber(val, min, max, fallback) {
    if (val === "" || val === null || val === undefined) return fallback;
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  function snapUp(value, steps) {
    for (let i = 0; i < steps.length; i += 1) {
      if (value <= steps[i]) return steps[i];
    }
    return steps[steps.length - 1];
  }

  function formatNumber(num, decimals = 0) {
    if (!Number.isFinite(num)) return "—";
    try {
      return num.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    } catch {
      return num.toFixed(decimals);
    }
  }

  function normalizeBasePath(rawPath) {
    if (!rawPath || typeof rawPath !== "string") return "";
    const trimmed = rawPath.trim().replace(/\/+$/, "");
    if (!trimmed || trimmed === "/") return "";
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  }

  function readEmbeddedJson(elementId) {
    try {
      const el = document.getElementById(elementId);
      if (!el || !el.textContent) return null;
      const text = el.textContent.trim();
      if (!text) return null;
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  function getSiteConfig() {
    const embedded = readEmbeddedJson("geo-site-config");
    const docBasePath =
      (document.documentElement && document.documentElement.dataset.basePath) ||
      (document.body && document.body.dataset.basePath) ||
      "";
    const basePath = normalizeBasePath(
      embedded && typeof embedded.basePath === "string" ? embedded.basePath : docBasePath
    );

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    const canonicalUrl =
      (canonicalEl && canonicalEl.getAttribute("href")) ||
      (embedded && embedded.pageUrl) ||
      (window.location.href ? window.location.href.split("#")[0].split("?")[0] : "");

    const publisher = (embedded && embedded.publisher) || {};
    const parentOrg =
      typeof publisher.parentOrganization === "string"
        ? publisher.parentOrganization
        : (publisher.parentOrganization && publisher.parentOrganization.name) || "XICHENG EP LTD";

    return {
      siteName:
        (embedded && (embedded.siteName || embedded.title)) ||
        "Pickling Tank Engineering & DVS 2205 Standards Hub",
      shortName: (embedded && embedded.shortName) || "XICHENG EP Tank Engineering",
      deployMode: (embedded && embedded.deployMode) || "ghpages",
      basePath,
      origin: (embedded && embedded.origin) || window.location.origin || "",
      siteUrl: (embedded && embedded.siteUrl) || "",
      pageUrl: canonicalUrl,
      pageTitle: (embedded && embedded.pageTitle) || document.title || "",
      markdownUrl: (embedded && embedded.markdownUrl) || "",
      lastUpdated: (embedded && embedded.lastUpdated) || new Date().toISOString().slice(0, 10),
      version: (embedded && embedded.version) || "1.0.0",
      license: (embedded && embedded.license) || "CC-BY-4.0",
      publisher: {
        name: publisher.name || "XICHENG EP Tank Engineering",
        parentOrganization: parentOrg,
        url: publisher.url || "https://pickling-tank.com",
        divisionDomain: publisher.divisionDomain || "pickling-tank.com",
        rfqUrl: publisher.rfqUrl || DEFAULT_RFQ_URL,
        flagshipRfqUrl: publisher.flagshipRfqUrl || DEFAULT_FLAGSHIP_RFQ_URL,
        scrubberHubUrl:
          publisher.scrubberHubUrl || publisher.airHubScreenerUrl || DEFAULT_SCRUBBER_HUB_URL,
      },
      screenerDefaults: Object.assign(
        {
          mode: "rect",
          lengthMm: 4500,
          widthMm: 1600,
          depthMm: 1800,
          diameterMm: 2400,
          cylHeightMm: 3600,
          acidService: "hcl",
          specificGravity: 1.15,
          tempC: 55,
          material: "PP-H",
          containment: "bund-110",
          rimExhaust: "yes",
        },
        (embedded && embedded.screenerDefaults) || {}
      ),
    };
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback to textarea copy
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function downloadTextFile(filename, content, mimeType) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch {
      return false;
    }
  }

  function flashButtonFeedback(btn, copiedLabel) {
    if (!btn) return;
    if (!btn.dataset.originalLabel) {
      btn.dataset.originalLabel = btn.textContent.trim();
    }
    if (btn._copyTimer) {
      clearTimeout(btn._copyTimer);
    }
    btn.classList.add("is-copied");
    btn.textContent = copiedLabel;
    btn._copyTimer = setTimeout(() => {
      btn.classList.remove("is-copied");
      if (btn.dataset.originalLabel) {
        btn.textContent = btn.dataset.originalLabel;
      }
      btn._copyTimer = null;
    }, 2200);
  }

  function getOrCreateLiveRegion() {
    let region = document.getElementById("geo-a11y-live");
    if (!region) {
      region = document.createElement("div");
      region.id = "geo-a11y-live";
      region.className = "sr-only";
      region.setAttribute("role", "status");
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-atomic", "true");
      document.body.appendChild(region);
    }
    return region;
  }

  function announceStatus(message) {
    try {
      const region = getOrCreateLiveRegion();
      region.textContent = "";
      requestAnimationFrame(() => {
        region.textContent = message;
      });
    } catch {
      // Ignore if DOM unavailable
    }
  }

  // =========================================================================
  // Tank Standards Dataset Loader
  // =========================================================================

  function normalizeTankStandardsDataset(raw) {
    if (!raw) return null;
    const rawItems = Array.isArray(raw)
      ? raw
      : Array.isArray(raw.standards)
      ? raw.standards
      : [];
    if (!rawItems.length) return null;

    const standards = rawItems.map((s) => ({
      code: String(s.code || s.id || "").trim(),
      name: String(s.name || s.code || ""),
      issuingBody: String(s.issuingBody || ""),
      region: String(s.region || ""),
      scope: String(s.scope || ""),
      designBasis: String(s.designBasis || ""),
      typicalRange: String(s.typicalRange || ""),
      weldOrSafetyFactor: String(s.weldOrSafetyFactor || ""),
      tempCeilingC: s.tempCeilingC ?? null,
      inspectionAndFat: String(s.inspectionAndFat || ""),
      keyRedFlag: String(s.keyRedFlag || ""),
      sourceUrl: String(s.sourceUrl || ""),
      sitePermitCaveat: String(s.sitePermitCaveat || ""),
    }));

    return {
      datasetVersion: String(raw.datasetVersion || "1.0.0"),
      lastVerified: String(raw.lastVerified || ""),
      disclaimer: String(
        raw.disclaimer ||
          "Preliminary DVS 2205 / EN 12573 / EPA 40 CFR 264.175 / ACGIH VS-70 screening guidance; verify final finite-element rib stress and resin compatibility before fabrication."
      ),
      standards,
    };
  }

  async function loadTankStandardsDataset(siteConfig) {
    const embedded = readEmbeddedJson("geo-standards-data");
    const normalizedEmbedded = normalizeTankStandardsDataset(embedded);
    if (normalizedEmbedded) return normalizedEmbedded;

    const endpoints = [
      `${siteConfig.basePath}/api/standards.json`,
      `${siteConfig.basePath}/api/tank-standards.json`,
    ];
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, { headers: { Accept: "application/json" } });
        if (!res.ok) continue;
        const json = await res.json();
        const norm = normalizeTankStandardsDataset(json);
        if (norm) return norm;
      } catch {
        // Try next endpoint
      }
    }
    return null;
  }

  // =========================================================================
  // 1. Two-Mode DVS 2205 Tank Wall, 110% Bund & Rim-Exhaust Workbench
  // =========================================================================

  function parseHashParams(hashString) {
    const clean = String(hashString || "").replace(/^#/, "").trim();
    if (!clean || !clean.includes("=")) return null;

    const params = {};
    clean.split("&").forEach((pair) => {
      const eqIdx = pair.indexOf("=");
      if (eqIdx <= 0) return;
      const rawKey = pair.slice(0, eqIdx).trim().toLowerCase();
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        params[rawKey] = decodeURIComponent(rawVal.replace(/\+/g, " "));
      } catch {
        params[rawKey] = rawVal;
      }
    });

    const recognized = [
      "mode",
      "tab",
      "l",
      "w",
      "h",
      "d",
      "acid",
      "sg",
      "temp",
      "tempc",
      "mat",
      "material",
      "bund",
      "containment",
      "rim",
      "exhaust",
    ];
    return recognized.some((k) => Object.prototype.hasOwnProperty.call(params, k)) ? params : null;
  }

  function matchMaterialKey(candidate, fallback) {
    const raw = String(candidate || "").trim().toLowerCase();
    const matched = MATERIAL_ORDER.find((m) => m.toLowerCase() === raw);
    if (matched) return matched;
    const defMatched = MATERIAL_ORDER.find(
      (m) => m.toLowerCase() === String(fallback || "").toLowerCase()
    );
    return defMatched || "PP-H";
  }

  function sanitizeTankState(candidate, defaults) {
    const c = candidate || {};
    const def = defaults || {};

    const modeRaw = String(c.mode || c.tab || def.mode || "rect").trim().toLowerCase();
    const mode = modeRaw === "cyl" || modeRaw === "cylindrical" ? "cyl" : "rect";

    const defRectL = def.lengthMm ?? def.rectL ?? 4500;
    const defRectW = def.widthMm ?? def.rectW ?? 1600;
    const defRectH = def.depthMm ?? def.rectH ?? 1800;
    const defCylD = def.diameterMm ?? def.cylD ?? 2400;
    const defCylH = def.cylHeightMm ?? def.cylH ?? 3600;
    const defAcid = def.acidService ?? def.acid ?? "hcl";
    const defSg = def.specificGravity ?? def.sg;

    const rectL = Math.round(clampNumber(c.l ?? c.rectL ?? c.lengthMm, 1000, 15000, defRectL));
    const rectW = Math.round(clampNumber(c.w ?? c.rectW ?? c.widthMm, 600, 3500, defRectW));
    const rectH = Math.round(
      clampNumber(
        mode === "rect" ? c.h ?? c.rectH ?? c.depthMm : c.rectH ?? c.depthMm,
        800,
        3000,
        defRectH
      )
    );

    const cylD = Math.round(clampNumber(c.d ?? c.cylD ?? c.diameterMm, 1000, 4200, defCylD));
    const cylH = Math.round(
      clampNumber(
        mode === "cyl" ? c.h ?? c.cylH ?? c.cylHeightMm : c.cylH ?? c.cylHeightMm,
        1500,
        8000,
        defCylH
      )
    );

    const acidRaw = String(c.acid || c.acidService || defAcid || "hcl").trim().toLowerCase();
    const acid = ACID_PRESETS[acidRaw] ? acidRaw : "hcl";
    const defaultSg = ACID_PRESETS[acid].defaultSg;

    const sg = Number(
      clampNumber(c.sg ?? c.specificGravity, 0.8, 2.2, defSg || defaultSg).toFixed(2)
    );
    const tempC = Math.round(clampNumber(c.temp ?? c.tempc ?? c.tempC, 20, 95, def.tempC || 55));
    const material = matchMaterialKey(c.mat || c.material, def.material || "PP-H");

    const bundRaw = String(c.bund || c.containment || def.containment || "bunded-110")
      .trim()
      .toLowerCase();
    const containment =
      bundRaw === "single-wall" || bundRaw === "single" || bundRaw === "none"
        ? "single-wall"
        : "bunded-110";

    const rimRaw = String(c.rim ?? c.exhaust ?? c.rimExhaust ?? def.rimExhaust ?? "yes")
      .trim()
      .toLowerCase();
    const rimExhaust = rimRaw === "no" || rimRaw === "false" || rimRaw === "0" ? "no" : "yes";

    return {
      mode,
      rectL,
      rectW,
      rectH,
      cylD,
      cylH,
      acid,
      sg,
      tempC,
      material,
      containment,
      rimExhaust,
    };
  }

  function getCreepTempFactor(tempC) {
    if (tempC <= 30) return 1.0;
    if (tempC <= 45) return 1.15;
    if (tempC <= 60) return 1.32;
    if (tempC <= 75) return 1.55;
    return 1.78;
  }

  function evaluateTankWorkbench(state, dataset, siteConfig) {
    const acidMeta = ACID_PRESETS[state.acid] || ACID_PRESETS.hcl;
    const matMeta = MATERIAL_PROPS[state.material] || MATERIAL_PROPS["PP-H"];
    const kTemp = getCreepTempFactor(state.tempC);

    let brimfulM3;
    let workingM3;
    let workingDepthMm;
    let surfaceAreaM2;
    let pressureKpa;
    let wallThicknessMm;
    let ribSpacingMm = null;
    let rimExhaustM3h = 0;
    let rimExhaustCfm = 0;
    let hoodConfig = "Closed Tank Vent Scrubber (Fill & Thermal Breathing)";
    let collarDiaMm = 0;
    let is40hqOversize = false;
    let shippingHeadline;
    let shippingBadgeClass;
    let shippingDetail;
    let governingStdCode;
    let dimsLabel;

    if (state.mode === "rect") {
      governingStdCode = "DVS-2205-5";
      workingDepthMm = Math.max(400, state.rectH - FREEBOARD_MM);
      const lM = state.rectL / 1000;
      const wM = state.rectW / 1000;
      const hTotalM = state.rectH / 1000;
      const hWorkM = workingDepthMm / 1000;

      brimfulM3 = lM * wM * hTotalM;
      workingM3 = lM * wM * hWorkM;
      surfaceAreaM2 = lM * wM;
      pressureKpa = GRAVITY_MS2 * state.sg * hWorkM;
      dimsLabel = `${formatNumber(state.rectL, 0)} × ${formatNumber(
        state.rectW,
        0
      )} × ${formatNumber(state.rectH, 0)} mm (Work depth ${formatNumber(workingDepthMm, 0)} mm)`;

      // Preliminary DVS 2205-5 wall thickness & steel-encapsulated girth rib spacing
      if (state.material === "FRP-VE") {
        const rawFrp = 7 + 0.25 * pressureKpa * (kTemp / 1.4);
        wallThicknessMm = Math.min(26, Math.max(8, Math.ceil(rawFrp / 2) * 2));
      } else {
        const rawWall = 10 + 0.38 * pressureKpa * (kTemp / Math.pow(matMeta.modulusFactor, 0.33));
        wallThicknessMm = snapUp(rawWall, STD_WALL_THICKNESSES_MM);
      }

      ribSpacingMm =
        Math.round(
          clampNumber(1650 / Math.sqrt(Math.max(6, pressureKpa * kTemp)), 250, 550, 375) / 25
        ) * 25;

      // ACGIH VS-70 open-surface rim-exhaust calculation (1,200–2,800 m3/(h*m2) per methodology)
      if (state.rimExhaust === "yes") {
        let qSpecific;
        if (state.tempC <= 35) qSpecific = acidMeta.highEvolution ? 1500 : 1200;
        else if (state.tempC <= 55) qSpecific = acidMeta.highEvolution ? 2000 : 1600;
        else if (state.tempC <= 75) qSpecific = acidMeta.highEvolution ? 2450 : 2100;
        else qSpecific = acidMeta.highEvolution ? 2800 : 2500;

        rimExhaustM3h = Math.max(500, Math.round((surfaceAreaM2 * qSpecific) / 50) * 50);
        rimExhaustCfm = Math.round(rimExhaustM3h * CFM_PER_M3H);
        hoodConfig =
          state.rectW > PUSH_PULL_WIDTH_MM
            ? `Dual-Side / Push-Pull Rim Hood (W = ${(state.rectW / 1000).toFixed(
                2
              )} m > 1.20 m) @ 10 m/s slot`
            : `Single-Side Lateral Slot Hood (W = ${(state.rectW / 1000).toFixed(
                2
              )} m <= 1.20 m) @ 10 m/s slot`;
        collarDiaMm = Math.round(
          Math.sqrt((4 * (rimExhaustM3h / 3600)) / (Math.PI * 10)) * 1000
        );
      } else {
        hoodConfig = "No Rim Exhaust Selected (Confirm OSHA/ACGIH operator exposure)";
      }

      is40hqOversize =
        state.rectW > CONTAINER_40HQ_MAX_WIDTH_MM || state.rectL > CONTAINER_40HQ_MAX_LENGTH_MM;
      if (is40hqOversize) {
        shippingBadgeClass = "badge-warn";
        shippingHeadline = "Exceeds 40HQ Clearance — Modular Splice / Split Required";
        shippingDetail = `Tank dimensions (${formatNumber(state.rectL, 0)} L × ${formatNumber(
          state.rectW,
          0
        )} W mm) exceed ISO 40HQ single-piece limits (<=11,500 mm L, <=2,200 mm W). Ship prefabricated modular sections for bolted flange or onsite DVS 2207 extrusion-welded splice to avoid OOG flat-rack freight.`;
      } else {
        shippingBadgeClass = state.rectW > 2050 ? "badge-warn" : "badge-ok";
        shippingHeadline = "Single-Piece ISO 40HQ Container Friendly";
        shippingDetail =
          state.rectW > 2050
            ? "Near 2,200 mm practical 40HQ width cap (2,340 mm door opening). Verify outer girth-rib projection & external bund lip width prior to crating."
            : "Fits monolithic inside a standard ISO 40ft High-Cube dry container (<=2,200 mm W, <=11,500 mm L) — zero Open-Top / Flat-Rack OOG surcharges.";
      }
    } else {
      // Tab 2: Vertical Cylindrical Acid Storage Tank (DVS 2205-2)
      governingStdCode = "DVS-2205-2";
      workingDepthMm = Math.max(1000, state.cylH - FREEBOARD_MM);
      const dM = state.cylD / 1000;
      const rM = dM / 2;
      const hTotalM = state.cylH / 1000;
      const hWorkM = workingDepthMm / 1000;

      surfaceAreaM2 = Math.PI * rM * rM;
      brimfulM3 = surfaceAreaM2 * hTotalM;
      workingM3 = surfaceAreaM2 * hWorkM;
      pressureKpa = GRAVITY_MS2 * state.sg * hWorkM;
      dimsLabel = `Ø${formatNumber(state.cylD, 0)} × ${formatNumber(
        state.cylH,
        0
      )} mm H (Work liquid ${formatNumber(workingDepthMm, 0)} mm)`;

      // DVS 2205-2 base hoop membrane thickness guidance
      const sigmaAllowMpa = (3.8 * Math.pow(matMeta.modulusFactor, 0.5)) / kTemp;
      const rawCylWall = ((pressureKpa / 1000) * (state.cylD / 2)) / (sigmaAllowMpa * 0.65) + 4;
      wallThicknessMm = snapUp(rawCylWall, STD_CYL_WALL_MM);

      // Vent scrubber breathing displacement (tanker fill + thermal breathing)
      rimExhaustM3h = Math.max(200, Math.min(1000, Math.round((workingM3 * 12) / 50) * 50));
      rimExhaustCfm = Math.round(rimExhaustM3h * CFM_PER_M3H);
      hoodConfig = `Dedicated Vent Scrubber (~${formatNumber(
        rimExhaustM3h,
        0
      )} m³/h fill displacement + ±250 Pa P/V breather valve)`;

      is40hqOversize =
        state.cylD > CONTAINER_40HQ_MAX_WIDTH_MM || state.cylH > CONTAINER_40HQ_MAX_LENGTH_MM;
      if (is40hqOversize) {
        shippingBadgeClass = "badge-warn";
        shippingHeadline = "Exceeds 40HQ Ø2,200 mm Cap — Split-Shell / Site Weld Needed";
        shippingDetail = `Cylindrical diameter Ø${formatNumber(
          state.cylD,
          0
        )} mm exceeds ISO 40HQ door width (2,340 mm / 2,200 mm practical OD cap). Consider two parallel Ø2,200 mm tanks or onsite DVS 2207 welded modular staves to avoid Open-Top/Flat-Rack surcharges.`;
      } else {
        shippingBadgeClass = state.cylD > 2050 ? "badge-warn" : "badge-ok";
        shippingHeadline = "Horizontal 40HQ Container Friendly (<= Ø2,200 mm)";
        shippingDetail =
          state.cylD > 2050
            ? "Near Ø2,200 mm 40HQ cap — recess side nozzles or ship stub-flanges loose for smooth loading through 2,340 mm door."
            : "Ships horizontally on cushioned cradles inside a standard ISO 40HQ dry container without OOG flat-rack freight penalties.";
      }
    }

    const workingLiters = workingM3 * 1000;
    const workingGal = workingM3 * GAL_PER_M3;
    const liquidMassTons = workingM3 * state.sg;
    const pressurePsi = pressureKpa * PSI_PER_KPA;
    const minBundM3 = workingM3 * 1.1;
    const minBundBrimfulM3 = brimfulM3 * 1.1;

    // 5 Mandatory Tank Safety & Logistics Red-Flag Alerts
    const alerts = [];

    // Red Flag 2 (Chemical destruction priority): HNO3 + HF bans glass-fiber FRP-VE
    if (state.acid === "hno3_hf") {
      if (state.material === "FRP-VE") {
        alerts.push({
          code: "TANK_HF_BANS_FRP",
          severity: "danger",
          title: "FATAL MATERIAL RED FLAG — HNO3 + HF Strictly BANS Glass-Fiber FRP-VE",
          detail:
            "Hydrofluoric acid rapidly etches silica glass reinforcement (SiO2 + 4HF -> SiF4), causing structural delamination and catastrophic acid tank rupture. Switch immediately to Virgin PP-H (<=60°C) or PVDF (>60°C) and verify concentration per DVS 2205-1 Supplement.",
        });
      } else {
        alerts.push({
          code: "TANK_HF_BANS_FRP",
          severity: "warn",
          title: "HF PROCUREMENT GUARDRAIL — Prohibit Glass-Fiber FRP Substitutions",
          detail:
            "HNO3 + HF stainless pickling attacks glass fibers, ceramic heating sheaths, and standard borosilicate sight glasses. Maintain Virgin PP-H (<=60°C) or PVDF (>60°C), PTFE-encapsulated immersion coils, and non-silica synthetic seals.",
        });
      }
    }

    // Red Flag 1: Thermal Creep Derating (>60°C PP-H/PPs, >55°C PVC-U, or >maxTempC)
    if (state.tempC > matMeta.maxTempC) {
      alerts.push({
        code: "TANK_THERMAL_CREEP_LIMIT",
        severity: "danger",
        title: `THERMAL RED FLAG — ${state.tempC}°C Exceeds ${matMeta.code} Continuous Limit (>${matMeta.maxTempC}°C)`,
        detail: `Long-term creep modulus Ec(t,T) per DVS 2205-1 collapses above ${matMeta.maxTempC}°C for ${matMeta.code}. Upgrade shell/liner to PVDF (<=120°C) or CPVC (<=80°C, verify fluid compatibility per DVS 2205-1 Supplement) and use dense PP-encapsulated steel girth ribs.`,
      });
    } else if (state.tempC > matMeta.creepWarnC) {
      alerts.push({
        code: "TANK_THERMAL_CREEP_LIMIT",
        severity: "warn",
        title: `CREEP DERATING FLAG — ${state.tempC}°C Exceeds ${matMeta.code} ${matMeta.creepWarnC}°C Structural Threshold`,
        detail: `Above ${matMeta.creepWarnC}°C continuous duty, ${matMeta.code} creep modulus Ec(t,T) drops significantly (DVS 2205-1). Specify thicker sheet (${wallThicknessMm} mm+), tight PP-encapsulated steel girth ribs${
          ribSpacingMm ? ` (~${ribSpacingMm} mm pitch)` : ""
        }, or upgrade to PVDF/CPVC after checking DVS 2205-1 Supplement / DIN 8078 tables.`,
      });
    }

    // Red Flag 4: Heavy-Density Acid Hydrostatic Load (SG >= 1.35 or H2SO4 98%)
    if (state.sg >= 1.35 || state.acid === "h2so4_98") {
      const concNote =
        state.acid === "h2so4_98"
          ? " Concentrated 98% H2SO4 carries severe exothermic dilution-boil hazard on water contact and strongly oxidizes standard polyolefins at elevated temperature — verify resin selection per DVS 2205-1 Supplement / DIN 8078."
          : "";
      alerts.push({
        code: "TANK_HEAVY_SG_HYDROSTATIC",
        severity: state.acid === "h2so4_98" ? "danger" : "warn",
        title: `HEAVY HYDROSTATIC LOAD — SG ${state.sg.toFixed(2)} (${pressureKpa.toFixed(
          1
        )} kPa Base Head)`,
        detail: `Specific gravity >=1.35 significantly amplifies hydrostatic wall pressure and bottom-knuckle shear (${liquidMassTons.toFixed(
          1
        )} metric tons liquid mass). Specify thickened base course (${wallThicknessMm} mm+), full flat concrete plinth with elastomer pad, and double-welded internal/external bottom seams.${concNote}`,
      });
    }

    // Red Flag 5: Single-Wall Missing 110% Secondary Bund (EPA 40 CFR 264.175)
    if (state.containment === "single-wall") {
      alerts.push({
        code: "TANK_NO_110_BUND_COMPLIANCE",
        severity: "warn",
        title: `COMPLIANCE FLAG — Single-Wall Tank Lacks 110% Secondary Bund (EPA 40 CFR 264.175)`,
        detail: `Hazardous acid/alkali vessels require impervious secondary containment holding >=110% of tank volume (minimum ${minBundM3.toFixed(
          2
        )} m³ working / ${minBundBrimfulM3.toFixed(
          2
        )} m³ brimful). Specify an integrated double-wall PP-H bund tank or acid-proof lined concrete catch basin with interstitial leak detector.`,
      });
    }

    // Red Flag 3: 40HQ Container Clearance (>2200 mm W/D or >11500 mm L)
    if (is40hqOversize) {
      alerts.push({
        code: "TANK_40HQ_OVERSIZE_SPLIT",
        severity: "warn",
        title: `40HQ LOGISTICS FLAG — Oversize Tank Exceeds Container Envelope`,
        detail: shippingDetail,
      });
    }

    // Targeted chemical-material compatibility alerts
    if (state.acid === "naoh" && state.material === "PVDF" && state.tempC > 55) {
      alerts.push({
        code: "PVDF_CAUSTIC_WARNING",
        severity: "danger",
        title: "CHEMISTRY GUARDRAIL — Hot Strong Caustic (NaOH >55°C) Attacks PVDF",
        detail:
          "Strong alkali solutions (>pH 12) at elevated temperature cause stress cracking and dehydrofluorination in PVDF. Use Beta-Nucleated PP-H or CPVC and confirm per DVS 2205-1 Supplement / DIN 8078.",
      });
    }

    // Build #hash State & 3 Clean Outbound Handoff Bridges (ZERO ?query params!)
    const statePairs = [
      `mode=${encodeURIComponent(state.mode)}`,
      state.mode === "rect"
        ? `l=${state.rectL}&w=${state.rectW}&h=${state.rectH}&rim=${encodeURIComponent(
            state.rimExhaust
          )}`
        : `d=${state.cylD}&h=${state.cylH}`,
      `acid=${encodeURIComponent(state.acid)}`,
      `sg=${encodeURIComponent(state.sg.toFixed(2))}`,
      `temp=${encodeURIComponent(String(state.tempC))}`,
      `mat=${encodeURIComponent(state.material)}`,
      `bund=${encodeURIComponent(state.containment)}`,
    ];
    const stateHash = statePairs.join("&");

    const basePageUrl = window.location.href
      ? window.location.href.split("#")[0].split("?")[0]
      : siteConfig.pageUrl || "";
    const shareableUrl = `${basePageUrl}#${stateHash}`;

    const rfqBase = String(siteConfig.publisher.rfqUrl || DEFAULT_RFQ_URL)
      .split("#")[0]
      .split("?")[0];
    const rfqHandoffUrl = `${rfqBase}#mode=${encodeURIComponent(
      state.mode
    )}&vol=${encodeURIComponent(workingM3.toFixed(2))}&acid=${encodeURIComponent(
      state.acid
    )}&sg=${encodeURIComponent(state.sg.toFixed(2))}&temp=${encodeURIComponent(
      String(state.tempC)
    )}&mat=${encodeURIComponent(state.material)}&bund=${encodeURIComponent(
      state.containment
    )}&wall_mm=${wallThicknessMm}&exhaust_m3h=${rimExhaustM3h}&src=github-geo-hub`;

    const scrubberBase = String(siteConfig.publisher.scrubberHubUrl || DEFAULT_SCRUBBER_HUB_URL)
      .split("#")[0]
      .split("?")[0];
    const relayFlow = rimExhaustM3h > 0 ? rimExhaustM3h : 5000;
    const scrubberRelayUrl = `${scrubberBase}#flow=${relayFlow}&unit=m3h&gas=${encodeURIComponent(
      acidMeta.scrubberGas
    )}&temp=${encodeURIComponent(String(state.tempC))}&src=tank-hub`;

    const flagshipBase = String(siteConfig.publisher.flagshipRfqUrl || DEFAULT_FLAGSHIP_RFQ_URL)
      .split("#")[0]
      .split("?")[0];
    const flagshipRelayUrl = `${flagshipBase}#tool=tank-calc&mode=${encodeURIComponent(
      state.mode
    )}&vol=${encodeURIComponent(workingM3.toFixed(2))}&acid=${encodeURIComponent(
      state.acid
    )}&temp=${encodeURIComponent(String(state.tempC))}&mat=${encodeURIComponent(
      state.material
    )}&exhaust_m3h=${rimExhaustM3h}&src=tank-hub`;

    const governingStd =
      (dataset &&
        Array.isArray(dataset.standards) &&
        dataset.standards.find((s) => s.code === governingStdCode)) ||
      null;

    return {
      state,
      acidMeta,
      matMeta,
      governingStdCode,
      governingStd,
      dimsLabel,
      workingDepthMm,
      surfaceAreaM2,
      brimfulM3,
      workingM3,
      workingLiters,
      workingGal,
      liquidMassTons,
      pressureKpa,
      pressurePsi,
      kTemp,
      wallThicknessMm,
      ribSpacingMm,
      minBundM3,
      minBundBrimfulM3,
      rimExhaustM3h,
      rimExhaustCfm,
      hoodConfig,
      collarDiaMm,
      is40hqOversize,
      shippingBadgeClass,
      shippingHeadline,
      shippingDetail,
      alerts,
      stateHash,
      shareableUrl,
      rfqHandoffUrl,
      scrubberRelayUrl,
      flagshipRelayUrl,
      timestamp: new Date().toISOString(),
    };
  }

  function buildMarkdownExport(result, siteConfig) {
    const {
      state,
      acidMeta,
      matMeta,
      governingStdCode,
      dimsLabel,
      brimfulM3,
      workingM3,
      workingLiters,
      workingGal,
      liquidMassTons,
      pressureKpa,
      pressurePsi,
      wallThicknessMm,
      ribSpacingMm,
      minBundM3,
      rimExhaustM3h,
      rimExhaustCfm,
      hoodConfig,
      shippingHeadline,
      shippingDetail,
      alerts,
      shareableUrl,
      rfqHandoffUrl,
      scrubberRelayUrl,
    } = result;

    const lines = [
      `# DVS 2205 Pickling / Chemical Tank Engineering Screening Brief`,
      ``,
      `- **Reference Hub:** ${siteConfig.siteName} (${siteConfig.publisher.name} · ${siteConfig.publisher.parentOrganization})`,
      `- **Tank Mode:** ${TAB_META[state.mode].label} (${governingStdCode})`,
      `- **Generated (UTC):** ${result.timestamp}`,
      `- **Shareable State URL:** ${shareableUrl}`,
      ``,
      `## 1. Design Inputs & Hydrostatic Basis`,
      `| Parameter | Value |`,
      `| :--- | :--- |`,
      `| Tank Dimensions | ${dimsLabel} |`,
      `| Acid / Chemical Service | ${acidMeta.label} (SG = ${state.sg.toFixed(2)}) |`,
      `| Operating Temperature | ${state.tempC} °C |`,
      `| Shell Material | ${matMeta.label} |`,
      `| Working / Brimful Volume | **${workingM3.toFixed(2)} m³** (${formatNumber(workingLiters, 0)} L / ${formatNumber(workingGal, 0)} US gal) · Brimful: ${brimfulM3.toFixed(2)} m³ |`,
      `| Liquid Mass & Base Head | **${liquidMassTons.toFixed(1)} t** · Bottom Hydrostatic Pressure: **${pressureKpa.toFixed(1)} kPa (${pressurePsi.toFixed(2)} psi)** |`,
      ``,
      `## 2. Preliminary Structural, Containment & Exhaust Outputs`,
      `| Output | Engineering Screening Guidance |`,
      `| :--- | :--- |`,
      `| Preliminary Wall Thickness (${governingStdCode}) | **${wallThicknessMm} mm** ${ribSpacingMm ? `· Steel-encapsulated girth ribs every ~${ribSpacingMm} mm` : "(base shell course; tapered/stepped upper courses)"} |`,
      `| 110% Secondary Bund (EPA 40 CFR 264.175) | Minimum **${minBundM3.toFixed(2)} m³** (${state.containment === "bunded-110" ? "110% Bunded / Double-Wall Selected" : "WARNING: Single-Wall Only"}) |`,
      `| Rim / Vent Exhaust (${state.mode === "rect" ? "ACGIH VS-70" : "Tank Breathing"}) | **${rimExhaustM3h > 0 ? `${formatNumber(rimExhaustM3h, 0)} m³/h (${formatNumber(rimExhaustCfm, 0)} CFM)` : "Disabled"}** · ${hoodConfig} |`,
      `| 40HQ Container Logistics | **${shippingHeadline}** — ${shippingDetail} |`,
      `| FAT Inspection Protocol | ${matMeta.sparkNote} |`,
      ``,
      `## 3. Safety & Compliance Flags`,
    ];

    if (!alerts.length) {
      lines.push(
        `- **CLEAR:** No critical thermal-creep, HF-vs-FRP, heavy-SG, 110%-bund, or 40HQ oversize red flags triggered.`
      );
    } else {
      alerts.forEach((a) => {
        lines.push(`- **[${a.severity.toUpperCase()}] ${a.title}:** ${a.detail}`);
      });
    }

    lines.push(
      ``,
      `## 4. Next Verification & Handoff Links`,
      `- Polymer & welding standards reference (DVS 2205-1 / DVS 2207): ${THERMOPLASTIC_HUB_URL}`,
      `- Tank stamped drawing / DVS 2205 RFQ handoff: ${rfqHandoffUrl}`,
      `- Downstream acid-mist wet scrubber sizing relay: ${scrubberRelayUrl}`
    );

    return lines.join("\n");
  }

  function buildCsvExport(result, siteConfig) {
    const {
      state,
      acidMeta,
      matMeta,
      governingStdCode,
      dimsLabel,
      brimfulM3,
      workingM3,
      workingLiters,
      workingGal,
      liquidMassTons,
      pressureKpa,
      pressurePsi,
      wallThicknessMm,
      ribSpacingMm,
      minBundM3,
      rimExhaustM3h,
      rimExhaustCfm,
      hoodConfig,
      shippingHeadline,
      alerts,
      shareableUrl,
      rfqHandoffUrl,
      scrubberRelayUrl,
    } = result;

    const rows = [
      ["Parameter", "Value", "Unit / Engineering Note"],
      ["Hub", siteConfig.siteName, siteConfig.publisher.name],
      ["Mode", TAB_META[state.mode].label, governingStdCode],
      ["Generated_UTC", result.timestamp, "Client-side deterministic DVS 2205 screening"],
      ["Dimensions", dimsLabel, "200 mm freeboard applied"],
      ["Acid_Service", acidMeta.shortLabel, `SG = ${state.sg.toFixed(2)}`],
      ["Operating_Temp_C", state.tempC, "deg C"],
      ["Shell_Material", matMeta.code, matMeta.label],
      ["Working_Volume_m3", workingM3.toFixed(2), `${Math.round(workingLiters)} L / ${Math.round(workingGal)} US gal`],
      ["Brimful_Volume_m3", brimfulM3.toFixed(2), "m3"],
      ["Liquid_Mass_MetricTons", liquidMassTons.toFixed(2), "t"],
      ["Bottom_Hydrostatic_kPa", pressureKpa.toFixed(2), `${pressurePsi.toFixed(2)} psi`],
      ["Preliminary_Wall_mm", wallThicknessMm, `${governingStdCode} preliminary plate/base thickness`],
      ["Girth_Rib_Spacing_mm", ribSpacingMm || "N/A (Cylindrical)", "PP-encapsulated steel girth ribs (rect tanks)"],
      ["Min_110pct_Bund_m3", minBundM3.toFixed(2), `EPA 40 CFR 264.175 (${state.containment})`],
      ["Rim_Or_Vent_Exhaust_m3h", rimExhaustM3h, `${rimExhaustCfm} CFM · ${hoodConfig}`],
      ["Shipping_40HQ_Status", shippingHeadline, "ISO 40HQ <=2200 mm W/D & <=11500 mm L cap"],
      ["FAT_Inspection", matMeta.sparkNote, "Factory Acceptance Testing gate"],
      [
        "Active_Flags",
        alerts.length ? alerts.map((a) => `${a.severity.toUpperCase()}:${a.code}`).join(" | ") : "NONE",
        alerts.length ? alerts.map((a) => a.title).join(" ; ") : "No active red flags",
      ],
      ["Shareable_State_URL", shareableUrl, "#hash link (zero query params)"],
      ["Tank_RFQ_Handoff_URL", rfqHandoffUrl, "Transparent #hash prefill to pickling-tank.com"],
      ["Scrubber_Relay_URL", scrubberRelayUrl, "Downstream acid-mist scrubber sizing relay"],
    ];

    return rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
  }

  function buildJsonExport(result, siteConfig) {
    const payload = {
      schema: "hub-pickling-tank.dvs2205-workbench.v1",
      mode: result.state.mode,
      governingStandard: result.governingStdCode,
      generatedAt: result.timestamp,
      source: {
        hub: siteConfig.siteName,
        version: siteConfig.version,
        publisher: siteConfig.publisher.name,
        parentOrganization: siteConfig.publisher.parentOrganization,
        license: siteConfig.license,
      },
      inputs: result.state,
      hydraulicsAndSizing: {
        dimensions: result.dimsLabel,
        workingDepthMm: result.workingDepthMm,
        surfaceAreaM2: Number(result.surfaceAreaM2.toFixed(2)),
        workingVolumeM3: Number(result.workingM3.toFixed(2)),
        workingVolumeLiters: Math.round(result.workingLiters),
        workingVolumeUsGal: Math.round(result.workingGal),
        brimfulVolumeM3: Number(result.brimfulM3.toFixed(2)),
        liquidMassMetricTons: Number(result.liquidMassTons.toFixed(2)),
        bottomPressureKpa: Number(result.pressureKpa.toFixed(2)),
        bottomPressurePsi: Number(result.pressurePsi.toFixed(2)),
        preliminaryWallMm: result.wallThicknessMm,
        girthRibSpacingMm: result.ribSpacingMm,
        minBundVolumeM3: Number(result.minBundM3.toFixed(2)),
        rimOrVentExhaustM3h: result.rimExhaustM3h,
        rimOrVentExhaustCfm: result.rimExhaustCfm,
        hoodConfiguration: result.hoodConfig,
        collarDiaMm: result.collarDiaMm,
        shipping40hqOversize: result.is40hqOversize,
        shippingStatus: result.shippingHeadline,
      },
      alerts: result.alerts,
      links: {
        shareableStateUrl: result.shareableUrl,
        tankRfqHandoffUrl: result.rfqHandoffUrl,
        scrubberRelayUrl: result.scrubberRelayUrl,
        flagshipRelayUrl: result.flagshipRelayUrl,
        thermoplasticStandardsUrl: THERMOPLASTIC_HUB_URL,
      },
    };
    return JSON.stringify(payload, null, 2);
  }

  function renderWorkbenchShell(container, mode) {
    const existingMount =
      container.querySelector("[data-screener-root]") ||
      container.querySelector("[data-screener-mount]") ||
      container.querySelector(".screener-interactive-mount");

    const hasTopbar = Boolean(container.querySelector(".screener-topbar"));

    let mountEl = existingMount;
    if (!mountEl) {
      mountEl = document.createElement("div");
      mountEl.className = "screener-interactive-mount";
      mountEl.setAttribute("data-screener-root", "");
      const topbar = container.querySelector(".screener-topbar");
      if (topbar && topbar.parentNode === container) {
        topbar.insertAdjacentElement("afterend", mountEl);
      } else {
        container.insertBefore(mountEl, container.firstChild);
      }
    }

    const acidOptions = Object.keys(ACID_PRESETS)
      .map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(ACID_PRESETS[k].label)}</option>`)
      .join("");

    const matOptions = MATERIAL_ORDER.map(
      (k) => `<option value="${escapeHtml(k)}">${escapeHtml(MATERIAL_PROPS[k].label)}</option>`
    ).join("");

    const tabButtonsHtml = Object.keys(TAB_META)
      .map((tabId) => {
        const meta = TAB_META[tabId];
        return `<button type="button" role="tab" class="screener-tab" id="tk-tab-${escapeHtml(
          tabId
        )}" data-tk-tab="${escapeHtml(tabId)}" aria-selected="false" aria-controls="tk-panel-${escapeHtml(
          tabId
        )}">${escapeHtml(meta.label)}</button>`;
      })
      .join("");

    mountEl.innerHTML = `
      <div class="screener-tabbar">
        <div class="screener-tabs" role="tablist" aria-label="Tank geometry calculator mode">
          ${tabButtonsHtml}
        </div>
        <div class="screener-tabbar-utils no-print">
          <span class="mono screener-basis-tag">DVS 2205 · EPA 264.175 · ACGIH VS-70</span>
          <button type="button" class="btn-text-util" id="tk-reset-btn">Reset Defaults</button>
        </div>
      </div>

      <div class="screener-workbench" data-mode="${escapeHtml(mode)}">
        <form class="screener-inputs" id="geo-tank-form" novalidate aria-label="Pickling tank engineering parameters">
          <div class="input-group-block">
            <p class="input-group-title">01 · Tank Geometry</p>

            <!-- Geometry Panel 1: Rectangular Pickling Tank -->
            <div id="tk-panel-rect" class="screener-tabpanel" role="tabpanel" aria-labelledby="tk-tab-rect" data-tk-panel="rect">
              <div class="screener-form-grid">
                <div class="screener-field">
                  <label for="tk-rect-l">Length L</label>
                  <div class="input-with-unit">
                    <input id="tk-rect-l" name="rectL" type="number" min="1000" max="15000" step="100" inputmode="numeric" required>
                    <span class="input-unit mono">mm</span>
                  </div>
                </div>
                <div class="screener-field">
                  <label for="tk-rect-w">Width W</label>
                  <div class="input-with-unit">
                    <input id="tk-rect-w" name="rectW" type="number" min="600" max="3500" step="50" inputmode="numeric" required>
                    <span class="input-unit mono">mm</span>
                  </div>
                </div>
                <div class="screener-field">
                  <label for="tk-rect-h">Total Depth H</label>
                  <div class="input-with-unit">
                    <input id="tk-rect-h" name="rectH" type="number" min="800" max="3000" step="50" inputmode="numeric" required>
                    <span class="input-unit mono">mm</span>
                  </div>
                </div>
                <div class="screener-field">
                  <label for="tk-rim">Rim Exhaust Hood</label>
                  <select id="tk-rim" name="rimExhaust">
                    <option value="yes">Enabled (ACGIH VS-70)</option>
                    <option value="no">Covered / Unventilated</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- Geometry Panel 2: Vertical Cylindrical Storage Tank -->
            <div id="tk-panel-cyl" class="screener-tabpanel" role="tabpanel" aria-labelledby="tk-tab-cyl" data-tk-panel="cyl" hidden>
              <div class="screener-form-grid">
                <div class="screener-field">
                  <label for="tk-cyl-d">Diameter D</label>
                  <div class="input-with-unit">
                    <input id="tk-cyl-d" name="cylD" type="number" min="1000" max="4200" step="100" inputmode="numeric" required>
                    <span class="input-unit mono">mm</span>
                  </div>
                </div>
                <div class="screener-field">
                  <label for="tk-cyl-h">Shell Height H</label>
                  <div class="input-with-unit">
                    <input id="tk-cyl-h" name="cylH" type="number" min="1500" max="8000" step="100" inputmode="numeric" required>
                    <span class="input-unit mono">mm</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="input-group-block">
            <p class="input-group-title">02 · Chemical Duty &amp; Shell</p>
            <div class="screener-form-grid">
              <div class="screener-field screener-field-full">
                <label for="tk-acid">Acid / Chemical Bath Service</label>
                <select id="tk-acid" name="acid">${acidOptions}</select>
              </div>
              <div class="screener-field">
                <label for="tk-sg">Specific Gravity</label>
                <div class="input-with-unit">
                  <input id="tk-sg" name="sg" type="number" min="0.80" max="2.20" step="0.01" inputmode="decimal" required>
                  <span class="input-unit mono">SG</span>
                </div>
              </div>
              <div class="screener-field">
                <label for="tk-temp">Bath Temperature</label>
                <div class="input-with-unit">
                  <input id="tk-temp" name="tempC" type="number" min="20" max="95" step="1" inputmode="numeric" required>
                  <span class="input-unit mono">&deg;C</span>
                </div>
              </div>
              <div class="screener-field screener-field-full">
                <label for="tk-mat">Tank Shell Material</label>
                <select id="tk-mat" name="material">${matOptions}</select>
              </div>
            </div>
          </div>

          <div class="input-group-block">
            <p class="input-group-title">03 · Containment &amp; Basis</p>
            <div class="screener-form-grid">
              <div class="screener-field screener-field-full">
                <label for="tk-bund">Secondary Containment (EPA 40 CFR 264.175)</label>
                <select id="tk-bund" name="containment">
                  <option value="bunded-110">110% Secondary Bund / Double-Wall Interstitial</option>
                  <option value="single-wall">Single-Wall Tank Only (No Bund)</option>
                </select>
              </div>
            </div>
            <p class="input-basis-note mono">Freeboard: 200 mm · Deflection &le; L/300</p>
          </div>
        </form>

        <div class="screener-outputs din-datasheet" id="tk-outputs" aria-live="polite">
          <div class="datasheet-header" id="tk-sheet-head">
            <span class="datasheet-doc-label">Preliminary Engineering Calculation Sheet</span>
            <span class="datasheet-code-stamp mono" id="tk-code-stamp">DVS-2205-5</span>
          </div>

          <div class="screener-kpi-grid" id="tk-kpi-grid"></div>
          <div class="datasheet-ledger-wrap" id="tk-spec-summary"></div>
          <div class="screener-alerts" id="tk-alerts"></div>

          <div class="screener-handoff" id="tk-handoff">
            <p id="tk-handoff-copy">
              <strong>Need stamped DVS 2205 calculations, 25 kV spark FAT, or a matched wet scrubber?</strong>
              Transfers your calculated tank dimensions and acid duty directly to engineering review.
            </p>
            <div class="screener-action-bar">
              <div class="screener-handoff-actions" id="tk-handoff-links"></div>
              <details class="export-dropdown" id="tk-exports">
                <summary class="btn btn-outline btn-sm">Export Datasheet &#9662;</summary>
                <div class="export-dropdown-menu" role="group" aria-label="Export tank engineering summary">
                  <button type="button" class="export-menu-item" data-tk-export="markdown">Copy Markdown Brief</button>
                  <button type="button" class="export-menu-item" data-tk-export="csv">Download CSV Spec</button>
                  <button type="button" class="export-menu-item" data-tk-export="json">Download JSON Spec</button>
                  <button type="button" class="export-menu-item" data-tk-export="hash">Copy Shareable State Link</button>
                  <div class="export-menu-extra" id="tk-export-extra"></div>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>
    `;

    const noJsHints = container.querySelectorAll("[data-screener-noscript-notice]");
    noJsHints.forEach((node) => {
      node.hidden = true;
    });

    return mountEl;
  }

  function updateWorkbenchView(mountEl, result, siteConfig, mode) {
    const {
      state,
      acidMeta,
      matMeta,
      governingStdCode,
      brimfulM3,
      workingM3,
      workingLiters,
      workingGal,
      liquidMassTons,
      pressureKpa,
      pressurePsi,
      wallThicknessMm,
      ribSpacingMm,
      minBundM3,
      rimExhaustM3h,
      rimExhaustCfm,
      hoodConfig,
      collarDiaMm,
      shippingBadgeClass,
      shippingHeadline,
      alerts,
      stateHash,
      rfqHandoffUrl,
      scrubberRelayUrl,
      flagshipRelayUrl,
    } = result;

    // Sync tabs & panels
    mountEl.querySelectorAll("[data-tk-tab]").forEach((btn) => {
      const isSelected = btn.getAttribute("data-tk-tab") === state.mode;
      btn.setAttribute("aria-selected", isSelected ? "true" : "false");
      btn.setAttribute("tabindex", isSelected ? "0" : "-1");
      btn.classList.toggle("is-active", isSelected);
    });
    mountEl.querySelectorAll("[data-tk-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-tk-panel") !== state.mode;
    });

    const codeStamp = mountEl.querySelector("#tk-code-stamp");
    const kpiGrid = mountEl.querySelector("#tk-kpi-grid");
    const specSummary = mountEl.querySelector("#tk-spec-summary");
    const alertsBox = mountEl.querySelector("#tk-alerts");
    const handoffCopy = mountEl.querySelector("#tk-handoff-copy");
    const handoffLinks = mountEl.querySelector("#tk-handoff-links");
    const exportExtra = mountEl.querySelector("#tk-export-extra");

    if (codeStamp) {
      codeStamp.textContent = `${governingStdCode} · ${matMeta.code} · ${state.tempC}°C`;
    }

    const bundStatusHtml =
      state.containment === "bunded-110"
        ? `<span class="status-inline status-ok">EPA 110% OK</span>`
        : `<span class="status-inline status-warn">No Bund</span>`;

    const shipStatusCls = shippingBadgeClass === "badge-ok" ? "status-ok" : "status-warn";
    const shipStatusHtml = `<span class="status-inline ${shipStatusCls}">${escapeHtml(shippingHeadline)}</span>`;

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="screener-kpi-card">
          <span class="screener-kpi-label">Working Volume</span>
          <span class="screener-kpi-val mono">${escapeHtml(workingM3.toFixed(2))} m³</span>
          <span class="screener-kpi-sub mono">${escapeHtml(formatNumber(workingLiters, 0))} L · ${escapeHtml(
        liquidMassTons.toFixed(1)
      )} t</span>
        </div>

        <div class="screener-kpi-card">
          <span class="screener-kpi-label">${escapeHtml(governingStdCode)} Wall</span>
          <span class="screener-kpi-val mono">${escapeHtml(String(wallThicknessMm))} mm</span>
          <span class="screener-kpi-sub mono">${escapeHtml(pressureKpa.toFixed(1))} kPa · ${
        ribSpacingMm ? `Ribs ~${escapeHtml(String(ribSpacingMm))} mm` : "Stepped shell"
      }</span>
        </div>

        <div class="screener-kpi-card">
          <span class="screener-kpi-label">110% Bund Min.</span>
          <span class="screener-kpi-val mono">&ge; ${escapeHtml(minBundM3.toFixed(2))} m³</span>
          <span class="screener-kpi-sub">${bundStatusHtml}</span>
        </div>

        <div class="screener-kpi-card">
          <span class="screener-kpi-label">${
            state.mode === "rect" ? "Rim Exhaust (VS-70)" : "Tank Vent Airflow"
          }</span>
          <span class="screener-kpi-val mono">${
            rimExhaustM3h > 0 ? `${escapeHtml(formatNumber(rimExhaustM3h, 0))} m³/h` : "Disabled"
          }</span>
          <span class="screener-kpi-sub mono">${
            rimExhaustM3h > 0 ? `${escapeHtml(formatNumber(rimExhaustCfm, 0))} CFM` : "Covered bath"
          }</span>
        </div>
      `;
    }

    if (specSummary) {
      const dimLabel =
        state.mode === "rect"
          ? `${formatNumber(state.rectL, 0)} × ${formatNumber(state.rectW, 0)} × ${formatNumber(
              state.rectH,
              0
            )} mm`
          : `Ø${formatNumber(state.cylD, 0)} × ${formatNumber(state.cylH, 0)} mm`;

      specSummary.innerHTML = `
        <table class="calc-ledger" aria-label="Preliminary engineering calculation ledger">
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col" class="num-col">Calculated Output</th>
              <th scope="col">Engineering Basis &amp; Code</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Geometry &amp; Brimful Cap.</th>
              <td class="num-col mono">${escapeHtml(brimfulM3.toFixed(2))} m³ (${escapeHtml(
        formatNumber(workingGal, 0)
      )} gal)</td>
              <td>${escapeHtml(dimLabel)} · 200 mm freeboard</td>
            </tr>
            <tr>
              <th scope="row">Base Hydrostatic Head</th>
              <td class="num-col mono">${escapeHtml(pressureKpa.toFixed(1))} kPa (${escapeHtml(
        pressurePsi.toFixed(2)
      )} psi)</td>
              <td>P = &rho;&middot;g&middot;h at SG ${escapeHtml(state.sg.toFixed(2))} · ${escapeHtml(
        liquidMassTons.toFixed(1)
      )} t liquid mass</td>
            </tr>
            <tr>
              <th scope="row">Reinforcement &amp; Bow</th>
              <td class="num-col mono">${
                ribSpacingMm
                  ? `~${escapeHtml(String(ribSpacingMm))} mm rib pitch`
                  : "Stepped cylinder"
              }</td>
              <td>${escapeHtml(governingStdCode)} · Wall deflection &le; L/300</td>
            </tr>
            <tr>
              <th scope="row">40HQ Container Fit</th>
              <td class="num-col">${shipStatusHtml}</td>
              <td>Monolithic cutoff: W/OD &le; 2,200 mm &amp; L &le; 11,500 mm</td>
            </tr>
            <tr>
              <th scope="row">${
                state.mode === "rect" ? "Hood &amp; Collar Spec" : "Vent &amp; Collar Spec"
              }</th>
              <td class="num-col mono">${
                collarDiaMm > 0 ? `Collar ~DN${escapeHtml(String(collarDiaMm))}` : "Not sized"
              }</td>
              <td>${escapeHtml(hoodConfig)}</td>
            </tr>
            <tr>
              <th scope="row">Process &amp; Resin Check</th>
              <td class="num-col mono">${escapeHtml(matMeta.code)} / ${escapeHtml(
        acidMeta.shortLabel
      )}</td>
              <td>${escapeHtml(acidMeta.note)} See <a href="${escapeHtml(
        THERMOPLASTIC_HUB_URL
      )}" target="_blank" rel="noopener noreferrer">Thermoplastic Standards Hub &nearr;</a></td>
            </tr>
            <tr>
              <th scope="row">Pre-Shipment FAT Gate</th>
              <td class="num-col mono">25 kV + 24h Hydro</td>
              <td>${escapeHtml(matMeta.sparkNote)}</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    if (alertsBox) {
      if (!alerts.length) {
        alertsBox.innerHTML = `
          <div class="gate-row gate-ok">
            <span class="gate-code mono">PASS</span>
            <div class="gate-body">
              <strong>All 5 DVS 2205, Chemical, 110% Bund &amp; 40HQ Gates Clear</strong>
              <p>Within conservative preliminary screening limits. Confirm live thermal upset peaks, crane impact loads, and exact chemical trace species before final FEA sign-off.</p>
            </div>
          </div>
        `;
      } else {
        alertsBox.innerHTML = alerts
          .map((alert) => {
            const cls =
              alert.severity === "danger"
                ? "gate-danger"
                : alert.severity === "warn"
                ? "gate-warn"
                : "gate-info";
            const tag = alert.severity === "danger" ? "CRITICAL" : alert.severity === "warn" ? "CHECK" : "INFO";
            return `
              <div class="gate-row ${cls}">
                <span class="gate-code mono">${tag}</span>
                <div class="gate-body">
                  <strong>${escapeHtml(alert.title)}</strong>
                  <p>${escapeHtml(alert.detail)}</p>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }

    if (handoffLinks) {
      const domainLabel = String(siteConfig.publisher.divisionDomain || "pickling-tank.com").replace(
        /^https?:\/\//i,
        ""
      );
      const scrubberBtnLabel =
        state.mode === "rect" && rimExhaustM3h > 0
          ? `Size ${formatNumber(rimExhaustM3h, 0)} m³/h Wet Scrubber →`
          : `Size Tank Vent Scrubber →`;

      if (handoffCopy) {
        handoffCopy.innerHTML = `
          <strong>Need stamped DVS 2205 rib drawings, 25 kV spark FAT, or a matched wet scrubber?</strong>
          Transfers your calculated tank dimensions and acid duty directly into the <code>${escapeHtml(
            domainLabel
          )}</code> quote form, or relays rim exhaust to the Wet Scrubber Hub.
        `;
      }

      handoffLinks.innerHTML = `
        <a class="btn btn-primary" href="${escapeHtml(
          rfqHandoffUrl
        )}" target="_blank" rel="noopener">Request Tank Quote &rarr;</a>
        <a class="relay-link" href="${escapeHtml(
          scrubberRelayUrl
        )}" target="_blank" rel="noopener">${escapeHtml(scrubberBtnLabel)}</a>
      `;

      if (exportExtra) {
        const compactFullLink =
          mode === "compact"
            ? `<a class="export-menu-link" href="${escapeHtml(
                `${siteConfig.basePath}/standards/#${stateHash}`
              )}">Open Full Tank Standards &rarr;</a>`
            : "";
        exportExtra.innerHTML = `
          <hr class="export-menu-divider">
          ${compactFullLink}
          <a class="export-menu-link" href="${escapeHtml(
            flagshipRelayUrl
          )}" target="_blank" rel="noopener">Full-Line Turnkey (Plastic-XC) &rarr;</a>
        `;
      }
    }
  }

  async function initTankWorkbench(siteConfig) {
    const container =
      document.getElementById("geo-tank-screener") ||
      document.getElementById("geo-compliance-screener");
    if (!container) return;

    const dataset = await loadTankStandardsDataset(siteConfig);
    const mode = (container.dataset.screenerMode || "full").toLowerCase();
    const mountEl = renderWorkbenchShell(container, mode);

    const rectLEl = mountEl.querySelector("#tk-rect-l");
    const rectWEl = mountEl.querySelector("#tk-rect-w");
    const rectHEl = mountEl.querySelector("#tk-rect-h");
    const rimEl = mountEl.querySelector("#tk-rim");
    const cylDEl = mountEl.querySelector("#tk-cyl-d");
    const cylHEl = mountEl.querySelector("#tk-cyl-h");
    const acidEl = mountEl.querySelector("#tk-acid");
    const sgEl = mountEl.querySelector("#tk-sg");
    const tempEl = mountEl.querySelector("#tk-temp");
    const matEl = mountEl.querySelector("#tk-mat");
    const bundEl = mountEl.querySelector("#tk-bund");
    const resetBtn = mountEl.querySelector("#tk-reset-btn");

    let activeTab = "rect";
    let currentResult = null;

    function applyStateToInputs(state) {
      activeTab = state.mode;
      if (rectLEl) rectLEl.value = String(state.rectL);
      if (rectWEl) rectWEl.value = String(state.rectW);
      if (rectHEl) rectHEl.value = String(state.rectH);
      if (rimEl) rimEl.value = state.rimExhaust;
      if (cylDEl) cylDEl.value = String(state.cylD);
      if (cylHEl) cylHEl.value = String(state.cylH);
      if (acidEl) acidEl.value = state.acid;
      if (sgEl) sgEl.value = state.sg.toFixed(2);
      if (tempEl) tempEl.value = String(state.tempC);
      if (matEl) matEl.value = state.material;
      if (bundEl) bundEl.value = state.containment;
    }

    function readStateFromInputs() {
      const def = siteConfig.screenerDefaults;
      return sanitizeTankState(
        {
          mode: activeTab,
          rectL: rectLEl ? rectLEl.value : def.lengthMm ?? def.rectL,
          rectW: rectWEl ? rectWEl.value : def.widthMm ?? def.rectW,
          rectH: rectHEl ? rectHEl.value : def.depthMm ?? def.rectH,
          rimExhaust: rimEl ? rimEl.value : def.rimExhaust,
          cylD: cylDEl ? cylDEl.value : def.diameterMm ?? def.cylD,
          cylH: cylHEl ? cylHEl.value : def.cylHeightMm ?? def.cylH,
          acid: acidEl ? acidEl.value : def.acidService ?? def.acid,
          sg: sgEl ? sgEl.value : def.specificGravity ?? def.sg,
          tempC: tempEl ? tempEl.value : def.tempC,
          material: matEl ? matEl.value : def.material,
          containment: bundEl ? bundEl.value : def.containment,
        },
        def
      );
    }

    function recompute() {
      const state = readStateFromInputs();
      currentResult = evaluateTankWorkbench(state, dataset, siteConfig);
      updateWorkbenchView(mountEl, currentResult, siteConfig, mode);
    }

    // Auto-update editable SG when user switches acid preset
    if (acidEl && sgEl) {
      acidEl.addEventListener("change", () => {
        const preset = ACID_PRESETS[acidEl.value];
        if (preset) {
          sgEl.value = preset.defaultSg.toFixed(2);
        }
      });
    }

    // Accessible tab switching + arrow keys
    const tabList = mountEl.querySelector(".screener-tabs");
    const tabOrder = Object.keys(TAB_META);
    if (tabList) {
      tabList.addEventListener("click", (evt) => {
        const btn = evt.target && evt.target.closest("[data-tk-tab]");
        if (!btn) return;
        const next = btn.getAttribute("data-tk-tab");
        if (!TAB_META[next]) return;
        activeTab = next;
        recompute();
      });

      tabList.addEventListener("keydown", (evt) => {
        const currentBtn = evt.target && evt.target.closest("[data-tk-tab]");
        if (!currentBtn) return;
        const idx = tabOrder.indexOf(currentBtn.getAttribute("data-tk-tab"));
        if (idx < 0) return;

        let nextIdx = -1;
        if (evt.key === "ArrowRight") nextIdx = (idx + 1) % tabOrder.length;
        else if (evt.key === "ArrowLeft") nextIdx = (idx - 1 + tabOrder.length) % tabOrder.length;
        else if (evt.key === "Home") nextIdx = 0;
        else if (evt.key === "End") nextIdx = tabOrder.length - 1;

        if (nextIdx >= 0) {
          evt.preventDefault();
          activeTab = tabOrder[nextIdx];
          recompute();
          const nextBtn = mountEl.querySelector(`[data-tk-tab="${activeTab}"]`);
          if (nextBtn) nextBtn.focus();
        }
      });
    }

    // Restore from #hash if present, else use siteConfig.screenerDefaults
    const initialHash = parseHashParams(window.location.hash);
    const initialState = sanitizeTankState(
      initialHash || siteConfig.screenerDefaults,
      siteConfig.screenerDefaults
    );
    applyStateToInputs(initialState);
    recompute();
    if (initialHash && typeof container.scrollIntoView === "function") {
      try {
        container.scrollIntoView({ behavior: "auto", block: "start" });
      } catch {
        // Ignore scroll errors
      }
    }

    const form = mountEl.querySelector("#geo-tank-form");
    if (form) {
      form.addEventListener("input", recompute);
      form.addEventListener("change", recompute);
      form.addEventListener("submit", (evt) => {
        evt.preventDefault();
        recompute();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const defaultState = sanitizeTankState(
          Object.assign({}, siteConfig.screenerDefaults, { mode: activeTab }),
          siteConfig.screenerDefaults
        );
        applyStateToInputs(defaultState);
        recompute();
        announceStatus("Tank calculator inputs reset to defaults.");
      });
    }

    window.addEventListener("hashchange", () => {
      const parsed = parseHashParams(window.location.hash);
      if (!parsed) return;
      const nextState = sanitizeTankState(parsed, siteConfig.screenerDefaults);
      applyStateToInputs(nextState);
      recompute();
      announceStatus("Tank screening parameters restored from URL hash.");
    });

    // Zero-login export buttons
    const exportsWrap = mountEl.querySelector("#tk-exports");
    if (exportsWrap) {
      exportsWrap.addEventListener("click", async (evt) => {
        const btn = evt.target && evt.target.closest("[data-tk-export]");
        if (!btn || !currentResult) return;

        const kind = btn.getAttribute("data-tk-export");
        const safeMode = currentResult.state.mode;
        const safeAcid = currentResult.state.acid;

        if (kind === "markdown") {
          const md = buildMarkdownExport(currentResult, siteConfig);
          const ok = await copyToClipboard(md);
          if (ok) {
            flashButtonFeedback(btn, "Copied Markdown!");
            announceStatus("Copied Markdown tank engineering brief to clipboard.");
          }
        } else if (kind === "csv") {
          const csv = buildCsvExport(currentResult, siteConfig);
          downloadTextFile(
            `dvs2205-tank-${safeMode}-${safeAcid}.csv`,
            csv,
            "text/csv;charset=utf-8"
          );
          flashButtonFeedback(btn, "CSV Downloaded");
          announceStatus("Downloaded CSV tank specification.");
        } else if (kind === "json") {
          const json = buildJsonExport(currentResult, siteConfig);
          downloadTextFile(
            `dvs2205-tank-${safeMode}-${safeAcid}.json`,
            json,
            "application/json;charset=utf-8"
          );
          flashButtonFeedback(btn, "JSON Downloaded");
          announceStatus("Downloaded JSON tank specification.");
        } else if (kind === "hash") {
          try {
            if (window.history && typeof window.history.replaceState === "function") {
              window.history.replaceState(null, "", `#${currentResult.stateHash}`);
            }
          } catch {
            // Safe ignore on restricted origins
          }
          const ok = await copyToClipboard(currentResult.shareableUrl);
          if (ok) {
            flashButtonFeedback(btn, "Copied #hash URL!");
            announceStatus("Copied shareable #hash link to clipboard.");
          }
        }
      });
    }
  }

  // =========================================================================
  // 2. Global Instant Table Filter ([data-table-filter])
  // =========================================================================

  function resolveTargetTable(inputEl) {
    const rawTarget = (inputEl.getAttribute("data-table-filter") || "").trim();
    if (rawTarget) {
      const byId = document.getElementById(rawTarget.replace(/^#/, ""));
      if (byId && byId.tagName === "TABLE") return byId;
      try {
        const bySelector = document.querySelector(rawTarget);
        if (bySelector && bySelector.tagName === "TABLE") return bySelector;
      } catch {
        // Ignore invalid CSS selector
      }
    }
    const scope = inputEl.closest("section, .section, main") || document;
    return scope.querySelector("table");
  }

  function initTableFilters() {
    const inputs = document.querySelectorAll("input[data-table-filter]");
    if (!inputs.length) return;

    inputs.forEach((input) => {
      const table = resolveTargetTable(input);
      if (!table || !table.tBodies || !table.tBodies.length) return;

      const tbody = table.tBodies[0];
      const dataRows = Array.from(tbody.querySelectorAll("tr")).filter(
        (tr) => !tr.classList.contains("table-filter-empty")
      );
      const total = dataRows.length;
      if (!total) return;

      const tableId = table.id || "";
      const countEl =
        (tableId && document.querySelector(`[data-table-count="${CSS.escape(tableId)}"]`)) ||
        (input.closest(".table-filter-bar") &&
          input.closest(".table-filter-bar").querySelector("[data-table-count]")) ||
        null;

      const colCount =
        (table.tHead && table.tHead.rows[0] && table.tHead.rows[0].cells.length) ||
        (dataRows[0] && dataRows[0].cells.length) ||
        1;

      let emptyRow = tbody.querySelector("tr.table-filter-empty");
      if (!emptyRow) {
        emptyRow = document.createElement("tr");
        emptyRow.className = "table-filter-empty";
        emptyRow.hidden = true;
        const td = document.createElement("td");
        td.colSpan = colCount;
        td.style.textAlign = "center";
        td.style.padding = "1.25rem";
        td.style.color = "var(--ink-muted)";
        td.textContent = "No matching rows found. Clear the filter to view all entries.";
        emptyRow.appendChild(td);
        tbody.appendChild(emptyRow);
      }

      const applyFilter = () => {
        const query = input.value.trim().toLowerCase();
        const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
        let visibleCount = 0;

        dataRows.forEach((row) => {
          if (!tokens.length) {
            row.hidden = false;
            visibleCount += 1;
            return;
          }
          const haystack = `${row.getAttribute("data-search") || ""} ${
            row.textContent || ""
          }`.toLowerCase();
          const matched = tokens.every((tok) => haystack.includes(tok));
          row.hidden = !matched;
          if (matched) visibleCount += 1;
        });

        emptyRow.hidden = visibleCount > 0;
        if (countEl) {
          countEl.textContent =
            visibleCount === total
              ? `Showing all ${total} entries`
              : `Showing ${visibleCount} of ${total} entries`;
        }
      };

      input.addEventListener("input", applyFilter);
      input.addEventListener("search", applyFilter);
      input.addEventListener("keydown", (evt) => {
        if (evt.key === "Escape" && input.value) {
          input.value = "";
          applyFilter();
        }
      });

      applyFilter();
    });
  }

  // =========================================================================
  // 3. One-Click Citation Copy ([data-copy-citation])
  // =========================================================================

  function getPageCitationMeta(btn, siteConfig) {
    const h1 = document.querySelector("main h1, article h1, h1");
    const rawTitle =
      btn.getAttribute("data-citation-title") ||
      (h1 && h1.textContent.trim()) ||
      siteConfig.pageTitle ||
      document.title ||
      siteConfig.siteName;

    const url =
      btn.getAttribute("data-citation-url") ||
      siteConfig.pageUrl ||
      (window.location.href ? window.location.href.split("#")[0].split("?")[0] : "");

    const timeEl = document.querySelector("time[datetime]");
    const dateStr =
      btn.getAttribute("data-citation-date") ||
      (timeEl && timeEl.getAttribute("datetime")) ||
      siteConfig.lastUpdated ||
      new Date().toISOString().slice(0, 10);

    const parsedDate = new Date(dateStr);
    const validDate = !Number.isNaN(parsedDate.getTime());
    const year = validDate
      ? String(parsedDate.getUTCFullYear())
      : String(new Date().getUTCFullYear());
    const monthYear = validDate
      ? `${MONTH_NAMES[parsedDate.getUTCMonth()]} ${year}`
      : year;

    const org = siteConfig.publisher.parentOrganization || "XICHENG EP LTD";
    const division = siteConfig.publisher.name || "XICHENG EP Tank Engineering";
    const siteName = siteConfig.siteName || "Pickling Tank Engineering Hub";
    const version = siteConfig.version || "1.0.0";
    const license = siteConfig.license || "CC-BY-4.0";

    const slugSource =
      rawTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 32) || "reference";

    return {
      title: rawTitle.replace(/\s+/g, " ").trim(),
      url,
      dateStr,
      year,
      monthYear,
      org,
      division,
      siteName,
      version,
      license,
      bibtexKey: `xicheng_${year}_${slugSource}`,
    };
  }

  function formatCitation(format, meta) {
    switch (format) {
      case "apa":
        return `${meta.org} (${meta.division}). (${meta.year}). ${meta.title} [Technical Reference]. ${meta.siteName}. ${meta.url}`;
      case "ieee":
        return `${meta.org}, "${meta.title}," ${meta.siteName}, ver. ${meta.version}, ${meta.monthYear}. [Online]. Available: ${meta.url}`;
      case "bibtex":
        return [
          `@misc{${meta.bibtexKey},`,
          `  author       = {{${meta.org}}},`,
          `  title        = {{${meta.title}}},`,
          `  howpublished = {${meta.siteName}},`,
          `  year         = {${meta.year}},`,
          `  note         = {Version ${meta.version}, updated ${meta.dateStr}, License: ${meta.license}},`,
          `  url          = {${meta.url}}`,
          `}`,
        ].join("\n");
      case "markdown":
      case "md":
        return `[${meta.title} — ${meta.siteName}](${meta.url})`;
      case "url":
        return meta.url;
      default:
        return `${meta.title} — ${meta.org} (${meta.url})`;
    }
  }

  function initCitationButtons(siteConfig) {
    const buttons = document.querySelectorAll("[data-copy-citation]");
    if (!buttons.length) return;

    buttons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const format = (btn.getAttribute("data-copy-citation") || "apa").trim().toLowerCase();
        const explicitText = btn.getAttribute("data-citation-text");
        const meta = getPageCitationMeta(btn, siteConfig);
        const text = explicitText || formatCitation(format, meta);

        const ok = await copyToClipboard(text);
        if (ok) {
          const labelMap = {
            apa: "Copied APA!",
            ieee: "Copied IEEE!",
            bibtex: "Copied BibTeX!",
            markdown: "Copied MD!",
            md: "Copied MD!",
            url: "Copied URL!",
          };
          flashButtonFeedback(btn, labelMap[format] || "Copied!");
          announceStatus(`Copied ${format.toUpperCase()} citation to clipboard.`);
        }

        const preview = document.querySelector("[data-citation-preview]");
        if (preview) {
          preview.textContent = text;
        }
      });
    });
  }

  // =========================================================================
  // 4. Accessible FAQ Search & Category Filter (/faq/)
  // =========================================================================

  function initFaqFilter() {
    const faqItems = Array.from(document.querySelectorAll(".faq-item, [data-faq-item]"));
    if (!faqItems.length) return;

    const searchInput =
      document.getElementById("faq-search-input") ||
      document.querySelector("input[data-faq-search]");

    const categoryButtons = Array.from(
      document.querySelectorAll("button[data-faq-category], a[data-faq-category]")
    ).filter((el) => !el.classList.contains("faq-item"));

    const countEl =
      document.getElementById("faq-result-count") ||
      document.querySelector("[data-faq-count]");

    const toggleAllBtn = document.querySelector("[data-faq-toggle-all]");

    const listContainer =
      document.getElementById("faq-list") ||
      document.querySelector(".faq-list") ||
      faqItems[0].parentElement;

    let emptyEl =
      document.getElementById("faq-empty-state") ||
      document.querySelector("[data-faq-empty]");

    if (!emptyEl && listContainer) {
      emptyEl = document.createElement("div");
      emptyEl.id = "faq-empty-state";
      emptyEl.className = "callout callout-info";
      emptyEl.hidden = true;
      emptyEl.innerHTML = `
        <span class="callout-title">No Matching Technical FAQs</span>
        <p style="margin-bottom: 0.6rem;">No FAQ entries matched your current search and category filter.</p>
        <button type="button" class="btn btn-sm" data-faq-reset>Reset FAQ Filters</button>
      `;
      listContainer.insertAdjacentElement("afterend", emptyEl);
    }

    let activeCategory = "all";
    const total = faqItems.length;

    function syncCategoryButtons() {
      categoryButtons.forEach((btn) => {
        const cat = (btn.getAttribute("data-faq-category") || "all").trim().toLowerCase();
        const isSelected = cat === activeCategory;
        btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
        btn.classList.toggle("is-active", isSelected);
      });
    }

    function applyFaqFilter() {
      const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
      const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
      let visible = 0;

      faqItems.forEach((item) => {
        const itemCat = (
          item.getAttribute("data-faq-category") ||
          item.getAttribute("data-category") ||
          ""
        )
          .trim()
          .toLowerCase();

        const catOk =
          activeCategory === "all" || activeCategory === "" || itemCat === activeCategory;

        const haystack = `${item.getAttribute("data-search-text") || ""} ${
          item.getAttribute("data-faq-search") || ""
        } ${item.textContent || ""}`.toLowerCase();
        const queryOk = !tokens.length || tokens.every((tok) => haystack.includes(tok));

        const show = catOk && queryOk;
        item.hidden = !show;
        if (show) {
          visible += 1;
          if (tokens.length) {
            if (item.tagName === "DETAILS") item.open = true;
            const nestedDetails = item.querySelector("details");
            if (nestedDetails) nestedDetails.open = true;
          }
        }
      });

      if (countEl) {
        countEl.textContent =
          visible === total
            ? `Showing all ${total} technical FAQs`
            : `Showing ${visible} of ${total} technical FAQs`;
      }

      if (emptyEl) {
        emptyEl.hidden = visible > 0;
      }
    }

    if (searchInput) {
      searchInput.addEventListener("input", applyFaqFilter);
      searchInput.addEventListener("search", applyFaqFilter);
      searchInput.addEventListener("keydown", (evt) => {
        if (evt.key === "Escape" && searchInput.value) {
          searchInput.value = "";
          applyFaqFilter();
        }
      });
    }

    categoryButtons.forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        if (btn.tagName === "A") evt.preventDefault();
        activeCategory =
          (btn.getAttribute("data-faq-category") || "all").trim().toLowerCase() || "all";
        syncCategoryButtons();
        applyFaqFilter();
      });
    });

    if (emptyEl) {
      emptyEl.addEventListener("click", (evt) => {
        if (!evt.target.closest("[data-faq-reset]")) return;
        activeCategory = "all";
        if (searchInput) searchInput.value = "";
        syncCategoryButtons();
        applyFaqFilter();
        if (searchInput) searchInput.focus();
      });
    }

    if (toggleAllBtn) {
      let expanded = false;
      toggleAllBtn.addEventListener("click", () => {
        expanded = !expanded;
        faqItems.forEach((item) => {
          if (item.hidden) return;
          if (item.tagName === "DETAILS") item.open = expanded;
          item.querySelectorAll("details").forEach((d) => {
            d.open = expanded;
          });
        });
        toggleAllBtn.textContent = expanded ? "Collapse All" : "Expand All";
        toggleAllBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
      });
    }

    syncCategoryButtons();
    applyFaqFilter();
  }

  // =========================================================================
  // 5. Optional Print Helper ([data-print-page])
  // =========================================================================

  function initPrintButtons() {
    const btns = document.querySelectorAll("[data-print-page]");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        try {
          window.print();
        } catch {
          // Ignore print errors
        }
      });
    });
  }

  // =========================================================================
  // 6. Accessible Popover Dismiss (Escape / Outside Click)
  // =========================================================================

  function initPopoverDismiss() {
    document.addEventListener("click", (evt) => {
      const openPopovers = document.querySelectorAll(
        "details.export-dropdown[open], details.cite-popover[open], details.mobile-nav-details[open]"
      );
      openPopovers.forEach((detailsEl) => {
        if (evt.target && !detailsEl.contains(evt.target)) {
          detailsEl.open = false;
        }
      });
    });

    document.addEventListener("keydown", (evt) => {
      if (evt.key !== "Escape") return;
      document
        .querySelectorAll(
          "details.export-dropdown[open], details.cite-popover[open], details.mobile-nav-details[open]"
        )
        .forEach((detailsEl) => {
          detailsEl.open = false;
        });
    });
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================

  function bootstrap() {
    const siteConfig = getSiteConfig();

    try {
      initTableFilters();
    } catch {
      // Fail silently on non-standard pages
    }

    try {
      initCitationButtons(siteConfig);
    } catch {
      // Fail silently
    }

    try {
      initFaqFilter();
    } catch {
      // Fail silently
    }

    try {
      initPrintButtons();
    } catch {
      // Fail silently
    }

    try {
      initPopoverDismiss();
    } catch {
      // Fail silently
    }

    try {
      initTankWorkbench(siteConfig);
    } catch {
      // Fail silently
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
