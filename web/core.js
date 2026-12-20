(() => {
  const STORAGE_KEY = 'hb_ios_v4_state';
  const LEGACY_STORAGE_KEY = 'hb_ios_v3_state';
  const IDB_NAME = 'hb_ios_v4_db';
  const IDB_VERSION = 2;

  const TDD_PROFILES = [
    { label: '高龄 · 肾损 · 消瘦 · 0.25 U/kg', factor: 0.25 },
    { label: '常规 · 0.40 U/kg', factor: 0.4 },
    { label: '肥胖 · 大剂量激素 · 0.55 U/kg', factor: 0.55 },
  ];

  const DEFAULT_PHONES = [
    { id: 'ph-lab', dept: '检验与危急值', name: '急诊检验科 / 临检', ext: '8101', note: '血气/电解质危急值复核与加急' },
    { id: 'ph-ecg', dept: '心电与影像', name: '心电图室 / 床旁移动机', ext: '8201', note: '胸痛/高钾床旁 12 导联呼叫' },
    { id: 'ph-ct', dept: '心电与影像', name: '急诊 CT / CTA / MRI 室', ext: '8205', note: '卒中绿道 CT、肺动脉/主动脉 CTA' },
    { id: 'ph-blood', dept: '急救支持', name: '输血科 / 血库', ext: '8301', note: '紧急交叉配血、红细胞/血小板/PCC' },
    { id: 'ph-icu', dept: '急救支持', name: '麻醉插管 / ICU 总住院', ext: '8999', note: '困难气道气管插管、床旁血透会诊' },
    { id: 'ph-pharm', dept: '药学', name: '住院中心药房', ext: '8401', note: '特殊抗菌药会诊审批与微泵规格核对' },
  ];

  const defaultState = {
    theme: 'auto',
    fontSize: 'md',
    abbrRuby: false,
    mySpecialty: '',
    currentRotation: '',
    rotationPlan: [],
    rotationPlanOverride: null,
    activePatientId: '',
    readerMode: 'quick', // 'quick' | 'full'
    bookmarks: [],
    lastRead: null,
    recentSearches: [],
    checklists: {},
    hospitalNotes: {},
    hospitalLabOverrides: {},
    hospitalDrugOverrides: {},
    phoneBook: DEFAULT_PHONES,
    flashcardMastered: {},
    activeTimers: [],
    timerBarCollapsed: false,
    calcTab: 'corrNa',
    calcInputs: {
      naMeasured: '128', naGlu: '28',
      osmNa: '152', osmK: '4.5', osmGlu: '38',
      caMeasured: '2.05', caAlb: '25',
      agNa: '136', agCl: '98', agHco3: '14', agAlb: '40',
      egfrScr: '142', egfrAge: '68', egfrSex: 'male', egfrWt: '68',
      tddWeight: '65', tddIdx: 1,
      fwNa: '158', fwWt: '65', fwSex: 'male', fwInfuseNa: '77',
      pumpMode: 'toRate', pumpWeight: '65', pumpMg: '12', pumpMl: '50', pumpDose: '0.1', pumpRate: '1.5',
      chaAge: '72', chaSex: 'male', chaChf: true, chaHtn: true, chaDm: true, chaStroke: false, chaVasc: false,
      hbHtn: true, hbRenal: false, hbLiver: false, hbStroke: false, hbBleed: false, hbLabile: false, hbElderly: true, hbDrugs: false,
      c65C: false, c65U: true, c65R: false, c65B: false, c65Age: true,
      gcsE: 4, gcsV: 5, gcsM: 6,
      cpBili: '28', cpAlb: '33', cpInr: '1.3', cpAscites: 1, cpHe: 1,
      qsRr: false, qsAms: false, qsSbp: true,
    },
  };

  const TRANSIENT_STATE_KEYS = [
    'emSubTab', 'deptSubTab', 'deptChapFilter',
    'wardView', 'wardShowArchived',
    'ptSubTab', 'ptMonSub', 'ptTlFilter', 'ptLabFormOpen', 'ptExamFormOpen',
    'ptHandoffFmt', 'ptShowOlderLabs', 'ptShowVitalHist', 'ptShowIoHist', 'ptShowBgHist', 'ptVitalMetric',
    'drugSubTab', 'drugSelChap', 'drugSubFilter', 'drugQuery', 'drugShowNrdl', 'drugExpandAll',
    'labDictCat', 'ldQ', 'libFilter',
    'fcOnlyUn', 'fcIdx', 'fcFlipped',
    'gQuery', 'studyPageMap',
    'timerBarExpanded', 'timerBindPtId', 'timerFilterPt',
  ];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaultState));
      const p = JSON.parse(raw);
      for (const k of TRANSIENT_STATE_KEYS) delete p[k];
      return {
        ...defaultState,
        ...p,
        readerMode: 'quick',
        calcInputs: { ...defaultState.calcInputs, ...(p.calcInputs || {}) },
        hospitalNotes: p.hospitalNotes || {},
        hospitalLabOverrides: p.hospitalLabOverrides || {},
        hospitalDrugOverrides: p.hospitalDrugOverrides || {},
        phoneBook: Array.isArray(p.phoneBook) && p.phoneBook.length ? p.phoneBook : DEFAULT_PHONES,
        rotationPlan: Array.isArray(p.rotationPlan) ? p.rotationPlan : [],
        rotationPlanOverride: p.rotationPlanOverride && typeof p.rotationPlanOverride === 'object' ? p.rotationPlanOverride : null,
        flashcardMastered: p.flashcardMastered || {},
        activeTimers: Array.isArray(p.activeTimers) ? p.activeTimers : [],
      };
    } catch {
      return JSON.parse(JSON.stringify(defaultState));
    }
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  const HB = {
    TDD_PROFILES,
    DEFAULT_PHONES,
    appMeta: null,
    evidenceSources: null,
    sourceMap: new Map(),
    specialtiesDoc: null,
    pharmChaptersDoc: null,
    crossLinksDoc: null,
    icd10Doc: null,
    icd10FullList: null,
    icd10FullPromise: null,
    nrdlDrugList: null,
    nrdlDrugPromise: null,
    clinicalVocab: null,
    textbookToc: null,
    labCatalog: null,
    labMap: new Map(),
    targetRules: null,
    targetRuleMap: new Map(),
    ocrAliases: null,
    examTemplates: null,
    drugCatalog: null,
    drugMap: new Map(),
    pumpsDoc: null,
    ddiDoc: null,
    sadmansDoc: null,
    atcClassGuides: null,
    calcsDoc: null,
    criticalValues: null,
    emergencyIndex: null,
    deptTopicsIndex: null,
    glossary: null,
    flashcards: null,
    searchIndex: null,
    hotPack: null,
    hotPackLoaded: false,
    topicCache: new Map(),
    patientsCache: [],
    patientsLoaded: false,
    nativePdfs: [],
    ocrCallback: null,
    notifyPerm: 'prompt',
    state: loadState(),
    route: { name: 'emergency', params: [] },
    toastTimer: null,

    nowDateTime() {
      const d = new Date();
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    },

    nowDateTimeLocal() {
      const d = new Date();
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    },

    toDateTimeLocal(str, fallbackTime = '08:00') {
      const s = String(str || '').trim();
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16);
      if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) return s.slice(0, 16).replace(' ', 'T');
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T${fallbackTime}`;
      return HB.nowDateTimeLocal();
    },

    fromDateTimeLocal(str) {
      const s = String(str || '').trim();
      if (!s) return HB.nowDateTime();
      return s.replace('T', ' ').slice(0, 16);
    },

    todayDate() {
      const d = new Date();
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    },

    parseLocalDate(dateStr) {
      const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (!m) return null;
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const da = Number(m[3]);
      const d = new Date(y, mo - 1, da);
      if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
      return d;
    },

    formatLocalDate(d) {
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    },

    addDaysToDate(dateStr, days) {
      const d = HB.parseLocalDate(dateStr);
      if (!d) return HB.todayDate();
      d.setDate(d.getDate() + (Number(days) || 0));
      return HB.formatLocalDate(d);
    },

    addMonthsInclusiveEnd(dateStr, months) {
      const d = HB.parseLocalDate(dateStr);
      if (!d) return HB.todayDate();
      const n = Number(months) || 1;
      const totalMonths = (d.getFullYear() * 12 + d.getMonth()) + n;
      const ty = Math.floor(totalMonths / 12);
      const tm = ((totalMonths % 12) + 12) % 12;
      const maxDay = new Date(ty, tm + 1, 0).getDate();
      const end = new Date(ty, tm, Math.min(d.getDate(), maxDay) - 1);
      return HB.formatLocalDate(end);
    },

    diffDays(startStr, endStr) {
      const d1 = HB.parseLocalDate(startStr);
      const d2 = HB.parseLocalDate(endStr);
      if (!d1 || !d2) return 0;
      const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
      const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
      return Math.round((utc2 - utc1) / 86400000);
    },

    getRotationPlanStatus(todayStr = HB.todayDate()) {
      const items = (Array.isArray(HB.state.rotationPlan) ? HB.state.rotationPlan : [])
        .filter((x) => x && x.specialtyId && HB.parseLocalDate(x.startDate) && HB.parseLocalDate(x.endDate) && x.startDate <= x.endDate)
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
      const matching = items.filter((x) => x.startDate <= todayStr && todayStr <= x.endDate);
      const active = matching.length ? matching[matching.length - 1] : null;
      const next = items.find((x) => x.startDate > todayStr) || null;
      return { today: todayStr, items, active, next };
    },

    syncRotationFromPlan(opts = {}) {
      const force = Boolean(opts.force);
      const todayStr = opts.todayStr || HB.todayDate();
      const status = HB.getRotationPlanStatus(todayStr);
      if (!status.active) {
        if (HB.state.rotationPlanOverride) {
          HB.state.rotationPlanOverride = null;
          HB.saveState();
        }
        return { changed: false, active: null, next: status.next, overridden: false };
      }
      if (!force && HB.state.rotationPlanOverride && HB.state.rotationPlanOverride.planId === status.active.id) {
        return { changed: false, active: status.active, next: status.next, overridden: true };
      }
      let dirty = false;
      let changed = false;
      if (HB.state.rotationPlanOverride) {
        HB.state.rotationPlanOverride = null;
        dirty = true;
      }
      if (HB.state.currentRotation !== status.active.specialtyId) {
        HB.state.currentRotation = status.active.specialtyId;
        dirty = true;
        changed = true;
      }
      if (dirty) HB.saveState();
      return { changed, active: status.active, next: status.next, overridden: false, specialtyId: status.active.specialtyId };
    },

    saveState() {
      try {
        const clean = { ...HB.state };
        for (const k of TRANSIENT_STATE_KEYS) delete clean[k];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch { /* ignore */ }
    },

    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },

    ico(name, size = 18) {
      const paths = {
        search: '<circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.8-3.8"/>',
        chevron: '<path d="m9 6 6 6-6 6"/>',
        bolt: '<path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2z"/>',
        heart: '<path d="M20.4 4.6a5.4 5.4 0 0 0-7.7 0L12 5.3l-.7-.7a5.4 5.4 0 0 0-7.7 7.7l.7.7L12 20.6l7.7-7.6.7-.7a5.4 5.4 0 0 0 0-7.7z"/>',
        droplet: '<path d="M12 2.7 6.3 9.7a7 7 0 1 0 11.4 0L12 2.7z"/>',
        activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
        shield: '<path d="M12 2.5 4.5 5.6v5.8c0 5 3.2 9.2 7.5 10.6 4.3-1.4 7.5-5.6 7.5-10.6V5.6L12 2.5z"/><path d="M12 8v4"/><path d="M12 15.5h.01"/>',
        flame: '<path d="M12.5 2.5c.8 3-1.5 5.2-1.5 7.5a3 3 0 0 0 6 0c0-1.6-.8-3-.8-3s3.3 1.7 3.3 6a7.5 7.5 0 1 1-15 0c0-4 3-7.5 8-10.5z"/>',
        stetho: '<path d="M6 3v5a4 4 0 0 0 8 0V3"/><path d="M10 12v3a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>',
        pill: '<path d="m10.5 20.5-7-7a4.95 4.95 0 1 1 7-7l7 7a4.95 4.95 0 1 1-7 7Z"/><path d="m8.5 8.5 7 7"/>',
        syringe: '<path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 8.7 19.3a2.4 2.4 0 0 1-3.4 0l-.6-.6a2.4 2.4 0 0 1 0-3.4L15 5"/><path d="m9 11 4 4"/><path d="m2 22 4-4"/>',
        flask: '<path d="M9 3h6"/><path d="M10 3v5l-5.2 9.4A2 2 0 0 0 6.5 20h11a2 2 0 0 0 1.7-2.6L14 8V3"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7 12.8 12.8 0 0 0 .7 2.8 2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6.1 6.1l1.3-1.3a2 2 0 0 1 2.1-.5 12.8 12.8 0 0 0 2.8.7 2 2 0 0 1 1.7 2z"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
        calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 10h2m4 0h2M8 14h2m4 0h2M8 18h2m4 0h2"/>',
        cards: '<rect x="3" y="6" width="15" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
        layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
        check: '<path d="m5 12 5 5L19 7"/>',
        alert: '<path d="m10.3 3.9-8 14A1.8 1.8 0 0 0 3.9 20.5h16.2a1.8 1.8 0 0 0 1.6-2.6l-8-14a1.8 1.8 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 16.5h.01"/>',
        building: '<path d="M3 21h18"/><path d="M5 21V7l7-4v18"/><path d="M19 21V11l-7-4"/><path d="M8.5 9.5h.01M8.5 13h.01M8.5 16.5h.01"/>',
        user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
        sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
        backup: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
        bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
        list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
        ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
        x: '<path d="M18 6 6 18M6 6l12 12"/>',
        kit: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2"/><path d="M12 11v5M9.5 13.5h5"/>',
        gitBranch: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M6 8.5v7M8.5 18a7 7 0 0 0 9.5-7.5"/>',
        clipboardCheck: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="m9 13 2 2 4-4"/>',
        sparkles: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
        microscope: '<path d="M6 18h8M3 21h18M14 21a7 7 0 0 0 0-14h-1"/><path d="M9 14h2M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
        bookOpen: '<path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2V5.5z"/>',
        chevronDown: '<path d="m6 9 6 6 6-6"/>',
        edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
        scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M7 12h10"/>',
        rotate: '<rect x="3" y="6" width="14" height="12" rx="2"/><path d="M19 9a5 5 0 0 1 2 4v1m0 0-2-1.5M21 14l1.5-2"/>',
        expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
        calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      };
      return `<svg class="hb-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.info}</svg>`;
    },

    showToast(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.hidden = false;
      clearTimeout(HB.toastTimer);
      HB.toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
    },

    copyText(text, successMsg = '已复制到剪贴板') {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => HB.showToast(successMsg)).catch(() => HB.fallbackCopy(text, successMsg));
      } else {
        HB.fallbackCopy(text, successMsg);
      }
    },

    fallbackCopy(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); HB.showToast(successMsg); } catch { HB.showToast('请长按手动复制'); }
      document.body.removeChild(ta);
    },

    /* ---------------- iOS Native Bridges ---------------- */
    isNativeIos() {
      return Boolean(window.webkit && window.webkit.messageHandlers);
    },

    haptic(kind = 'light') {
      try { window.webkit?.messageHandlers?.haptic?.postMessage(kind); } catch { /* ignore */ }
    },

    sortTimersByUrgency(timers, now = Date.now()) {
      return (Array.isArray(timers) ? timers.slice() : []).sort((a, b) => {
        const aDue = a.endAt <= now ? 0 : 1;
        const bDue = b.endAt <= now ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        return (a.endAt || 0) - (b.endAt || 0);
      });
    },

    fmtTimerClock(diffSec) {
      const overdue = diffSec <= 0;
      const abs = Math.max(0, Math.floor(overdue ? -diffSec : diffSec));
      const h = Math.floor(abs / 3600);
      const m = Math.floor((abs % 3600) / 60);
      const s = abs % 60;
      const clock = h > 0
        ? `${h}:${pad2(m)}:${pad2(s)}`
        : `${pad2(m)}:${pad2(s)}`;
      return overdue ? `超时 ${clock}` : clock;
    },

    formatTimerNotifyPayload(timer) {
      if (!timer) return { title: '床旁提醒', body: '计时已到点' };
      const ptTag = [timer.patientBed, timer.patientName].filter(Boolean).join(' ').trim();
      const title = timer.loop
        ? (ptTag ? `🔄 循环提醒 · ${ptTag}` : '🔄 循环床旁提醒')
        : (ptTag ? `⏰ 床旁提醒 · ${ptTag}` : '⏰ 床旁倒计时到点');
      const parts = [timer.label || '床旁提醒'];
      if (timer.patientDiag) parts.push(timer.patientDiag);
      return { title, body: parts.join(' · ') };
    },

    playTimerAlertSound() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const notes = [880, 1175, 1175];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          const t0 = ctx.currentTime + idx * 0.16;
          gain.gain.setValueAtTime(0.001, t0);
          gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.14);
        });
        setTimeout(() => { try { ctx.close(); } catch { /* ignore */ } }, 900);
      } catch { /* ignore */ }
    },

    fireWebNotification(timer) {
      if (HB.isNativeIos()) return false;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
      try {
        const payload = HB.formatTimerNotifyPayload(timer);
        const n = new Notification(payload.title, {
          body: payload.body,
          tag: timer.id || 'hb-timer',
          requireInteraction: true,
        });
        n.onclick = () => {
          try { window.focus(); } catch { /* ignore */ }
          HB.onNotificationTap({ timerId: timer.id, patientId: timer.patientId || '' });
          n.close();
        };
        return true;
      } catch {
        return false;
      }
    },

    scheduleNotify(id, title, body, seconds, opts = {}) {
      try {
        window.webkit?.messageHandlers?.notify?.postMessage({
          id,
          title,
          body,
          seconds: Math.max(1, Math.round(Number(seconds) || 60)),
          loop: Boolean(opts.loop),
          patientId: opts.patientId || '',
        });
      } catch { /* ignore */ }
    },

    cancelNotify(id) {
      try { window.webkit?.messageHandlers?.cancelNotify?.postMessage(id); } catch { /* ignore */ }
    },

    checkNotifyPermission() {
      if (HB.isNativeIos()) {
        try { window.webkit?.messageHandlers?.checkNotifyPerm?.postMessage('check'); } catch { /* ignore */ }
        return HB.notifyPerm || 'prompt';
      }
      if (typeof Notification === 'undefined') {
        HB.notifyPerm = 'unsupported';
        return HB.notifyPerm;
      }
      HB.notifyPerm = Notification.permission === 'default' ? 'prompt' : Notification.permission;
      return HB.notifyPerm;
    },

    requestNotifyPermission(cb) {
      if (HB.isNativeIos()) {
        if (HB.notifyPerm === 'denied') {
          HB.openNotifySettings();
          if (typeof cb === 'function') cb('denied');
          return;
        }
        try {
          window.webkit?.messageHandlers?.requestNotifyPerm?.postMessage('request');
        } catch {
          if (typeof cb === 'function') cb(HB.notifyPerm || 'prompt');
        }
        return;
      }
      if (typeof Notification === 'undefined') {
        HB.notifyPerm = 'unsupported';
        HB.showToast('当前浏览器不支持系统通知，可使用「日历」导出闹钟');
        if (typeof cb === 'function') cb('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        HB.notifyPerm = 'denied';
        HB.showToast('通知权限已被浏览器拦截，请在地址栏/系统设置中开启');
        if (typeof cb === 'function') cb('denied');
        return;
      }
      Notification.requestPermission().then((res) => {
        HB.notifyPerm = res === 'default' ? 'prompt' : res;
        if (HB.notifyPerm === 'granted') HB.showToast('已开启后台通知提醒');
        else if (HB.notifyPerm === 'denied') HB.showToast('未授予通知权限，可用「日历」导出提醒');
        if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
        if (typeof cb === 'function') cb(HB.notifyPerm);
      }).catch(() => {
        if (typeof cb === 'function') cb(HB.notifyPerm);
      });
    },

    openNotifySettings() {
      if (HB.isNativeIos()) {
        try { window.webkit?.messageHandlers?.openAppSettings?.postMessage('open'); } catch { /* ignore */ }
      } else {
        HB.showToast('请在浏览器地址栏左侧图标或系统设置中允许通知');
      }
    },

    onNotifyPermStatus(res) {
      HB.notifyPerm = res?.status || 'prompt';
      if (HB.route?.name === 'timer' && HB.views?.renderTimer) {
        HB.views.renderTimer();
      }
    },

    onNotificationTap(payload) {
      const pid = payload?.patientId || '';
      if (pid) HB.navigate(`#/patient/${encodeURIComponent(pid)}`);
      else HB.navigate('#/timer');
    },

    buildTimerIcs(timer) {
      const fmtIcsUtc = (ms) => {
        const d = new Date(ms);
        return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
      };
      const escIcs = (s) => String(s || '')
        .replace(/\\/g, '\\\\')
        .replace(/\r?\n/g, '\\n')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,');
      const nowMs = Date.now();
      const startMs = Math.max(nowMs + 5000, Number(timer?.endAt) || nowMs + 60000);
      const endMs = startMs + 5 * 60 * 1000;
      const ptTag = [timer?.patientBed, timer?.patientName].filter(Boolean).join(' ').trim();
      const summary = ptTag ? `${ptTag} · ${timer?.label || '床旁提醒'}` : (timer?.label || '床旁提醒');
      const descParts = [`提醒内容：${timer?.label || '床旁提醒'}`];
      if (ptTag) descParts.push(`关联患者：${ptTag}`);
      if (timer?.patientDiag) descParts.push(`诊断：${timer.patientDiag}`);
      const uid = `${timer?.id || ('tm-' + nowMs)}@clinical-rotation.local`;
      return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ClinicalRotation//Timer//ZH',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${fmtIcsUtc(nowMs)}`,
        `DTSTART:${fmtIcsUtc(startMs)}`,
        `DTEND:${fmtIcsUtc(endMs)}`,
        `SUMMARY:${escIcs(summary)}`,
        `DESCRIPTION:${escIcs(descParts.join('\n'))}`,
        'BEGIN:VALARM',
        'TRIGGER:PT0S',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escIcs(summary)}`,
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');
    },

    exportTimerIcs(timer) {
      if (!timer) return;
      const ics = HB.buildTimerIcs(timer);
      const safeName = `${timer.patientBed || '通用'}_${timer.label || '床旁提醒'}`.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);
      try {
        const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `床旁提醒_${safeName}.ics`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        HB.haptic('success');
        HB.showToast('已生成日历提醒，打开导入即可离线响铃');
      } catch {
        HB.showToast('导出日历文件失败');
      }
    },

    requestNativeOcr(mode, source, callback) {
      HB.ocrCallback = callback;
      if (window.webkit?.messageHandlers?.ocr) {
        window.webkit.messageHandlers.ocr.postMessage({ mode, source });
      } else {
        callback({ ok: false, fallbackWeb: true, error: '当前为桌面/浏览器预览模式，请使用『粘贴识别』或选择本地图片测试。' });
      }
    },

    onNativeOcrResult(res) {
      if (typeof HB.ocrCallback === 'function') {
        const cb = HB.ocrCallback;
        HB.ocrCallback = null;
        cb(res || { ok: false, error: '未收到识别结果' });
      }
    },

    openNativePdf(sourceId, page = 1, title = '') {
      if (window.webkit?.messageHandlers?.openPdf) {
        window.webkit.messageHandlers.openPdf.postMessage({ sourceId, page: Number(page) || 1, title });
      } else {
        HB.showToast('PDFKit 原生阅读器仅在 iPhone 真机 App 内生效');
      }
    },

    importNativePdf(sourceId) {
      if (window.webkit?.messageHandlers?.importPdf) {
        window.webkit.messageHandlers.importPdf.postMessage({ sourceId });
      } else {
        HB.showToast('请在 iPhone 真机 App 内导入本地文献 PDF');
      }
    },

    listNativePdfs() {
      try { window.webkit?.messageHandlers?.listPdfs?.postMessage('list'); } catch { /* ignore */ }
    },

    deleteNativePdf(sourceId) {
      try { window.webkit?.messageHandlers?.deletePdf?.postMessage(sourceId); } catch { /* ignore */ }
    },

    onNativePdfList(res) {
      if (res && Array.isArray(res.items)) {
        HB.nativePdfs = res.items;
        if (res.ok && res.sourceId) HB.showToast(`已导入文献 PDF (${res.sourceId})`);
        if (HB.route.name === 'library' || HB.route.name === 'tools') {
          if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
          else window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      }
    },

    onNativePdfMissing(info) {
      if (info && info.sourceId) {
        HB.showToast(`尚未导入该文献 PDF（${info.sourceId}），可在下方点『导入 PDF』`);
      }
    },

    isDarkEffective() {
      if (HB.state.theme === 'dark') return true;
      if (HB.state.theme === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    },

    applyAppearance() {
      document.documentElement.dataset.theme = HB.state.theme;
      document.documentElement.dataset.font = HB.state.fontSize;
      document.documentElement.dataset.abbrRuby = HB.state.abbrRuby ? 'on' : 'off';
      const dark = HB.isDarkEffective();
      try { window.webkit?.messageHandlers?.theme?.postMessage(dark ? 'dark' : 'light'); } catch { /* ignore */ }
    },

    /* ---------------- IndexedDB 大容量本地存储 (Pack + Patients + Media) ---------------- */
    idb: {
      dbPromise: null,
      open() {
        if (this.dbPromise) return this.dbPromise;
        this.dbPromise = new Promise((resolve) => {
          if (!window.indexedDB) return resolve(null);
          let settled = false;
          const finish = (db) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(db);
          };
          const timer = setTimeout(() => finish(null), 500);
          try {
            const req = indexedDB.open(IDB_NAME, IDB_VERSION);
            req.onupgradeneeded = () => {
              const db = req.result;
              if (!db.objectStoreNames.contains('pack')) db.createObjectStore('pack');
              if (!db.objectStoreNames.contains('patients')) db.createObjectStore('patients', { keyPath: 'id' });
              if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
            };
            req.onsuccess = () => finish(req.result);
            req.onerror = () => finish(null);
            req.onblocked = () => finish(null);
          } catch {
            finish(null);
          }
        });
        return this.dbPromise;
      },
      async get(store, key) {
        try {
          const db = await this.open();
          if (!db) return null;
          return await new Promise((resolve) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).get(key);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          });
        } catch { return null; }
      },
      async getAll(store) {
        try {
          const db = await this.open();
          if (!db) return [];
          return await new Promise((resolve) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
          });
        } catch { return []; }
      },
      async put(store, val, key) {
        const db = await this.open();
        if (!db) return;
        return new Promise((resolve, reject) => {
          const tx = db.transaction(store, 'readwrite');
          if (key !== undefined) tx.objectStore(store).put(val, key);
          else tx.objectStore(store).put(val);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      },
      async del(store, key) {
        const db = await this.open();
        if (!db) return;
        return new Promise((resolve) => {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).delete(key);
          tx.oncomplete = () => resolve();
        });
      },
      async clear(store) {
        const db = await this.open();
        if (!db) return;
        return new Promise((resolve) => {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).clear();
          tx.oncomplete = () => resolve();
        });
      },
      getPack() { return this.get('pack', 'current'); },
      savePack(pack) { return this.put('pack', pack, 'current'); },
      clearPack() { return this.del('pack', 'current'); },
    },

    /* ---------------- 院内实名管床仓库（IndexedDB 隔离 + 未来内网 API 适配接口） ---------------- */
    patientsRepo: {
      async ensureLoaded() {
        if (HB.patientsLoaded) return HB.patientsCache;
        const db = await HB.idb.open();
        let list = db ? await HB.idb.getAll('patients') : [];
        if (!db) {
          try {
            const fb = localStorage.getItem('hb_ios_v4_patients_fallback');
            if (fb) list = JSON.parse(fb) || [];
          } catch { /* ignore */ }
        }
        // 兼容迁移旧版 localStorage 中的患者数据
        try {
          const oldRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (oldRaw) {
            const old = JSON.parse(oldRaw);
            if (Array.isArray(old.patients) && old.patients.length > 0 && list.length === 0) {
              if (db) {
                for (const p of old.patients) {
                  await HB.idb.put('patients', p);
                }
              } else {
                try { localStorage.setItem('hb_ios_v4_patients_fallback', JSON.stringify(old.patients)); } catch { /* ignore */ }
              }
              list = old.patients;
            }
          }
        } catch { /* ignore */ }
        list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

        // 自动迁移旧版示例患者中用 "+" 拼成一串的历史医嘱为结构化成组医嘱
        const LEGACY_O3 = '沙库巴曲缬沙坦 50mg po bid + 恩格列净 10mg po qd + 呋塞米 20mg po qd';
        const LEGACY_O2 = '呋塞米 40mg iv + 硝酸甘油微泵 20ug/min 起始泵入';
        let migratedAny = false;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!Array.isArray(p?.orders) || !p.orders.length) continue;
          let changed = false;
          const nextOrders = [];
          for (const ord of p.orders) {
            if (ord && ord.id === 'o3' && ord.content === LEGACY_O3) {
              changed = true;
              const base = { kind: ord.kind || 'long', startAt: ord.startAt || '', stoppedAt: ord.stoppedAt || '', groupId: 'grp-demo-hf-long', groupLabel: ord.reason || 'HFrEF 联合糖尿病肾病四联序贯', category: 'drug', reason: ord.reason || 'HFrEF 联合糖尿病肾病四联序贯' };
              nextOrders.push(
                { id: 'o3a', ...base, itemName: '沙库巴曲缬沙坦', dose: '50', unit: 'mg', route: 'po', freq: 'bid', solvent: '', content: '沙库巴曲缬沙坦 50mg po bid' },
                { id: 'o3b', ...base, itemName: '恩格列净', dose: '10', unit: 'mg', route: 'po', freq: 'qd', solvent: '', content: '恩格列净 10mg po qd' },
                { id: 'o3c', ...base, itemName: '呋塞米', dose: '20', unit: 'mg', route: 'po', freq: 'qd', solvent: '', content: '呋塞米 20mg po qd' },
              );
            } else if (ord && ord.id === 'o2' && ord.content === LEGACY_O2) {
              changed = true;
              const base = { kind: ord.kind || 'stat', startAt: ord.startAt || '', done: Boolean(ord.done), groupId: 'grp-demo-ahf-stat', groupLabel: ord.reason || '急性左心衰端坐呼吸、SpO₂ 89%', category: 'drug', reason: ord.reason || '急性左心衰端坐呼吸、SpO₂ 89%' };
              nextOrders.push(
                { id: 'o2a', ...base, itemName: '呋塞米', dose: '40', unit: 'mg', route: 'iv', freq: 'st', solvent: '', content: '呋塞米 40mg iv st' },
                { id: 'o2b', ...base, itemName: '硝酸甘油微泵', dose: '20', unit: 'μg/min', route: 'ivpump', freq: 'st', solvent: '', content: '硝酸甘油微泵 20μg/min 起始泵入' },
              );
            } else {
              nextOrders.push(ord);
            }
          }
          if (changed) {
            migratedAny = true;
            const updatedPt = { ...p, orders: nextOrders };
            list[i] = updatedPt;
            if (db) await HB.idb.put('patients', updatedPt);
          }
        }
        if (migratedAny && !db) {
          try { localStorage.setItem('hb_ios_v4_patients_fallback', JSON.stringify(list)); } catch { /* ignore */ }
        }

        HB.patientsCache = list;
        HB.patientsLoaded = true;
        return HB.patientsCache;
      },
      list() {
        return HB.patientsCache || [];
      },
      get(id) {
        return (HB.patientsCache || []).find((p) => p.id === id) || null;
      },
      async upsert(patient) {
        await this.ensureLoaded();
        const record = { ...patient, updatedAt: Date.now() };
        const idx = HB.patientsCache.findIndex((p) => p.id === record.id);
        if (idx >= 0) HB.patientsCache[idx] = record;
        else HB.patientsCache.unshift(record);
        if (await HB.idb.open()) {
          await HB.idb.put('patients', record);
        } else {
          try { localStorage.setItem('hb_ios_v4_patients_fallback', JSON.stringify(HB.patientsCache)); } catch { /* ignore */ }
        }
        return record;
      },
      async remove(id) {
        await this.ensureLoaded();
        HB.patientsCache = HB.patientsCache.filter((p) => p.id !== id);
        if (HB.state.activePatientId === id) {
          HB.state.activePatientId = '';
          HB.saveState();
        }
        if (await HB.idb.open()) {
          await HB.idb.del('patients', id);
        } else {
          try { localStorage.setItem('hb_ios_v4_patients_fallback', JSON.stringify(HB.patientsCache)); } catch { /* ignore */ }
        }
      },
      saveMedia(mediaId, dataUrl) {
        return HB.idb.put('media', dataUrl, mediaId);
      },
      getMedia(mediaId) {
        return HB.idb.get('media', mediaId);
      },
      removeMedia(mediaId) {
        return HB.idb.del('media', mediaId);
      },
    },

    /* ---------------- 数据装载与索引 ---------------- */
    async ensureHotPack() {
      if (!HB.hotPackLoaded) {
        HB.hotPack = await HB.idb.getPack();
        HB.hotPackLoaded = true;
      }
      return HB.hotPack;
    },

    async loadJson(key, fallbackUrl) {
      const pack = await HB.ensureHotPack();
      if (pack && pack[key]) return pack[key];
      const res = await fetch(fallbackUrl);
      if (!res.ok) throw new Error(`加载失败: ${fallbackUrl}`);
      return res.json();
    },

    async ensureCoreData() {
      if (!HB.appMeta) HB.appMeta = await HB.loadJson('appMeta', './data/app-meta.json');
      if (!HB.evidenceSources) {
        HB.evidenceSources = await HB.loadJson('evidenceSources', './data/evidence-sources.json');
        HB.sourceMap = new Map((HB.evidenceSources.sources || []).map((s) => [s.id, s]));
      }
      if (!HB.specialtiesDoc) HB.specialtiesDoc = await HB.loadJson('specialties', './data/specialties.json');
      if (!HB.pharmChaptersDoc) HB.pharmChaptersDoc = await HB.loadJson('pharmacologyChapters', './data/pharmacology-chapters.json');
      if (!HB.crossLinksDoc) HB.crossLinksDoc = await HB.loadJson('crossLinks', './data/cross-links.json');
      if (!HB.icd10Doc) HB.icd10Doc = await HB.loadJson('icd10Doc', './data/icd10-cn.json');
      if (!HB.clinicalVocab) HB.clinicalVocab = await HB.loadJson('clinicalVocab', './data/allergies-symptoms.json');
      if (!HB.textbookToc) HB.textbookToc = await HB.loadJson('textbookToc', './data/textbook-toc.json');
      if (!HB.labCatalog) {
        HB.labCatalog = await HB.loadJson('labCatalog', './data/lab-catalog.json');
        HB.labMap = new Map();
        for (const cat of HB.labCatalog.categories || []) {
          for (const item of cat.items || []) HB.labMap.set(item.key, item);
        }
      }
      if (!HB.targetRules) {
        HB.targetRules = await HB.loadJson('targetRules', './data/target-rules.json');
        HB.targetRuleMap = new Map((HB.targetRules.rules || []).map((r) => [r.key, r]));
      }
      if (!HB.ocrAliases) HB.ocrAliases = await HB.loadJson('ocrAliases', './data/ocr-aliases.json');
      if (!HB.examTemplates) HB.examTemplates = await HB.loadJson('examTemplates', './data/exam-templates.json');
      if (!HB.drugCatalog) {
        HB.drugCatalog = await HB.loadJson('drugCatalog', './data/drug-catalog.json');
        HB.drugMap = new Map();
        for (const d of HB.drugCatalog.drugs || []) HB.drugMap.set(d.id, d);
      }
      if (!HB.pumpsDoc) HB.pumpsDoc = await HB.loadJson('pumpsDoc', './data/pumps.json');
      if (!HB.ddiDoc) HB.ddiDoc = await HB.loadJson('ddiDoc', './data/interactions.json');
      if (!HB.sadmansDoc) HB.sadmansDoc = await HB.loadJson('sadmansDoc', './data/sadmans-rules.json');
      if (!HB.atcClassGuides) HB.atcClassGuides = await HB.loadJson('atcClassGuides', './data/atc-class-guides.json');
      if (!HB.calcsDoc) HB.calcsDoc = await HB.loadJson('calcsDoc', './data/calculators.json');
      if (!HB.criticalValues) HB.criticalValues = await HB.loadJson('criticalValues', './data/critical-values.json');
      if (!HB.emergencyIndex) HB.emergencyIndex = await HB.loadJson('emergencyIndex', './data/emergency-index.json');
      if (!HB.deptTopicsIndex) HB.deptTopicsIndex = await HB.loadJson('deptTopicsIndex', './data/dept-topics-index.json');
      if (!HB.glossary) HB.glossary = await HB.loadJson('glossary', './data/glossary.json');
      if (HB.glossary && typeof HB.buildGlossaryIndex === 'function') HB.buildGlossaryIndex();
      await HB.patientsRepo.ensureLoaded();
      HB.ensureFullIcd10().catch(() => {});
      HB.ensureFullDrugCatalog().catch(() => {});
    },

    async ensureSearchIndex() {
      if (!HB.searchIndex) HB.searchIndex = await HB.loadJson('searchIndex', './data/search-index.json');
      return HB.searchIndex;
    },

    async ensureFlashcards() {
      if (!HB.flashcards) HB.flashcards = await HB.loadJson('flashcards', './data/flashcards.json');
      return HB.flashcards;
    },

    normMedZh(str) {
      return String(str || '')
        .toLowerCase()
        .replace(/[\s()（）,，·\-_+*]+/g, '')
        .replace(/伴有|合并|伴随/g, '')
        .replace(/高血压病/g, '高血压')
        .replace(/病变/g, '病')
        .replace(/(糖尿病|肾小球|视网膜|周围神经|自主神经|周围血管|冠脉|冠状动脉|心源|感染|风湿|过敏|原发|继发|急|慢|特发|酒精|药物)性/g, '$1')
        .replace(/的/g, '');
    },

    parseDrugStartRegimen(drug) {
      if (!drug) return { dose: '', unit: 'mg', route: 'po', freq: 'qd8' };
      const sr = drug.startRegimen;
      if (sr && (sr.dose || sr.unit || sr.route || sr.freq)) {
        return {
          dose: String(sr.dose ?? ''),
          unit: sr.unit || 'mg',
          route: sr.route || 'po',
          freq: sr.freq || 'qd8',
        };
      }
      if (drug.defaultDose || drug.defaultRoute || drug.defaultFreq) {
        return {
          dose: String(drug.defaultDose ?? ''),
          unit: drug.defaultUnit || 'mg',
          route: drug.defaultRoute || 'po',
          freq: drug.defaultFreq || 'qd8',
        };
      }
      if (drug._officialCatalog) {
        const rt = drug.route || 'po';
        return {
          dose: '',
          unit: rt === 'ivgtt' ? 'g' : rt === 'inh' ? 'mg' : 'mg',
          route: rt,
          freq: drug.freq || 'qd8',
        };
      }
      const tpl = String(drug.orderTemplate || '');
      let dose = '';
      let unit = 'mg';
      let route = 'po';
      let freq = 'qd8';

      const doseMatch = tpl.match(/(\d+(?:\.\d+)?)\s*(mg|g|μg|ug|mL|ml|IU|U|片|粒|支|袋)\b/i);
      if (doseMatch) {
        dose = doseMatch[1];
        const rawU = doseMatch[2];
        unit = rawU.toLowerCase() === 'ug' ? 'μg' : rawU.toLowerCase() === 'ml' ? 'mL' : rawU.toLowerCase() === 'iu' ? 'U' : rawU === 'u' ? 'U' : rawU.toLowerCase() === 'g' ? 'g' : rawU.toLowerCase() === 'mg' ? 'mg' : rawU;
      }
      if (/微泵|iv\s*pump/i.test(tpl)) route = 'iv pump';
      else if (/\bivgtt\b|静滴/i.test(tpl)) route = 'ivgtt';
      else if (/\biv\b|静推/i.test(tpl)) route = 'iv';
      else if (/\bih\b|皮下/i.test(tpl)) route = 'ih';
      else if (/\bim\b|肌注/i.test(tpl)) route = 'im';
      else if (/\binh\b|雾化|吸入/i.test(tpl)) route = 'inh';
      else if (/\bsl\b|舌下/i.test(tpl)) route = 'sl';
      else if (/\bext\b|外用/i.test(tpl)) route = 'ext';
      else route = 'po';

      if (/持续泵入|微泵/.test(tpl) && !/\b(q\d+h|qd|bid|tid)\b/i.test(tpl)) freq = '持续泵入';
      else if (/\bqd8\b/i.test(tpl)) freq = 'qd8';
      else if (/\bqd20\b/i.test(tpl)) freq = 'qd20';
      else if (/\bqw\b|每周/i.test(tpl)) freq = 'qw';
      else if (/\bq12h\b/i.test(tpl)) freq = 'q12h';
      else if (/\bq8h\b/i.test(tpl)) freq = 'q8h';
      else if (/\bq6h\b/i.test(tpl)) freq = 'q6h';
      else if (/\bq4h\b/i.test(tpl)) freq = 'q4h';
      else if (/\bq1h\b/i.test(tpl)) freq = 'q1h';
      else if (/\bqid\b/i.test(tpl)) freq = 'qid';
      else if (/\btid\b/i.test(tpl)) {
        if (/餐前/.test(tpl)) freq = 'tid(餐前)';
        else if (/随餐|餐中/.test(tpl)) freq = 'tid(餐中)';
        else if (/餐后/.test(tpl)) freq = 'tid(餐后)';
        else freq = route === 'po' ? 'tid(8-12-16)' : 'tid';
      } else if (/\bbid\b/i.test(tpl)) {
        if (/早晚餐前/.test(tpl)) freq = 'bid(早晚餐前)';
        else freq = 'bid(8-20)';
      } else if (/\bqn\b|睡前/i.test(tpl)) freq = 'qn';
      else if (/\bst\b|立即|负荷/i.test(tpl)) freq = 'st';
      else if (/\bprn\b|必要时/i.test(tpl)) freq = 'prn';
      else if (/\bqd\b/i.test(tpl)) {
        if (/晨.*空腹|早餐前/.test(tpl)) freq = 'qd(晨空腹)';
        else freq = 'qd8';
      }
      return { dose, unit, route, freq };
    },

    getRelatedDrugsForDiagnosis(diag, drugList = null) {
      const pool = drugList || (HB.drugCatalog?.drugs || []);
      if (!diag || !pool.length) return [];
      const code = String(diag.code || '').toUpperCase();
      const name = String(diag.name || '');
      const hay = `${code} ${name}`.toLowerCase();
      const RULES = [
        { test: () => /^E1[0-4]\.4|周围神经|神经病/.test(hay), ids: ['mecobalamin', 'alpha_lipoic_acid', 'epalrestat', 'pregabalin_gabapentin', 'duloxetine', 'metformin'] },
        { test: () => /^E1[0-4]\.2|糖尿病.*肾|dkd/.test(hay), ids: ['empagliflozin_sglt2i', 'spironolactone_finerenone', 'irbesartan_arb', 'semaglutide_glp1', 'linagliptin_dpp4i', 'insulin_glargine'] },
        { test: () => /^E1[0-4]\.5|周围血管|糖尿病足|dfu|pad/.test(hay), ids: ['cilostazol', 'aspirin', 'atorvastatin', 'ezetimibe', 'empagliflozin_sglt2i', 'mecobalamin'] },
        { test: () => /胃轻瘫/.test(hay), ids: ['mosapride', 'metoclopramide_ondansetron', 'pantoprazole'] },
        { test: () => /^E1[0-4]|糖尿病|^O24/.test(hay), ids: ['metformin', 'empagliflozin_sglt2i', 'semaglutide_glp1', 'acarbose', 'insulin_glargine', 'insulin_aspart', 'linagliptin_dpp4i', 'glimepiride_su'] },
        { test: () => /^I50|心力衰竭|心衰/.test(hay), ids: ['sacubitril_valsartan', 'metoprolol_succinate', 'carvedilol_bisoprolol', 'spironolactone_finerenone', 'empagliflozin_sglt2i', 'furosemide', 'torasemide', 'digoxin'] },
        { test: () => /^I1[0-5]|高血压/.test(hay), ids: ['amlodipine', 'nifedipine_gits', 'irbesartan_arb', 'perindopril_acei', 'hydrochlorothiazide_indapamide', 'metoprolol_succinate', 'carvedilol_bisoprolol'] },
        { test: () => /^I2[0-5]|冠心病|心绞痛|心肌梗死|acs/.test(hay), ids: ['aspirin', 'clopidogrel', 'ticagrelor', 'atorvastatin', 'ezetimibe', 'isosorbide_mononitrate', 'metoprolol_succinate', 'trimetazidine'] },
        { test: () => /^I48|房颤|心房颤动/.test(hay), ids: ['rivaroxaban', 'apixaban_edoxaban', 'dabigatran', 'warfarin', 'metoprolol_succinate', 'amiodarone', 'digoxin'] },
        { test: () => /^E78|血脂|高胆固醇|高甘油/.test(hay), ids: ['atorvastatin', 'ezetimibe', 'fenofibrate'] },
        { test: () => /^E05|甲亢|甲状腺毒症/.test(hay), ids: ['methimazole_atd', 'propylthiouracil', 'propranolol'] },
        { test: () => /^E03|甲减|甲状腺功能减退/.test(hay), ids: ['levothyroxine'] },
        { test: () => /^M8[01]|骨质疏松/.test(hay), ids: ['calcium_vitd3', 'calcitriol', 'alendronate', 'zoledronic_acid', 'denosumab'] },
        { test: () => /^M10|痛风|高尿酸/.test(hay), ids: ['colchicine', 'febuxostat', 'benzbromarone', 'celecoxib_etoricoxib'] },
        { test: () => /^N1[789]|肾脏病|肾衰|肾损伤|ckd|aki/.test(hay), ids: ['empagliflozin_sglt2i', 'spironolactone_finerenone', 'irbesartan_arb', 'kcl_szc', 'calcium_polystyrene', 'sodium_bicarb_ca_gluconate'] },
        { test: () => /^J44|^J45|慢阻肺|copd|哮喘/.test(hay), ids: ['budesonide_formoterol', 'tiotropium', 'salbutamol_terbutaline', 'acetylcysteine', 'montelukast'] },
        { test: () => /^I63|^G45|脑梗|脑卒中|缺血性|tia/.test(hay), ids: ['aspirin', 'clopidogrel', 'atorvastatin', 'ezetimibe'] },
        { test: () => /^K2[5679]|^K92|胃溃疡|消化道出血|胃炎|反流/.test(hay), ids: ['pantoprazole', 'hydrotalcite', 'mosapride'] },
        { test: () => /^K7[0-6]|^B18|肝硬化|乙型.*肝炎|胆汁淤积|肝功/.test(hay), ids: ['entecavir_taf', 'ursodeoxycholic_acid', 'lactulose', 'human_albumin', 'terlipressin_somatostatin'] },
        { test: () => /^J1[2-8]|^N39|^A41|肺炎|尿路感染|脓毒症|感染/.test(hay), ids: ['pip_tazo', 'ceftriaxone', 'cefoperazone_sulbactam', 'cefuroxime', 'levofloxacin', 'amox_clav', 'azithromycin_doxy', 'linezolid'] },
        { test: () => /^M05|^M32|红斑狼疮|类风湿/.test(hay), ids: ['hcq_mtx', 'mycophenolate', 'leflunomide', 'hydrocortisone_steroids'] },
      ];
      const byId = new Map(pool.map((d) => [d.id, d]));
      const out = [];
      const seen = new Set();
      for (const r of RULES) {
        if (!r.test()) continue;
        for (const id of r.ids) {
          if (seen.has(id)) continue;
          const hit = byId.get(id);
          if (hit) { seen.add(id); out.push(hit); }
          if (out.length >= 8) return out;
        }
      }
      return out;
    },

    getMergedIcd10Items() {
      return HB.icd10FullList || (HB.icd10Doc?.items || []);
    },

    expandCuratedDrugNames(drug) {
      const rawName = String(drug?.name || '').trim();
      if (!rawName) return [];
      const aliasMap = {
        '门冬 30': '门冬胰岛素30',
        '门冬30': '门冬胰岛素30',
        '德谷门冬双胰岛素': '德谷门冬双胰岛素',
        '德谷胰岛素': '德谷胰岛素',
        '3% 高渗盐': '3% 氯化钠注射液',
        '0.9% 氯化钠': '0.9% 氯化钠注射液',
        '10% 葡萄糖酸钙': '10% 葡萄糖酸钙注射液',
        '乳酸林格': '乳酸林格液',
        '常规人胰岛素': '常规人胰岛素',
        '低精蛋白锌人胰岛素': '低精蛋白锌人胰岛素',
        '碳酸钙 D3': '碳酸钙D3',
        '维生素 D3': '维生素D3',
        '维生素 K1': '维生素K1',
        '促红素': '重组人促红素',
        '左氧氟沙星': '左氧氟沙星',
        '莫西沙星': '莫西沙星',
        '氨氯地平': '氨氯地平',
        '培哚普利': '培哚普利',
        '依那普利': '依那普利',
        '厄贝沙坦': '厄贝沙坦',
        '缬沙坦': '缬沙坦',
        '比索洛尔': '比索洛尔',
        '卡维地洛': '卡维地洛',
        '阿托伐他汀': '阿托伐他汀',
        '瑞舒伐他汀': '瑞舒伐他汀',
        '达格列净': '达格列净',
        '恩格列净': '恩格列净',
        '利格列汀': '利格列汀',
        '西格列汀': '西格列汀',
        '格列美脲': '格列美脲',
        '格列齐特缓释片': '格列齐特缓释片',
        '阿哌沙班': '阿哌沙班',
        '艾多沙班': '艾多沙班',
      };
      // 去掉教学括号注释与剂量强度后缀（如 U100/U300）
      const stripped = rawName
        .replace(/（[^）]*）/g, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/\bU\d+(?:\s*\/\s*U\d+)?\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      const parts = stripped
        .split(/\s*[/／·]\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      const out = [];
      const seen = new Set();
      for (const p of parts) {
        const clean = aliasMap[p] || p;
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          out.push(clean);
        }
      }
      return out.length ? out : [rawName];
    },

    buildMergedDrugList(nrdlItems = null) {
      const vocab = HB.clinicalVocab?.orderVocab || {};
      const common = (vocab.commonDrugs || []).map((c) => ({
        ...c,
        category: '基础液体与电解质',
        _curated: true,
        _norm: HB.normMedZh(c.name),
        _lc: `${c.name} ${c.py || ''} 基础液体与电解质`.toLowerCase(),
      }));
      const out = [...common];
      const seenNorms = new Set(out.map((x) => HB.normMedZh(String(x.name || '').replace(/（.*?）|\(.*?\)/g, ''))).filter(Boolean));
      const shortCat = (sc) => String(sc || '').replace(/\s*[(（][^()（）]{4,}[)）]/g, '').trim() || sc;

      for (const d of HB.drugCatalog?.drugs || []) {
        const singleNames = HB.expandCuratedDrugNames(d);
        const catLbl = shortCat(d.subclass);
        singleNames.forEach((nm, idx) => {
          const norm = HB.normMedZh(nm.replace(/（.*?）|\(.*?\)/g, ''));
          if (norm && seenNorms.has(norm)) return;
          if (norm) seenNorms.add(norm);
          out.push({
            id: singleNames.length === 1 ? d.id : `${d.id}__${idx}`,
            monographId: d.id,
            name: nm,
            category: catLbl,
            chapter: d.chapter,
            py: d.enName || '',
            spec: d.defaultSpec,
            renalFlags: d.renalFlags,
            orderTemplate: d.orderTemplate,
            startRegimen: d.startRegimen,
            _curated: true,
            _norm: norm,
            _lc: `${nm} ${d.name} ${d.enName || ''} ${catLbl} ${d.id || ''}`.toLowerCase(),
          });
        });
      }
      const official = Array.isArray(nrdlItems) ? nrdlItems : [];
      for (const nd of official) {
        const nm = String(nd.name || '').trim();
        if (!nm) continue;
        const norm = HB.normMedZh(nm.replace(/（.*?）|\(.*?\)/g, ''));
        if (norm && seenNorms.has(norm)) continue;
        if (norm) seenNorms.add(norm);
        const guideHit = typeof HB.resolveAtcClassGuide === 'function' ? HB.resolveAtcClassGuide(nd) : null;
        out.push({
          id: nd.id,
          name: nm,
          category: nd.subclass || '国家医保/药典西药',
          chapter: nd.chapter,
          atc: nd.atc || '',
          forms: nd.forms || [],
          ybClass: nd.ybClass || '',
          route: nd.route || 'po',
          freq: nd.freq || 'qd8',
          note: nd.note || '',
          _officialCatalog: true,
          _norm: norm,
          _lc: `${nm} ${nd.atc || ''} ${nd.subclass || ''} ${guideHit?.guide?.title || ''} ${nd.ybClass || ''} ${(nd.forms || []).join(' ')} ${nd.note || ''}`.toLowerCase(),
        });
      }
      return out;
    },

    getMergedDrugItems() {
      return HB.nrdlDrugList ? HB.nrdlDrugList : HB.buildMergedDrugList(null);
    },

    async ensureFullDrugCatalog() {
      if (HB.nrdlDrugList) return HB.nrdlDrugList;
      if (HB.nrdlDrugPromise) return HB.nrdlDrugPromise;
      HB.nrdlDrugPromise = (async () => {
        try {
          const res = await fetch('./data/nrdl-2026-western.json');
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const doc = await res.json();
          HB.nrdlRawDoc = doc;
          HB.nrdlDrugList = HB.buildMergedDrugList(doc.items || []);
        } catch {
          HB.nrdlDrugList = HB.buildMergedDrugList(null);
        }
        return HB.nrdlDrugList;
      })();
      return HB.nrdlDrugPromise;
    },

    parseFullIcd10Text(rawText) {
      const curated = HB.icd10Doc?.items || [];
      const curatedByName = new Map();
      const curatedByCode = new Map();
      for (const x of curated) {
        if (x.name && !curatedByName.has(x.name)) curatedByName.set(x.name, x);
        if (x.code && !curatedByCode.has(x.code)) curatedByCode.set(x.code, x);
      }
      const ICD_ALIAS_RULES = [
        [/酮症酸中毒|^E1[0-4]\.1/i, 'dka'],
        [/高渗|^E1[0-4]\.0/i, 'hhs'],
        [/周围神经|^E1[0-4]\.4/i, 'dpn 周围神经病变'],
        [/糖尿病.*肾|^E1[0-4]\.2/i, 'dn dkd 糖尿病肾病'],
        [/视网膜|^E1[0-4]\.3/i, 'dr 视网膜病变'],
        [/周围血管|^E1[0-4]\.5/i, 'pad 周围血管病变'],
        [/糖尿病足|^E1[0-4]\.503/i, 'dfu 糖尿病足'],
        [/2型糖尿病|^E11/i, 't2dm 2型糖'],
        [/1型糖尿病|^E10/i, 't1dm 1型糖'],
        [/妊娠.*糖尿病|^O24/i, 'gdm'],
        [/高血压|^I1[0-5]/i, 'htn gxy'],
        [/心力衰竭|^I50/i, 'hf xlsj 心衰'],
        [/心房颤动|^I48/i, 'af xfcd 房颤'],
        [/慢性阻塞性肺|^J44/i, 'copd mzf 慢阻肺'],
        [/慢性肾脏病|慢性肾衰竭|^N18/i, 'ckd 慢肾'],
        [/急性肾损伤|急性肾衰竭|^N17/i, 'aki'],
        [/肺栓塞|^I26/i, 'pe fss 肺栓塞'],
        [/社区获得性肺炎/i, 'cap'],
        [/尿路感染|^N39\.0/i, 'uti'],
        [/系统性红斑狼疮|^M32/i, 'sle'],
        [/短暂性脑缺血|^G45/i, 'tia'],
        [/脑梗死|^I63/i, 'ais 脑梗'],
        [/脑出血|^I61/i, 'ich 脑出血'],
        [/深静脉血栓/i, 'dvt'],
        [/上消化道出血/i, 'ugib'],
        [/免疫性血小板减少/i, 'itp'],
        [/弥散性血管内凝血/i, 'dic'],
        [/急性髓系白血病/i, 'aml'],
        [/多囊卵巢/i, 'pcos'],
        [/甲状腺功能亢进|甲状腺危象|^E05/i, 'jk 甲亢'],
        [/甲状腺功能减退|^E03/i, 'jj 甲减'],
        [/原发性醛固酮/i, 'yfq 原醛'],
        [/痛风|^M10/i, 'gout 痛风'],
        [/免疫检查点/i, 'irae'],
      ];
      const ICD_PREFIX_TAGS = [
        [/^I48\./i, ['af_warfarin']],
        [/^I50\./i, ['hf']],
        [/^E1[01]\./i, ['dm']],
        [/^N18\./i, ['ckd']],
        [/^M32\.1/i, ['ckd']],
        [/^J44\./i, ['copd']],
      ];
      const inferPrefixTags = (code) => {
        const tags = [];
        for (const [re, tList] of ICD_PREFIX_TAGS) {
          if (re.test(code)) tags.push(...tList);
        }
        return Array.from(new Set(tags));
      };
      const seenOfficial = new Set();
      const matchedCuratedCodes = new Set();
      const curatedRows = [];
      const otherRows = [];
      for (const line of String(rawText || '').split(/\r?\n/)) {
        const s = line.trim();
        if (!s) continue;
        const sp = s.search(/\s+/);
        if (sp <= 0) continue;
        const code = s.slice(0, sp).trim();
        const name = s.slice(sp).trim();
        if (!code || !name || seenOfficial.has(code)) continue;
        seenOfficial.add(code);

        let cur = curatedByName.get(name);
        if (!cur) {
          const byCode = curatedByCode.get(code);
          if (byCode && (name.includes(byCode.name) || byCode.name.includes(name) || name.slice(0, 2) === byCode.name.slice(0, 2))) {
            cur = byCode;
          }
        }
        if (cur && cur.code) matchedCuratedCodes.add(cur.code);
        const aliases = [];
        for (const [re, kw] of ICD_ALIAS_RULES) {
          if (re.test(code) || re.test(name)) aliases.push(kw);
        }
        const compactName = name.replace(/[\s()（）,，·\-]+/g, '');
        const normName = HB.normMedZh(name);
        const inferredTags = inferPrefixTags(code);
        const entry = cur
          ? {
              code,
              name,
              py: cur.py || '',
              specialty: cur.specialty || '',
              subgroup: cur.subgroup || '',
              autoTags: Array.from(new Set([...(cur.autoTags || []), ...inferredTags])),
              topicId: cur.topicId || '',
              _curated: true,
              _norm: normName,
              _lc: `${code} ${name} ${compactName} ${normName} ${cur.py || ''} ${cur.subgroup || ''} ${aliases.join(' ')}`.toLowerCase(),
            }
          : {
              code,
              name,
              autoTags: inferredTags,
              _norm: normName,
              _lc: `${code} ${name} ${compactName} ${normName} ${aliases.join(' ')}`.toLowerCase(),
            };
        if (cur) curatedRows.push(entry);
        else otherRows.push(entry);
      }
      // 兜底保留未命中官方全量表的精编高频条目（如 G89.300 慢性癌痛、I48.901 心房颤动），绝不静默丢失
      for (const cur of HB.icd10Doc?.items || []) {
        if (!cur || !cur.code || !cur.name) continue;
        if (matchedCuratedCodes.has(cur.code) || seenOfficial.has(cur.code)) continue;
        const compactName = cur.name.replace(/[\s()（）,，·\-]+/g, '');
        const normName = HB.normMedZh(cur.name);
        curatedRows.push({
          code: cur.code,
          name: cur.name,
          py: cur.py || '',
          specialty: cur.specialty || '',
          subgroup: cur.subgroup || '',
          autoTags: Array.from(new Set([...(cur.autoTags || []), ...inferPrefixTags(cur.code)])),
          topicId: cur.topicId || '',
          _curated: true,
          _norm: normName,
          _lc: `${cur.code} ${cur.name} ${compactName} ${normName} ${cur.py || ''} ${cur.subgroup || ''}`.toLowerCase(),
        });
      }
      return [...curatedRows, ...otherRows];
    },

    async ensureFullIcd10() {
      if (HB.icd10FullList) return HB.icd10FullList;
      if (HB.icd10FullPromise) return HB.icd10FullPromise;
      HB.icd10FullPromise = (async () => {
        try {
          const res = await fetch('./data/icd10-cn-full.dat');
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const txt = await res.text();
          HB.icd10FullList = HB.parseFullIcd10Text(txt);
        } catch {
          HB.icd10FullList = HB.icd10Doc?.items || [];
        }
        return HB.icd10FullList;
      })();
      return HB.icd10FullPromise;
    },

    async loadTopic(id) {
      if (HB.topicCache.has(id)) return HB.topicCache.get(id);
      const pack = await HB.ensureHotPack();
      if (pack && pack.topics && pack.topics[id]) {
        HB.topicCache.set(id, pack.topics[id]);
        return pack.topics[id];
      }
      const res = await fetch(`./data/topics/${encodeURIComponent(id)}.json`);
      if (!res.ok) throw new Error(`词条 ${id} 加载失败`);
      const data = await res.json();
      HB.topicCache.set(id, data);
      return data;
    },

    resolveAtcClassGuide(nd) {
      const guides = HB.atcClassGuides?.guides || {};
      const fallbacks = HB.atcClassGuides?.chapterFallbacks || {};
      const code = String(nd?.atc || '').trim().toUpperCase();
      if (!code) {
        if (guides.NONE) return { guide: guides.NONE, matchedKey: 'NONE', matchLevel: 'none' };
        return { guide: fallbacks[nd?.chapter] || null, matchedKey: nd?.chapter || '', matchLevel: 'chapter' };
      }
      if (guides[code]) return { guide: guides[code], matchedKey: code, matchLevel: 'exact' };
      if (code.length >= 6 && guides[code.slice(0, 6)]) return { guide: guides[code.slice(0, 6)], matchedKey: code.slice(0, 6), matchLevel: 'atc6' };
      if (code.length >= 5 && guides[code.slice(0, 5)]) return { guide: guides[code.slice(0, 5)], matchedKey: code.slice(0, 5), matchLevel: 'atc5' };
      if (code.length >= 4 && guides[code.slice(0, 4)]) return { guide: guides[code.slice(0, 4)], matchedKey: code.slice(0, 4), matchLevel: 'atc4' };
      return { guide: fallbacks[nd?.chapter] || null, matchedKey: nd?.chapter || '', matchLevel: 'chapter' };
    },

    findRelatedCuratedDrugs(nd, guide = null) {
      const rawName = String(nd?.name || '').trim();
      const stripNameForMatch = (s) => String(s || '')
        .replace(/（[^）]*）/g, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/[ⅠⅡⅢⅣⅤⅥ]/g, '')
        .replace(/注射用|注射液|冻干粉针|滴眼液|滴眼剂|滴耳剂|滴鼻剂|眼膏剂|眼用凝胶|眼用|软膏剂|乳膏剂|凝胶剂|贴剂|栓剂|吸入粉雾剂|吸入气雾剂|吸入用|吸入剂|雾化|喷雾剂|喷雾|肠溶缓释胶囊|肠溶缓释片|缓释控释剂型|缓释片|控释片|缓释胶囊|缓释混悬剂|缓释|肠溶片|肠溶胶囊|肠溶微丸|肠溶|分散片|咀嚼片|舌下片|口崩片|口腔崩解片|口服溶液|口服混悬液|口服液体剂|干混悬剂|混悬液|氯化钠|葡萄糖|糖浆|颗粒|胶囊|片剂|片|散剂|散|封管液|溶液剂|溶液|冲/g, '')
        .replace(/\s+/g, '')
        .replace(/(?:盐酸|硫酸|醋酸|甲磺酸|苯磺酸|酒石酸|马来酸|富马酸|琥珀酸|枸橼酸|草酸|氢溴酸|磷酸|硝酸|重酒石酸|葡萄糖酸|碳酸|溴化|钠|钾|钙)/g, '')
        .trim();

      const pureSolventSet = new Set(['氯化钠', '葡萄糖', '碳酸氢钠', '葡萄糖酸钙', '乳酸林格', '复方氯化钠', '0.9%氯化钠', '3%高渗盐', '10%葡萄糖酸钙', '氯化钾', '人血白蛋白']);
      const normBaseRaw = HB.normMedZh(rawName.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').replace(/[ⅠⅡⅢⅣⅤⅥ]/g, ''));
      const cleanNrdl = stripNameForMatch(rawName);
      const exactCandidates = [];
      const seenExact = new Set();

      for (const d of HB.drugCatalog?.drugs || []) {
        const expanded = HB.expandCuratedDrugNames(d);
        for (const nm of expanded) {
          const cleanNm = nm.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
          const normNm = HB.normMedZh(cleanNm);
          if (!normNm) continue;
          const isPureSolvent = pureSolventSet.has(cleanNm) || pureSolventSet.has(normNm) || /^(氯化钠|葡萄糖|碳酸氢钠|乳酸林格)$/.test(cleanNm);
          let matchedLen = 0;
          if (isPureSolvent) {
            if (nd?.chapter === d.chapter && (normBaseRaw === normNm || normBaseRaw === `${normNm}注射液`)) {
              matchedLen = normNm.length;
            }
          } else {
            const strippedCurated = stripNameForMatch(cleanNm);
            const targetKey = strippedCurated.length >= 2 ? strippedCurated : (cleanNm.length >= 2 ? cleanNm : '');
            if (!targetKey || targetKey.length < 2) continue;
            // 至少 2 个汉字才能进行子串匹配，避免单字或短英文缩写误配
            const zhLen = (targetKey.match(/[\u4e00-\u9fa5]/g) || []).length;
            if (zhLen >= 2 && (cleanNrdl === targetKey || cleanNrdl.includes(targetKey))) {
              matchedLen = targetKey.length;
            } else if (normBaseRaw === normNm) {
              matchedLen = normNm.length;
            }
          }
          if (matchedLen > 0 && !seenExact.has(d.id)) {
            seenExact.add(d.id);
            exactCandidates.push({ drug: d, len: matchedLen });
          }
        }
      }

      exactCandidates.sort((a, b) => b.len - a.len);
      const exactMatches = exactCandidates.slice(0, 3).map((x) => x.drug);
      const exactIdSet = new Set(exactMatches.map((d) => d.id));
      const repMatches = [];
      for (const rid of guide?.repDrugs || []) {
        if (exactIdSet.has(rid)) continue;
        const hit = HB.drugMap.get(rid);
        if (hit) repMatches.push(hit);
      }
      return { exactMatches, repMatches };
    },

    inferDrugRouteAndFormTips(nd) {
      const forms = Array.isArray(nd?.forms) ? nd.forms.join(' ') : '';
      const nm = String(nd?.name || '');
      const hay = `${forms} ${nm}`;
      const routes = [];
      const addRoute = (lbl) => { if (!routes.includes(lbl)) routes.push(lbl); };
      if (/汤散/.test(hay) && !/外用/.test(nm)) addRoute('口服 / 冲服 (po)');
      if (/(口服|片|胶囊|颗粒|散剂|糖浆|口服液|混悬|丸|蜜膏|滴剂|咀嚼|分散)/.test(hay) && !/眼用|滴眼|滴耳|滴鼻|外用/.test(nm) && !/汤散/.test(hay)) addRoute('口服 (po)');
      if (/缓释控释剂型/.test(hay) && !/(注射|植入|贴剂|栓|阴道|外用|滴眼|眼用|眼膏|滴耳|滴鼻|鼻喷|吸入)/.test(hay)) addRoute('口服 (po)');
      if (/舌下/.test(hay)) addRoute('舌下含服 (sl)');
      if (/(注射|冻干粉针|输液|静滴|封管液|玻璃体内)/.test(hay)) addRoute('注射/静滴 (iv/ivgtt/im/ih)');
      if (/(吸入|雾化|粉雾|气雾)/.test(hay)) addRoute('吸入/雾化 (inh)');
      if (/(滴眼|眼膏|眼用)/.test(hay)) addRoute('眼用局部');
      if (/(滴耳)/.test(hay)) addRoute('耳用局部');
      if (/(滴鼻|鼻喷)/.test(hay)) addRoute('鼻用局部');
      if (/(软膏|乳膏|凝胶|贴剂|洗剂|搽剂|涂剂|外用|酊|漱口|含漱)/.test(hay)) addRoute('外用局部');
      if (/(栓剂|阴道)/.test(hay)) addRoute('腔道给药 (栓/阴道)');
      if (!routes.length) routes.push(nd?.route === 'ivgtt' ? '注射/静滴 (参照说明书)' : nd?.route === 'inh' ? '吸入/雾化 (参照说明书)' : nd?.route === 'ext' ? '外用局部 (参照说明书)' : '参照法定说明书');

      const formTips = [];
      if (/缓释|控释/.test(hay)) formTips.push('缓/控释制剂通常须整片（粒）吞服，严禁掰开、压碎或嚼碎（有刻痕标识且说明允许者除外）。');
      if (/肠溶/.test(hay)) formTips.push('肠溶制剂须整片吞服，避免嚼碎破坏耐酸包衣导致胃刺激或药效失活。');
      if (/舌下/.test(hay)) formTips.push('舌下制剂置于舌下自然溶化吸收，勿整片咽下；硝酸酯类须坐位或卧位使用防晕厥。');
      if (/吸入|雾化|粉雾|气雾/.test(hay)) formTips.push('吸入制剂须核查患者操作手法；含激素 (ICS) 者吸入后务必清水彻底漱口吐出。');
      if (/注射用|注射液|冻干粉针|封管液/.test(hay)) formTips.push('注射制剂核对溶媒相容性、避光要求、静脉滴速上限及外渗应急预案。');
      if (/滴眼|眼膏|眼用/.test(hay)) formTips.push('瓶口勿触及眼睑睫毛防污染；多眼药联用间隔 ≥5–10 分钟（先液后膏）。');
      if (/贴剂/.test(hay)) formTips.push('贴敷于清洁完整无毛皮肤，轮换部位防刺激；勿随意裁剪控释贴膜。');
      if (/栓剂|阴道/.test(hay)) formTips.push('仅限对应腔道给药，严禁口服；油性基质可能削弱乳胶避孕套强度。');

      return { routeSummary: routes.join(' / '), formTips: formTips.slice(0, 3) };
    },

    matchDrugSafetySignals(nd, guide = null) {
      const nm = String(nd?.name || '');
      const ddiList = HB.ddiDoc?.interactions || [];
      const ddiMap = new Map(ddiList.map((x) => [x.id, x]));
      const seenDdi = new Set();
      const ddis = [];
      const pushDdi = (x) => {
        if (!x || seenDdi.has(x.id)) return;
        seenDdi.add(x.id);
        ddis.push(x);
      };
      for (const id of guide?.ddiIds || []) pushDdi(ddiMap.get(id));
      for (const rule of ddiList) {
        const kws = [...(rule.keywordsA || []), ...(rule.keywordsB || [])];
        for (const kw of kws) {
          const cleanKw = String(kw || '').trim();
          if (cleanKw.length < 2) continue;
          if (cleanKw === '钙') continue;
          if (nm.includes(cleanKw)) {
            pushDdi(rule);
            break;
          }
        }
      }
      // 补钙/含钙液专项命中 ddi-04
      if ((nd?.chapter === 'ch04' || nd?.chapter === 'ch06' || nd?.chapter === 'ch12') && /(葡萄糖酸钙|氯化钙|乳酸林格|复方氯化钠|卡文)/.test(nm)) {
        pushDdi(ddiMap.get('ddi-04'));
      }

      const SAD_IDX = { sglt2_su: 0, acei: 1, diuretics: 2, metformin: 3, arb_arni: 4, nsaids: 5, renal_su: 6 };
      const mnemonic = HB.sadmansDoc?.mnemonic || [];
      const sadmans = [];
      const seenSad = new Set();
      for (const tg of guide?.sadmansTags || []) {
        const idx = SAD_IDX[tg];
        if (idx === undefined || seenSad.has(idx) || !mnemonic[idx]) continue;
        seenSad.add(idx);
        sadmans.push(mnemonic[idx]);
      }
      return { ddis, sadmans };
    },

    getPatientLatestEgfr(pt) {
      const labs = Array.isArray(pt?.labs) ? pt.labs : [];
      for (const lab of labs) {
        const raw = lab?.values?.egfr;
        const val = Number.parseFloat(raw);
        if (Number.isFinite(val) && val > 0) {
          return { value: val, estimated: false, scr: null };
        }
      }
      const age = Number.parseFloat(pt?.age);
      const sexStr = String(pt?.sex || '');
      if (Number.isFinite(age) && age > 0 && sexStr) {
        const isFem = /女|female|^f$/i.test(sexStr.trim());
        const kappa = isFem ? 0.7 : 0.9;
        const alpha = isFem ? -0.241 : -0.302;
        for (const lab of labs) {
          const scr = Number.parseFloat(lab?.values?.scr);
          if (Number.isFinite(scr) && scr > 0) {
            const scrMg = scr / 88.4;
            const egfr = 142 * (Math.min(scrMg / kappa, 1) ** alpha) * (Math.max(scrMg / kappa, 1) ** -1.2) * (0.9938 ** age) * (isFem ? 1.012 : 1);
            if (Number.isFinite(egfr) && egfr > 0) {
              return { value: Number(egfr.toFixed(1)), estimated: true, scr };
            }
          }
        }
      }
      return { value: null, estimated: false, scr: null };
    },

    evaluateDrugRenalRisk(drugOrNrdl, egfr) {
      const val = Number.parseFloat(egfr);
      const hasEgfr = Number.isFinite(val) && val > 0;
      const bandIdx = !hasEgfr ? -1 : val >= 60 ? 0 : val >= 45 ? 1 : val >= 30 ? 2 : val >= 15 ? 3 : 4;
      const isCurated = Boolean(drugOrNrdl && !drugOrNrdl._officialCatalog && (drugOrNrdl.renalFlags || drugOrNrdl.renalBands));
      if (isCurated) {
        const bands = [
          { k: 'g60', lbl: '≥60', cls: 'ok', desc: drugOrNrdl.renalBands?.g60 || '免调' },
          { k: 'g45', lbl: '45–59', cls: drugOrNrdl.renalFlags?.lt60 || 'ok', desc: drugOrNrdl.renalBands?.g45 || '免调' },
          { k: 'g30', lbl: '30–44', cls: drugOrNrdl.renalFlags?.lt45 || 'ok', desc: drugOrNrdl.renalBands?.g30 || '免调' },
          { k: 'g15', lbl: '15–29', cls: drugOrNrdl.renalFlags?.lt30 || 'ok', desc: drugOrNrdl.renalBands?.g15 || '免调' },
          { k: 'esrd', lbl: '<15', cls: drugOrNrdl.renalFlags?.lt15 || 'ok', desc: drugOrNrdl.renalBands?.esrd || '免调' },
        ];
        const cur = bandIdx >= 0 ? bands[bandIdx] : null;
        const level = cur ? (cur.cls === 'avoid' ? 'avoid' : cur.cls === 'adjust' ? 'adjust' : 'ok') : 'unknown';
        const label = level === 'avoid' ? '✕ 禁用/高危' : level === 'adjust' ? '◆ 减量/调量' : level === 'ok' ? '✓ 免调' : '待录肾功';
        return { isCurated: true, bandIdx, level, label, detail: cur?.desc || '', bands, matchedKey: '', guideTitle: '' };
      }

      const { guide, matchedKey } = HB.resolveAtcClassGuide(drugOrNrdl);
      const rf = guide?.renalFlag || 'ok';
      const MAP = {
        ok: {
          cls: ['ok', 'ok', 'ok', 'ok', 'ok'],
          desc: [
            '类属常规多免调，具体以单药说明书为准',
            '类属常规多免调，具体以单药说明书为准',
            '类属常规多免调，具体以单药说明书为准',
            '类属常规多免调，重度肾损仍建议复核说明书',
            '类属常规多免调，透析/ESRD 复核单药说明书',
          ],
        },
        caution: {
          cls: ['ok', 'ok', 'adjust', 'adjust', 'adjust'],
          desc: [
            '类属常规多可用，留意个体合并症',
            '肾功轻中度下降，建议复核单药说明',
            '肾功下降谨慎评估，核对单药说明书',
            '中重度肾损谨慎评估，防蓄积或加重 AKI',
            'ESRD/透析谨慎评估，核对单药说明',
          ],
        },
        adjust: {
          cls: ['ok', 'adjust', 'adjust', 'adjust', 'avoid'],
          desc: [
            '常规肾功可按说明书使用',
            '45–59 档核查单药是否需减量',
            '30–44 档多需减量或延长给药间隔',
            '15–29 档须按 eGFR 减量/延隔或监 TDM',
            '<15 档高危严核，必要时避免或按透析方案',
          ],
        },
        avoid_severe: {
          cls: ['ok', 'adjust', 'adjust', 'avoid', 'avoid'],
          desc: [
            '常规肾功可按说明书使用',
            '45–59 档核查单药减量与水化/电解质',
            '30–44 档慎用减量，严防进展为 AKI',
            '15–29 档高危，多数禁用或极重度蓄积',
            '<15 档高危，原则避免或禁用（核单药说明）',
          ],
        },
      };
      const cfg = MAP[rf] || MAP.ok;
      const lbls = ['≥60', '45–59', '30–44', '15–29', '<15'];
      const keys = ['g60', 'g45', 'g30', 'g15', 'esrd'];
      const bands = lbls.map((lbl, i) => ({ k: keys[i], lbl, cls: cfg.cls[i], desc: cfg.desc[i] }));
      let level = 'unknown';
      if (bandIdx >= 0) {
        if (rf === 'ok') level = 'ok';
        else if (rf === 'caution') level = bandIdx >= 2 ? 'caution' : 'ok';
        else level = cfg.cls[bandIdx];
      }
      const label = level === 'avoid' ? '✕ 肾损高危' : level === 'adjust' ? '◆ 肾功调量' : level === 'caution' ? '◆ 肾功关注' : level === 'ok' ? '✓ 常规多免调' : '待录肾功';
      const detail = guide?.renal || (bandIdx >= 0 ? cfg.desc[bandIdx] : '');
      return { isCurated: false, renalFlag: rf, bandIdx, level, label, detail, bands, matchedKey, guideTitle: guide?.title || drugOrNrdl?.category || '' };
    },

    resetMemoryCaches() {
      HB.appMeta = null; HB.evidenceSources = null; HB.specialtiesDoc = null; HB.pharmChaptersDoc = null;
      HB.crossLinksDoc = null; HB.icd10Doc = null; HB.icd10FullList = null; HB.icd10FullPromise = null; HB.nrdlDrugList = null; HB.nrdlDrugPromise = null; HB.nrdlRawDoc = null; HB.clinicalVocab = null; HB.textbookToc = null;
      HB.labCatalog = null; HB._labSearchIndex = null; HB.targetRules = null; HB.ocrAliases = null;
      HB.examTemplates = null; HB.drugCatalog = null; HB.pumpsDoc = null; HB.ddiDoc = null;
      HB.sadmansDoc = null; HB.atcClassGuides = null; HB.calcsDoc = null; HB.criticalValues = null; HB.emergencyIndex = null;
      HB.deptTopicsIndex = null; HB.glossary = null; HB.flashcards = null; HB.searchIndex = null;
      HB.topicCache.clear();
    },

    /* ---------------- 科室与药理动态排序（全院平权，按个人偏好重排） ---------------- */
    sortSpecialtiesForUser() {
      const specs = (HB.specialtiesDoc?.specialties || []).slice();
      const my = HB.state.mySpecialty;
      const rot = HB.state.currentRotation;
      const myObj = specs.find((s) => s.id === my);
      const relOrder = myObj ? myObj.relatedOrder || [] : [];

      specs.sort((a, b) => {
        if (rot && a.id === rot) return -1;
        if (rot && b.id === rot) return 1;
        if (my && a.id === my) return -1;
        if (my && b.id === my) return 1;
        const ia = relOrder.indexOf(a.id);
        const ib = relOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return 0;
      });
      return specs;
    },

    sortDrugChaptersForUser(useStandardOrder = false) {
      const chaps = (HB.pharmChaptersDoc?.chapters || []).slice();
      if (useStandardOrder) return chaps;
      const focusSpec = HB.state.currentRotation || HB.state.mySpecialty;
      const specObj = (HB.specialtiesDoc?.specialties || []).find((s) => s.id === focusSpec);
      const pref = specObj?.defaultDrugChapters || [];
      chaps.sort((a, b) => {
        const ia = pref.indexOf(a.id);
        const ib = pref.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return 0;
      });
      return chaps;
    },

    sortCrossLinksForUser(list) {
      const my = HB.state.mySpecialty;
      const rot = HB.state.currentRotation;
      return (list || []).slice().sort((a, b) => {
        const score = (lk) => ((rot && lk.specialties.includes(rot)) ? 2 : 0) + ((my && lk.specialties.includes(my)) ? 1 : 0);
        return score(b) - score(a);
      });
    },

    getActivePatient() {
      if (HB.state.activePatientId === '__none__') return null;
      if (HB.state.activePatientId) {
        const p = HB.patientsRepo.get(HB.state.activePatientId);
        if (p) return p;
      }
      return (HB.patientsRepo.list() || []).find((p) => !p.archived) || null;
    },

    openPatientPickerModal(opts = {}) {
      const allowUnlink = opts.allowUnlink !== false;
      const patients = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
      const curPt = HB.getActivePatient();
      const curId = curPt?.id || '';

      if (!patients.length) {
        HB.modal.open('选择联动患者', `
          <div class="empty-state" style="padding:20px 10px">暂无在院管床患者</div>
          <button class="primary-btn" id="ppGoWard" type="button" style="width:100%">前往管床新建患者</button>
        `, (mb) => {
          mb.querySelector('#ppGoWard').onclick = () => {
            HB.modal.close();
            HB.navigate('#/patients');
          };
        });
        return;
      }

      HB.modal.open(opts.title || '切换联动患者', `
        <div class="ios-group" style="margin-bottom:8px">
          ${patients.map((p) => {
            const egfrInfo = HB.getPatientLatestEgfr(p);
            const egfrLbl = egfrInfo.value ? `eGFR ${egfrInfo.value}${egfrInfo.estimated ? '(估算)' : ''}` : '';
            const diag = HB.formatPatientMainDiag(p);
            const selected = p.id === curId;
            return `
              <div class="ios-row ${selected ? 'is-selected-pt' : ''}" data-pick-pt="${HB.escapeHtml(p.id)}">
                <span class="row-icon ${selected ? 'tone-teal' : ''}">${HB.ico('user', 16)}</span>
                <div class="row-body">
                  <div class="row-title">
                    <span class="pt-bed">${HB.escapeHtml(p.bed)}</span>
                    <span>${HB.escapeHtml(p.name)}</span>
                    ${selected ? '<span class="pill pill-done">当前</span>' : ''}
                  </div>
                  <div class="row-sub">${HB.escapeHtml([diag || '待录诊断', egfrLbl, p.weight ? `${p.weight}kg` : ''].filter(Boolean).join(' · '))}</div>
                </div>
                <span class="row-chev">${selected ? HB.ico('check', 16) : HB.ico('chevron', 16)}</span>
              </div>
            `;
          }).join('')}
        </div>
        ${allowUnlink ? `
          <div class="ios-group" style="margin-bottom:0">
            <div class="ios-row" id="ppUnlinkBtn">
              <span class="row-icon tone-stone">${HB.ico('ban', 15)}</span>
              <div class="row-body">
                <div class="row-title">不联动患者（通用参考）</div>
                <div class="row-sub">按常规默认参考值与标准体重查看</div>
              </div>
              <span class="row-chev">${!curId ? HB.ico('check', 16) : ''}</span>
            </div>
          </div>
        ` : ''}
      `, (mb) => {
        mb.querySelectorAll('[data-pick-pt]').forEach((row) => {
          row.onclick = () => {
            const pid = row.dataset.pickPt;
            const picked = HB.patientsRepo.get(pid);
            if (!picked) return;
            HB.state.activePatientId = pid;
            HB.state.safetyEgfr = null;
            if (picked.weight && Number.isFinite(parseFloat(picked.weight)) && parseFloat(picked.weight) > 0) {
              HB.state.pumpBenchWt = parseFloat(picked.weight);
            }
            HB.saveState();
            HB.haptic('light');
            HB.modal.close();
            if (typeof opts.onSelect === 'function') opts.onSelect(picked);
          };
        });
        const unlinkBtn = mb.querySelector('#ppUnlinkBtn');
        if (unlinkBtn) {
          unlinkBtn.onclick = () => {
            HB.state.activePatientId = '__none__';
            HB.state.safetyEgfr = null;
            HB.saveState();
            HB.haptic('light');
            HB.modal.close();
            if (typeof opts.onSelect === 'function') opts.onSelect(null);
          };
        }
      });
    },

    /* ---------------- 临床画像标签与个体化控制目标引擎 ---------------- */
    formatPatientMainDiag(patient) {
      if (!patient) return '';
      if (patient.mainDiagnosis && patient.mainDiagnosis.name) {
        return patient.mainDiagnosis.code
          ? `${patient.mainDiagnosis.name} · ${patient.mainDiagnosis.code}`
          : patient.mainDiagnosis.name;
      }
      return patient.diagnosis || '';
    },

    formatPatientAllergy(patient, compact = false) {
      if (!patient) return '';
      if (patient.allergyDenied) return '';
      const cleanShort = (s) => String(s || '').replace(/\s*[（(][^（）()]*[）)]\s*/g, '').trim();
      if (Array.isArray(patient.allergyList) && patient.allergyList.length) {
        return patient.allergyList.map((a) => {
          const nm = compact ? cleanShort(a.name) : a.name;
          const rx = compact ? cleanShort(a.reaction || patient.allergyReaction || '') : (a.reaction || patient.allergyReaction || '');
          const sev = a.severity || '';
          const meta = [sev, rx].filter(Boolean).join('·');
          return meta ? `${nm}(${meta})` : nm;
        }).join('；');
      }
      const raw = String(patient.allergy || '').trim();
      return /^(无|否认|$)/.test(raw) ? '' : raw;
    },

    formatPatientSymptoms(patient) {
      if (!patient) return '';
      if (patient.chiefComplaint) return patient.chiefComplaint;
      if (Array.isArray(patient.symptomList) && patient.symptomList.length) {
        const names = patient.symptomList.map((s) => s.name).join('、');
        return patient.symptomDuration ? `${names} · ${patient.symptomDuration}` : names;
      }
      return patient.symptomsText || '';
    },

    formatSourcePill(sid, editionOverride) {
      const s = HB.sourceMap.get(sid);
      const rawName = String(s?.shortName || sid || '').trim();
      const rawEd = String(editionOverride !== undefined ? editionOverride : (s?.currentEdition || '')).trim();
      const edTrailRe = /\s*[（(]\s*((?:第\s*\d+\s*版)|(?:\d+e(?:\/\d+e)?)|(?:\d{4}(?:\s*[–\-~\/]\s*\d{4})?))\s*[）)]\s*$/i;
      const trailMatch = rawName.match(edTrailRe);
      const baseName = trailMatch ? rawName.replace(edTrailRe, '').trim() : rawName;
      const embeddedEd = trailMatch ? trailMatch[1].trim() : '';
      const chosenEd = (rawEd || embeddedEd)
        .replace(/\s*[（(]([^（）()]+)[）)]\s*/g, ' $1')
        .replace(/\s+/g, ' ')
        .trim();
      if (!chosenEd) return baseName;
      const norm = (str) => str.toLowerCase().replace(/\s+/g, '');
      if (norm(baseName).includes(norm(chosenEd))) return baseName;
      return `${baseName} · ${chosenEd}`;
    },

    detectPatientTags(patient) {
      const tags = new Set(Array.isArray(patient?.clinicalTags) ? patient.clinicalTags : []);
      if (!patient) return tags;

      // 1. 从标准主诊断 / 核心副诊断自动继承 autoTags，并按全量 ICD-10 编码前缀推导
      const diagEntries = [
        patient.mainDiagnosis,
        ...(Array.isArray(patient.secondaryDiagnoses) ? patient.secondaryDiagnoses : []),
        ...(Array.isArray(patient.supplementDiagnoses) ? patient.supplementDiagnoses.filter((sd) => !sd?.supersededBy) : []),
      ].filter(Boolean);
      const addByIcdPrefix = (codeRaw) => {
        const c = String(codeRaw || '').toUpperCase().trim();
        if (!c) return;
        if (/^E1[0-4]/.test(c)) { tags.add('dm'); tags.add('inpatient_bg'); if (/^E1[0-4]\.2/.test(c)) tags.add('ckd'); }
        else if (/^O24/.test(c)) { tags.add('dm'); tags.add('pregnancy'); }
        else if (/^I50/.test(c)) tags.add('hf');
        else if (/^N1[789]/.test(c)) tags.add('ckd');
        else if (/^J44|^J96\.1/.test(c)) tags.add('copd');
        else if (/^K72|^K74/.test(c)) tags.add('cirrhosis');
        else if (/^M10/.test(c)) tags.add('gout');
        else if (/^I2[0-5]|^I63|^I61/.test(c)) tags.add('ascvd');
        else if (/^I48|^I26/.test(c)) tags.add('af_warfarin');
        else if (/^C73/.test(c)) tags.add('dtc_postop');
        else if (/^Z95\.2/.test(c)) { tags.add('mech_valve'); tags.add('af_warfarin'); }
      };
      for (const de of diagEntries) {
        for (const t of de.autoTags || []) tags.add(t);
        if (de.code) addByIcdPrefix(de.code);
        const match = (HB.icd10Doc?.items || []).find((x) => x.name === de.name || (de.code && x.code === de.code && (!de.name || de.name.includes(x.name) || x.name.includes(de.name))));
        if (match) for (const t of match.autoTags || []) tags.add(t);
      }

      // 2. 关键词与年龄兜底推导
      const diagNames = diagEntries.map((d) => d.name || '').join(' ');
      const text = `${diagNames} ${patient.diagnosis || ''} ${patient.history || ''}`.toLowerCase();
      const age = parseFloat(patient.age);
      for (const td of HB.targetRules?.patientTags || []) {
        if (td.minAge && Number.isFinite(age) && age >= td.minAge) tags.add(td.id);
        if (Array.isArray(td.autoKeywords)) {
          for (const kw of td.autoKeywords) {
            if (text.includes(kw.toLowerCase())) { tags.add(td.id); break; }
          }
        }
      }
      // 3. 根据最新化验 eGFR <60（无实测则基于肌酐估算）自动附加 ckd 警戒
      const egfrInfo = HB.getPatientLatestEgfr(patient);
      if (Number.isFinite(egfrInfo.value) && egfrInfo.value < 60) tags.add('ckd');
      if (Array.isArray(patient?.excludedClinicalTags)) {
        for (const ex of patient.excludedClinicalTags) tags.delete(ex);
      }
      return tags;
    },

    getLabDisplayRef(item, patient) {
      const ov = HB.state.hospitalLabOverrides?.[item.key];
      if (ov && Number.isFinite(parseFloat(ov.low)) && Number.isFinite(parseFloat(ov.high))) {
        return {
          low: parseFloat(ov.low),
          high: parseFloat(ov.high),
          text: `${ov.low}–${ov.high}${ov.unit ? ' ' + ov.unit : ''} (本院校正)`,
          isHospitalOverride: true,
        };
      }
      if (item.ref && item.ref.male && item.ref.female) {
        const isFemale = patient && String(patient.sex || '').includes('女');
        return isFemale ? item.ref.female : item.ref.male;
      }
      return item.ref || { text: '视本院参考范围' };
    },

    getPatientTarget(key, patient, kind = 'lab') {
      const tags = HB.detectPatientTags(patient);
      const rule = HB.targetRuleMap.get(key);
      const item = HB.labMap.get(key);
      const dispRef = item ? HB.getLabDisplayRef(item, patient) : null;

      if (rule) {
        let chosen = rule.defaultTarget;
        for (const ov of rule.overrides || []) {
          const anyOk = !ov.whenAny || ov.whenAny.some((t) => tags.has(t));
          const allOk = !ov.whenAll || ov.whenAll.every((t) => tags.has(t));
          if (anyOk && allOk) {
            chosen = ov;
            break;
          }
        }
        // 如果是 Hb 且未触发 CKD 特殊目标，则按性别精准返回参考区间
        let low = chosen.low;
        let high = chosen.high;
        if (key === 'hb' && !tags.has('ckd') && !tags.has('ascvd') && !tags.has('hf') && dispRef && Number.isFinite(dispRef.low)) {
          low = dispRef.low;
          high = dispRef.high;
        }
        return {
          low,
          high,
          label: chosen.label,
          rationale: chosen.rationale,
          sources: chosen.sources || [],
          isPersonalized: chosen !== rule.defaultTarget,
          refText: dispRef ? dispRef.text : chosen.label,
        };
      }

      if (dispRef && Number.isFinite(dispRef.low) && Number.isFinite(dispRef.high)) {
        return {
          low: dispRef.low,
          high: dispRef.high,
          label: dispRef.text,
          rationale: dispRef.isHospitalOverride ? '使用本院LIS校正参考区间' : '国家卫健委/通用成人参考区间',
          sources: item?.sources || ['wst-lab-std'],
          isPersonalized: false,
          refText: dispRef.text,
        };
      }
      return {
        low: null,
        high: null,
        label: dispRef ? dispRef.text : '参考本院标准',
        rationale: '定性或随医院方法学浮动指标',
        sources: item?.sources || ['pmph-lab-diag'],
        isPersonalized: false,
        refText: dispRef ? dispRef.text : '',
      };
    },

    evaluateLabRecord(labRecord, patient) {
      const vals = labRecord?.values || {};
      const n = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
      const glu = n(vals.glu_rand) ?? n(vals.fpg) ?? n(vals.ppg2h);
      const na = n(vals.na), k = n(vals.k), cl = n(vals.cl), hco3 = n(vals.hco3_a) ?? n(vals.hco3_v);
      const ca = n(vals.ca), alb = n(vals.alb), ph = n(vals.ph), lac = n(vals.lac), bohb = n(vals.bohb);
      const anc = n(vals.anc), plt = n(vals.plt), inr = n(vals.inr);

      const alerts = [];
      const derived = [];
      const statuses = {}; // { [key]: { status: 'ok'|'warn'|'crit', target } }

      for (const [key, raw] of Object.entries(vals)) {
        if (raw === '' || raw === null || raw === undefined) continue;
        const item = HB.labMap.get(key);
        const target = HB.getPatientTarget(key, patient);
        const numVal = n(raw);
        let st = 'ok';
        if (item?.type === 'qual') {
          const str = String(raw).trim();
          if (key === 'anti_hbs') {
            st = /阴/.test(str) ? 'warn' : 'ok';
          } else if (key === 'u_ubg') {
            st = /[+阳]/.test(str) && !/阴|正常|±/.test(str) ? 'warn' : 'ok';
          } else if (/[+±阳高异↑]|颗粒管型|细胞管型|单克隆|1:(?:80|160|320|640|1280)/.test(str) && !/阴|正常|未见|^-$|偶见/.test(str)) {
            st = 'warn';
          }
        } else if (numVal !== null) {
          if ((item?.critLow !== undefined && numVal <= item.critLow) || (item?.critHigh !== undefined && numVal >= item.critHigh)) {
            st = 'crit';
          } else if ((target.low !== null && numVal < target.low) || (target.high !== null && numVal > target.high)) {
            st = 'warn';
          }
        }
        statuses[key] = { status: st, target };
      }

      if (na !== null && glu !== null) {
        const cNa = na + 0.288 * (glu - 5.6);
        derived.push({ label: '校正血钠', value: `${cNa.toFixed(1)} mmol/L`, crit: cNa >= 150 || cNa < 120 });
      }
      if (na !== null && k !== null && glu !== null) {
        const osm = 2 * (na + k) + glu;
        derived.push({ label: '有效渗透压', value: `${osm.toFixed(1)} mOsm/kg`, crit: osm >= 320 });
        if (osm >= 320) alerts.push({ cvId: 'cv-dka-hhs', msg: `有效渗透压 ${osm.toFixed(0)} ≥320 (HHS 红线)` });
      }
      if (ca !== null && alb !== null) {
        const cCa = ca + 0.02 * (40 - alb);
        derived.push({ label: '校正血钙', value: `${cCa.toFixed(2)} mmol/L`, crit: cCa > 3.5 || cCa < 1.8 });
        if (cCa > 3.5) alerts.push({ cvId: 'cv-hyperca', msg: `校正血钙 ${cCa.toFixed(2)} >3.5 (高钙危象)` });
      }
      if (na !== null && cl !== null && hco3 !== null) {
        const ag = na - (cl + hco3) + (alb !== null && alb < 40 ? 0.25 * (40 - alb) : 0);
        derived.push({ label: alb !== null && alb < 40 ? '校正AG' : 'AG间隙', value: `${ag.toFixed(1)} mmol/L`, crit: ag > 16 });
      }

      if (k !== null && k >= 6.0) alerts.push({ cvId: 'cv-hyperk', msg: `高钾危急值 K⁺ ${k} mmol/L` });
      if (k !== null && k < 2.8) alerts.push({ cvId: 'cv-hypok', msg: `重度低钾危急值 K⁺ ${k} mmol/L` });
      if (glu !== null && glu < 3.0) alerts.push({ cvId: 'cv-hypoglu', msg: `严重低血糖 ${glu} mmol/L` });
      if (ph !== null && ph < 7.2) alerts.push({ cvId: 'cv-acidosis', msg: `重度酸中毒 pH ${ph}` });
      if (bohb !== null && bohb >= 3.0) alerts.push({ cvId: 'cv-dka-hhs', msg: `高血酮 β-OHB ${bohb} mmol/L` });
      if (lac !== null && lac >= 4.0) alerts.push({ cvId: 'cv-lac', msg: `重度高乳酸 Lac ${lac} mmol/L` });
      if (anc !== null && anc < 0.5) alerts.push({ cvId: 'cv-anc', msg: `粒细胞缺乏 ANC ${anc} ×10⁹/L` });
      if (plt !== null && plt < 20) alerts.push({ cvId: 'cv-plt', msg: `极危血小板 PLT ${plt} ×10⁹/L` });
      if (inr !== null && inr >= 5.0) alerts.push({ cvId: 'cv-inr', msg: `INR ${inr} ≥5.0 极高出血风险` });

      return { alerts, derived, statuses };
    },

    /* ---------------- 医学检索归一化 · 检验/检查统一检索 · 定性胶囊 ---------------- */
    normalizeMedicalQuery(str) {
      const map = {
        '⁺': '+', '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
        '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
        '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
        '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
        'α': 'a', 'Α': 'a', 'β': 'b', 'Β': 'b', 'γ': 'g', 'Γ': 'g',
        'κ': 'k', 'Κ': 'k', 'λ': 'l', 'Λ': 'l', 'μ': 'u', 'Μ': 'u',
        '＋': '+', '－': '-', '（': '(', '）': ')', '／': '/', '　': ' ',
      };
      let s = String(str || '').replace(/[⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉αΑβΒγΓκΚλΛμΜ＋－（）／　]/g, (ch) => map[ch] || ch);
      s = s.toLowerCase()
        .replace(/alpha/g, 'a')
        .replace(/beta/g, 'b')
        .replace(/gamma/g, 'g')
        .trim();
      return s;
    },

    compactMedicalToken(str) {
      return HB.normalizeMedicalQuery(str).replace(/[\s\-_/()·.,，。；;:：'"]+/g, '');
    },

    _ensureLabSearchIndex() {
      if (HB._labSearchIndex && HB._labSearchIndex.length) return HB._labSearchIndex;
      const LAB_PY = {
        wbc: ['bxb'], neut_pct: ['zxl'], anc: ['zxljd'], lymph_pct: ['lbxb'], hb: ['xhdb', 'xss'],
        plt: ['xxb'], ferritin: ['tdb'], folate: ['ys'], vitb12: ['wsb12'],
        u_pro: ['ndb'], u_glu: ['nt'], u_ket: ['ntt'], u_bld: ['nqx'], u_leu: ['nbxb'], u_nit: ['yxsy'],
        u_bil: ['ndhs'], u_ubg: ['ndy'], u_rbc: ['nhxb'], u_cast: ['ngx'], uacr: ['nbdbjg'], u_pro24: ['24hndb'],
        fobt: ['bqx', 'dbyx'], amy: ['dfm'], lps: ['zfm'], hp_test: ['ymlgj', 'c13', 'c14'],
        alt: ['gbzam'], ast: ['gczam'], alp: ['jxlsm'], ggt: ['gxzym'], tbil: ['zdhs'], dbil: ['zjdhs'],
        alb: ['bdb'], tp: ['zdb'], pa: ['qbdb'], nh3: ['xa'],
        scr: ['jg', 'xjg'], bun: ['nsd'], ua: ['ns', 'xns'], cysc: ['gysc'], sosm: ['sty'],
        na: ['xn'], k: ['xj'], cl: ['xl'], hco3_v: ['tsqg', 'eyhtjhl'], ca: ['xg'], ica: ['ylxg'],
        p: ['xp'], mg: ['xm'], ck: ['jsjm'], ckmb: ['jsjmtgm'], ldh: ['rstqm'], myo: ['jhdb'],
        tc: ['zdgc'], tg: ['gysz'], ldl: ['dmd'], hdl: ['gmd'], hcy: ['txbga'],
        fpg: ['kfxt', 'xt'], ppg2h: ['chxt'], glu_rand: ['xt', 'sjxt'], hba1c: ['th', 'thxhdb'],
        ga: ['thbdb'], fins: ['yds'], cpep0: ['ct', 'kfct'], bohb: ['xt', 'xtt', 'qds'],
        ph: ['sjd'], paco2: ['eyhtfy'], pao2: ['yfy'], pfratio: ['yhzs'], lac: ['rs', 'xrs'],
        pt: ['nxmysj'], inr: ['gj'], aptt: ['hhbf'], fib: ['xwdb'], ddimer: ['d2jt', 'dej'],
        hscTn: ['jgdb'], bnp: ['nnt'], ntprobnp: ['nnt'],
        crp: ['cfydb'], pct: ['jgsy'], esr: ['xc'], il6: ['bjs6'],
        hbsag: ['yg', 'ygbmky'], anti_hcv: ['bg'], hiv_ab: ['az'], syphilis: ['md'], tspot: ['jh'],
        tsh: ['cjzxjs', 'jg'], ft4: ['yljzx'], ft3: ['yls'], tpoab: ['tpo'], trab: ['tra'],
        cortisol8: ['pzc'], acth8: ['csw'], pac: ['qgt'], pra: ['ss'], arr: ['arr'],
        ipth: ['jzpx'], vitd25: ['wsd', '25ohd'], bhcg: ['hcg'], bctx: ['gxzb'], oc: ['ggs'],
        ana: ['khkt'], dsdna: ['ksl'], rf: ['lfsyz'], anti_ccp: ['kccp'],
        afp: ['jtdb'], cea: ['apky'], ca199: ['tlyy199'], ca125: ['tlyy125'], psa: ['qlx'],
      };
      const aliases = HB.ocrAliases?.aliases || {};
      const cats = HB.labCatalog?.categories || [];
      const rows = [];
      for (const cat of cats) {
        const catWords = [cat.name || '', cat.shortName || '', ...(cat.keywords || [])];
        const catNorms = catWords.map((w) => HB.normalizeMedicalQuery(w)).filter(Boolean);
        const catComps = catWords.map((w) => HB.compactMedicalToken(w)).filter(Boolean);
        for (const item of cat.items || []) {
          const itemAliases = Array.isArray(aliases[item.key]) ? aliases[item.key] : [];
          const pys = Array.isArray(LAB_PY[item.key]) ? LAB_PY[item.key] : [];
          const keyN = HB.normalizeMedicalQuery(item.key);
          const abbrN = HB.normalizeMedicalQuery(item.abbr || '');
          const abbrC = HB.compactMedicalToken(item.abbr || '');
          const nameN = HB.normalizeMedicalQuery(item.name || '');
          const nameC = HB.compactMedicalToken(item.name || '');
          const aliasNorms = itemAliases.map((a) => HB.normalizeMedicalQuery(a)).filter(Boolean);
          const aliasComps = itemAliases.map((a) => HB.compactMedicalToken(a)).filter(Boolean);
          const sigN = HB.normalizeMedicalQuery(`${item.significance?.high || ''} ${item.significance?.low || ''} ${item.significance?.pitfall || ''}`);
          rows.push({
            item, cat,
            keyN, abbrN, abbrC, nameN, nameC,
            aliasNorms, aliasComps,
            pys, catNorms, catComps, sigN,
          });
        }
      }
      HB._labSearchIndex = rows;
      return rows;
    },

    searchLabs(query, opts = {}) {
      const idx = HB._ensureLabSearchIndex();
      const qN = HB.normalizeMedicalQuery(query);
      const qC = HB.compactMedicalToken(query);
      if (!qN && !qC) return idx.map((r) => r.item);
      const includeSig = Boolean(opts.includeSignificance);
      const scored = [];
      for (const r of idx) {
        let score = 0;
        if (r.keyN === qN || r.abbrN === qN || r.abbrC === qC || r.aliasNorms.includes(qN) || r.aliasComps.includes(qC)) {
          score = 100;
        } else if (r.nameN === qN || r.nameC === qC) {
          score = 95;
        } else if (r.pys.includes(qC)) {
          score = 88;
        } else if (
          r.abbrN.startsWith(qN) ||
          (qC && r.abbrC.startsWith(qC)) ||
          r.aliasNorms.some((a) => a.startsWith(qN)) ||
          (qC && r.aliasComps.some((a) => a.startsWith(qC))) ||
          (qC && r.pys.some((p) => p.startsWith(qC)))
        ) {
          score = 80;
        } else if (
          r.nameN.includes(qN) ||
          (qC && r.nameC.includes(qC)) ||
          r.abbrN.includes(qN) ||
          (qC && r.abbrC.includes(qC)) ||
          r.keyN.includes(qN) ||
          r.aliasNorms.some((a) => a.includes(qN)) ||
          (qC && r.aliasComps.some((a) => a.includes(qC)))
        ) {
          score = 60;
        } else if (
          r.catNorms.some((w) => w.includes(qN)) ||
          (qC && r.catComps.some((w) => w.includes(qC)))
        ) {
          score = 40;
        } else if (includeSig && r.sigN.includes(qN)) {
          score = 20;
        }
        if (score > 0) scored.push({ score, item: r.item });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.map((x) => x.item);
    },

    getLabQualOptions(item) {
      if (Array.isArray(item?.options) && item.options.length) return item.options;
      const k = item?.key || '';
      if (['u_pro', 'u_glu', 'u_ket', 'u_bld', 'u_leu', 'u_bil', 'u_ubg'].includes(k)) {
        return ['阴性', '±', '+', '2+', '3+', '4+'];
      }
      if (k === 'ana') return ['阴性', '1:80', '1:160', '1:320', '≥1:640'];
      if (k === 'u_cast') return ['未见', '透明管型', '颗粒管型', '细胞管型'];
      if (k === 'stool_cell') return ['未见', '偶见', '1+', '2+', '3+'];
      if (k === 'spep_m') return ['未见M带', '见单克隆M带'];
      if (k === 'ig_panel') return ['正常', 'IgG↑', 'IgA↑', 'IgM↑', 'IgE↑'];
      return ['阴性', '弱阳性', '阳性'];
    },

    searchExams(query) {
      const cats = HB.examTemplates?.categories || [];
      const qN = HB.normalizeMedicalQuery(query);
      const qC = HB.compactMedicalToken(query);
      const all = [];
      for (const cat of cats) {
        for (const item of cat.items || []) all.push({ cat, item });
      }
      if (!qN && !qC) return all;
      const scored = [];
      for (const row of all) {
        const { cat, item } = row;
        const nameN = HB.normalizeMedicalQuery(item.name || '');
        const nameC = HB.compactMedicalToken(item.name || '');
        const abbrN = HB.normalizeMedicalQuery(item.abbr || '');
        const abbrC = HB.compactMedicalToken(item.abbr || '');
        const pyN = HB.normalizeMedicalQuery(item.py || '');
        const idN = HB.normalizeMedicalQuery(item.id || '');
        const alNorms = (item.aliases || []).map((a) => HB.normalizeMedicalQuery(a));
        const alComps = (item.aliases || []).map((a) => HB.compactMedicalToken(a));
        const catN = HB.normalizeMedicalQuery(`${cat.name || ''} ${cat.shortName || ''}`);
        let score = 0;
        if (nameN === qN || nameC === qC || abbrN === qN || abbrC === qC || alNorms.includes(qN) || alComps.includes(qC) || idN === qN) {
          score = 100;
        } else if (pyN === qC) {
          score = 92;
        } else if (
          (qC && pyN.startsWith(qC)) ||
          abbrN.startsWith(qN) ||
          alNorms.some((a) => a.startsWith(qN)) ||
          (qC && alComps.some((a) => a.startsWith(qC)))
        ) {
          score = 80;
        } else if (
          nameN.includes(qN) ||
          (qC && nameC.includes(qC)) ||
          abbrN.includes(qN) ||
          (qC && abbrC.includes(qC)) ||
          alNorms.some((a) => a.includes(qN)) ||
          (qC && alComps.some((a) => a.includes(qC)))
        ) {
          score = 60;
        } else if (catN.includes(qN)) {
          score = 35;
        }
        if (score > 0) scored.push({ score, row });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.map((x) => x.row);
    },

    /* ---------------- LIS 文本与 Vision OCR 智能解析器 ---------------- */
    parseLabText(rawText) {
      const aliases = HB.ocrAliases?.aliases || {};
      const lines = String(rawText || '').replace(/\r\n/g, '\n').split(/\n|[；;]/);
      const matched = {};
      const entries = [];

      // 构建按别名长度降序词典，防止 "K" 先截胡 "CK-MB" 或 "K+"
      for (const [key, list] of Object.entries(aliases)) {
        for (const a of list) entries.push({ key, alias: a });
      }
      entries.sort((a, b) => b.alias.length - a.alias.length);

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        // 若单行有多个简写空格分隔如 "K 6.4 Na 131 Glu 26.8"，分段扫
        const tokensFound = [];
        const upperLine = HB.normalizeMedicalQuery(line).toUpperCase();
        for (const ent of entries) {
          const al = HB.normalizeMedicalQuery(ent.alias).toUpperCase();
          // 英文短缩写需做词边界校验
          let idx = -1;
          if (/^[A-Z0-9+/\-.]+$/.test(al) && al.length <= 4) {
            const escaped = al.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const m = upperLine.match(new RegExp(`(?:^|[^A-Z0-9])(${escaped})(?:$|[^A-Z0-9])`));
            if (m) idx = m.index + m[0].indexOf(m[1]);
          } else {
            idx = upperLine.indexOf(al);
          }
          if (idx >= 0) {
            tokensFound.push({ key: ent.key, idx, len: al.length });
          }
        }
        tokensFound.sort((a, b) => a.idx - b.idx);
        // 去重重叠匹配
        const cleanHits = [];
        for (const t of tokensFound) {
          if (!cleanHits.some((h) => Math.abs(h.idx - t.idx) < 3)) cleanHits.push(t);
        }

        for (let i = 0; i < cleanHits.length; i++) {
          const cur = cleanHits[i];
          const next = cleanHits[i + 1];
          const slice = line.slice(cur.idx + cur.len, next ? next.idx : line.length);
          const item = HB.labMap.get(cur.key);
          if (item?.type === 'qual') {
            const qm = slice.match(/([1-4]\s*\+|\+{1,4}|±|弱阳性|阴性|阳性|1:\d+|-)/);
            if (qm && matched[cur.key] === undefined) matched[cur.key] = qm[1].replace(/\s+/g, '');
          } else {
            // 剔除类似 "3.5-5.3" 或 "3.5~5.3" 的参考区间后再抓取第一个数值
            const withoutRange = slice.replace(/-?\d+(?:\.\d+)?\s*[-–~～]\s*-?\d+(?:\.\d+)?/g, ' ');
            const nm = withoutRange.match(/-?\d+(?:\.\d+)?/);
            if (nm && matched[cur.key] === undefined) matched[cur.key] = nm[0];
          }
        }
      }
      return matched;
    },

    /* ---------------- 医嘱本 DDI 自动冲突扫描 ---------------- */
    detectOrderDDI(orders) {
      const active = (orders || []).filter((o) => !o.stoppedAt);
      const texts = active.map((o) => `${o.content || ''} ${o.note || ''}`);
      const hits = [];
      for (const rule of HB.ddiDoc?.interactions || []) {
        const hitA = texts.findIndex((t) => rule.keywordsA.some((k) => t.includes(k)));
        if (hitA < 0) continue;
        const hitB = texts.findIndex((t, idx) => idx !== hitA && rule.keywordsB.some((k) => t.includes(k)));
        if (hitB >= 0) {
          hits.push({ ...rule, orderA: active[hitA].content, orderB: active[hitB].content });
        }
      }
      return hits;
    },

    /* ---------------- 14 合 1 计算与评分引擎 ---------------- */
    computeCalc(id, ci) {
      const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
      if (id === 'corrNa') {
        const na = num(ci.naMeasured), glu = num(ci.naGlu);
        if (na !== null && glu !== null) {
          const corr = na + 0.288 * (glu - 5.6);
          let level = '', tip = '校正血钠正常 (135–145)，稳定期按尿量调整维持液。';
          if (corr < 135) { level = 'warn'; tip = '校正钠 <135：DKA/HHS 首选 0.9% NS 扩容，24h 补钠升幅严控 ≤8 mmol/L。'; }
          else if (corr >= 145) { level = 'danger'; tip = '真性高钠脱水 (≥145)：稳压后换 0.45% 低渗盐或 5% 糖水补自由水。'; }
          return { value: corr.toFixed(1), unit: 'mmol/L', level, tip, formula: '实测 Na⁺ + 0.288 × (血糖 mmol/L - 5.6)' };
        }
      } else if (id === 'osm') {
        const na = num(ci.osmNa), k = num(ci.osmK), glu = num(ci.osmGlu);
        if (na !== null && k !== null && glu !== null) {
          const osm = 2 * (na + k) + glu;
          const hhs = osm >= 320;
          return {
            value: osm.toFixed(1), unit: 'mOsm/kg', level: hhs ? 'danger' : '',
            tip: hhs ? '≥320 mOsm/kg 达 HHS 诊断门槛！先积极补 0.9% NS 扩容，K⁺ ≥3.5 再开 0.05 U/kg/h 胰岛素泵。' : '正常 280–310；<320 伴血糖高+酮症酸中毒考虑 DKA。',
            formula: '2 × (Na⁺ + K⁺) + 血糖 (mmol/L)',
          };
        }
      } else if (id === 'corrCa') {
        const ca = num(ci.caMeasured), alb = num(ci.caAlb);
        if (ca !== null && alb !== null) {
          const corr = ca + 0.02 * (40 - alb);
          let level = '', tip = '校正血钙处于正常范围 (2.11–2.52 mmol/L)。';
          if (corr > 3.5) { level = 'danger'; tip = '>3.5 高钙危象！0.9% NS 猛水化（禁林格）+ 降钙素 + 唑来膦酸 / 地舒单抗。'; }
          else if (corr > 2.55) { level = 'warn'; tip = '真性高钙血症，同步查 iPTH 与 25-(OH)D 区分甲旁亢或恶性高钙。'; }
          else if (corr < 2.11) { level = 'warn'; tip = '真性低钙血症，搐搦/喉痉挛静推 10% 葡酸钙并查血镁 Mg²⁺！'; }
          return { value: corr.toFixed(2), unit: 'mmol/L', level, tip, formula: '实测 Ca²⁺ + 0.02 × (40 - Alb g/L)' };
        }
      } else if (id === 'ag') {
        const na = num(ci.agNa), cl = num(ci.agCl), hco3 = num(ci.agHco3), alb = num(ci.agAlb) ?? 40;
        if (na !== null && cl !== null && hco3 !== null) {
          const rawAg = na - (cl + hco3);
          const corrAg = rawAg + (alb < 40 ? 0.25 * (40 - alb) : 0);
          return {
            value: corrAg.toFixed(1), unit: 'mmol/L', level: corrAg > 16 ? 'warn' : '',
            tip: corrAg > 16 ? `白蛋白校正后高 AG 代酸 (>16)：排查 DKA、乳酸中毒、尿毒症或毒物！（未校正 ${rawAg.toFixed(1)}）` : '正常 AG (8–16)：若 HCO₃⁻ 降多为高氯代酸 (NS输注/腹泻/RTA)。',
            formula: 'Na⁺ - (Cl⁻ + HCO₃⁻) + 0.25 × (40 - Alb)',
          };
        }
      } else if (id === 'egfr') {
        const scrUmol = num(ci.egfrScr), age = num(ci.egfrAge), wt = num(ci.egfrWt) || 65;
        if (scrUmol > 0 && age > 0) {
          const scrMg = scrUmol / 88.4;
          const isFem = ci.egfrSex === 'female';
          const kappa = isFem ? 0.7 : 0.9;
          const alpha = isFem ? -0.241 : -0.302;
          const minPart = Math.min(scrMg / kappa, 1) ** alpha;
          const maxPart = Math.max(scrMg / kappa, 1) ** -1.2;
          const egfr = 142 * minPart * maxPart * (0.9938 ** age) * (isFem ? 1.012 : 1);
          const crcl = ((140 - age) * wt / (72 * scrMg)) * (isFem ? 0.85 : 1);
          let level = '', tip = `Cockcroft-Gault 调药 CrCl ≈ ${crcl.toFixed(0)} mL/min。eGFR ≥60：常规药多免调。`;
          if (egfr < 30) { level = 'danger'; tip = `CrCl ≈ ${crcl.toFixed(0)} mL/min：禁用二甲双胍/达比加群/唑来膦酸，造影需水化，抗菌药大幅减频！`; }
          else if (egfr < 45) { level = 'warn'; tip = `CrCl ≈ ${crcl.toFixed(0)} mL/min：二甲双胍减半 (<1000)，利伐沙班减至 15mg，调整左氧/头孢他啶/美罗培南。`; }
          else if (egfr < 60) { level = 'warn'; tip = `CrCl ≈ ${crcl.toFixed(0)} mL/min：核查氟康唑减半、达比加群 110 bid 及 SGLT2i eGFR dip。`; }
          return { value: egfr.toFixed(1), unit: 'mL/min/1.73m²', level, tip, formula: '2021 CKD-EPI (无种族系数) & Cockcroft-Gault CrCl' };
        }
      } else if (id === 'tdd') {
        const w = num(ci.tddWeight), prof = TDD_PROFILES[ci.tddIdx] || TDD_PROFILES[1];
        if (w > 0) {
          const tdd = w * prof.factor, basal = Math.round(tdd * 0.5), meal = Math.max(1, Math.round((tdd * 0.5) / 3));
          return {
            value: `${tdd.toFixed(0)} U/d`, unit: `基础 ${basal} U + 三餐各 ${meal} U`, level: '',
            tip: `ISF ≈ ${(100 / tdd).toFixed(1)} mmol/L ｜ ICR ≈ ${Math.round(500 / tdd)} g/U，按 7 点糖谱微调。`,
            formula: `TDD = ${w} kg × ${prof.factor} U/kg/d`,
          };
        }
      } else if (id === 'freeWater') {
        const na = num(ci.fwNa), w = num(ci.fwWt), infNa = num(ci.fwInfuseNa) ?? 77;
        const tbw = w * (ci.fwSex === 'female' ? 0.5 : 0.6);
        if (na > 0 && w > 0) {
          const def = Math.max(0, tbw * (na / 140 - 1));
          const deltaPerL = (infNa - na) / (tbw + 1);
          return {
            value: `${def.toFixed(1)} L`, unit: `自由水缺失 (每 1L 变 ${deltaPerL.toFixed(1)} mmol/L)`, level: Math.abs(deltaPerL) > 8 || na > 155 || na < 120 ? 'warn' : '',
            tip: `Adrogue 公式提醒：24h 血钠上升或下降幅度均严格控制在 ≤8 mmol/L 防脑水肿或 ODS！`,
            formula: '水缺失 = TBW×(Na/140 - 1); ΔNa/1L = (输液Na - 血Na)/(TBW+1)',
          };
        }
      } else if (id === 'pump') {
        const w = num(ci.pumpWeight), mg = num(ci.pumpMg), ml = num(ci.pumpMl);
        if (w > 0 && mg > 0 && ml > 0) {
          const ugPerMl = (mg * 1000) / ml;
          if (ci.pumpMode === 'toRate') {
            const dose = num(ci.pumpDose);
            if (dose !== null) {
              const rate = (dose * 60 * w) / ugPerMl;
              return { value: rate.toFixed(2), unit: 'mL/h', level: '', tip: `浓度 ${ugPerMl.toFixed(0)} μg/mL（[核对本院规格]）`, formula: '泵速 = (剂量 × 60 × 体重) ÷ 浓度(μg/mL)' };
            }
          } else {
            const rate = num(ci.pumpRate);
            if (rate !== null) {
              const dose = (rate * ugPerMl) / (60 * w);
              return { value: dose.toFixed(3), unit: 'μg/kg/min', level: '', tip: `浓度 ${ugPerMl.toFixed(0)} μg/mL`, formula: '剂量 = (泵速 × 浓度) ÷ (60 × 体重)' };
            }
          }
        }
      } else if (id === 'cha2ds2') {
        const age = num(ci.chaAge) || 0;
        let pts = 0;
        if (ci.chaChf) pts += 1;
        if (ci.chaHtn) pts += 1;
        if (age >= 75) pts += 2; else if (age >= 65) pts += 1;
        if (ci.chaDm) pts += 1;
        if (ci.chaStroke) pts += 2;
        if (ci.chaVasc) pts += 1;
        if (ci.chaSex === 'female') pts += 1;
        const isFem = ci.chaSex === 'female';
        const rec = pts >= (isFem ? 3 : 2) ? '强推荐长期口服抗凝 (DOAC 或 华法林)' : pts === (isFem ? 2 : 1) ? '建议考虑抗凝 (结合出血与患者意愿)' : '卒中低危，暂无需常规抗凝';
        return { value: `${pts} 分`, unit: isFem ? '(女性含性别 +1)' : '(男性)', level: pts >= 2 ? 'warn' : '', tip: rec, formula: 'CHF(1)+HTN(1)+≥75(2)/65-74(1)+DM(1)+卒中TIA(2)+血管(1)+女性(1)' };
      } else if (id === 'hasbled') {
        const pts = [ci.hbHtn, ci.hbRenal, ci.hbLiver, ci.hbStroke, ci.hbBleed, ci.hbLabile, ci.hbElderly, ci.hbDrugs].filter(Boolean).length;
        return { value: `${pts} 分`, unit: pts >= 3 ? '高出血预警' : '低-中出血风险', level: pts >= 3 ? 'warn' : '', tip: pts >= 3 ? '≥3 分不是停抗凝理由！应立刻纠可逆高血压、停无关 NSAIDs 并密切随访 INR/Hb。' : '常规规范抗凝随访。', formula: '高龄>65/SBP>160/肝肾功异常/卒中/出血史/INR不稳/合用抗板饮酒 各1分' };
      } else if (id === 'curb65') {
        const pts = [ci.c65C, ci.c65U, ci.c65R, ci.c65B, ci.c65Age].filter(Boolean).length;
        const tip = pts >= 3 ? '≥3 分重症 CAP：收住 ICU 或急诊监护抗感染+血气！' : pts === 2 ? '2 分：建议收入住院治疗。' : '0–1 分：多可门诊口服治疗随访。';
        return { value: `${pts} 分`, unit: '/ 5 分', level: pts >= 3 ? 'danger' : pts === 2 ? 'warn' : '', tip, formula: '意识(C)+BUN>7(U)+RR≥30(R)+SBP<90/DBP≤60(B)+年龄≥65 各1分' };
      } else if (id === 'gcs') {
        const tot = (Number(ci.gcsE) || 4) + (Number(ci.gcsV) || 5) + (Number(ci.gcsM) || 6);
        return { value: `${tot} 分`, unit: `E${ci.gcsE} V${ci.gcsV} M${ci.gcsM}`, level: tot <= 8 ? 'danger' : tot <= 12 ? 'warn' : '', tip: tot <= 8 ? '≤8 分重度昏迷：丧失气道保护反射，评估紧急气管插管！' : '动态复查观察神志恶化。', formula: '睁眼 E(1–4) + 言语 V(1–5) + 运动 M(1–6)' };
      } else if (id === 'childPugh') {
        const b = num(ci.cpBili) || 20, a = num(ci.cpAlb) || 38, inr = num(ci.cpInr) || 1.1;
        const pB = b > 51 ? 3 : b >= 34 ? 2 : 1;
        const pA = a < 28 ? 3 : a <= 35 ? 2 : 1;
        const pI = inr > 2.3 ? 3 : inr >= 1.7 ? 2 : 1;
        const tot = pB + pA + pI + (Number(ci.cpAscites) || 1) + (Number(ci.cpHe) || 1);
        const cls = tot <= 6 ? 'A 级' : tot <= 9 ? 'B 级' : 'C 级';
        return { value: `${tot} 分`, unit: cls, level: tot >= 10 ? 'danger' : tot >= 7 ? 'warn' : '', tip: tot >= 7 ? `${cls}：诸多肝代谢药（如沙库巴曲/替格瑞洛/PPI/吗啡/镇静）须减量或禁用！` : 'A 级肝储备尚可，仍避明显肝毒药。', formula: 'TBil + Alb + INR + 腹水 + 肝性脑病 (每项 1–3 分)' };
      } else if (id === 'qsofa') {
        const pts = [ci.qsRr, ci.qsAms, ci.qsSbp].filter(Boolean).length;
        return { value: `${pts} 分`, unit: '/ 3 分', level: pts >= 2 ? 'danger' : '', tip: pts >= 2 ? '≥2 分提示脓毒症高危恶化！立刻按 1h 集束化查乳酸+血培养+抗菌！（注：不可凭 <2 分排除脓毒症）' : '<2 分仍须结合感染灶及器官指标全面评估。', formula: 'RR ≥22(1) + 意识改变(1) + SBP ≤100(1)' };
      }
      return { value: '--', unit: '', level: '', tip: '请输入有效参数', formula: '' };
    },

    /* ---------------- SVG 动态趋势折线图（含绿色个体化目标带） & 出入量对比柱图 ---------------- */
    renderSparklineSvg(points, targetBand, label) {
      if (!points || points.length === 0) return '<div class="empty-state">暂无数值记录</div>';
      const sorted = points.slice().sort((a, b) => String(a.time).localeCompare(String(b.time)));
      const W = 340, H = 132, padL = 44, padR = 34, padT = 18, padB = 26;
      const vals = sorted.map((p) => p.val);
      const rawMin = Math.min(...vals);
      if (targetBand && Number.isFinite(targetBand.low)) vals.push(targetBand.low);
      if (targetBand && Number.isFinite(targetBand.high)) vals.push(targetBand.high);
      let minV = Math.min(...vals), maxV = Math.max(...vals);
      if (minV === maxV) { minV -= 1; maxV += 1; }
      const range = maxV - minV;
      minV -= range * 0.1; maxV += range * 0.1;
      if (rawMin >= 0 && (targetBand?.low == null || targetBand.low >= 0) && minV < 0) minV = 0;

      const xPos = (i) => sorted.length === 1 ? (padL + W - padR) / 2 : padL + (i / (sorted.length - 1)) * (W - padL - padR);
      const yPos = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);

      let bandSvg = '';
      if (targetBand && (Number.isFinite(targetBand.low) || Number.isFinite(targetBand.high))) {
        const hi = Number.isFinite(targetBand.high) ? targetBand.high : maxV;
        const lo = Number.isFinite(targetBand.low) ? targetBand.low : minV;
        const yTop = yPos(Math.min(hi, maxV)), yBot = yPos(Math.max(lo, minV));
        if (yBot > yTop) {
          bandSvg = `<rect x="${padL}" y="${yTop.toFixed(1)}" width="${W - padL - padR}" height="${(yBot - yTop).toFixed(1)}" fill="rgba(47, 111, 115, 0.14)" stroke="rgba(47, 111, 115, 0.45)" stroke-dasharray="4,3" stroke-width="0.9"/>`;
        }
      }

      const coords = sorted.map((p, i) => [xPos(i), yPos(p.val), p]);
      const poly = coords.map((c) => `${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ');
      const dots = coords.map((c) => {
        const inBand = (!targetBand || ((targetBand.low === null || c[2].val >= targetBand.low) && (targetBand.high === null || c[2].val <= targetBand.high)));
        const cx = c[0].toFixed(1), cy = c[1].toFixed(1);
        const marker = inBand
          ? `<circle cx="${cx}" cy="${cy}" r="3.8" fill="#2F6F73" stroke="#fff" stroke-width="1.5"/>`
          : `<polygon points="${cx},${(c[1] - 5).toFixed(1)} ${(c[0] + 5).toFixed(1)},${cy} ${cx},${(c[1] + 5).toFixed(1)} ${(c[0] - 5).toFixed(1)},${cy}" fill="#B85042" stroke="#fff" stroke-width="1.3"/>`;
        return marker
          + `<text x="${cx}" y="${(c[1] - 8).toFixed(1)}" font-size="9.5" font-weight="700" fill="currentColor" text-anchor="middle">${c[2].val}</text>`
          + `<text x="${cx}" y="${H - 6}" font-size="8.5" fill="var(--hb-muted)" text-anchor="middle">${HB.escapeHtml(String(c[2].time).slice(5, 16))}</text>`;
      }).join('');

      return `<div class="svg-chart-box">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 8px;font-size:11.5px;font-weight:700;margin-bottom:4px">
          <span>${HB.escapeHtml(label)} · ${sorted.length}次</span>
          ${targetBand?.label ? `<span style="color:var(--hb-tip-title);white-space:nowrap">● 目标：${HB.escapeHtml(targetBand.label)}</span>` : ''}
        </div>
        <svg viewBox="0 0 ${W} ${H}">
          ${bandSvg}
          <text x="4" y="${padT + 6}" font-size="9" fill="var(--hb-muted)">${maxV.toFixed(1)}</text>
          <text x="4" y="${H - padB}" font-size="9" fill="var(--hb-muted)">${minV.toFixed(1)}</text>
          ${sorted.length > 1 ? `<polyline fill="none" stroke="#3E6282" stroke-width="2.2" points="${poly}"/>` : ''}
          ${dots}
        </svg>
      </div>`;
    },

    renderIoChartSvg(ioList) {
      if (!ioList || ioList.length === 0) return '';
      const sorted = ioList.slice().sort((a, b) => String(a.time || a.date || '').localeCompare(String(b.time || b.date || ''))).slice(-6);
      const W = 340, H = 120, padL = 16, padR = 16, padT = 18, padB = 24;
      const maxVal = Math.max(1000, ...sorted.map((r) => Math.max((Number(r.ivIn) || 0) + (Number(r.poIn) || 0), (Number(r.urineOut) || 0) + (Number(r.otherOut) || 0))));
      const colW = (W - padL - padR) / sorted.length;
      const barW = Math.min(16, colW * 0.34);
      const scaleH = (v) => ((v / maxVal) * (H - padT - padB));

      const bars = sorted.map((r, i) => {
        const totIn = (Number(r.ivIn) || 0) + (Number(r.poIn) || 0);
        const totOut = (Number(r.urineOut) || 0) + (Number(r.otherOut) || 0);
        const net = totIn - totOut;
        const cx = padL + colW * (i + 0.5);
        const hIn = scaleH(totIn), hOut = scaleH(totOut);
        const rawT = String(r.time || r.date || '');
        const xLbl = sorted.length <= 4 && rawT.length >= 16 ? rawT.slice(5, 16) : rawT.slice(5, 10);
        return `<rect x="${(cx - barW - 1).toFixed(1)}" y="${(H - padB - hIn).toFixed(1)}" width="${barW}" height="${hIn.toFixed(1)}" rx="2" fill="#3E6282"/>`
          + `<rect x="${(cx + 1).toFixed(1)}" y="${(H - padB - hOut).toFixed(1)}" width="${barW}" height="${hOut.toFixed(1)}" rx="2" fill="#D49A42"/>`
          + `<text x="${cx.toFixed(1)}" y="11" font-size="8.5" font-weight="700" fill="${net > 500 ? '#B37D2B' : '#3E6282'}" text-anchor="middle">${net >= 0 ? '+' : ''}${net}</text>`
          + `<text x="${cx.toFixed(1)}" y="${H - 6}" font-size="8.5" fill="var(--hb-muted)" text-anchor="middle">${HB.escapeHtml(xLbl)}</text>`;
      }).join('');

      return `<div class="svg-chart-box">
        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:3px">
          <span>近期出入量平衡 · mL</span>
          <span><span style="color:#3E6282">■ 入</span> <span style="color:#B37D2B">■ 出</span></span>
        </div>
        <svg viewBox="0 0 ${W} ${H}">${bars}</svg>
      </div>`;
    },

    /* ---------------- 统一患者时间轴 & 三模板交班 ---------------- */
    buildPatientTimeline(patient) {
      const events = [];
      for (const s of patient.symptomLogs || []) {
        events.push({
          time: s.time || '', type: 'symptom', crit: Boolean(s.crit),
          title: `症状病情 · ${s.summary || '病情记录'}`,
          body: s.detail || '',
        });
      }
      for (const sd of patient.supplementDiagnoses || []) {
        const revPrefix = sd.kind === 'revised' && sd.replacedName
          ? `原「${sd.replacedName}${sd.replacedCode ? ' ' + sd.replacedCode : ''}」修正为新诊断`
          : '';
        events.push({
          time: sd.time || '',
          type: 'diag',
          crit: sd.kind === 'revised',
          title: `${sd.kind === 'revised' ? '修正诊断' : '补充诊断'} · ${sd.name}${sd.code ? ` (${sd.code})` : ''}`,
          body: [revPrefix, sd.basis || ''].filter(Boolean).join(' · '),
        });
      }
      for (const v of patient.vitals || []) {
        const bpHigh = Number(v.sbp) >= 180 || Number(v.sbp) < 90 || Number(v.t) >= 38.5 || (v.spo2 && Number(v.spo2) < 90);
        events.push({
          time: v.time || '', type: 'vital', crit: bpHigh,
          title: `生命体征 · BP ${v.sbp || '--'}/${v.dbp || '--'} · HR ${v.hr || '--'} · T ${v.t || '--'}℃`,
          body: `SpO₂ ${v.spo2 || '--'}% · RR ${v.rr || '--'}/分${v.note ? ' · ' + v.note : ''}`,
        });
      }
      for (const io of patient.ioLogs || []) {
        const totIn = (Number(io.ivIn) || 0) + (Number(io.poIn) || 0);
        const totOut = (Number(io.urineOut) || 0) + (Number(io.otherOut) || 0);
        const net = totIn - totOut;
        const oliguria = io.period === '24h' && io.urineOut !== '' && Number(io.urineOut) < 400;
        const ioT = io.time || (io.date ? `${io.date} 23:59` : '');
        events.push({
          time: ioT, displayTime: `${io.time || io.date || ''} · ${io.period || '24h'}`, type: 'io', crit: oliguria,
          title: `出入量 · 入 ${totIn} / 出 ${totOut} · 净 ${net >= 0 ? '+' : ''}${net} mL`,
          body: `静脉 ${io.ivIn || 0} + 经口 ${io.poIn || 0} · 尿量 ${io.urineOut || 0} mL${oliguria ? ' · ▲ 少尿 <400mL' : ''}`,
        });
      }
      for (const lab of patient.labs || []) {
        const ev = HB.evaluateLabRecord(lab, patient);
        const kvs = Object.entries(lab.values || {}).filter(([, val]) => val !== '' && val !== null).slice(0, 8).map(([k, val]) => `${HB.labMap.get(k)?.abbr || k} ${val}`);
        events.push({
          time: lab.time || lab.date || '', type: 'lab', crit: ev.alerts.length > 0,
          title: `检验回报${ev.alerts.length ? ' · ▲ ' + ev.alerts.map((a) => a.msg).join('；') : ''}`,
          body: `${kvs.join(' · ')}${ev.derived.length ? ' · ' + ev.derived.map((d) => `${d.label} ${d.value}`).join(', ') : ''}`,
        });
      }
      for (const ex of patient.exams || []) {
        events.push({
          time: ex.time || '', type: 'exam', crit: ex.status === 'crit',
          title: `检查 · ${ex.name || ex.category}${ex.status === 'crit' ? ' · ▲ 危急' : ex.status === 'abnormal' ? ' · ◆ 异常' : ''}`,
          body: `${ex.impression || ex.findings || ''}`,
        });
      }
      for (const ord of patient.orders || []) {
        const isLong = ord.kind === 'long';
        const typeLbl = ord.kind === 'rescue' ? '▲ 抢救处置' : ord.kind === 'stat' ? '◆ 临时医嘱' : '长期医嘱';
        events.push({
          time: ord.startAt || '', type: 'order', orderKind: isLong ? 'long' : (ord.kind === 'rescue' ? 'rescue' : 'stat'), crit: ord.kind === 'rescue',
          title: `${typeLbl} · ${ord.content}`,
          body: `${ord.reason ? ord.reason + ' · ' : ''}${isLong ? (ord.stoppedAt ? `已于 ${ord.stoppedAt} 停嘱` : '执行中') : (ord.done ? '✓ 已执行' : '待执行')}`,
        });
        if (isLong && ord.stoppedAt) {
          events.push({
            time: ord.stoppedAt, type: 'order', orderKind: 'long', crit: false,
            title: `停用长嘱 · ${ord.content}`, body: '医嘱停止',
          });
        }
      }
      return events.sort((a, b) => String(b.time).localeCompare(String(a.time)));
    },

    buildPatientFlowsheet(patient, granularity = 'hour') {
      const rows = [
        { key: 'symptom', label: '症状病情', sub: '主诉与变化', cls: 'lane-symptom' },
        { key: 'vital', label: '体征出入', sub: 'BP/HR/出入', cls: 'lane-vital' },
        { key: 'lab', label: '关键检验', sub: '危急与趋势', cls: 'lane-lab' },
        { key: 'exam', label: '辅助检查', sub: '影像心电等', cls: 'lane-exam' },
        { key: 'order', label: '医嘱处置', sub: '长嘱与临抢', cls: 'lane-order' },
      ];
      const colMap = new Map();

      const normBucket = (rawTime) => {
        const s = String(rawTime || '').trim().replace('T', ' ');
        const datePart = s.slice(0, 10) || HB.todayDate();
        const timePart = s.slice(11, 16) || '00:00';
        const hh = timePart.slice(0, 2) || '00';
        if (granularity === 'day') {
          return { key: datePart, label: datePart.slice(5), subLabel: '当日汇总', sortKey: `${datePart} 00:00` };
        }
        if (granularity === 'exact') {
          return { key: `${datePart} ${timePart}`, label: `${datePart.slice(5)} ${timePart}`, subLabel: '', sortKey: `${datePart} ${timePart}` };
        }
        const hNum = parseInt(hh, 10);
        if (!Number.isFinite(hNum) || hNum < 6) return { key: `${datePart} S1`, label: `${datePart.slice(5)} 凌晨`, subLabel: '00–05时', sortKey: `${datePart} 00:00` };
        if (hNum < 12) return { key: `${datePart} S2`, label: `${datePart.slice(5)} 上午`, subLabel: '06–11时', sortKey: `${datePart} 06:00` };
        if (hNum < 18) return { key: `${datePart} S3`, label: `${datePart.slice(5)} 下午`, subLabel: '12–17时', sortKey: `${datePart} 12:00` };
        return { key: `${datePart} S4`, label: `${datePart.slice(5)} 夜班`, subLabel: '18–23时', sortKey: `${datePart} 18:00` };
      };

      const ensureCol = (bucket) => {
        if (!colMap.has(bucket.key)) {
          colMap.set(bucket.key, {
            key: bucket.key, label: bucket.label, subLabel: bucket.subLabel, sortKey: bucket.sortKey,
            cells: { symptom: [], vital: [], lab: [], exam: [], order: [] },
          });
        }
        return colMap.get(bucket.key);
      };

      const pushCell = (rawTime, laneKey, item) => {
        const col = ensureCol(normBucket(rawTime));
        col.cells[laneKey].push(item);
      };

      // 1. 症状记录 + 既往入院主诉症状（放入入院日首时段或最早记录日）
      for (const s of patient.symptomLogs || []) {
        pushCell(s.time, 'symptom', {
          text: s.summary || '病情记录',
          sub: s.detail || '',
          tone: s.crit ? 'crit' : 'ok',
        });
      }
      if ((patient.symptomList || []).length && !(patient.symptomLogs || []).length) {
        const admRaw = patient.admitDate || HB.todayDate();
        const admTime = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(admRaw) ? admRaw : `${admRaw.slice(0, 10)} 22:00`;
        const firstT = (patient.vitals || []).map((v) => v.time).filter(Boolean).sort()[0] || admTime;
        pushCell(firstT, 'symptom', {
          text: (patient.symptomList || []).map((x) => x.name).join('、'),
          sub: patient.symptomDuration ? `起病 ${patient.symptomDuration}` : '入院主诉症状',
          tone: 'warn',
        });
      }

      // 2. 生命体征（其备注也自动同步到症状与病情泳道）
      for (const v of patient.vitals || []) {
        const crit = Number(v.sbp) >= 180 || (v.sbp !== '' && Number(v.sbp) < 90) || Number(v.t) >= 38.5 || (v.spo2 !== '' && Number(v.spo2) < 90);
        pushCell(v.time, 'vital', {
          text: `BP ${v.sbp || '--'}/${v.dbp || '--'} · HR ${v.hr || '--'}`,
          sub: `T ${v.t || '--'}℃ · SpO₂ ${v.spo2 || '--'}%`,
          tone: crit ? 'crit' : 'ok',
        });
        if (v.note) {
          pushCell(v.time, 'symptom', {
            text: v.note,
            sub: String(v.time || '').slice(11, 16),
            tone: crit ? 'crit' : 'neutral',
          });
        }
      }

      // 3. 检验回报（保留异常/危急优先及关键前6项，点击可看临床意义）
      for (const lab of patient.labs || []) {
        const ev = HB.evaluateLabRecord(lab, patient);
        const entries = Object.entries(lab.values || {}).filter(([, val]) => val !== '' && val !== null);
        entries.sort((a, b) => {
          const rank = (k) => (ev.statuses[k]?.status === 'crit' ? 0 : ev.statuses[k]?.status === 'warn' ? 1 : 2);
          return rank(a[0]) - rank(b[0]);
        });
        const items = entries.slice(0, 6).map(([k, val]) => ({
          key: k,
          abbr: HB.labMap.get(k)?.abbr || k,
          val,
          status: ev.statuses[k]?.status || 'ok',
        }));
        pushCell(lab.time || lab.date, 'lab', {
          kind: 'lab-group',
          items,
          extraCnt: Math.max(0, entries.length - items.length),
          alerts: ev.alerts,
          derived: ev.derived,
        });
      }

      // 4. 辅助检查
      for (const ex of patient.exams || []) {
        pushCell(ex.time, 'exam', {
          text: ex.name || ex.category,
          sub: ex.impression || ex.findings || '',
          tone: ex.status === 'crit' ? 'crit' : ex.status === 'abnormal' ? 'warn' : 'ok',
          mediaId: ex.mediaId || '',
          findings: ex.findings || '',
        });
      }

      // 5. 医嘱与处置
      for (const ord of patient.orders || []) {
        const isLong = ord.kind === 'long';
        const badge = ord.kind === 'rescue' ? '抢救' : ord.kind === 'stat' ? '临时' : '长期';
        pushCell(ord.startAt, 'order', {
          badge,
          text: ord.content,
          sub: ord.reason || (isLong ? (ord.stoppedAt ? `已停 ${ord.stoppedAt.slice(5, 16)}` : '执行中') : (ord.done ? '✓ 已执行' : '待执行')),
          tone: ord.kind === 'rescue' ? 'crit' : ord.kind === 'stat' ? 'warn' : 'blue',
        });
      }

      // 6. 出入量（优先按精确时刻落桶，兼容旧版纯日期数据）
      for (const io of patient.ioLogs || []) {
        const totIn = (Number(io.ivIn) || 0) + (Number(io.poIn) || 0);
        const totOut = (Number(io.urineOut) || 0) + (Number(io.otherOut) || 0);
        const net = totIn - totOut;
        const oligo = io.period === '24h' && io.urineOut !== '' && Number(io.urineOut) < 400;
        const rawT = String(io.time || '').trim();
        const datePrefix = String(rawT || io.date || HB.todayDate()).slice(0, 10);
        const ioItem = {
          text: `出入量 净 ${net >= 0 ? '+' : ''}${net} mL`,
          sub: `${rawT ? rawT.slice(11, 16) + ' · ' : ''}入 ${totIn} / 出 ${totOut} (尿 ${io.urineOut || 0})`,
          tone: oligo ? 'crit' : net > 500 ? 'warn' : 'ok',
        };
        if (rawT.length >= 16) {
          pushCell(rawT, 'vital', ioItem);
        } else if (granularity === 'hour') {
          const sameDayCols = Array.from(colMap.values()).filter((c) => c.key.startsWith(datePrefix)).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
          if (sameDayCols.length) sameDayCols[sameDayCols.length - 1].cells.vital.push(ioItem);
          else pushCell(`${datePrefix} 18:00`, 'vital', ioItem);
        } else {
          pushCell(`${datePrefix} 23:00`, 'vital', ioItem);
        }
      }

      const cols = Array.from(colMap.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      return { rows, cols };
    },

    buildPatientDualTimeline(patient, rangeKey = '3d') {
      const parseLocalMs = (raw) => {
        const s = String(raw || '').trim().replace('T', ' ');
        const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/);
        if (!m) return NaN;
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), 0, 0).getTime();
      };
      const fmtTime = (ms) => {
        const d = new Date(ms);
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      };
      const fmtHM = (ms) => {
        const d = new Date(ms);
        return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      };
      const shortLabMap = {
        glu_rand: '糖',
        fpg: '空腹糖',
        glu_fast: '空腹糖',
        pg2h: '2h糖',
        hco3_a: 'HCO₃⁻',
        hco3_v: 'HCO₃⁻',
        bhb: '血酮',
        nt_probnp: 'BNP',
        hba1c: '糖化',
        ldl: 'LDL',
        trig: 'TG',
        na: 'Na⁺',
        k: 'K⁺',
        cl: 'Cl⁻',
        ca: 'Ca²⁺',
        scr: 'Cr',
        ph_a: 'pH',
        ph_v: 'pH',
      };
      const shortLabAbbr = (k, meta) => shortLabMap[k] || String(meta?.abbr || k).replace(/\s*\([^)]*\)/g, '').trim();

      const allMs = [];
      const vitalsParsed = (patient.vitals || []).map((v) => {
        const ms = parseLocalMs(v.time);
        if (Number.isFinite(ms)) allMs.push(ms);
        return { ...v, ms };
      }).filter((v) => Number.isFinite(v.ms)).sort((a, b) => a.ms - b.ms);

      const labsParsed = (patient.labs || []).map((lab) => {
        const ms = parseLocalMs(lab.time || `${lab.date || HB.todayDate()} 08:00`);
        if (Number.isFinite(ms)) allMs.push(ms);
        return { ...lab, ms };
      }).filter((l) => Number.isFinite(l.ms)).sort((a, b) => a.ms - b.ms);

      const bgSlots = [
        { k: 'h3', hm: '03:00' }, { k: 'fast', hm: '06:30' }, { k: 'b2h', hm: '09:00' },
        { k: 'preL', hm: '11:30' }, { k: 'l2h', hm: '14:00' }, { k: 'preD', hm: '17:30' },
        { k: 'd2h', hm: '20:00' }, { k: 'bed', hm: '22:00' },
      ];
      const bgPoints = [];
      for (const row of patient.bg7 || []) {
        const dt = String(row.date || '').slice(0, 10);
        if (!dt) continue;
        for (const sl of bgSlots) {
          const val = parseFloat(row[sl.k]);
          if (Number.isFinite(val)) {
            const ms = parseLocalMs(`${dt} ${sl.hm}`);
            if (Number.isFinite(ms)) {
              allMs.push(ms);
              bgPoints.push({ ms, timeStr: `${dt} ${sl.hm}`, val, src: '末梢血糖' });
            }
          }
        }
      }

      const symPoints = [];
      for (const s of patient.symptomLogs || []) {
        const ms = parseLocalMs(s.time);
        if (Number.isFinite(ms)) {
          allMs.push(ms);
          symPoints.push({ id: s.id || `sym-${ms}`, ms, timeStr: s.time, label: s.summary || '症状记录', sub: s.detail || '', crit: Boolean(s.crit), kind: 'symptom' });
        }
      }
      if ((patient.symptomList || []).length && !symPoints.length) {
        const admRaw = patient.admitDate || HB.todayDate();
        const admTime = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(admRaw) ? admRaw : `${admRaw.slice(0, 10)} 22:00`;
        const firstT = vitalsParsed[0]?.ms || parseLocalMs(admTime);
        if (Number.isFinite(firstT)) {
          allMs.push(firstT);
          symPoints.push({
            id: 'sym-admit',
            ms: firstT,
            timeStr: fmtTime(firstT),
            label: (patient.symptomList || []).slice(0, 2).map((x) => x.name).join('·'),
            sub: `${(patient.symptomList || []).map((x) => x.name).join('、')}${patient.symptomDuration ? `（起病 ${patient.symptomDuration}）` : ''}`,
            crit: true,
            kind: 'symptom',
          });
        }
      }
      for (const v of vitalsParsed) {
        if (v.note && !(patient.symptomLogs || []).some((s) => Math.abs(parseLocalMs(s.time) - v.ms) < 1800000)) {
          const crit = Number(v.sbp) >= 180 || (v.sbp !== '' && Number(v.sbp) < 90) || Number(v.t) >= 38.5 || (v.spo2 !== '' && Number(v.spo2) < 90);
          symPoints.push({ id: `vnote-${v.id || v.ms}`, ms: v.ms, timeStr: v.time, label: v.note, sub: `体征同步 ${v.time}`, crit, kind: 'symptom' });
        }
      }

      const diagPoints = [];
      for (const sd of patient.supplementDiagnoses || []) {
        const ms = parseLocalMs(sd.time);
        if (Number.isFinite(ms)) {
          allMs.push(ms);
          diagPoints.push({
            id: sd.id || `sdiag-${ms}`,
            ms,
            timeStr: sd.time,
            kind: 'diag',
            revised: sd.kind === 'revised',
            label: `${sd.kind === 'revised' ? '修诊' : '补诊'}·${sd.name}`,
            sub: [sd.code, sd.basis].filter(Boolean).join(' · '),
            crit: sd.kind === 'revised',
            warn: sd.kind !== 'revised',
          });
        }
      }

      const examPoints = [];
      for (const ex of patient.exams || []) {
        const ms = parseLocalMs(ex.time);
        if (Number.isFinite(ms)) {
          allMs.push(ms);
          examPoints.push({
            id: ex.id || `ex-${ms}`, ms, timeStr: ex.time, kind: 'exam',
            label: ex.name || ex.category, sub: ex.impression || ex.findings || '',
            findings: ex.findings || '', mediaId: ex.mediaId || '',
            crit: ex.status === 'crit', warn: ex.status === 'abnormal',
          });
        }
      }

      const ioPoints = [];
      for (const io of patient.ioLogs || []) {
        const rawT = String(io.time || '').trim();
        const dt = String(rawT || io.date || HB.todayDate()).slice(0, 10);
        const sameDayMs = [...vitalsParsed.filter((v) => String(v.time).startsWith(dt)).map((v) => v.ms), ...labsParsed.filter((l) => String(l.time).startsWith(dt)).map((l) => l.ms)];
        const ms = rawT.length >= 16 ? parseLocalMs(rawT) : (sameDayMs.length ? Math.max(...sameDayMs) : parseLocalMs(`${dt} 20:00`));
        if (Number.isFinite(ms)) {
          allMs.push(ms);
          const totIn = (Number(io.ivIn) || 0) + (Number(io.poIn) || 0);
          const totOut = (Number(io.urineOut) || 0) + (Number(io.otherOut) || 0);
          const net = totIn - totOut;
          const oligo = io.period === '24h' && io.urineOut !== '' && Number(io.urineOut) < 400;
          ioPoints.push({
            id: io.id || `io-${ms}`, ms, timeStr: `${io.time || dt} (${io.period || '24h'})`, kind: 'io',
            label: `出入 净${net >= 0 ? '+' : ''}${net}mL`,
            sub: `总入 ${totIn} mL / 总出 ${totOut} mL（尿量 ${io.urineOut || 0} mL）${io.note ? ' · ' + io.note : ''}`,
            crit: oligo,
          });
        }
      }

      const ordersParsed = (patient.orders || []).map((ord) => {
        const startMs = parseLocalMs(ord.startAt);
        const endMs = ord.stoppedAt ? parseLocalMs(ord.stoppedAt) : NaN;
        if (Number.isFinite(startMs)) allMs.push(startMs);
        if (Number.isFinite(endMs)) allMs.push(endMs);
        return { ...ord, startMs, endMs };
      }).filter((o) => Number.isFinite(o.startMs)).sort((a, b) => a.startMs - b.startMs);

      const nowMs = Date.now();
      const rawMin = allMs.length ? Math.min(...allMs) : nowMs - 12 * 3600000;
      const rawMax = allMs.length ? Math.max(...allMs) : nowMs;
      const floor3h = (ms) => {
        const d = new Date(ms);
        d.setHours(Math.floor(d.getHours() / 3) * 3, 0, 0, 0);
        return d.getTime();
      };
      const ceil3h = (ms) => {
        const d = new Date(ms);
        const base = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(d.getHours() / 3) * 3, 0, 0, 0).getTime();
        return base < ms ? base + 3 * 3600000 : base + 3 * 3600000;
      };

      let minMs = floor3h(rawMin - 3600000);
      let maxMs = ceil3h(rawMax + 3600000);
      if (rangeKey === '24h') {
        minMs = Math.max(floor3h(rawMin - 3600000), floor3h(rawMax - 24 * 3600000));
      } else if (rangeKey === '3d') {
        minMs = Math.max(floor3h(rawMin - 3600000), floor3h(rawMax - 72 * 3600000));
      }
      if (maxMs - minMs < 12 * 3600000) minMs = maxMs - 12 * 3600000;
      const spanHours = (maxMs - minMs) / 3600000;
      const pxPerHour = rangeKey === '24h' ? 48 : rangeKey === '3d' ? 36 : Math.max(22, Math.min(36, 980 / Math.max(12, spanHours)));

      const seriesList = [];
      const addVitalSeries = (key, label, unit, color, dashed) => {
        const pts = vitalsParsed
          .filter((v) => v[key] !== '' && v[key] !== undefined && Number.isFinite(parseFloat(v[key])))
          .map((v) => ({ ms: v.ms, timeStr: v.time, val: parseFloat(v[key]) }));
        const latestPt = pts.length ? pts[pts.length - 1] : null;
        seriesList.push({
          key, label, unit, axis: key === 't' ? 'right' : 'left', color, dashed,
          defaultOn: true, isLab: false, latestVal: latestPt ? latestPt.val : '', latestStatus: 'ok', points: pts,
        });
      };
      addVitalSeries('sbp', '收缩压', 'mmHg', '#3E6282', false);
      addVitalSeries('dbp', '舒张压', 'mmHg', '#7A9DB8', true);
      addVitalSeries('hr', '心率', '次/分', '#C85A53', false);
      addVitalSeries('spo2', '血氧', '%', '#2F8583', false);
      addVitalSeries('t', '体温', '℃', '#C7882A', false);

      const latestLabEv = labsParsed.length ? HB.evaluateLabRecord(labsParsed[labsParsed.length - 1], patient) : null;
      const labPalette = ['#7D5A94', '#B37D2B', '#2F6F73', '#A85468', '#4C7599', '#8C6A4A', '#5F7E5B'];
      let palIdx = 0;
      const gluPts = [...bgPoints];
      for (const lab of labsParsed) {
        for (const gk of ['glu_rand', 'fpg', 'glu_fast', 'pg2h']) {
          const val = parseFloat(lab.values?.[gk]);
          if (Number.isFinite(val)) {
            gluPts.push({ ms: lab.ms, timeStr: lab.time || fmtTime(lab.ms), val, src: HB.labMap.get(gk)?.abbr || gk });
          }
        }
      }
      gluPts.sort((a, b) => a.ms - b.ms);
      if (gluPts.length) {
        const latestGlu = gluPts[gluPts.length - 1];
        const gStatus = latestLabEv?.statuses?.glu_rand?.status || latestLabEv?.statuses?.fpg?.status || (latestGlu.val > 13.9 || latestGlu.val < 3.9 ? 'crit' : latestGlu.val > 10 ? 'warn' : 'ok');
        seriesList.push({
          key: 'glu_all', label: '血糖', unit: 'mmol/L', axis: 'right', color: labPalette[palIdx++ % labPalette.length],
          dashed: false, defaultOn: false, isLab: true, latestVal: latestGlu.val, latestStatus: gStatus, points: gluPts,
        });
      }

      const otherLabKeys = [];
      for (const lab of labsParsed) {
        for (const [k, rawV] of Object.entries(lab.values || {})) {
          if (['glu_rand', 'fpg', 'glu_fast', 'pg2h'].includes(k)) continue;
          if (Number.isFinite(parseFloat(rawV)) && !otherLabKeys.includes(k)) otherLabKeys.push(k);
        }
      }
      for (const lk of otherLabKeys) {
        const meta = HB.labMap.get(lk);
        const pts = labsParsed
          .filter((l) => Number.isFinite(parseFloat(l.values?.[lk])))
          .map((l) => ({ ms: l.ms, timeStr: l.time || fmtTime(l.ms), val: parseFloat(l.values[lk]) }));
        if (pts.length) {
          const st = latestLabEv?.statuses?.[lk]?.status || 'ok';
          seriesList.push({
            key: `lab_${lk}`, labKey: lk, label: shortLabAbbr(lk, meta), fullName: meta?.name || meta?.abbr || lk, unit: meta?.unit || '',
            axis: 'right', color: labPalette[palIdx++ % labPalette.length], dashed: false, defaultOn: false, isLab: true,
            latestVal: pts[pts.length - 1].val, latestStatus: st, points: pts,
          });
        }
      }

      const labEventPoints = labsParsed.map((lab) => {
        const ev = HB.evaluateLabRecord(lab, patient);
        const entries = Object.entries(lab.values || {}).filter(([, val]) => val !== '' && val !== null);
        entries.sort((a, b) => {
          const rk = (k) => (ev.statuses[k]?.status === 'crit' ? 0 : ev.statuses[k]?.status === 'warn' ? 1 : 2);
          return rk(a[0]) - rk(b[0]);
        });
        const topStr = entries.slice(0, 2).map(([k, val]) => `${shortLabAbbr(k, HB.labMap.get(k))} ${val}`).join(' · ');
        return {
          id: lab.id || `lab-${lab.ms}`, ms: lab.ms, hm: fmtHM(lab.ms), timeStr: lab.time || fmtTime(lab.ms), kind: 'lab',
          label: `检验 · ${topStr || `${entries.length}项`}`,
          sub: `${entries.map(([k, v]) => `${HB.labMap.get(k)?.abbr || k} ${v}`).join(' · ')}`,
          alerts: ev.alerts, entries, statuses: ev.statuses, crit: ev.alerts.length > 0, warn: entries.some(([k]) => ev.statuses[k]?.status === 'warn'),
        };
      });

      const winLabs = labEventPoints.filter((l) => l.ms >= minMs && l.ms <= maxMs);
      const anyAbnormalLab = winLabs.some((l) => l.crit || l.warn);
      const labClusters = winLabs
        .filter((l, idx) => (!anyAbnormalLab ? idx === winLabs.length - 1 : (l.crit || l.warn)))
        .map((l) => {
          const ab = l.entries.filter(([k]) => ['crit', 'warn'].includes(l.statuses[k]?.status));
          const pick = (ab.length ? ab : l.entries).slice(0, 3);
          const topItems = pick.map(([k, val]) => ({
            key: k,
            abbr: shortLabAbbr(k, HB.labMap.get(k)),
            val: String(val),
            status: l.statuses[k]?.status || 'ok',
          }));
          return {
            id: l.id,
            ms: l.ms,
            hm: l.hm,
            timeStr: l.timeStr,
            severity: l.crit ? 'crit' : l.warn ? 'warn' : 'ok',
            topItems,
            extraCount: Math.max(0, l.entries.length - topItems.length),
            entries: l.entries,
            statuses: l.statuses,
            alerts: l.alerts,
          };
        });

      const toTeleText = (ev) => {
        if (ev.kind === 'diag') {
          return String(ev.label || '').trim();
        }
        if (ev.kind === 'exam') {
          const shortNm = String(ev.label || '检查')
            .replace(/12导联心电图\s*\(ECG\)/gi, 'ECG')
            .replace(/心电图/g, 'ECG')
            .replace(/\s*[（(][^）)]*[）)]/g, '')
            .trim();
          const imp = String(ev.sub || '').replace(/急性高钾血症典型心电改变/g, '高钾改变').replace(/高钾心电图改变明显缓解/g, '高钾缓解').trim();
          return imp ? `${shortNm}·${imp}` : shortNm;
        }
        if (ev.kind === 'io') {
          return String(ev.label || '').replace(/^出入\s*/, '').replace('净+', '净入+').replace('净-', '净出-');
        }
        return String(ev.label || '').trim();
      };

      const rawNonLab = [...diagPoints, ...symPoints, ...examPoints, ...ioPoints]
        .filter((e) => e.ms >= minMs && e.ms <= maxMs)
        .sort((a, b) => a.ms - b.ms);
      const eventClusters = [];
      for (const item of rawNonLab) {
        const last = eventClusters[eventClusters.length - 1];
        if (last && (item.ms - last.ms) <= 45 * 60000) {
          last.items.push(item);
          if (item.crit) last.crit = true;
          if (item.warn) last.warn = true;
        } else {
          eventClusters.push({
            id: `ec-${item.id || item.ms}`,
            ms: item.ms,
            hm: fmtHM(item.ms),
            timeStr: item.timeStr,
            crit: Boolean(item.crit),
            warn: Boolean(item.warn),
            items: [item],
          });
        }
      }
      for (const cl of eventClusters) {
        // Order inside cluster: diag -> symptom -> exam -> io
        const rank = (k) => (k === 'diag' ? 0 : k === 'symptom' ? 1 : k === 'exam' ? 2 : 3);
        cl.items.sort((a, b) => rank(a.kind) - rank(b.kind));
        const parts = cl.items.map((x) => toTeleText(x)).filter(Boolean);
        cl.line1 = parts[0] || '';
        cl.line2 = parts.slice(1, 3).join(' · ');
        cl.extraCount = Math.max(0, parts.length - 3);
      }

      const events = [...diagPoints, ...symPoints, ...labEventPoints, ...examPoints, ...ioPoints]
        .filter((e) => e.ms >= minMs && e.ms <= maxMs)
        .sort((a, b) => a.ms - b.ms);

      const statOrders = ordersParsed
        .filter((o) => o.kind !== 'long' && o.startMs >= minMs && o.startMs <= maxMs)
        .map((o, idx) => ({ ...o, id: o.id || `st-${idx}`, hm: fmtHM(o.startMs) }));
      const longOrders = ordersParsed
        .filter((o) => o.kind === 'long' && o.startMs <= maxMs && (!Number.isFinite(o.endMs) || o.endMs >= minMs))
        .map((o, idx) => ({
          ...o,
          id: o.id || `lg-${idx}`,
          hm: fmtHM(o.startMs),
          barStartMs: Math.max(minMs, o.startMs),
          barEndMs: Math.min(maxMs, Number.isFinite(o.endMs) ? o.endMs : maxMs),
        }));

      const tickStepH = spanHours > 54 ? 6 : 3;
      const hourTicks = [];
      for (let t = minMs; t <= maxMs; t += tickStepH * 3600000) {
        const d = new Date(t);
        hourTicks.push({ ms: t, label: `${pad2(d.getHours())}:00`, isMidnight: d.getHours() === 0 });
      }
      const dayBands = [];
      let curBandStart = minMs;
      const dayStrOf = (ms) => { const d = new Date(ms); return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
      for (let t = minMs + 3 * 3600000; t <= maxMs; t += 3 * 3600000) {
        if (dayStrOf(t) !== dayStrOf(curBandStart)) {
          dayBands.push({ dateLabel: dayStrOf(curBandStart), startMs: curBandStart, endMs: t });
          curBandStart = t;
        }
      }
      if (curBandStart < maxMs) {
        dayBands.push({ dateLabel: dayStrOf(curBandStart), startMs: curBandStart, endMs: maxMs });
      }

      const seriesMap = new Map(seriesList.map((s) => [s.key, s]));
      return {
        minMs, maxMs, spanHours, pxPerHour, seriesList, seriesMap, vitalsParsed,
        events, labClusters, eventClusters, statOrders, longOrders, hourTicks, dayBands,
      };
    },

    getPatientBaselineMeds(patient) {
      if (!patient) return [];
      const out = [];
      const pushMed = (diag, isMain) => {
        if (!diag || !Array.isArray(diag.currentMeds)) return;
        for (const m of diag.currentMeds) {
          if (!m || !m.name) continue;
          const dosePart = [m.dose, m.unit].filter(Boolean).join('');
          const summary = [m.name, dosePart, m.route, m.freq].filter(Boolean).join(' ');
          out.push({
            diagName: diag.name || '',
            diagCode: diag.code || '',
            isMain,
            med: m,
            summary,
          });
        }
      };
      pushMed(patient.mainDiagnosis, true);
      for (const sd of patient.secondaryDiagnoses || []) pushMed(sd, false);
      for (const sd of patient.supplementDiagnoses || []) pushMed(sd, false);
      return out;
    },

    buildDischargeDraft(patient) {
      if (!patient) return null;
      if (patient.dischargePlan) {
        const dp = patient.dischargePlan;
        return {
          dischargeTime: dp.dischargeTime || HB.nowDateTime(),
          outcome: dp.outcome || '好转出院',
          diagnosesText: dp.diagnosesText || '',
          hospitalCourse: dp.hospitalCourse || '',
          meds: Array.isArray(dp.meds) ? dp.meds.map((x) => ({ ...x })) : [],
          followup: dp.followup || '',
          redFlags: dp.redFlags || '',
        };
      }
      const mainD = HB.formatPatientMainDiag(patient);
      const secList = (patient.secondaryDiagnoses || []).map((d) => (d.code ? `${d.name} (${d.code})` : d.name));
      const suppList = (patient.supplementDiagnoses || []).filter((d) => !d?.supersededBy).map((d) => (d.code ? `${d.name} (${d.code})` : d.name));
      const seenDiags = new Set();
      const diagnosesText = [mainD, ...secList, ...suppList].filter((s) => {
        if (!s || seenDiags.has(s)) return false;
        seenDiags.add(s);
        return true;
      }).join('；');

      const baseMeds = HB.getPatientBaselineMeds(patient);
      const activeLong = (patient.orders || []).filter((o) => o.kind === 'long' && !o.stoppedAt);
      const meds = [];
      const matchedBaseNames = new Set();

      for (const ord of activeLong) {
        const content = String(ord.content || '').trim();
        if (!content) continue;
        const baseHit = baseMeds.find((b) => content.includes(b.med.name));
        if (baseHit) matchedBaseNames.add(baseHit.med.name);
        meds.push({
          id: 'dm-' + meds.length + '-' + Date.now(),
          name: baseHit ? baseHit.med.name : content.split(/\s+/)[0],
          regimen: content,
          action: baseHit ? '继续' : '新增',
          diagRef: baseHit ? baseHit.diagName : (patient.mainDiagnosis?.name || ''),
          duration: '出院带药按医嘱规律服用',
          note: ord.reason || '',
        });
      }
      for (const b of baseMeds) {
        if (matchedBaseNames.has(b.med.name)) continue;
        const regLow = meds.map((m) => m.regimen).join(' ');
        if (regLow.includes(b.med.name)) continue;
        meds.push({
          id: 'dm-' + meds.length + '-' + Date.now(),
          name: b.med.name,
          regimen: b.summary,
          action: '继续',
          diagRef: b.diagName,
          duration: '院前长期方案继续',
          note: '',
        });
      }

      const tags = HB.detectPatientTags(patient);
      const fu = [];
      if (tags.has('hf') || tags.has('ckd')) fu.push('出院后 1 周内门诊复查血钾、血肌酐、eGFR 及 BNP/NT-proBNP，每日晨起空腹称重并记录尿量。');
      if (tags.has('dm')) fu.push('每日监测空腹及餐后 2h 指尖血糖并记录，出院后 3 个月复查 HbA1c 及尿微量白蛋白/肌酐 (UACR)。');
      if (tags.has('af_warfarin') || tags.has('mech_valve')) fu.push('规律抗凝治疗，使用华法林者按期复查 INR 达标，注意观察牙龈出血、黑便或皮下瘀斑。');
      if (tags.has('copd')) fu.push('坚持规范吸入支气管舒张剂，严格戒烟并避免受凉诱发急性加重。');
      if (!fu.length) fu.push('出院后 1–2 周内携出院小结至专科门诊复诊，复查相关关键异常指标。');
      if (patient.handoffNote) fu.push(`出院医嘱衔接要点：${String(patient.handoffNote).trim()}`);

      return {
        dischargeTime: patient.dischargeTime || HB.nowDateTime(),
        outcome: '好转出院',
        diagnosesText: diagnosesText || '待补充出院诊断',
        hospitalCourse: String(patient.history || '').trim() || '住院期间予规范对症及专科治疗后病情稳定。',
        meds,
        followup: fu.join('\n'),
        redFlags: '若出现胸痛胸闷或气促明显加重、夜间不能平卧、下肢水肿/尿量骤减、黑便/呕血、持续高热、严重低血糖 (<3.9 mmol/L) 或意识改变，请立即返院急诊就诊。',
      };
    },

    buildDischargeSummary(patient, planOverride = null) {
      if (!patient) return '';
      const dp = planOverride || HB.buildDischargeDraft(patient);
      const header = `${patient.bed || '?床'} ${patient.name || '患者'} (${patient.hospNo || '无住院号'}, ${patient.sex || ''}${patient.age ? patient.age + '岁' : ''}${patient.dept ? ' · ' + patient.dept : ''})`;
      const admitStr = patient.admitDate || '未记录';
      const medLines = (dp.meds || []).length
        ? dp.meds.map((m, i) => `${i + 1}. [${m.action || '继续'}] ${m.regimen || m.name}${m.diagRef ? `（对应：${m.diagRef}）` : ''}${m.duration ? ` · ${m.duration}` : ''}${m.note ? `；${m.note}` : ''}`).join('\n')
        : '无带药医嘱';
      return `【出院小结与出院治疗方案】\n患者：${header}\n入院时间：${admitStr}\n出院时间：${dp.dischargeTime || HB.nowDateTime()}\n出院转归：${dp.outcome || '好转出院'}\n出院诊断：${dp.diagnosesText || HB.formatPatientMainDiag(patient) || '待定'}\n过敏史：${HB.formatPatientAllergy(patient, true) || '否认'}\n诊治经过：${dp.hospitalCourse || '详见病程记录'}\n\n【出院治疗与带药方案】\n${medLines}\n\n【随访与复查计划】\n${dp.followup || '1–2 周专科门诊复诊'}\n\n【返诊红旗警示】\n${dp.redFlags || '病情变化随时返诊'}`;
    },

    buildPatientSummary(patient, style = 'sbar') {
      if (style === 'discharge') return HB.buildDischargeSummary(patient);
      const latestV = (patient.vitals || [])[0];
      const latestIo = (patient.ioLogs || [])[0];
      const latestL = (patient.labs || [])[0];
      const activeOrders = (patient.orders || []).filter((o) => o.kind === 'long' && !o.stoppedAt);
      const pendingTodos = (patient.todos || []).filter((t) => !t.done);
      const latestEx = (patient.exams || []).slice(0, 3);
      const tagMap = new Map((HB.targetRules?.patientTags || []).map((t) => [t.id, t.label]));
      const tags = Array.from(HB.detectPatientTags(patient)).map((tid) => tagMap.get(tid) || tid).join('·');

      const mainDiag = HB.formatPatientMainDiag(patient) || '待定';
      const secDiags = (patient.secondaryDiagnoses || []).map((d) => (d.code ? `${d.name} ${d.code}` : d.name)).join('；');
      const suppDiags = (patient.supplementDiagnoses || []).filter((d) => !d?.supersededBy).map((d) => `${d.kind === 'revised' ? '[修正]' : '[补充]'}${d.kind === 'revised' && d.replacedName ? d.replacedName + '→' : ''}${d.name}${d.code ? ' ' + d.code : ''}${d.time ? ' ' + String(d.time).slice(5, 16) : ''}`).join('；');
      const allDiagStr = `${mainDiag}${secDiags ? `｜副诊断：${secDiags}` : ''}${suppDiags ? `｜补充诊断：${suppDiags}` : ''}`;
      const allergyStr = HB.formatPatientAllergy(patient, true) || '否认';
      const symStr = HB.formatPatientSymptoms(patient);
      const baseMeds = HB.getPatientBaselineMeds(patient);
      const baseMedStr = baseMeds.length ? baseMeds.map((b) => `${b.diagName ? b.diagName + ':' : ''}${b.summary}`).join('；') : '';

      const header = `${patient.bed || '?床'} ${patient.name || '患者'} (${patient.hospNo || '无住院号'}, ${patient.sex || ''}${patient.age ? patient.age + '岁' : ''}, ${patient.weight ? patient.weight + 'kg' : '体重未记'})`;
      const admitTag = patient.admitDate ? `，入院 ${patient.admitDate}` : '';
      const vLine = latestV ? `最新体征(${latestV.time}): T ${latestV.t || '-'}℃, BP ${latestV.sbp || '-'}/${latestV.dbp || '-'}, HR ${latestV.hr || '-'}, SpO2 ${latestV.spo2 || '-'}%` : '暂无体征';
      const ioLine = latestIo ? `出入量(${latestIo.time || latestIo.date}): 入${(Number(latestIo.ivIn) || 0) + (Number(latestIo.poIn) || 0)} / 出${(Number(latestIo.urineOut) || 0) + (Number(latestIo.otherOut) || 0)} mL (尿 ${latestIo.urineOut || '-'})` : '';
      const labStr = latestL ? Object.entries(latestL.values || {}).filter(([, v]) => v !== '').slice(0, 10).map(([k, v]) => `${HB.labMap.get(k)?.abbr || k}:${v}`).join(' ') : '暂无近期检验';
      const exStr = latestEx.map((e) => `${e.name}(${String(e.time).slice(5, 16)}): ${e.impression || e.findings || ''}`).join('；');

      const handoffNote = String(patient.handoffNote || '').trim();
      const todoStr = pendingTodos.map((t) => t.text).join('；') || '无';
      const noteStr = handoffNote ? `\n交班叮嘱：${handoffNote}` : '';

      if (style === 'consult') {
        return `【会诊申请单】\n患者：${header}${admitTag}\n主诊断：${allDiagStr}\n过敏史：${allergyStr}${baseMedStr ? '\n院前/基础用药：' + baseMedStr : ''}${symStr ? '\n主诉：' + symStr : ''}\n现病史：${patient.history || '详见病程'}\n${vLine}\n近期检验(${latestL?.time || ''})：${labStr}\n辅助检查：${exStr || '暂无'}\n当前长期医嘱：${activeOrders.map((o) => o.content).join('；') || '无'}${noteStr}\n请会诊评估：`;
      }
      if (style === 'rounds') {
        return `【查房汇报】${header}${admitTag}\n诊断：${allDiagStr} | 过敏：${allergyStr}${baseMedStr ? '\n院前/当前用药：' + baseMedStr : ''}\n病史：${patient.history || '详见病程'}\n${vLine} ${ioLine}\n检验：${labStr}\n检查：${exStr || '无'}\n长嘱：${activeOrders.map((o) => o.content).join('；') || '无'}\n待办(${pendingTodos.length})：${todoStr}${handoffNote ? `\n叮嘱：${handoffNote}` : ''}`;
      }
      return `【SBAR 交班】\nS：${header}${admitTag}，主诊断 ${allDiagStr}，过敏 ${allergyStr}${tags ? ' [' + tags + ']' : ''}\nB：${patient.history || '-'}${baseMedStr ? `；院前/基础用药：${baseMedStr}` : ''}\nA：${vLine}${ioLine ? '；' + ioLine : ''}；检验 ${labStr}${exStr ? '；检查 ' + exStr : ''}\nR：长嘱 ${activeOrders.map((o) => o.content).join('、') || '见医嘱单'}；待办：${todoStr}${handoffNote ? `；叮嘱：${handoffNote}` : ''}`;
    },

    buildWardSbar(patients) {
      const active = (patients || []).filter((p) => !p.archived);
      if (active.length === 0) return '当前无在院管床患者。';
      return `【全病区交班 · ${HB.nowDateTime()} · 共 ${active.length} 人】\n\n` + active.map((p, i) => `${i + 1}. ` + HB.buildPatientSummary(p, 'rounds')).join('\n\n---\n\n');
    },

    createDemoPatient() {
      const dToday = HB.todayDate();
      const dYest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      return {
        id: 'pt-demo-' + Date.now(),
        bed: '18床', name: '张明', hospNo: 'ZY2026121718',
        sex: '男', age: '68', weight: '72', deptId: 'cardio', dept: '心血管内科',
        admitDate: `${dYest} 22:00`, archived: false,
        mainDiagnosis: {
          code: 'I50.900', name: '心力衰竭', specialty: 'cardio', autoTags: ['hf'],
          currentMeds: [
            { name: '沙库巴曲缬沙坦', dose: '50', unit: 'mg', route: 'po', freq: 'bid' },
            { name: '呋塞米', dose: '20', unit: 'mg', route: 'po', freq: 'qd' },
          ],
        },
        secondaryDiagnoses: [
          {
            code: 'E11.900', name: '2型糖尿病', specialty: 'endo', autoTags: ['dm', 'inpatient_bg'],
            currentMeds: [{ name: '二甲双胍', dose: '0.5', unit: 'g', route: 'po', freq: 'bid' }],
          },
          { code: 'N18.300', name: '慢性肾脏病 3 期', specialty: 'nephro', autoTags: ['ckd'], currentMeds: [] },
          {
            code: 'I10.x00', name: '原发性高血压', specialty: 'cardio', autoTags: [],
            currentMeds: [{ name: '氨氯地平', dose: '5', unit: 'mg', route: 'po', freq: 'qd' }],
          },
        ],
        supplementDiagnoses: [
          {
            id: 'sdiag-demo-1',
            kind: 'supplement',
            code: 'E11.401+G63.2*',
            name: '2型糖尿病性周围神经病',
            specialty: 'endo',
            autoTags: ['dm'],
            time: `${dToday} 09:30`,
            basis: '住院查双下肢震动觉减退，肌电图提示周围神经源性损害',
            currentMeds: [],
          },
        ],
        diagnosis: '心力衰竭；2型糖尿病；慢性肾脏病 3 期；原发性高血压',
        allergyDenied: false,
        allergyList: [
          { id: 'alg_penicillin', category: '药物', subcat: '抗菌药', name: '青霉素类（阿莫西林/哌拉西林等）', reaction: '过敏性休克（低血压/晕厥）', severity: '重度' },
          { id: 'alg_contrast', category: '药物', subcat: '造影剂', name: '含碘造影剂（碘海醇/碘克沙醇）', reaction: '皮疹与皮肤瘙痒', severity: '轻度' },
        ],
        allergy: '青霉素类（阿莫西林/哌拉西林等）(重度·过敏性休克（低血压/晕厥）)；含碘造影剂（碘海醇/碘克沙醇）(轻度·皮疹与皮肤瘙痒)',
        clinicalTags: ['hf', 'dm', 'inpatient_bg', 'ckd'],
        history: '主诉：夜间阵发性呼吸困难 4 天，伴双下肢水肿加重 2 天。\n现病史：4 天前劳累后出现夜间不能平卧、端坐呼吸，尿量减少；既往 2 型糖尿病及高血压病史 10 余年，入院查 NT-proBNP 5420 pg/mL、SCr 158 μmol/L、血钾 5.3 mmol/L，经利尿扩血管后喘憋明显缓解。',
        handoffNote: '盯紧明日晨起血钾与肌酐，若回落至 <140 且血钾 <5.0 评估加用小剂量螺内酯；严格记录 24h 尿量。',
        vitals: [
          { id: 'v3', time: `${dToday} 06:30`, t: '36.6', hr: '78', rr: '18', sbp: '124', dbp: '74', spo2: '97', note: '可平卧，双肺底少量啰音' },
          { id: 'v2', time: `${dToday} 01:30`, t: '36.8', hr: '94', rr: '22', sbp: '138', dbp: '82', spo2: '94', note: '利尿后呼吸较前平稳' },
          { id: 'v1', time: `${dYest} 22:10`, t: '36.9', hr: '112', rr: '26', sbp: '166', dbp: '96', spo2: '89', note: '端坐呼吸，双肺湿啰音' },
        ],
        ioLogs: [
          { id: 'io2', time: `${dToday} 07:00`, date: dToday, period: '24h', ivIn: '600', poIn: '800', urineOut: '2250', otherOut: '0', weight: '70.5', note: '负平衡理想' },
          { id: 'io1', time: `${dYest} 23:00`, date: dYest, period: '24h', ivIn: '900', poIn: '1000', urineOut: '1350', otherOut: '0', weight: '72.0', note: '入院水肿' },
        ],
        labs: [
          { id: 'l2', time: `${dToday} 06:15`, values: { ntprobnp: '2180', k: '4.6', na: '138', scr: '142', egfr: '45.2', fpg: '7.4', hba1c: '7.8', ldl: '2.1', hb: '116' } },
          { id: 'l1', time: `${dYest} 22:15`, values: { ntprobnp: '5420', hscTn: '24', k: '5.3', na: '135', scr: '158', egfr: '39.8', glu_rand: '11.8', ddimer: '0.42', hb: '118' } },
        ],
        exams: [
          { id: 'ex2', time: `${dToday} 08:15`, category: '超声检查', name: '经胸心脏超声 (TTE)', status: 'abnormal', findings: '左室扩大，弥漫室壁运动减弱，LVEF 36%，中度二尖瓣反流', impression: '射血分数降低型心衰 HFrEF' },
          { id: 'ex1', time: `${dYest} 22:20`, category: '心电与电生理检查', name: '12导联心电图 (ECG)', status: 'abnormal', findings: '窦性心动过速 110次/分，左室肥厚伴 ST-T 继发改变，QTc 438 ms', impression: '窦速伴左室高电压' },
        ],
        bg7: [
          { time: `${dToday} 11:30`, date: dToday, fast: '7.4', b2h: '9.6', preL: '7.8', l2h: '', preD: '', d2h: '', bed: '', h3: '' },
        ],
        orders: [
          { id: 'o3a', kind: 'long', category: 'drug', groupId: 'grp-demo-hf-long', groupLabel: 'HFrEF 联合糖尿病肾病四联序贯', startAt: `${dToday} 07:00`, stoppedAt: '', itemName: '沙库巴曲缬沙坦', dose: '50', unit: 'mg', route: 'po', freq: 'bid', solvent: '', content: '沙库巴曲缬沙坦 50mg po bid', reason: 'HFrEF 联合糖尿病肾病四联序贯' },
          { id: 'o3b', kind: 'long', category: 'drug', groupId: 'grp-demo-hf-long', groupLabel: 'HFrEF 联合糖尿病肾病四联序贯', startAt: `${dToday} 07:00`, stoppedAt: '', itemName: '恩格列净', dose: '10', unit: 'mg', route: 'po', freq: 'qd', solvent: '', content: '恩格列净 10mg po qd', reason: 'HFrEF 联合糖尿病肾病四联序贯' },
          { id: 'o3c', kind: 'long', category: 'drug', groupId: 'grp-demo-hf-long', groupLabel: 'HFrEF 联合糖尿病肾病四联序贯', startAt: `${dToday} 07:00`, stoppedAt: '', itemName: '呋塞米', dose: '20', unit: 'mg', route: 'po', freq: 'qd', solvent: '', content: '呋塞米 20mg po qd', reason: 'HFrEF 联合糖尿病肾病四联序贯' },
          { id: 'o2a', kind: 'stat', category: 'drug', groupId: 'grp-demo-ahf-stat', groupLabel: '急性左心衰端坐呼吸、SpO₂ 89%', startAt: `${dYest} 22:25`, done: true, itemName: '呋塞米', dose: '40', unit: 'mg', route: 'iv', freq: 'st', solvent: '', content: '呋塞米 40mg iv st', reason: '急性左心衰端坐呼吸、SpO₂ 89%' },
          { id: 'o2b', kind: 'stat', category: 'drug', groupId: 'grp-demo-ahf-stat', groupLabel: '急性左心衰端坐呼吸、SpO₂ 89%', startAt: `${dYest} 22:25`, done: true, itemName: '硝酸甘油微泵', dose: '20', unit: 'μg/min', route: 'ivpump', freq: 'st', solvent: '', content: '硝酸甘油微泵 20μg/min 起始泵入', reason: '急性左心衰端坐呼吸、SpO₂ 89%' },
        ],
        todos: [
          { id: 't1', text: '复查晨起空腹体重与 24h 尿量，评估利尿反应', done: false },
          { id: 't2', text: '监测血钾与血肌酐，稳定后评估加用小剂量螺内酯', done: false },
          { id: 't3', text: '完成经胸心超与心电图评估', done: true },
        ],
      };
    },

    /* ---------------- 模块化可搜索下拉选择框 (ICD-10 / 过敏 / 症状) ---------------- */
    ui: {
      mountComboBox(container, opts) {
        if (!container) return null;
        const multi = Boolean(opts.multi);
        const allowCustom = opts.allowCustom !== false;
        const getKey = opts.getKey || ((it) => it.code || it.id || it.name);
        let selected = multi
          ? (Array.isArray(opts.selected) ? opts.selected.slice() : [])
          : (opts.selected || null);
        let itemsSource = opts.items || [];
        let extraFilter = opts.filterFn || null;
        let query = '';
        let open = false;

        container.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'combo-wrap';
        const tagsEl = document.createElement('div');
        tagsEl.className = 'combo-tags';
        const inpRow = document.createElement('div');
        inpRow.className = 'combo-inp-row';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'form-input combo-inp';
        inp.placeholder = opts.placeholder || '输入名称、拼音或编码检索';
        const drop = document.createElement('div');
        drop.className = 'combo-dropdown';
        drop.hidden = true;
        inpRow.appendChild(inp);
        wrap.appendChild(tagsEl);
        wrap.appendChild(inpRow);
        wrap.appendChild(drop);
        container.appendChild(wrap);

        const renderTags = () => {
          const list = multi ? selected : (selected ? [selected] : []);
          tagsEl.hidden = list.length === 0;
          tagsEl.innerHTML = list.map((it, idx) => {
            const lbl = opts.formatChip ? opts.formatChip(it) : (it.code ? `${it.name} · ${it.code}` : it.name);
            return `<span class="combo-tag"><span>${HB.escapeHtml(lbl)}</span><button type="button" class="combo-tag-x" data-rm="${idx}">×</button></span>`;
          }).join('');
          tagsEl.querySelectorAll('[data-rm]').forEach((b) => {
            b.onclick = () => {
              const i = Number(b.dataset.rm);
              if (multi) selected.splice(i, 1);
              else selected = null;
              renderTags();
              if (opts.onChange) opts.onChange(multi ? selected.slice() : selected);
            };
          });
        };

        const renderDropdown = () => {
          if (!open) { drop.hidden = true; return; }
          const qRaw = query.trim().toLowerCase();
          const tokens = qRaw ? qRaw.split(/\s+/).filter(Boolean) : [];
          const qCompact = tokens.join('');
          const qNorm = qRaw ? HB.normMedZh(qRaw) : '';
          const selectedKeys = new Set((multi ? selected : (selected ? [selected] : [])).map((x) => getKey(x)));
          const topLimit = opts.maxResults || 24;
          const tier0 = [];
          const tier1 = [];
          const tier2 = [];
          const tier3 = [];
          let hasExactName = false;
          for (let i = 0; i < itemsSource.length; i++) {
            const it = itemsSource[i];
            if (extraFilter && !extraFilter(it)) continue;
            if (selectedKeys.has(getKey(it))) continue;
            if (tokens.length) {
              const lc = it._lc || `${it.name || ''} ${it.code || ''} ${it.py || ''} ${it.system || ''} ${it.category || ''} ${it.subcat || ''}`.toLowerCase();
              const itNorm = it._norm || '';
              const matched = tokens.every((tk) => lc.includes(tk))
                || (qCompact && lc.includes(qCompact))
                || (qNorm && itNorm && itNorm.includes(qNorm));
              if (!matched) continue;
              const cLow = (it.code || '').toLowerCase();
              const nLow = (it.name || '').toLowerCase();
              if (nLow === qRaw || nLow === qCompact || (qNorm && itNorm === qNorm)) hasExactName = true;
              if (nLow === qRaw || nLow === qCompact || cLow === qRaw || cLow === qCompact || (qNorm && itNorm === qNorm)) {
                if (tier0.length < topLimit) tier0.push(it);
              } else if (nLow.startsWith(qRaw) || (qCompact && nLow.startsWith(qCompact)) || cLow.startsWith(qRaw) || (qNorm && itNorm && itNorm.startsWith(qNorm))) {
                if (tier1.length < topLimit) tier1.push(it);
              } else if (it._curated) {
                if (tier2.length < topLimit) tier2.push(it);
              } else if (tier3.length < topLimit) {
                tier3.push(it);
              }
            } else {
              tier2.push(it);
              if (tier2.length >= topLimit) break;
            }
          }
          const top = [...tier0, ...tier1, ...tier2, ...tier3].slice(0, topLimit);
          let html = top.map((it, idx) => `
            <div class="combo-opt" data-opt-idx="${idx}">
              ${it.code ? `<span class="combo-opt-code">${HB.escapeHtml(it.code)}</span>` : ''}
              <span class="combo-opt-name">${HB.escapeHtml(it.name)}</span>
              ${(it.subcat || it.category || it.subgroup) ? `<span class="combo-opt-sub">${HB.escapeHtml(it.subcat || it.category || it.subgroup)}</span>` : ''}
            </div>
          `).join('');
          if (allowCustom && qRaw && !hasExactName) {
            html += `<div class="combo-opt combo-opt-custom" data-opt-custom="1"><span>+ 使用自定义：${HB.escapeHtml(query.trim())}</span></div>`;
          }
          if (!html) {
            html = '<div class="combo-empty">无匹配项，可继续输入自定义添加</div>';
          }
          drop.innerHTML = html;
          drop.hidden = false;
          drop.querySelectorAll('[data-opt-idx]').forEach((el) => {
            el.onclick = (e) => {
              e.preventDefault();
              if (touchMoved) { touchMoved = false; interactingDrop = false; return; }
              const chosen = top[Number(el.dataset.optIdx)];
              if (!chosen) return;
              if (multi) selected.push(chosen);
              else selected = chosen;
              query = '';
              inp.value = '';
              open = multi;
              interactingDrop = false;
              renderTags();
              renderDropdown();
              if (opts.onChange) opts.onChange(multi ? selected.slice() : selected);
            };
          });
          const cust = drop.querySelector('[data-opt-custom]');
          if (cust) {
            cust.onclick = (e) => {
              e.preventDefault();
              if (touchMoved) { touchMoved = false; interactingDrop = false; return; }
              const val = query.trim();
              if (!val) return;
              const obj = { id: 'cust-' + Date.now(), name: val, custom: true };
              if (multi) selected.push(obj);
              else selected = obj;
              query = '';
              inp.value = '';
              open = false;
              interactingDrop = false;
              renderTags();
              renderDropdown();
              if (opts.onChange) opts.onChange(multi ? selected.slice() : selected);
            };
          }
        };

        let interactingDrop = false;
        let touchStartY = 0;
        let touchMoved = false;
        drop.onmousedown = (e) => { e.preventDefault(); interactingDrop = true; touchMoved = false; };
        drop.addEventListener('touchstart', (e) => {
          interactingDrop = true;
          touchMoved = false;
          touchStartY = e.touches?.[0]?.clientY || 0;
        }, { passive: true });
        drop.addEventListener('touchmove', (e) => {
          const curY = e.touches?.[0]?.clientY || 0;
          if (Math.abs(curY - touchStartY) > 8) touchMoved = true;
        }, { passive: true });
        drop.addEventListener('touchend', () => {
          setTimeout(() => { interactingDrop = false; }, 200);
        }, { passive: true });

        inp.onfocus = () => {
          open = true;
          renderDropdown();
          if (typeof opts.onFocus === 'function') opts.onFocus();
          setTimeout(() => wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 40);
        };
        inp.oninput = (e) => {
          query = e.target.value;
          open = true;
          renderDropdown();
        };
        inp.onblur = () => {
          setTimeout(() => {
            if (!interactingDrop) { open = false; renderDropdown(); }
            interactingDrop = false;
          }, 180);
        };

        renderTags();
        return {
          getValue: () => (multi ? selected.slice() : selected),
          setValue: (v) => {
            selected = multi ? (Array.isArray(v) ? v.slice() : []) : (v || null);
            renderTags();
          },
          setFilter: (fn) => {
            extraFilter = fn;
            if (open) renderDropdown();
          },
          setItems: (next) => {
            itemsSource = next || [];
            if (open) renderDropdown();
          },
        };
      },

      mountOrderComposer(container, opts = {}) {
        if (!container) return null;
        const vocab = HB.clinicalVocab?.orderVocab || {};
        const units = vocab.units || ['mg', 'g', 'mL', 'U', '片'];
        const routes = vocab.routes || [{ code: 'po', label: '口服 po' }, { code: 'ivgtt', label: '静滴 ivgtt' }, { code: 'iv', label: '静推 iv' }];
        const freqs = vocab.frequencies || [{ code: 'st', label: '立即 st' }, { code: 'qd', label: '每日1次 qd' }, { code: 'bid', label: '每日2次 bid' }];
        const solvents = vocab.solvents || ['', '0.9% NS 100mL', '0.9% NS 250mL', '5% GS 250mL'];
        const presets = vocab.quickOrderPresets || [];
        let drugPool = HB.getMergedDrugItems();
        const labExamPool = vocab.nonDrugOrders?.lab_exam || [];
        const nursingPool = vocab.nonDrugOrders?.nursing || [];

        const state = {
          category: opts.defaultCategory || 'drug',
          kind: opts.defaultKind || 'stat',
          startAt: opts.defaultStartAt || HB.nowDateTimeLocal(),
          itemName: opts.defaultItemName || '',
          dose: opts.defaultDose || '',
          unit: opts.defaultUnit || 'mg',
          route: opts.defaultRoute || 'iv',
          freq: opts.defaultFreq || 'st',
          solvent: opts.defaultSolvent || '',
          reason: opts.defaultReason || '',
          customText: opts.defaultContent && !opts.defaultItemName ? opts.defaultContent : '',
        };

        container.innerHTML = `
          ${presets.length ? `
          <div class="chip-scroll" data-oc-presets>
            ${presets.map((pr, idx) => `<button type="button" class="chip" data-oc-pre="${idx}">${HB.escapeHtml(pr.label)}</button>`).join('')}
          </div>` : ''}
          <div class="segmented" data-oc-cats style="margin-bottom:10px">
            <button type="button" class="seg-btn ${state.category === 'drug' ? 'active' : ''}" data-oc-cat="drug">药物医嘱</button>
            <button type="button" class="seg-btn ${state.category === 'lab_exam' ? 'active' : ''}" data-oc-cat="lab_exam">检验检查</button>
            <button type="button" class="seg-btn ${state.category === 'nursing' ? 'active' : ''}" data-oc-cat="nursing">护理监护</button>
          </div>
          <div class="form-grid-2">
            <div class="form-field">
              <label>性质</label>
              <select class="form-select" id="ocKind">
                <option value="stat" ${state.kind === 'stat' ? 'selected' : ''}>临时医嘱</option>
                <option value="long" ${state.kind === 'long' ? 'selected' : ''}>长期医嘱</option>
                <option value="rescue" ${state.kind === 'rescue' ? 'selected' : ''}>抢救处置</option>
              </select>
            </div>
            <div class="form-field">
              <label>开立时间</label>
              <input class="form-input" id="ocTime" type="datetime-local" value="${HB.escapeHtml(HB.toDateTimeLocal(state.startAt))}">
            </div>
          </div>
          <div class="form-field">
            <label id="ocItemLbl">药品或医嘱名称</label>
            <div id="ocItemBox"></div>
          </div>
          <div id="ocDrugFields">
            <div class="form-grid-2">
              <div class="form-field">
                <label>剂量</label>
                <input class="form-input" id="ocDose" type="number" step="any" placeholder="如 20 / 500" value="${HB.escapeHtml(state.dose)}">
              </div>
              <div class="form-field">
                <label>单位</label>
                <select class="form-select" id="ocUnit">
                  ${units.map((u) => `<option value="${HB.escapeHtml(u)}" ${state.unit === u ? 'selected' : ''}>${HB.escapeHtml(u)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-grid-2">
              <div class="form-field">
                <label>给药途径</label>
                <select class="form-select" id="ocRoute">
                  ${routes.map((r) => `<option value="${HB.escapeHtml(r.code)}" ${state.route === r.code ? 'selected' : ''}>${HB.escapeHtml(r.label)}</option>`).join('')}
                </select>
              </div>
              <div class="form-field">
                <label>频次</label>
                <select class="form-select" id="ocFreqDrug">
                  ${freqs.map((f) => `<option value="${HB.escapeHtml(f.code)}" ${state.freq === f.code ? 'selected' : ''}>${HB.escapeHtml(f.label)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-field">
              <label>溶媒与配液</label>
              <select class="form-select" id="ocSolvent">
                ${solvents.map((sv) => `<option value="${HB.escapeHtml(sv)}" ${state.solvent === sv ? 'selected' : ''}>${sv ? HB.escapeHtml(sv) : '无需溶媒'}</option>`).join('')}
              </select>
            </div>
          </div>
          <div id="ocNonDrugFields" hidden>
            <div class="form-field">
              <label>频次与执行方式</label>
              <select class="form-select" id="ocFreqNonDrug">
                ${freqs.map((f) => `<option value="${HB.escapeHtml(f.code)}" ${state.freq === f.code ? 'selected' : ''}>${HB.escapeHtml(f.label)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-field">
            <label>依据与备注</label>
            <input class="form-input" id="ocReason" placeholder="临床依据或注意事项" value="${HB.escapeHtml(state.reason)}">
          </div>
          <div id="ocDrugWarn"></div>
          <div class="order-preview-box" id="ocPreview"></div>
          <div style="display:flex;justify-content:flex-end;margin:-2px 0 8px">
            <button type="button" class="table-switch-btn" id="btnOcAddGroup">+ 加入本组（继续添加）</button>
          </div>
          <div id="ocGroupBox"></div>
        `;

        let itemCtrl = null;
        let groupQueue = [];
        const kindSel = container.querySelector('#ocKind');
        const timeInp = container.querySelector('#ocTime');
        const doseInp = container.querySelector('#ocDose');
        const unitSel = container.querySelector('#ocUnit');
        const routeSel = container.querySelector('#ocRoute');
        const freqDrugSel = container.querySelector('#ocFreqDrug');
        const freqNonDrugSel = container.querySelector('#ocFreqNonDrug');
        const solventSel = container.querySelector('#ocSolvent');
        const reasonInp = container.querySelector('#ocReason');
        const drugFields = container.querySelector('#ocDrugFields');
        const nonDrugFields = container.querySelector('#ocNonDrugFields');
        const itemLbl = container.querySelector('#ocItemLbl');
        const warnBox = container.querySelector('#ocDrugWarn');
        const previewBox = container.querySelector('#ocPreview');
        const groupBox = container.querySelector('#ocGroupBox');
        const addGroupBtn = container.querySelector('#btnOcAddGroup');

        const buildSingleRecord = () => {
          const item = itemCtrl?.getValue();
          const name = item?.name || state.itemName || state.customText || '';
          const content = composeContent();
          return {
            kind: kindSel.value,
            category: state.category,
            startAt: HB.fromDateTimeLocal(timeInp.value),
            itemName: name,
            dose: state.category === 'drug' ? doseInp.value.trim() : '',
            unit: state.category === 'drug' && doseInp.value.trim() ? unitSel.value : '',
            route: state.category === 'drug' ? routeSel.value : '',
            freq: state.category === 'drug' ? freqDrugSel.value : freqNonDrugSel.value,
            solvent: state.category === 'drug' ? solventSel.value : '',
            content,
            reason: reasonInp.value.trim(),
          };
        };

        const renderGroupQueue = () => {
          if (!groupQueue.length) {
            groupBox.innerHTML = '';
            if (typeof opts.onQueueChange === 'function') opts.onQueueChange(0);
            return;
          }
          groupBox.innerHTML = `
            <div class="oc-group-queue">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
                <span style="font-size:12px;font-weight:700;color:var(--hb-blue-deep)">本组待下达 · ${groupQueue.length} 项</span>
                <button type="button" class="table-switch-btn" id="btnOcClearGroup" style="font-size:11px">清空本组</button>
              </div>
              ${groupQueue.map((g, idx) => `
                <div class="oc-group-item">
                  <span class="oc-group-idx">${idx + 1}</span>
                  <span style="flex:1;min-width:0">${HB.escapeHtml(g.content)}</span>
                  <button type="button" class="table-switch-btn" data-oc-rmq="${idx}" style="padding:2px 6px;font-size:11px">✕</button>
                </div>
              `).join('')}
            </div>
          `;
          groupBox.querySelectorAll('[data-oc-rmq]').forEach((b) => {
            b.onclick = () => {
              groupQueue.splice(Number(b.dataset.ocRmq), 1);
              renderGroupQueue();
              syncPreview();
            };
          });
          const clr = groupBox.querySelector('#btnOcClearGroup');
          if (clr) clr.onclick = () => { groupQueue = []; renderGroupQueue(); syncPreview(); };
          if (typeof opts.onQueueChange === 'function') opts.onQueueChange(groupQueue.length);
        };

        const composeContent = () => {
          const item = itemCtrl?.getValue();
          const name = item?.name || state.itemName || state.customText || '';
          if (!name) return '';
          if (state.category === 'drug') {
            const dStr = doseInp.value.trim() ? `${doseInp.value.trim()}${unitSel.value}` : '';
            const svStr = solventSel.value ? `+ ${solventSel.value}` : '';
            return [name, dStr, svStr, routeSel.value, freqDrugSel.value].filter(Boolean).join(' ');
          }
          const fCode = freqNonDrugSel.value;
          return fCode && fCode !== 'st' ? `${name} · ${fCode}` : name;
        };

        const checkPatientSafety = (previewStr) => {
          const pt = typeof opts.getPatient === 'function' ? opts.getPatient() : opts.patient;
          const draftItems = [
            ...groupQueue.map((g, i) => ({ id: `gq-${i}`, content: g.content, stoppedAt: '' })),
            ...(previewStr ? [{ id: 'draft', content: previewStr, stoppedAt: '' }] : []),
          ];
          if (!pt || !draftItems.length) { warnBox.innerHTML = ''; return; }
          const alerts = [];
          const seenAlert = new Set();
          const pushAlert = (msg) => {
            if (!seenAlert.has(msg)) { seenAlert.add(msg); alerts.push(msg); }
          };
          for (const dItem of draftItems) {
            const lowerPrev = dItem.content.toLowerCase();
            if (!pt.allergyDenied && Array.isArray(pt.allergyList) && pt.allergyList.length) {
              for (const al of pt.allergyList) {
                const nm = String(al.name || '');
                const hit = (nm.includes('青霉素') && /青霉素|阿莫西林|哌拉西林|氨苄/.test(lowerPrev))
                  || (nm.includes('头孢') && /头孢/.test(lowerPrev))
                  || (nm.includes('碳青霉烯') && /美罗培南|亚胺培南/.test(lowerPrev))
                  || (nm.includes('喹诺酮') && /沙星/.test(lowerPrev))
                  || (nm.includes('阿司匹林') && /阿司匹林/.test(lowerPrev))
                  || (nm.includes('磺胺') && /磺胺|复方新诺明/.test(lowerPrev))
                  || (nm.includes('造影') && /造影|碘海醇|碘克沙醇/.test(lowerPrev));
                if (hit) {
                  const detail = [al.severity, al.reaction || pt.allergyReaction].filter(Boolean).join('·');
                  pushAlert(`▲ 患者过敏警示：${nm}${detail ? `（${detail}）` : ''}`);
                }
              }
            } else {
              const alg = HB.formatPatientAllergy(pt);
              if (alg) {
                if ((alg.includes('青霉素') && /青霉素|阿莫西林|哌拉西林|氨苄/.test(lowerPrev))
                  || (alg.includes('头孢') && /头孢/.test(lowerPrev))
                  || (alg.includes('阿司匹林') && /阿司匹林/.test(lowerPrev))
                  || (alg.includes('磺胺') && /磺胺|复方新诺明/.test(lowerPrev))
                  || (alg.includes('造影') && /造影/.test(lowerPrev))) {
                  pushAlert(`▲ 患者过敏警示：${alg}`);
                }
              }
            }
          }
          const draftContents = new Set(draftItems.map((x) => x.content));
          const candOrders = [...(pt.orders || []), ...draftItems];
          const ddis = HB.detectOrderDDI(candOrders).filter((x) => draftContents.has(x.orderA) || draftContents.has(x.orderB));
          for (const d of ddis) {
            pushAlert(`▲ 相互作用冲突：${d.title}（${d.action}）`);
          }
          // 肾功（eGFR）自动预警：覆盖精编药与 2,153 种国家目录药
          const egfrInfo = HB.getPatientLatestEgfr(pt);
          if (Number.isFinite(egfrInfo.value) && egfrInfo.value < 60) {
            const egfrTag = `eGFR ${egfrInfo.value}${egfrInfo.estimated ? ' 估算' : ''}`;
            const curatedPool = HB.drugCatalog?.drugs || [];
            const mergedPool = HB.getMergedDrugItems() || [];
            const findDrugForDraft = (dItem, idx) => {
              if (dItem.id === 'draft') {
                const picked = itemCtrl?.getValue();
                if (picked) {
                  if (picked.monographId && HB.drugMap.get(picked.monographId)) return HB.drugMap.get(picked.monographId);
                  if (HB.drugMap.get(picked.id)) return HB.drugMap.get(picked.id);
                  if (picked._officialCatalog) return picked;
                }
              }
              const rawName = String(dItem.itemName || dItem.content || '').trim();
              if (!rawName) return null;
              const normRaw = HB.normMedZh(rawName.split(/\s+/)[0]);
              for (const cd of curatedPool) {
                const names = HB.expandCuratedDrugNames(cd);
                if (names.some((nm) => {
                  const clean = nm.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
                  return clean.length >= 2 && (rawName.includes(clean) || (normRaw && HB.normMedZh(clean) === normRaw));
                })) {
                  return cd;
                }
              }
              const offHit = mergedPool.find((m) => m._officialCatalog && m.name && (rawName.startsWith(m.name) || (normRaw && m._norm === normRaw)));
              if (offHit) return offHit;
              return null;
            };
            const checkedIds = new Set();
            draftItems.forEach((dItem, idx) => {
              const hit = findDrugForDraft(dItem, idx);
              if (!hit) return;
              const dedupKey = hit.id || hit.name;
              if (checkedIds.has(dedupKey)) return;
              checkedIds.add(dedupKey);
              const res = HB.evaluateDrugRenalRisk(hit, egfrInfo.value);
              const dispName = hit.name || dItem.itemName || '';
              if (res.level === 'avoid') {
                pushAlert(`▲ 肾功高危（${egfrTag}）：${dispName} — ${res.detail}`);
              } else if (res.level === 'adjust') {
                pushAlert(`◆ 肾功调量（${egfrTag}）：${dispName} — ${res.detail}`);
              } else if (res.level === 'caution' && egfrInfo.value < 45) {
                pushAlert(`◆ 肾功关注（${egfrTag}）：${dispName} — ${res.detail}`);
              }
            });
          }
          warnBox.innerHTML = alerts.length
            ? `<div class="ddi-banner" style="margin-bottom:8px">${alerts.map((a) => `<div>${HB.escapeHtml(a)}</div>`).join('')}</div>`
            : '';
        };

        const syncPreview = () => {
          const txt = composeContent();
          previewBox.innerHTML = txt
            ? `<span style="color:var(--hb-muted);font-size:11.5px;display:block;margin-bottom:2px">${groupQueue.length ? `第 ${groupQueue.length + 1} 项预览` : '医嘱预览'}</span><strong>${HB.escapeHtml(txt)}</strong>`
            : `<span style="color:var(--hb-muted)">${groupQueue.length ? '可继续输入本组下一条，或直接点击下方保存成组医嘱' : '选择或输入药品、剂量与频次后自动生成标准医嘱'}</span>`;
          checkPatientSafety(txt);
        };

        if (addGroupBtn) {
          addGroupBtn.onclick = () => {
            const rec = buildSingleRecord();
            if (!rec.content) {
              HB.showToast('请先选择或输入当前医嘱内容');
              return;
            }
            groupQueue.push(rec);
            state.itemName = '';
            state.customText = '';
            doseInp.value = '';
            solventSel.value = '';
            renderGroupQueue();
            mountItemCombo();
            HB.haptic('light');
          };
        }

        const mountItemCombo = () => {
          const pool = state.category === 'drug' ? drugPool : state.category === 'lab_exam' ? labExamPool : nursingPool;
          itemLbl.textContent = state.category === 'drug' ? '药品名称' : state.category === 'lab_exam' ? '检验与检查项目' : '护理与监护项目';
          drugFields.hidden = state.category !== 'drug';
          nonDrugFields.hidden = state.category === 'drug';

          const initObj = state.itemName
            ? (pool.find((x) => x.name === state.itemName) || { name: state.itemName, custom: true })
            : (state.customText ? { name: state.customText, custom: true } : null);

          itemCtrl = HB.ui.mountComboBox(container.querySelector('#ocItemBox'), {
            placeholder: state.category === 'drug' ? '搜索药品中文、英文或缩写' : '选择或输入项目名称',
            items: pool,
            multi: false,
            selected: initObj,
            onChange: (sel) => {
              state.itemName = sel?.name || '';
              state.customText = '';
              if (sel && state.category === 'drug') {
                const reg = HB.parseDrugStartRegimen(sel);
                if (reg.dose) doseInp.value = reg.dose;
                if (reg.unit && Array.from(unitSel.options).some((o) => o.value === reg.unit)) unitSel.value = reg.unit;
                if (reg.route && Array.from(routeSel.options).some((o) => o.value === reg.route)) routeSel.value = reg.route;
                if (reg.freq && Array.from(freqDrugSel.options).some((o) => o.value === reg.freq)) freqDrugSel.value = reg.freq;
              }
              syncPreview();
            },
          });
          syncPreview();
        };
        if (!HB.nrdlDrugList) {
          HB.ensureFullDrugCatalog().then((full) => {
            drugPool = full;
            if (state.category === 'drug' && itemCtrl?.setItems) itemCtrl.setItems(full);
          });
        }

        container.querySelectorAll('[data-oc-cat]').forEach((b) => {
          b.onclick = () => {
            state.category = b.dataset.ocCat;
            state.itemName = '';
            state.customText = '';
            container.querySelectorAll('[data-oc-cat]').forEach((x) => x.classList.toggle('active', x === b));
            mountItemCombo();
          };
        });

        container.querySelectorAll('[data-oc-pre]').forEach((b) => {
          b.onclick = () => {
            const pr = presets[Number(b.dataset.ocPre)];
            if (!pr) return;
            state.category = pr.category || 'drug';
            state.kind = pr.kind || 'stat';
            state.itemName = pr.itemName || '';
            state.customText = '';
            kindSel.value = state.kind;
            doseInp.value = pr.dose || '';
            if (pr.unit) unitSel.value = pr.unit;
            if (pr.route) routeSel.value = pr.route;
            if (pr.freq) {
              freqDrugSel.value = pr.freq;
              freqNonDrugSel.value = pr.freq;
            }
            solventSel.value = pr.solvent || '';
            reasonInp.value = pr.reason || '';
            container.querySelectorAll('[data-oc-cat]').forEach((x) => x.classList.toggle('active', x.dataset.ocCat === state.category));
            mountItemCombo();
          };
        });

        [kindSel, timeInp, doseInp, unitSel, routeSel, freqDrugSel, freqNonDrugSel, solventSel, reasonInp].forEach((el) => {
          el.oninput = syncPreview;
          el.onchange = syncPreview;
        });

        mountItemCombo();

        return {
          getOrderRecord() {
            return buildSingleRecord();
          },
          getOrderRecords() {
            const list = groupQueue.map((g) => ({ ...g }));
            const cur = buildSingleRecord();
            if (cur.content) list.push(cur);
            if (!list.length) return [];
            if (list.length >= 2) {
              const gid = `grp-${Date.now()}`;
              const sharedLabel = reasonInp.value.trim() || list.find((x) => x.reason)?.reason || '成组医嘱';
              return list.map((x) => ({
                ...x,
                kind: kindSel.value || x.kind,
                startAt: HB.fromDateTimeLocal(timeInp.value) || x.startAt,
                groupId: gid,
                groupLabel: sharedLabel,
                reason: x.reason || sharedLabel,
              }));
            }
            return list;
          },
          getQueueCount() {
            return groupQueue.length;
          },
          fillFromOrder(o) {
            state.category = o.category || 'drug';
            state.kind = o.kind || 'stat';
            state.itemName = o.itemName || o.content || '';
            state.customText = '';
            kindSel.value = state.kind;
            doseInp.value = o.dose || '';
            if (o.unit) unitSel.value = o.unit;
            if (o.route) routeSel.value = o.route;
            if (o.freq) {
              freqDrugSel.value = o.freq;
              freqNonDrugSel.value = o.freq;
            }
            solventSel.value = o.solvent || '';
            reasonInp.value = o.reason || '';
            container.querySelectorAll('[data-oc-cat]').forEach((x) => x.classList.toggle('active', x.dataset.ocCat === state.category));
            mountItemCombo();
          },
          fillFromOrderGroup(ordersArr) {
            const arr = Array.isArray(ordersArr) ? ordersArr.filter(Boolean) : [];
            if (!arr.length) return;
            groupQueue = arr.slice(0, -1).map((o) => ({
              kind: o.kind || 'long',
              category: o.category || 'drug',
              startAt: o.startAt || HB.nowDateTime(),
              itemName: o.itemName || o.content || '',
              dose: o.dose || '',
              unit: o.unit || '',
              route: o.route || '',
              freq: o.freq || '',
              solvent: o.solvent || '',
              content: o.content || '',
              reason: o.reason || '',
            }));
            renderGroupQueue();
            const last = arr[arr.length - 1];
            state.category = last.category || 'drug';
            state.kind = last.kind || 'long';
            state.itemName = last.itemName || last.content || '';
            state.customText = '';
            kindSel.value = state.kind;
            doseInp.value = last.dose || '';
            if (last.unit) unitSel.value = last.unit;
            if (last.route) routeSel.value = last.route;
            if (last.freq) {
              freqDrugSel.value = last.freq;
              freqNonDrugSel.value = last.freq;
            }
            solventSel.value = last.solvent || '';
            reasonInp.value = last.groupLabel || last.reason || '';
            container.querySelectorAll('[data-oc-cat]').forEach((x) => x.classList.toggle('active', x.dataset.ocCat === state.category));
            mountItemCombo();
          },
        };
      },
    },

    /* ---------------- 导航 & 顶部栏 ---------------- */
    navigate(hash) {
      HB.haptic('light');
      if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = hash;
    },

    setTopNav({ title, showBack = false, topic = null }) {
      document.getElementById('navTitle').textContent = title;
      const navLeft = document.getElementById('navLeft');
      const navRight = document.getElementById('navRight');
      navLeft.innerHTML = showBack
        ? `<button class="icon-btn" id="btnBack" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg><span>返回</span></button>`
        : '';
      if (showBack) {
        document.getElementById('btnBack').onclick = () => {
          HB.haptic('light');
          if (history.length > 1) history.back(); else HB.navigate('#/emergency');
        };
      }
      const themeIcon = HB.isDarkEffective()
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
      const fontBtnHtml = `<button class="icon-btn" id="btnQuickFont" type="button" title="调节字号" style="font-size:14px;font-weight:600">Aa</button>`;
      if (topic) {
        const bm = (HB.state.bookmarks || []).some((b) => b.topicId === topic.id);
        navRight.innerHTML = `${fontBtnHtml}<button class="icon-btn ${bm ? 'is-active' : ''}" id="btnBookmark" type="button"><svg viewBox="0 0 24 24" fill="${bm ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg></button><button class="icon-btn" id="btnQuickTheme" type="button">${themeIcon}</button>`;
        document.getElementById('btnBookmark').onclick = () => {
          HB.haptic('medium');
          const list = HB.state.bookmarks || [];
          const idx = list.findIndex((b) => b.topicId === topic.id);
          if (idx >= 0) { list.splice(idx, 1); HB.showToast('已取消收藏'); }
          else { list.unshift({ topicId: topic.id, title: topic.title, kindLabel: topic.kindLabel, deptTitle: topic.deptTitle || '' }); HB.showToast('已加入收藏'); }
          HB.state.bookmarks = list; HB.saveState(); HB.setTopNav({ title, showBack, topic });
        };
      } else {
        navRight.innerHTML = `${fontBtnHtml}<button class="icon-btn" id="btnQuickTheme" type="button">${themeIcon}</button>`;
      }
      let pop = document.getElementById('hbFontPop');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 'hbFontPop';
        pop.className = 'font-pop';
        pop.hidden = true;
        pop.onclick = (e) => e.stopPropagation();
        document.body.appendChild(pop);
        document.addEventListener('click', (ev) => {
          const btn = document.getElementById('btnQuickFont');
          if (!pop.hidden && !pop.contains(ev.target) && ev.target !== btn && !btn?.contains(ev.target)) {
            pop.hidden = true;
          }
        });
      }
      const renderFontPop = () => {
        const cur = HB.state.fontSize || 'md';
        const defs = [
          { k: 'sm', l: '小', px: '82%' },
          { k: 'md', l: '标准', px: '92%' },
          { k: 'lg', l: '大', px: '104%' },
          { k: 'xl', l: '特大', px: '118%' },
        ];
        const curPx = defs.find((d) => d.k === cur)?.px || '92%';
        pop.innerHTML = `
          <div class="font-pop-head"><span>正文字号</span><span>${curPx}</span></div>
          <div class="font-pop-grid">
            ${defs.map((d) => `<button class="font-pop-btn ${cur === d.k ? 'active' : ''}" data-qfont="${d.k}" type="button">${d.l}</button>`).join('')}
          </div>
          <div class="font-pop-row">
            <span>缩写中文下标</span>
            <button class="font-pop-switch ${HB.state.abbrRuby ? 'is-on' : ''}" id="btnToggleAbbrRuby" type="button" aria-pressed="${HB.state.abbrRuby ? 'true' : 'false'}">${HB.state.abbrRuby ? '已开启' : '点击词查看'}</button>
          </div>
        `;
        pop.querySelectorAll('[data-qfont]').forEach((b) => {
          b.onclick = () => {
            HB.haptic('light');
            HB.state.fontSize = b.dataset.qfont;
            HB.saveState();
            HB.applyAppearance();
            renderFontPop();
            if (HB.route?.name === 'tools' && HB.views?.renderTools) HB.views.renderTools();
          };
        });
        const rubyBtn = pop.querySelector('#btnToggleAbbrRuby');
        if (rubyBtn) {
          rubyBtn.onclick = () => {
            HB.haptic('light');
            HB.state.abbrRuby = !HB.state.abbrRuby;
            HB.saveState();
            HB.applyAppearance();
            renderFontPop();
          };
        }
      };
      document.getElementById('btnQuickFont').onclick = (e) => {
        e.stopPropagation();
        if (pop.hidden) { renderFontPop(); pop.hidden = false; }
        else pop.hidden = true;
      };
      document.getElementById('btnQuickTheme').onclick = () => {
        HB.haptic('light');
        HB.state.theme = HB.isDarkEffective() ? 'light' : 'dark';
        HB.saveState(); HB.applyAppearance();
        if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
        else window.dispatchEvent(new HashChangeEvent('hashchange'));
      };
    },

    /* ---------------- 通用底部抽屉弹窗 ---------------- */
    modal: {
      open(title, bodyHtml, onReady) {
        const fontPop = document.getElementById('hbFontPop');
        if (fontPop) fontPop.hidden = true;
        const abbrPop = document.getElementById('hbAbbrPop');
        if (abbrPop) abbrPop.hidden = true;
        const root = document.getElementById('hbModal');
        document.getElementById('hbModalTitle').textContent = title;
        const body = document.getElementById('hbModalBody');
        body.innerHTML = bodyHtml;
        root.hidden = false;
        body.scrollTop = 0;
        if (onReady) onReady(body);
      },
      close() {
        document.getElementById('hbModal').hidden = true;
      },
      init() {
        document.getElementById('hbModalClose').onclick = () => this.close();
        document.getElementById('hbModalBackdrop').onclick = () => this.close();
      },
    },

    /* ---------------- 双指缩放灯箱 ---------------- */
    lightbox: {
      el: null, stage: null, media: null, captionEl: null, pctEl: null,
      naturalW: 0, naturalH: 0, fitScale: 1, minScale: 0.5, maxScale: 6, scale: 1, tx: 0, ty: 0,
      mode: 'none', startX: 0, startY: 0, startTx: 0, startTy: 0,
      pinchStartDist: 0, pinchStartScale: 1, pinchAnchorX: 0, pinchAnchorY: 0,
      lastTapTime: 0, lastTapX: 0, lastTapY: 0, activeBlobUrl: null,
      init() {
        this.el = document.getElementById('lightbox'); this.stage = document.getElementById('lbStage');
        this.media = document.getElementById('lbMedia'); this.captionEl = document.getElementById('lbCaption'); this.pctEl = document.getElementById('lbZoomPct');
        document.getElementById('lbClose').onclick = () => this.close();
        document.getElementById('lbZoomIn').onclick = () => this.zoomTo(this.scale * 1.35, window.innerWidth / 2, window.innerHeight / 2);
        document.getElementById('lbZoomOut').onclick = () => this.zoomTo(this.scale / 1.35, window.innerWidth / 2, window.innerHeight / 2);
        document.getElementById('lbFit').onclick = () => this.resetToFit();
        document.getElementById('lbReset').onclick = () => this.zoomTo(Math.max(this.fitScale * 1.8, 1), window.innerWidth / 2, window.innerHeight / 2);
        this.stage.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
        this.stage.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        this.stage.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });
        this.stage.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomTo(this.scale * (e.deltaY < 0 ? 1.14 : 1 / 1.14), e.clientX, e.clientY); }, { passive: false });
        this.stage.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mode = 'mousepan'; this.startX = e.clientX; this.startY = e.clientY; this.startTx = this.tx; this.startTy = this.ty; } });
        window.addEventListener('mousemove', (e) => { if (this.mode === 'mousepan') { this.tx = this.startTx + (e.clientX - this.startX); this.ty = this.startTy + (e.clientY - this.startY); this.applyTransform(); } });
        window.addEventListener('mouseup', () => { if (this.mode === 'mousepan') this.mode = 'none'; });
      },
      openImage(src, caption) {
        HB.haptic('light'); this.revokeBlob(); this.captionEl.textContent = caption || '高清医学图谱';
        this.media.onload = () => {
          this.naturalW = this.media.naturalWidth || 1200; this.naturalH = this.media.naturalHeight || 750;
          this.media.style.width = `${this.naturalW}px`; this.media.style.height = `${this.naturalH}px`; this.resetToFit();
        };
        this.media.src = src; this.el.hidden = false; document.body.classList.add('lb-open');
      },
      openSvg(svgEl, caption) {
        this.revokeBlob(); const clone = svgEl.cloneNode(true); const rect = svgEl.getBoundingClientRect();
        const vb = svgEl.viewBox && svgEl.viewBox.baseVal;
        const w = (vb && vb.width) || rect.width || 1000, h = (vb && vb.height) || rect.height || 700;
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h));
        clone.style.background = HB.isDarkEffective() ? '#17202c' : '#ffffff';
        this.activeBlobUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
        this.openImage(this.activeBlobUrl, caption);
      },
      revokeBlob() { if (this.activeBlobUrl) { URL.revokeObjectURL(this.activeBlobUrl); this.activeBlobUrl = null; } },
      close() { this.el.hidden = true; document.body.classList.remove('lb-open'); this.media.removeAttribute('src'); this.revokeBlob(); },
      resetToFit() {
        const vw = window.innerWidth, vh = window.innerHeight;
        this.fitScale = Math.min((vw - 16) / this.naturalW, (vh - 120) / this.naturalH, 1.5);
        this.minScale = this.fitScale * 0.85; this.maxScale = Math.max(this.fitScale * 6, 3.2); this.scale = this.fitScale;
        this.tx = (vw - this.naturalW * this.scale) / 2; this.ty = (vh - this.naturalH * this.scale) / 2; this.applyTransform();
      },
      applyTransform() {
        const vw = window.innerWidth, vh = window.innerHeight, w = this.naturalW * this.scale, h = this.naturalH * this.scale;
        this.tx = w <= vw ? (vw - w) / 2 : Math.min(48, Math.max(vw - w - 48, this.tx));
        this.ty = h <= vh ? (vh - h) / 2 : Math.min(48, Math.max(vh - h - 48, this.ty));
        this.media.style.transform = `translate3d(${this.tx}px, ${this.ty}px, 0) scale(${this.scale})`;
        this.pctEl.textContent = `${Math.round((this.scale / this.fitScale) * 100)}%`;
      },
      zoomTo(nextScale, cx, cy) {
        const clamped = Math.min(this.maxScale, Math.max(this.minScale, nextScale));
        const ix = (cx - this.tx) / this.scale, iy = (cy - this.ty) / this.scale;
        this.scale = clamped; this.tx = cx - ix * this.scale; this.ty = cy - iy * this.scale; this.applyTransform();
      },
      onTouchStart(e) {
        e.preventDefault();
        if (e.touches.length === 1) {
          const t = e.touches[0], now = Date.now();
          if (now - this.lastTapTime < 280 && Math.hypot(t.clientX - this.lastTapX, t.clientY - this.lastTapY) < 26) {
            this.scale > this.fitScale * 1.18 ? this.resetToFit() : this.zoomTo(this.fitScale * 2.6, t.clientX, t.clientY);
            this.lastTapTime = 0; return;
          }
          this.lastTapTime = now; this.lastTapX = t.clientX; this.lastTapY = t.clientY;
          this.mode = 'pan'; this.startX = t.clientX; this.startY = t.clientY; this.startTx = this.tx; this.startTy = this.ty;
        } else if (e.touches.length === 2) {
          const [a, b] = e.touches; this.mode = 'pinch';
          this.pinchStartDist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1; this.pinchStartScale = this.scale;
          const mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2;
          this.pinchAnchorX = (mx - this.tx) / this.scale; this.pinchAnchorY = (my - this.ty) / this.scale;
        }
      },
      onTouchMove(e) {
        e.preventDefault();
        if (this.mode === 'pan' && e.touches.length === 1) {
          const t = e.touches[0]; this.tx = this.startTx + (t.clientX - this.startX); this.ty = this.startTy + (t.clientY - this.startY); this.applyTransform();
        } else if (e.touches.length === 2) {
          const [a, b] = e.touches, dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
          const mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2;
          this.scale = Math.min(this.maxScale, Math.max(this.minScale, this.pinchStartScale * (dist / this.pinchStartDist)));
          this.tx = mx - this.pinchAnchorX * this.scale; this.ty = my - this.pinchAnchorY * this.scale; this.applyTransform();
        }
      },
      onTouchEnd(e) {
        if (e.touches.length === 1) {
          const t = e.touches[0]; this.mode = 'pan'; this.startX = t.clientX; this.startY = t.clientY; this.startTx = this.tx; this.startTy = this.ty;
        } else if (e.touches.length === 0) this.mode = 'none';
      },
    },

    /* ---------------- 医学缩写词典索引、正文轻注与半透明磨砂详情浮窗 ---------------- */
    glossaryMap: new Map(),
    glossaryRegex: null,
    buildGlossaryIndex() {
      const terms = HB.glossary?.terms || [];
      const map = new Map();
      const escReg = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      for (const t of terms) {
        if (!t?.abbr) continue;
        map.set(t.abbr, t);
        if (t.abbr.includes('/')) {
          const abbrParts = t.abbr.split('/').map((p) => p.trim()).filter((p) => p.length >= 2);
          const zhParts = String(t.zh || '').split('/').map((p) => p.trim()).filter(Boolean);
          abbrParts.forEach((part, idx) => {
            if (!map.has(part)) {
              map.set(part, {
                ...t,
                abbr: part,
                zh: zhParts.length === abbrParts.length ? zhParts[idx] : t.zh,
              });
            }
          });
        }
      }
      const keys = Array.from(map.keys())
        .filter((k) => k.length >= 2 && !/^\d+$/.test(k) && !k.includes('/'))
        .sort((a, b) => b.length - a.length);
      HB.glossaryMap = map;
      HB.glossaryRegex = keys.length
        ? new RegExp(`(?<![A-Za-z0-9_-])(${keys.map(escReg).join('|')})(?![A-Za-z0-9_-])`, 'g')
        : null;

      if (!HB._abbrListenersBound && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        HB._abbrListenersBound = true;
        document.addEventListener('click', (ev) => {
          const pop = document.getElementById('hbAbbrPop');
          const abbrEl = ev.target?.closest?.('.hb-abbr[data-abbr]');
          if (abbrEl) {
            ev.stopPropagation();
            HB.showAbbrPopover(abbrEl, abbrEl.dataset.abbr);
            return;
          }
          if (pop && !pop.hidden && !pop.contains(ev.target)) {
            HB.hideAbbrPopover();
          }
        });
        window.addEventListener('scroll', () => HB.hideAbbrPopover(), { passive: true });
      }
    },

    hideAbbrPopover() {
      const pop = document.getElementById('hbAbbrPop');
      if (pop) pop.hidden = true;
      document.querySelectorAll('.hb-abbr.is-active').forEach((x) => x.classList.remove('is-active'));
    },

    showAbbrPopover(anchorEl, key) {
      const term = HB.glossaryMap.get(key);
      if (!term || typeof document === 'undefined') return;
      HB.haptic('light');
      document.querySelectorAll('.hb-abbr.is-active').forEach((x) => x.classList.remove('is-active'));
      if (anchorEl) anchorEl.classList.add('is-active');

      let pop = document.getElementById('hbAbbrPop');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 'hbAbbrPop';
        pop.className = 'abbr-pop';
        pop.hidden = true;
        pop.onclick = (e) => e.stopPropagation();
        document.body.appendChild(pop);
      }
      pop.innerHTML = `
        <div class="abbr-pop-head">
          <div class="abbr-pop-zh">${HB.escapeHtml(term.zh)}</div>
          <span class="abbr-pop-pill">${HB.escapeHtml(term.abbr)}</span>
        </div>
        <div class="abbr-pop-en">${HB.escapeHtml(term.en)}</div>
        ${term.note ? `<div class="abbr-pop-note">${HB.escapeHtml(term.note)}</div>` : ''}
      `;
      pop.hidden = false;
      const rect = anchorEl.getBoundingClientRect();
      const pw = Math.min(296, window.innerWidth - 24);
      const ph = pop.offsetHeight || 96;
      const top = rect.top > ph + 20 ? (rect.top - ph - 8) : Math.min(window.innerHeight - ph - 12, rect.bottom + 8);
      const left = Math.max(12, Math.min(window.innerWidth - pw - 12, rect.left + rect.width / 2 - pw / 2));
      pop.style.top = `${Math.round(top)}px`;
      pop.style.left = `${Math.round(left)}px`;
    },

    annotateAbbrHtml(html) {
      const src = String(html || '');
      if (!HB.glossaryRegex || !src) return src;
      const skipTagStack = [];
      const skipTags = new Set(['script', 'style', 'svg', 'button', 'a', 'select', 'option', 'textarea']);
      const parts = src.split(/(<[^>]+>|&[A-Za-z0-9#]+;)/g);
      return parts.map((part) => {
        if (!part) return '';
        if (part.startsWith('<')) {
          const closeM = part.match(/^<\/([a-zA-Z0-9]+)/);
          if (closeM) {
            const tn = closeM[1].toLowerCase();
            if (skipTagStack[skipTagStack.length - 1] === tn) skipTagStack.pop();
          } else if (!part.endsWith('/>')) {
            const openM = part.match(/^<([a-zA-Z0-9]+)/);
            const tn = openM?.[1]?.toLowerCase() || '';
            if (skipTags.has(tn) || (tn === 'span' && /class="[^"]*\bhb-abbr\b/.test(part))) {
              skipTagStack.push(tn);
            }
          }
          return part;
        }
        if (part.startsWith('&') || skipTagStack.length > 0) return part;
        HB.glossaryRegex.lastIndex = 0;
        return part.replace(HB.glossaryRegex, (match) => {
          const term = HB.glossaryMap.get(match);
          if (!term) return match;
          const shortZh = String(term.zh || '').replace(/[（(][^）)]*[）)]/g, '').split('/')[0].trim().slice(0, 12);
          return `<span class="hb-abbr" data-abbr="${HB.escapeHtml(match)}" tabindex="0">${HB.escapeHtml(match)}<span class="hb-abbr-ruby" aria-hidden="true">${HB.escapeHtml(shortZh)}</span></span>`;
        });
      }).join('');
    },
  };

  window.HB = HB;
})();
