/* ==========================================================================
   PERMIT PROOF — STANDALONE WEB APP (ZERO SETUP)
   Works directly via file:// or GitHub Pages (https://)
   ========================================================================== */

(function () {
  'use strict';

  // ==========================================
  // 1. FIREBASE INIT (PTW Monitoring Backend)
  // ==========================================
  const firebaseConfig = {
    apiKey: 'AIzaSyA_cm8GqKPY_CcfSa4Jjte6Sj4Dg-YCGMU',
    authDomain: 'ptw-inspection.firebaseapp.com',
    projectId: 'ptw-inspection',
    storageBucket: 'ptw-inspection.firebasestorage.app',
    messagingSenderId: '1009543393367',
    appId: '1:1009543393367:web:4f1da4e1923b22c1c5b312',
    measurementId: 'G-7PWGGJFZV2'
  };

  let db = null;
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
  }

  // Default 18-item checklist matching PTW-Monitoring's default ("pass" / สอดคล้อง)
  const DEFAULT_CHECKLIST = {
    A1: 'pass', A2: 'pass', A3: 'pass',
    B1: 'pass', B2: 'pass',
    C1: 'pass', C2: 'pass', C3: 'pass',
    D1: 'pass', D2: 'pass', D3: 'pass', D4: 'pass',
    D5: 'pass', D6: 'pass', D7: 'pass', D8: 'pass',
    E1: 'pass', E2: 'pass'
  };

  // ==========================================
  // 2. CONSTANTS & MAPPINGS
  // ==========================================
  const STORAGE_KEY_SETTINGS = 'permit_proof_settings_v1';
  const STORAGE_KEY_HISTORY = 'permit_proof_submitted_v1';
  // Power Automate HTTP POST URL ของโฟลเดอร์ OneDrive "Permit_proof"
  const ONEDRIVE_WEBHOOK_URL = 'https://defaultf2fda5e72ea1450d9fc12af5f86300.95.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/00/workflows/555f2e7558534c0fa2cb9b390857c78f/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=HOtXfGVXakiJEIE2yvRlWrmTDdr-ATK1l34unAARqhM';

  const PERMIT_TYPES = [
    'Cold Work',
    'Hot Work Class I',
    'Hot Work Class II',
    'Confined Space',
    'Mobile Crane/Hiab, Unic Crane',
    'Excavation',
    'Electrical/Instrument',
    'Scaffolding',
    'Radio Isotopes'
  ];

  const WORK_AREAS = [
    'GSP#1',
    'GSP#2',
    'GSP#3',
    'ESP',
    'GSP#5',
    'GSP#6',
    'GPPP',
    'Tank Farm',
    'CWWTP',
    'Lab',
    'คลังสารเคมี'
  ];

  const ALL_AUDITOR_DEPTS = [
    'GSP#1 Process (ปผ.)',
    'GSP#1 Utility (ปผ.)',
    'GSP#2 (ปผ.)',
    'GSP#3 (ปผ.)',
    'ESP (ปอ.)',
    'GSP#5 (ปต.)',
    'GSP#6 (ปล.)',
    'Tank Farm & CWWTP (คธ.)',
    'GPPP (ปก.)',
    'บง.วบก.',
    'บค.วบก.',
    'บฟ.วบก.',
    'วก.วบก.',
    'ตร.วบก.',
    'ซญ.วบก.',
    'ปภ.ผยก.'
  ];

  const AREA_TO_DEPTS = {
    'GSP#1': ['GSP#1 Process (ปผ.)', 'GSP#1 Utility (ปผ.)'],
    'GSP#2': ['GSP#2 (ปผ.)'],
    'GSP#3': ['GSP#3 (ปผ.)'],
    'ESP': ['ESP (ปอ.)'],
    'GSP#5': ['GSP#5 (ปต.)'],
    'GSP#6': ['GSP#6 (ปล.)'],
    'GPPP': ['GPPP (ปก.)'],
    'Tank Farm': ['Tank Farm & CWWTP (คธ.)'],
    'CWWTP': ['Tank Farm & CWWTP (คธ.)'],
    'Lab': ALL_AUDITOR_DEPTS,
    'คลังสารเคมี': ALL_AUDITOR_DEPTS
  };

  function getDepartmentsForArea(area) {
    return AREA_TO_DEPTS[area] || ALL_AUDITOR_DEPTS;
  }

  function detectPermitType(rawText) {
    if (!rawText || typeof rawText !== 'string') {
      return { value: 'Cold Work', matched: false };
    }
    const normalized = rawText.replace(/\s+/g, ' ').trim();
    const exact = PERMIT_TYPES.find((t) => t.toLowerCase() === normalized.toLowerCase());
    if (exact) return { value: exact, matched: true };

    const lower = normalized.toLowerCase();

    if (
      /hot\s*work.*(?:class\s*)?(?:ii|2|li|ll)\b/i.test(lower) ||
      /(?:ร้อน|ความร้อน).*(?:ii|2|ประเภท\s*2|ชั้น\s*2)/i.test(normalized) ||
      /\bhw\s*[-]?\s*(?:ii|2)\b/i.test(lower)
    ) {
      return { value: 'Hot Work Class II', matched: true };
    }

    if (
      /hot\s*work.*(?:class\s*)?(?:i|1|l)\b/i.test(lower) ||
      /(?:ร้อน|ความร้อน).*(?:i|1|ประเภท\s*1|ชั้น\s*1)/i.test(normalized) ||
      /\bhw\s*[-]?\s*(?:i|1)\b/i.test(lower) ||
      /hot\s*work|งานร้อน|ประกายไฟ/i.test(normalized)
    ) {
      return { value: 'Hot Work Class I', matched: true };
    }

    if (/cold\s*work|\bcw\b|งานเย็น|ทำงานธรรมดา|งานทั่วไป/i.test(normalized)) {
      return { value: 'Cold Work', matched: true };
    }
    if (/confined\s*space|\bcs\b|อับอากาศ/i.test(normalized)) {
      return { value: 'Confined Space', matched: true };
    }
    if (/crane|hiab|unic|lifting|เครน|เฮี๊ยบ|ปั้นจั่น|ยกของ/i.test(normalized)) {
      return { value: 'Mobile Crane/Hiab, Unic Crane', matched: true };
    }
    if (/excavat|ขุดเจาะ|งานขุด/i.test(normalized)) {
      return { value: 'Excavation', matched: true };
    }
    if (/electr|instrument|ไฟฟ้า|ระบบควบคุม/i.test(normalized)) {
      return { value: 'Electrical/Instrument', matched: true };
    }
    if (/scaffold|นั่งร้าน/i.test(normalized)) {
      return { value: 'Scaffolding', matched: true };
    }
    if (/radio|isotope|radiograph|x-?ray|รังสี/i.test(normalized)) {
      return { value: 'Radio Isotopes', matched: true };
    }
    return { value: 'Cold Work', matched: false };
  }

  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // ==========================================
  // 3. DOM REFERENCES
  // ==========================================
  const elWorkArea = document.getElementById('work-area');
  const elAuditorDept = document.getElementById('auditor-dept');
  const elDeptHint = document.getElementById('dept-hint');
  const elAuditorName = document.getElementById('auditor-name');
  const elAuditDate = document.getElementById('audit-date');
  const elIsTA = document.getElementById('is-ta');
  const elSaveBadge = document.getElementById('save-badge');

  const btnPasteClipboard = document.getElementById('btn-paste-clipboard');
  const btnParseText = document.getElementById('btn-parse-text');
  const btnClearPaste = document.getElementById('btn-clear-paste');
  const elPasteArea = document.getElementById('paste-area');
  const elStatusBanner = document.getElementById('status-banner');

  const elBookmarkletLink = document.getElementById('bookmarklet-link');
  const elBookmarkletHint = document.getElementById('bookmarklet-mode-hint');

  const elManualPermitNo = document.getElementById('manual-permit-no');
  const elManualPermitType = document.getElementById('manual-permit-type');
  const btnAddManual = document.getElementById('btn-add-manual');

  const elPtwSyncBadge = document.getElementById('ptw-sync-badge');
  const elPermitCountBadge = document.getElementById('permit-count-badge');
  const elEmptyState = document.getElementById('empty-state');
  const elPermitSection = document.getElementById('permit-section');
  const elSelectAll = document.getElementById('select-all-permits');
  const elSelectedSummary = document.getElementById('selected-summary');
  const elPermitList = document.getElementById('permit-list');
  const elProgressWrap = document.getElementById('progress-wrap');
  const elProgressBar = document.getElementById('progress-bar');
  const elProgressText = document.getElementById('progress-text');
  const btnSubmitAll = document.getElementById('btn-submit-all');

  const elHistoryCount = document.getElementById('history-count');
  const btnClearHistory = document.getElementById('btn-clear-history');
  const elToastContainer = document.getElementById('toast-container');

  // Stats Card DOM refs
  const elStatsTotalBadge = document.getElementById('stats-total-badge');
  const elStatsViewToggle = document.getElementById('stats-view-toggle');
  const elStatsViewLabels = document.querySelectorAll('[data-view-label]');
  const elStatsModeBtns = document.querySelectorAll('.stats-mode-btn');
  const elStatsDatePicker = document.getElementById('stats-date-picker');
  const elStatsPeriodLabel = document.getElementById('stats-period-label');
  const elStatsActiveAreas = document.getElementById('stats-active-areas');
  const elStatsAreaGrid = document.getElementById('stats-area-grid');
  const elStatsChartWrap = document.getElementById('stats-chart-wrap');
  const elStatsDetailBox = document.getElementById('stats-detail-box');
  const elStatsDetailTitle = document.getElementById('stats-detail-title');
  const elStatsDetailList = document.getElementById('stats-detail-list');
  const btnCloseStatsDetail = document.getElementById('btn-close-stats-detail');

  // ==========================================
  // 4. STATE
  // ==========================================
  let permits = [];
  let submittedKeys = new Set();
  let ptwExistingMap = new Map(); // normalizedPermitNo -> { auditorName, auditorDept }
  let ptwAuditRecords = []; // all Firestore audit records for real-time area stats
  let statsMode = 'today'; // 'today' | 'date' | 'month' | 'all'
  let statsViewMode = 'cards'; // 'cards' | 'chart'
  try {
    if (localStorage.getItem('permit_proof_stats_view_v1') === 'chart') {
      statsViewMode = 'chart';
    }
  } catch {
    statsViewMode = 'cards';
  }
  let statsSelectedDate = '';
  let statsSelectedArea = null;
  let unsubscribePtwListener = null;
  let ptwSyncReady = false;
  let isBusy = false;
  let saveTimer = null;

  // ==========================================
  // 5. INIT & SETTINGS PERSISTENCE
  // ==========================================
  function init() {
    populateStaticSelects();
    const today = getTodayDateString();
    elAuditDate.value = today;
    statsSelectedDate = today;
    if (elStatsDatePicker) elStatsDatePicker.value = today;
    loadSettings();
    loadHistory();
    setupBookmarklet();
    bindEvents();
    renderApprovalStats();
    subscribeAllPtwAudits();
    checkUrlHashImport();
    window.addEventListener('hashchange', checkUrlHashImport);

    const topbarEl = document.querySelector('.topbar');
    if (topbarEl) {
      const syncTopbarShadow = () => {
        topbarEl.classList.toggle('is-scrolled', window.scrollY > 8);
      };
      syncTopbarShadow();
      window.addEventListener('scroll', syncTopbarShadow, { passive: true });
    }
  }

  function normalizePermitKey(rawNo) {
    return String(rawNo || '')
      .trim()
      .replace(/\s+/g, '')
      .toUpperCase();
  }

  function stripLeadingN(key) {
    return key.replace(/^N\//, '');
  }

  /**
   * Real-time listener on ALL PTW-Monitoring Firestore `audits`.
   * Matches PTW-Monitoring's own query and detects duplicates across any date/person.
   */
  function subscribeAllPtwAudits() {
    if (unsubscribePtwListener) {
      unsubscribePtwListener();
      unsubscribePtwListener = null;
    }

    ptwExistingMap = new Map();
    ptwSyncReady = false;

    if (!db) {
      if (elPtwSyncBadge) elPtwSyncBadge.textContent = 'เชื่อมต่อ PTW ไม่ได้';
      return;
    }

    if (elPtwSyncBadge) elPtwSyncBadge.textContent = 'กำลังเช็ค PTW...';

    unsubscribePtwListener = db
      .collection('audits')
      .orderBy('date', 'desc')
      .onSnapshot(
        (snapshot) => {
          const nextMap = new Map();
          const nextRecords = [];
          snapshot.forEach((doc) => {
            const data = doc.data() || {};
            const rawNo = typeof data.permitNo === 'string' ? data.permitNo.trim() : '';
            const rawArea = typeof data.workArea === 'string' ? data.workArea.trim() : '';
            const rawDate = typeof data.date === 'string' ? data.date.trim() : '';
            nextRecords.push({
              permitNo: rawNo || '(ไม่ระบุเลขที่)',
              workArea: rawArea || 'ไม่ระบุพื้นที่',
              date: rawDate,
              auditorName: data.auditorName || 'ไม่ระบุชื่อ',
              auditorDept: data.auditorDept || '',
              permitType: data.permitType || ''
            });
            if (!rawNo) return;
            const info = {
              permitNo: rawNo,
              auditorName: data.auditorName || 'ไม่ระบุชื่อ',
              auditorDept: data.auditorDept || '',
              date: rawDate
            };
            const fullKey = normalizePermitKey(rawNo);
            const shortKey = stripLeadingN(fullKey);
            if (!nextMap.has(fullKey)) nextMap.set(fullKey, info);
            if (!nextMap.has(shortKey)) nextMap.set(shortKey, info);
          });
          ptwExistingMap = nextMap;
          ptwAuditRecords = nextRecords;
          ptwSyncReady = true;
          if (elPtwSyncBadge) {
            elPtwSyncBadge.textContent = `เช็ค PTW แล้ว (${snapshot.size} ใบ)`;
          }
          refreshDuplicateStatuses();
          renderPermitList();
          renderApprovalStats();
        },
        (err) => {
          console.error('PTW live check failed:', err);
          ptwSyncReady = false;
          if (elPtwSyncBadge) elPtwSyncBadge.textContent = 'เช็ค PTW ไม่สำเร็จ';
          renderApprovalStats();
        }
      );
  }

  function getPtwExistingInfo(permitNo) {
    if (!permitNo) return null;
    const fullKey = normalizePermitKey(permitNo);
    const shortKey = stripLeadingN(fullKey);
    return ptwExistingMap.get(fullKey) || ptwExistingMap.get(shortKey) || null;
  }

  function populateStaticSelects() {
    elWorkArea.replaceChildren();
    WORK_AREAS.forEach((area) => {
      const opt = document.createElement('option');
      opt.value = area;
      opt.textContent = area;
      elWorkArea.appendChild(opt);
    });

    elManualPermitType.replaceChildren();
    PERMIT_TYPES.forEach((pt) => {
      const opt = document.createElement('option');
      opt.value = pt;
      opt.textContent = pt;
      elManualPermitType.appendChild(opt);
    });
  }

  function loadSettings() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}');
    } catch {
      saved = {};
    }

    const area = WORK_AREAS.includes(saved.workArea) ? saved.workArea : 'GSP#1';
    elWorkArea.value = area;
    const preferred = area === 'GSP#1' ? (saved.gsp1Dept || saved.auditorDept) : saved.auditorDept;
    syncDepartmentsForArea(area, preferred);

    if (typeof saved.auditorName === 'string') {
      elAuditorName.value = saved.auditorName;
    }
    elIsTA.checked = Boolean(saved.isTA);
  }

  function persistSettings() {
    let existing = {};
    try {
      existing = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}');
    } catch {
      existing = {};
    }

    const next = {
      ...existing,
      workArea: elWorkArea.value,
      auditorDept: elAuditorDept.value,
      auditorName: elAuditorName.value.trim(),
      isTA: elIsTA.checked
    };
    if (elWorkArea.value === 'GSP#1') {
      next.gsp1Dept = elAuditorDept.value;
    }

    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }

    elSaveBadge.textContent = 'บันทึกค่าแล้ว ✓';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      elSaveBadge.textContent = 'จำค่าอัตโนมัติ';
    }, 1500);
  }

  function syncDepartmentsForArea(area, preferredDept) {
    const allowed = getDepartmentsForArea(area);
    elAuditorDept.replaceChildren();

    allowed.forEach((dept) => {
      const opt = document.createElement('option');
      opt.value = dept;
      opt.textContent = dept;
      elAuditorDept.appendChild(opt);
    });

    if (preferredDept && allowed.includes(preferredDept)) {
      elAuditorDept.value = preferredDept;
    } else {
      elAuditorDept.value = allowed[0] || '';
    }

    if (area === 'GSP#1') {
      elDeptHint.textContent = 'GSP#1 เลือกได้ 2 หน่วยงาน: Process หรือ Utility';
    } else if (allowed.length === 1) {
      elDeptHint.textContent = 'เลือกหน่วยงานตรงตามพื้นที่ปฏิบัติงานอัตโนมัติ';
    } else {
      elDeptHint.textContent = 'เลือกหน่วยงานผู้ตรวจประเมินที่ต้องการ';
    }
  }

  function loadHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || '[]');
      if (Array.isArray(arr)) submittedKeys = new Set(arr);
    } catch {
      submittedKeys = new Set();
    }
    elHistoryCount.textContent = String(submittedKeys.size);
  }

  function makeSubmitKey(date, permitNo) {
    return `${date}__${permitNo.trim().toUpperCase()}`;
  }

  function isAlreadySubmitted(permitNo) {
    const date = elAuditDate.value || getTodayDateString();
    return submittedKeys.has(makeSubmitKey(date, permitNo));
  }

  function markSubmitted(permitNo) {
    const date = elAuditDate.value || getTodayDateString();
    submittedKeys.add(makeSubmitKey(date, permitNo));
    const arr = Array.from(submittedKeys).slice(-500);
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(arr));
    } catch {
      // ignore
    }
    elHistoryCount.textContent = String(submittedKeys.size);
  }

  function refreshDuplicateStatuses() {
    permits.forEach((item) => {
      if (item.status === 'done' || item.status === 'running') return;
      const ptwInfo = getPtwExistingInfo(item.permitNo);
      if (ptwInfo) {
        item.status = 'exists_ptw';
        item.ptwInfo = ptwInfo;
        item.selected = false;
      } else if (isAlreadySubmitted(item.permitNo)) {
        item.status = 'duplicate';
        item.ptwInfo = null;
        item.selected = false;
      } else if (item.status === 'exists_ptw' || item.status === 'duplicate') {
        item.status = 'pending';
        item.ptwInfo = null;
        item.selected = true;
      }
    });
  }

  // ==========================================
  // 6. EVENTS
  // ==========================================
  function bindEvents() {
    elWorkArea.addEventListener('change', () => {
      let saved = {};
      try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}');
      } catch {
        saved = {};
      }
      const area = elWorkArea.value;
      const preferred = area === 'GSP#1' ? saved.gsp1Dept : saved.auditorDept;
      syncDepartmentsForArea(area, preferred);
      persistSettings();
    });

    elAuditorDept.addEventListener('change', persistSettings);
    elAuditorName.addEventListener('input', persistSettings);
    elIsTA.addEventListener('change', persistSettings);

    elAuditDate.addEventListener('change', () => {
      refreshDuplicateStatuses();
      renderPermitList();
    });

    elPasteArea.addEventListener('paste', () => {
      setTimeout(() => parseAndLoadPermits(elPasteArea.value), 30);
    });

    btnPasteClipboard.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!text || !text.trim()) {
          setBanner('ไม่พบข้อความใน Clipboard — ลองก๊อปตารางจากหน้า Report ก่อนครับ', 'warning');
          return;
        }
        elPasteArea.value = text;
        parseAndLoadPermits(text);
      } catch {
        elPasteArea.focus();
        setBanner('กรุณากด Ctrl+V (หรือ Cmd+V) ในช่องข้อความด้านล่างเพื่อวางข้อมูล', 'info');
      }
    });

    btnParseText.addEventListener('click', () => {
      parseAndLoadPermits(elPasteArea.value);
    });

    btnClearPaste.addEventListener('click', () => {
      elPasteArea.value = '';
      permits = [];
      renderPermitList();
      setBanner('', 'info');
    });

    elSelectAll.addEventListener('change', () => {
      const checked = elSelectAll.checked;
      permits.forEach((item) => {
        if (item.status !== 'done' && item.status !== 'exists_ptw') {
          item.selected = checked;
        }
      });
      renderPermitList();
    });

    btnAddManual.addEventListener('click', handleAddManual);
    btnSubmitAll.addEventListener('click', handleSubmitAll);

    btnClearHistory.addEventListener('click', () => {
      submittedKeys.clear();
      try {
        localStorage.setItem(STORAGE_KEY_HISTORY, '[]');
      } catch {
        // ignore
      }
      elHistoryCount.textContent = '0';
      refreshDuplicateStatuses();
      renderPermitList();
      setBanner('ล้างประวัติใบอนุญาตที่ส่งแล้วเรียบร้อย', 'info');
    });

    // Stats filter events
    elStatsModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        statsMode = btn.dataset.statsMode || 'today';
        statsSelectedArea = null;
        if (statsMode === 'today') {
          const today = getTodayDateString();
          statsSelectedDate = today;
          if (elStatsDatePicker) elStatsDatePicker.value = today;
        }
        elStatsModeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderApprovalStats();
      });
    });

    if (elStatsDatePicker) {
      elStatsDatePicker.addEventListener('change', () => {
        const picked = elStatsDatePicker.value;
        if (!picked) return;
        statsSelectedDate = picked;
        const today = getTodayDateString();
        statsMode = picked === today ? 'today' : 'date';
        statsSelectedArea = null;
        elStatsModeBtns.forEach((b) => {
          b.classList.toggle('active', b.dataset.statsMode === statsMode);
        });
        renderApprovalStats();
      });
    }

    if (btnCloseStatsDetail) {
      btnCloseStatsDetail.addEventListener('click', () => {
        statsSelectedArea = null;
        renderApprovalStats();
      });
    }

    if (elStatsViewToggle) {
      elStatsViewToggle.checked = statsViewMode === 'chart';
      elStatsViewToggle.addEventListener('change', () => {
        statsViewMode = elStatsViewToggle.checked ? 'chart' : 'cards';
        try {
          localStorage.setItem('permit_proof_stats_view_v1', statsViewMode);
        } catch {
          // ignore
        }
        renderApprovalStats();
      });
    }

    // Bookmarklet Onboarding Card (Auto-collapse once installed/used)
    const STORAGE_KEY_BM_INSTALLED = 'permit_proof_bm_installed_v1';
    const bmSetupSection = document.getElementById('bm-setup-section');
    const bmExpandedView = document.getElementById('bm-expanded-view');
    const bmCollapsedView = document.getElementById('bm-collapsed-view');
    const btnBmMarkInstalled = document.getElementById('btn-bm-mark-installed');
    const btnBmReopen = document.getElementById('btn-bm-reopen');

    function setBookmarkletCollapsed(collapsed) {
      if (!bmSetupSection || !bmExpandedView || !bmCollapsedView) return;
      bmExpandedView.hidden = collapsed;
      bmCollapsedView.hidden = !collapsed;
      bmSetupSection.classList.toggle('is-collapsed', collapsed);
    }

    let bmAlreadyInstalled = false;
    try {
      bmAlreadyInstalled = localStorage.getItem(STORAGE_KEY_BM_INSTALLED) === '1';
    } catch {
      bmAlreadyInstalled = false;
    }
    setBookmarkletCollapsed(bmAlreadyInstalled);

    if (btnBmMarkInstalled) {
      btnBmMarkInstalled.addEventListener('click', () => {
        try {
          localStorage.setItem(STORAGE_KEY_BM_INSTALLED, '1');
        } catch {
          // ignore
        }
        setBookmarkletCollapsed(true);
      });
    }

    if (btnBmReopen) {
      btnBmReopen.addEventListener('click', () => {
        setBookmarkletCollapsed(false);
      });
    }

    // Section 2: Import Method Tabs (Clipboard / Manual)
    const importTabBtns = document.querySelectorAll('[data-import-tab]');
    const importTabPanels = document.querySelectorAll('[data-import-panel]');
    function setImportTab(tabKey) {
      importTabBtns.forEach((b) => {
        const isActive = b.dataset.importTab === tabKey;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      importTabPanels.forEach((p) => {
        p.hidden = p.dataset.importPanel !== tabKey;
      });
    }
    if (importTabBtns.length > 0) {
      let savedTab = 'clipboard';
      try {
        const s = localStorage.getItem('permit_proof_import_tab_v1');
        if (s === 'clipboard' || s === 'manual') savedTab = s;
      } catch {
        // ignore
      }
      setImportTab(savedTab);
      importTabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tabKey = btn.dataset.importTab;
          setImportTab(tabKey);
          try {
            localStorage.setItem('permit_proof_import_tab_v1', tabKey);
          } catch {
            // ignore
          }
        });
      });
    }
  }

  // ==========================================
  // 6.5 APPROVAL STATISTICS BY AREA
  // ==========================================
  const MONTHLY_TARGET_LIMIT = 40;

  const STATS_DEFAULT_AREAS = [
    'GSP#1 [Process]',
    'GSP#1 [UT]',
    'GSP#2',
    'GSP#3',
    'ESP',
    'GSP#5',
    'GSP#6',
    'GPPP',
    'Tank Farm',
    'CWWTP',
    'Lab',
    'คลังสารเคมี'
  ];

  function resolveStatsAreaBucket(rec) {
    const rawArea = String(rec.workArea || '').trim();
    const rawDept = String(rec.auditorDept || '').trim();
    const combined = `${rawArea} ${rawDept}`.toLowerCase();

    if (/^gsp\s*#?\s*1\b/i.test(rawArea)) {
      if (/\butility\b|\but\b/i.test(combined)) return 'GSP#1 [UT]';
      if (/\bprocess\b/i.test(combined)) return 'GSP#1 [Process]';
      return 'GSP#1 (อื่นๆ)';
    }
    return rawArea || 'ไม่ระบุพื้นที่';
  }

  function formatIsoDateShort(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return iso || '-';
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getFilteredStatsRecords() {
    const today = getTodayDateString();
    if (statsMode === 'today') {
      return {
        label: `สถิติวันนี้ (${formatIsoDateShort(today)})`,
        records: ptwAuditRecords.filter((r) => r.date === today)
      };
    }
    if (statsMode === 'date') {
      const target = statsSelectedDate || today;
      return {
        label: `สถิติวันที่ ${formatIsoDateShort(target)}`,
        records: ptwAuditRecords.filter((r) => r.date === target)
      };
    }
    if (statsMode === 'month') {
      const ym = today.slice(0, 7);
      const [y, m] = ym.split('-');
      return {
        label: `สถิติเดือน ${m}/${y}`,
        records: ptwAuditRecords.filter((r) => r.date && r.date.startsWith(ym))
      };
    }
    return {
      label: 'สถิติสะสมทั้งหมด',
      records: ptwAuditRecords.slice()
    };
  }

  function renderApprovalStats() {
    if (!elStatsAreaGrid) return;

    const { label, records } = getFilteredStatsRecords();
    const countsByArea = new Map();
    const recordsByArea = new Map();

    STATS_DEFAULT_AREAS.forEach((area) => {
      countsByArea.set(area, 0);
      recordsByArea.set(area, []);
    });

    records.forEach((rec) => {
      const area = resolveStatsAreaBucket(rec);
      if (!countsByArea.has(area)) {
        countsByArea.set(area, 0);
        recordsByArea.set(area, []);
      }
      countsByArea.set(area, countsByArea.get(area) + 1);
      recordsByArea.get(area).push(rec);
    });

    const totalCount = records.length;
    const activeAreasCount = Array.from(countsByArea.values()).filter((c) => c > 0).length;
    const rawMaxCount = Math.max(0, ...Array.from(countsByArea.values()));
    const isMonthMode = statsMode === 'month';
    const useMonthlyTarget = statsMode !== 'today';
    const threshold = useMonthlyTarget ? MONTHLY_TARGET_LIMIT : 1;

    const elLegendGreen = document.getElementById('stats-legend-green');
    const elLegendRed = document.getElementById('stats-legend-red');

    if (elStatsTotalBadge) {
      elStatsTotalBadge.textContent = `รวม ${totalCount.toLocaleString('th-TH')} ครั้ง`;
    }
    if (elStatsPeriodLabel) {
      const targetSuffix = isMonthMode
        ? ` • เป้าหมาย ${MONTHLY_TARGET_LIMIT} ครั้ง/เดือน`
        : (useMonthlyTarget ? ` • เกณฑ์สี ${MONTHLY_TARGET_LIMIT} ครั้ง` : '');
      elStatsPeriodLabel.textContent = ptwSyncReady
        ? `${label}${targetSuffix}`
        : `${label}${targetSuffix} (กำลังซิงก์ข้อมูล...)`;
    }
    if (elLegendGreen && elLegendRed) {
      if (useMonthlyTarget) {
        elLegendGreen.textContent = `ถึงเป้า (≥ ${MONTHLY_TARGET_LIMIT})`;
        elLegendRed.textContent = `ต่ำกว่าเป้า (< ${MONTHLY_TARGET_LIMIT})`;
      } else {
        elLegendGreen.textContent = 'มีการส่ง (> 0)';
        elLegendRed.textContent = 'ยังไม่ส่ง (0)';
      }
    }
    if (elStatsActiveAreas) {
      if (useMonthlyTarget) {
        const metCount = Array.from(countsByArea.values()).filter((c) => c >= MONTHLY_TARGET_LIMIT).length;
        elStatsActiveAreas.textContent = `ถึงเป้า ${metCount}/${countsByArea.size} พื้นที่`;
      } else {
        elStatsActiveAreas.textContent = activeAreasCount > 0
          ? `ส่งแล้ว ${activeAreasCount}/${countsByArea.size} พื้นที่`
          : 'ยังไม่มีการส่งในช่วงนี้';
      }
    }

    function getBentoSizeTier(count, maxVal) {
      if (count <= 0) return 'tier-xs';
      const ratio = maxVal > 0 ? count / maxVal : 0;
      if (ratio >= 0.85) return 'tier-xl';
      if (ratio >= 0.65) return 'tier-l';
      if (ratio >= 0.42) return 'tier-m';
      return 'tier-s';
    }

    elStatsViewLabels.forEach((lbl) => {
      lbl.classList.toggle('active', lbl.dataset.viewLabel === statsViewMode);
    });
    if (elStatsViewToggle) {
      elStatsViewToggle.checked = statsViewMode === 'chart';
    }

    const showChart = statsViewMode === 'chart' && Boolean(elStatsChartWrap);
    elStatsAreaGrid.hidden = showChart;
    elStatsAreaGrid.style.display = showChart ? 'none' : '';
    if (elStatsChartWrap) {
      elStatsChartWrap.hidden = !showChart;
      elStatsChartWrap.style.display = showChart ? '' : 'none';
    }

    if (showChart) {
      renderStatsBarChart(countsByArea, isMonthMode, rawMaxCount);
    } else {
      elStatsAreaGrid.replaceChildren();
      countsByArea.forEach((count, area) => {
        const tile = document.createElement('button');
        tile.type = 'button';
        const isPass = count >= threshold;
        const isLeader = rawMaxCount > 0 && count === rawMaxCount;
        const tier = getBentoSizeTier(count, rawMaxCount);

        tile.className = 'stats-area-tile ' + tier +
          (count > 0 ? ' has-data' : '') +
          (isPass ? ' meets-target' : ' below-target') +
          (isLeader ? ' is-leader' : '') +
          (statsSelectedArea === area ? ' selected' : '');

        const nameEl = document.createElement('div');
        nameEl.className = 'stats-area-name';
        if (isLeader) {
          const crownEl = document.createElement('span');
          crownEl.className = 'stats-area-crown';
          crownEl.textContent = '👑';
          crownEl.setAttribute('aria-label', 'อันดับ 1');
          nameEl.appendChild(crownEl);
        }
        const labelSpan = document.createElement('span');
        labelSpan.textContent = area;
        nameEl.appendChild(labelSpan);

        const countEl = document.createElement('div');
        countEl.className = 'stats-area-count';
        countEl.textContent = count.toLocaleString('th-TH');

        tile.append(nameEl, countEl);

        const pctText = useMonthlyTarget
          ? ` (${Math.round((count / MONTHLY_TARGET_LIMIT) * 100)}% ของเป้า)`
          : '';
        const leaderText = isLeader ? ' • อันดับ 1' : '';
        tile.title = count > 0
          ? `${area}: ${count} ครั้ง${pctText}${leaderText} — คลิกดูรายละเอียด`
          : `${area}: 0 ครั้ง${pctText}`;

        if (count > 0) {
          tile.addEventListener('click', () => {
            statsSelectedArea = statsSelectedArea === area ? null : area;
            renderApprovalStats();
          });
        }

        elStatsAreaGrid.appendChild(tile);
      });
    }

    // Render drill-down detail list if an area is selected
    if (elStatsDetailBox && elStatsDetailTitle && elStatsDetailList) {
      const areaRecords = statsSelectedArea ? (recordsByArea.get(statsSelectedArea) || []) : [];
      if (statsSelectedArea && areaRecords.length > 0) {
        elStatsDetailBox.hidden = false;
        elStatsDetailTitle.textContent = `${statsSelectedArea} — ${areaRecords.length.toLocaleString('th-TH')} ครั้ง (${label})`;
        elStatsDetailList.replaceChildren();
        areaRecords.forEach((rec) => {
          const li = document.createElement('li');
          li.className = 'stats-detail-item';

          const left = document.createElement('span');
          left.className = 'stats-detail-permit';
          left.textContent = rec.permitNo;

          const right = document.createElement('span');
          right.className = 'stats-detail-meta';
          const metaParts = [rec.permitType, rec.auditorName, formatIsoDateShort(rec.date)].filter(Boolean);
          right.textContent = metaParts.join(' • ');

          li.append(left, right);
          elStatsDetailList.appendChild(li);
        });
      } else {
        elStatsDetailBox.hidden = true;
      }
    }
  }

  function renderStatsBarChart(countsByArea, isMonthMode, maxCount) {
    if (!elStatsChartWrap) return;

    const rawTop = isMonthMode ? Math.max(MONTHLY_TARGET_LIMIT, maxCount) : Math.max(1, maxCount);
    const step = rawTop <= 10 ? 2 : rawTop <= 25 ? 5 : rawTop <= 100 ? 10 : rawTop <= 250 ? 25 : Math.ceil(rawTop / 5 / 10) * 10;
    const yMax = Math.ceil((rawTop + (isMonthMode ? step : 0)) / step) * step;

    const scroll = document.createElement('div');
    scroll.className = 'stats-chart-scroll';

    const inner = document.createElement('div');
    inner.className = 'stats-chart-inner';

    const plot = document.createElement('div');
    plot.className = 'stats-chart-plot';

    // Horizontal gridlines & Y ticks
    for (let v = 0; v <= yMax; v += step) {
      const pctFromBottom = (v / yMax) * 100;
      const line = document.createElement('div');
      line.className = 'stats-chart-gridline';
      line.style.bottom = `${pctFromBottom}%`;
      const tick = document.createElement('span');
      tick.className = 'stats-chart-ytick';
      tick.textContent = v.toLocaleString('th-TH');
      line.appendChild(tick);
      plot.appendChild(line);
    }

    // Dashed red target line at 40 (monthly mode ONLY)
    if (isMonthMode) {
      const tLine = document.createElement('div');
      tLine.className = 'stats-chart-target-line';
      tLine.style.bottom = `${(MONTHLY_TARGET_LIMIT / yMax) * 100}%`;
      plot.appendChild(tLine);
    }

    const xRow = document.createElement('div');
    xRow.className = 'stats-chart-xlabels';

    countsByArea.forEach((count, area) => {
      const col = document.createElement('div');
      col.className = 'stats-chart-col';

      const heightPct = count > 0 ? Math.max(2, (count / yMax) * 100) : 0;
      const bar = document.createElement('button');
      bar.type = 'button';
      const toneClass = isMonthMode
        ? (count < MONTHLY_TARGET_LIMIT ? ' bar-below' : ' bar-met')
        : ' bar-normal';
      bar.className = 'stats-chart-bar' +
        toneClass +
        (count > 0 ? ' has-data' : '') +
        (statsSelectedArea === area ? ' selected' : '');
      bar.style.height = `${heightPct}%`;

      if (count > 0) {
        const val = document.createElement('span');
        val.className = 'stats-chart-val';
        val.textContent = count.toLocaleString('th-TH');
        bar.appendChild(val);
        bar.addEventListener('click', () => {
          statsSelectedArea = statsSelectedArea === area ? null : area;
          renderApprovalStats();
        });
      }

      const tt = document.createElement('div');
      tt.className = 'stats-chart-tooltip';
      const ttTitle = document.createElement('div');
      ttTitle.className = 'stats-chart-tt-title';
      ttTitle.textContent = area;
      const ttRow = document.createElement('div');
      ttRow.className = 'stats-chart-tt-row';
      const ttDot = document.createElement('span');
      ttDot.className = 'stats-chart-tt-dot';
      ttDot.style.background = isMonthMode
        ? (count < MONTHLY_TARGET_LIMIT ? '#e11d48' : '#7c3aed')
        : '#4f46e5';
      const ttText = document.createElement('span');
      if (isMonthMode) {
        const pctTarget = Math.round((count / MONTHLY_TARGET_LIMIT) * 100);
        ttText.textContent = `จำนวนตรวจจริง: ${count.toLocaleString('th-TH')} ครั้ง (${pctTarget}%)`;
      } else {
        ttText.textContent = `จำนวนตรวจจริง: ${count.toLocaleString('th-TH')} ครั้ง`;
      }
      ttRow.append(ttDot, ttText);
      tt.append(ttTitle, ttRow);

      col.append(tt, bar);
      plot.appendChild(col);

      const xLabel = document.createElement('div');
      xLabel.className = 'stats-chart-xlabel';
      xLabel.textContent = area;
      xRow.appendChild(xLabel);
    });

    inner.append(plot, xRow);
    scroll.appendChild(inner);

    const legend = document.createElement('div');
    legend.className = 'stats-chart-legend';
    const makeLegend = (cls, text) => {
      const item = document.createElement('span');
      item.className = 'stats-legend-item';
      const sw = document.createElement('span');
      sw.className = `stats-legend-swatch ${cls}`;
      const lbl = document.createElement('span');
      lbl.textContent = text;
      item.append(sw, lbl);
      return item;
    };
    if (isMonthMode) {
      legend.append(
        makeLegend('met', `ถึงเป้า (≥ ${MONTHLY_TARGET_LIMIT} ครั้ง)`),
        makeLegend('below', `ต่ำกว่าเป้า (< ${MONTHLY_TARGET_LIMIT} ครั้ง)`),
        makeLegend('target', `เป้าหมาย (${MONTHLY_TARGET_LIMIT} ครั้ง/เดือน)`)
      );
    } else {
      legend.append(makeLegend('normal', 'จำนวนตรวจจริง (ครั้ง)'));
    }

    elStatsChartWrap.replaceChildren(scroll, legend);
  }

  function setBanner(message, type) {
    if (!message) {
      elStatusBanner.hidden = true;
      return;
    }
    elStatusBanner.textContent = message;
    elStatusBanner.className = `status-banner ${type || 'info'}`;
    elStatusBanner.hidden = false;
  }

  function showToast(message, type = 'success', durationMs = 4500) {
    if (!elToastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elToastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, durationMs);
  }

  // ==========================================
  // 7. SMART PARSER FOR PASTED REPORT TABLE
  // ==========================================
  function parseAndLoadPermits(rawText) {
    const text = (rawText || '').trim();
    if (!text) {
      setBanner('กรุณาวางข้อมูลจากหน้า Report ก่อนครับ', 'warning');
      return;
    }

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const permitNoHeaderRe = /เลขที่ใบอนุญาต|เลขที่\s*permit|permit\s*no|เลขที่/i;
    const permitTypeHeaderRe = /ประเภทใบอนุญาต|ประเภท\s*permit|permit\s*type|ประเภท/i;
    const statusHeaderRe = /สถานะ|status/i;
    const isCloseStatusRe = /^close[d]?$/i;
    const knownStatusCellRe =
      /^(close[d]?|open|active|approve[d]?|pending|cancel(?:led|ed)?|reject(?:ed)?|draft|in\s*progress|wait(?:ing)?|extend(?:ed)?|suspend(?:ed)?|hold|expire[d]?|ปิด|ปิดงาน|เปิด|กำลังดำเนินการ|รออนุมัติ|ยกเลิก)$/i;
    const permitNoPattern = /(?:[A-Z0-9]+\/)+[A-Z0-9ก-๛.\s-]+\/\d+\/\d+/i;
    const typeKeywordRe =
      /(cold\s*work|hot\s*work(?:\s*class\s*(?:ii|i|2|1|li|l))?|confined\s*space|mobile\s*crane|crane|hiab|excavat\w*|electr\w*|instrument|scaffold\w*|radio\s*isotopes?|งานร้อน[^\t]*|งานเย็น|ทำงานธรรมดา|อับอากาศ|เครน|เฮี๊ยบ|ขุดเจาะ|ไฟฟ้า|นั่งร้าน|รังสี)/i;

    let permitNoCol = -1;
    let permitTypeCol = -1;
    let statusCol = -1;
    const extracted = [];
    const seen = new Set();
    let skippedNotClose = 0;
    let skippedIncomplete = 0;

    // Detect header row if tab-separated
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      if (!lines[i].includes('\t')) continue;
      const cols = lines[i].split('\t').map((c) => c.trim());
      const pIdx = cols.findIndex((c) => permitNoHeaderRe.test(c));
      const tIdx = cols.findIndex((c) => permitTypeHeaderRe.test(c));
      const sIdx = cols.findIndex((c) => statusHeaderRe.test(c));
      if (pIdx !== -1 || sIdx !== -1) {
        permitNoCol = pIdx;
        permitTypeCol = tIdx;
        statusCol = sIdx;
        break;
      }
    }

    for (const line of lines) {
      const cols = line.includes('\t')
        ? line.split('\t').map((c) => c.trim())
        : [line];

      // Skip header lines
      if (cols.some((c) => permitNoHeaderRe.test(c)) && !cols.some((c) => permitNoPattern.test(c))) {
        continue;
      }

      let permitNo = '';
      let rawType = '';

      if (permitNoCol !== -1 && cols[permitNoCol] && permitNoPattern.test(cols[permitNoCol])) {
        permitNo = cols[permitNoCol].match(permitNoPattern)[0].trim();
      } else {
        const foundCol = cols.find((c) => permitNoPattern.test(c));
        if (foundCol) {
          permitNo = foundCol.match(permitNoPattern)[0].trim();
        }
      }

      if (!permitNo) continue;

      // Filter strictly for status === Close (block incomplete rows with only permit number)
      if (statusCol !== -1) {
        const statusVal = (cols[statusCol] || '').trim();
        if (!statusVal) {
          skippedIncomplete++;
          continue;
        }
        if (!isCloseStatusRe.test(statusVal)) {
          skippedNotClose++;
          continue;
        }
      } else {
        const hasCloseCell = cols.some((c) => isCloseStatusRe.test(c));
        const hasKnownOtherStatus = cols.some((c) => knownStatusCellRe.test(c) && !isCloseStatusRe.test(c));
        if (!hasCloseCell) {
          if (hasKnownOtherStatus) {
            skippedNotClose++;
          } else {
            skippedIncomplete++;
          }
          continue;
        }
      }

      if (permitTypeCol !== -1 && cols[permitTypeCol]) {
        rawType = cols[permitTypeCol];
      } else {
        const typeCol = cols.find((c) => c !== permitNo && typeKeywordRe.test(c));
        if (typeCol) {
          rawType = typeCol;
        } else {
          const m = line.match(typeKeywordRe);
          rawType = m ? m[0].trim() : '';
        }
      }

      const key = permitNo.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        extracted.push({ permitNo, rawType });
      }
    }

    if (extracted.length === 0) {
      permits = [];
      renderPermitList();
      if (skippedIncomplete > 0) {
        const msg = `ข้อมูลไม่ครบ! พบเลขที่ใบอนุญาต ${skippedIncomplete} รายการ แต่ไม่พบสถานะ Close — กรุณาลากคลุม "ทั้งบรรทัด" ตั้งแต่ลำดับจนถึงช่อง Close แล้วคัดลอกมาวางใหม่ครับ`;
        setBanner(msg, 'error');
        showToast('ข้อมูลไม่ครบ — กรุณาคัดลอกทั้งบรรทัดจนถึงช่อง Close', 'error', 5500);
      } else if (skippedNotClose > 0) {
        setBanner(
          `ไม่พบสถานะ Close (ข้ามสถานะอื่นไปทั้งหมด ${skippedNotClose} รายการ)`,
          'warning'
        );
      } else {
        setBanner(
          'ไม่พบเลขที่ใบอนุญาตทำงานในข้อความที่วาง (ตัวอย่างรูปแบบ: N/SAP/ตร.วบก./06088/69)',
          'warning'
        );
      }
      return;
    }

    loadExtractedPermits(extracted, skippedNotClose);
  }

  function loadExtractedPermits(extracted, skippedNotClose = 0) {
    permits = extracted.map((raw, idx) => {
      const detected = detectPermitType(raw.rawType);
      const ptwInfo = getPtwExistingInfo(raw.permitNo);
      const alreadyLocal = isAlreadySubmitted(raw.permitNo);
      const status = ptwInfo ? 'exists_ptw' : (alreadyLocal ? 'duplicate' : 'pending');
      return {
        id: `p_${Date.now()}_${idx}`,
        permitNo: raw.permitNo,
        rawType: raw.rawType || '',
        permitType: detected.value,
        selected: status === 'pending',
        status,
        ptwInfo: ptwInfo || null,
        errorMsg: ''
      };
    });

    renderPermitList();

    const ptwDupCount = permits.filter((p) => p.status === 'exists_ptw').length;
    const localDupCount = permits.filter((p) => p.status === 'duplicate').length;
    const readyCount = permits.filter((p) => p.status === 'pending').length;
    const skipNote = skippedNotClose > 0 ? ` | ข้ามสถานะอื่น ${skippedNotClose} รายการ` : '';

    if (ptwDupCount > 0 || localDupCount > 0) {
      const skipTotal = ptwDupCount + localDupCount;
      setBanner(
        `พบสถานะ Close ${permits.length} รายการ (พร้อมส่ง ${readyCount} / มีใน PTW แล้ว ${skipTotal}${skipNote})`,
        readyCount > 0 ? 'success' : 'warning'
      );
    } else {
      setBanner(
        `พบสถานะ Close ${permits.length} รายการ พร้อมกดบันทึกได้เลย${skipNote}`,
        'success'
      );
    }
  }

  // ==========================================
  // 8. BOOKMARKLET GENERATOR & URL HASH IMPORT
  // ==========================================
  function setupBookmarklet() {
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    const baseUrl = window.location.href.split('#')[0];

    // Compact self-contained bookmarklet script (filters strictly for status = Close)
    const scriptBody = isHttp
      ? `(function(){
          function findPlant(doc){
            var sels=[].slice.call(doc.querySelectorAll('select'));
            var ps=sels.find(function(s){
              return [].slice.call(s.options||[]).some(function(o){
                return /select\\s*plant|utilities\\s*gsp\\s*1|\\bgsp\\s*#?\\s*[12356]\\b|tank\\s*farm/i.test((o.text||o.textContent||'').trim());
              });
            });
            if(ps&&ps.selectedIndex>=0){
              var txt=(ps.options[ps.selectedIndex].text||ps.options[ps.selectedIndex].textContent||'').trim();
              if(txt&&!/^select\\s*plant$/i.test(txt)) return txt;
            }
            var s2=[].slice.call(doc.querySelectorAll('.select2-selection__rendered,[id*="plant" i],[name*="plant" i]')).find(function(el){
              return /utilities\\s*gsp\\s*1|\\bgsp\\s*#?\\s*[12356]\\b|\\besp\\b|\\bgppp\\b|tank\\s*farm|cwwtp/i.test((el.value||el.textContent||'').trim());
            });
            if(s2) return (s2.value||s2.textContent||'').trim();
            return '';
          }
          var plant=findPlant(document);
          if(!plant){
            [].slice.call(document.querySelectorAll('iframe')).forEach(function(f){
              try{if(!plant&&f.contentDocument)plant=findPlant(f.contentDocument);}catch(e){}
            });
          }
          function findDate(doc){
            var dRe=/\\b(\\d{1,2})[\\/-](\\d{1,2})[\\/-](\\d{4})\\b/;
            var isoRe=/\\b(\\d{4})-(\\d{2})-(\\d{2})\\b/;
            var els=[].slice.call(doc.querySelectorAll('input[id*="date" i],input[name*="date" i],input[type="date"],input.datepicker,input'));
            for(var i=0;i<els.length;i++){
              var v=(els[i].value||'').trim();
              if(!v)continue;
              if(isoRe.test(v)) return v.match(isoRe)[0];
              if(dRe.test(v)){
                var m=v.match(dRe);
                var y=+m[3]; if(y>2400) y-=543;
                return y+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);
              }
            }
            var bodyTxt=(doc.body&&doc.body.innerText)||'';
            var dm=bodyTxt.match(/Daily\\s*Meeting\\s*Date[^\\d]*(\\d{1,2}[\\/-]\\d{1,2}[\\/-]\\d{4})/i);
            if(dm){
              var pm=dm[1].match(dRe);
              var py=+pm[3]; if(py>2400) py-=543;
              return py+'-'+('0'+pm[2]).slice(-2)+'-'+('0'+pm[1]).slice(-2);
            }
            return '';
          }
          var mDate=findDate(document);
          if(!mDate){
            [].slice.call(document.querySelectorAll('iframe')).forEach(function(f){
              try{if(!mDate&&f.contentDocument)mDate=findDate(f.contentDocument);}catch(e){}
            });
          }
          function findUser(doc){
            function firstOnly(s){
              return (s||'').replace(/^USER\\s*[:\\-]?\\s*/i,'').replace(/\\s*\\(\\s*\\d{4,8}\\s*\\)\\s*$/,'').replace(/\\s+/g,' ').trim().split(' ')[0]||'';
            }
            var raw=(doc.body&&doc.body.textContent)||'';
            var m=raw.match(/\\bUSER\\s*[:\\-]?\\s*([\\u0E00-\\u0E7FA-Za-z. ]{2,60}?)\\s*\\(\\s*\\d{4,8}\\s*\\)/i);
            if(m&&m[1]) return firstOnly(m[1]);
            var m2=raw.match(/\\bUSER\\s+([\\u0E00-\\u0E7FA-Za-z. ]{2,60}?)\\s+(?=DEPT\\b|ROLE\\b)/i);
            if(m2&&m2[1]) return firstOnly(m2[1]);
            var uEl=[].slice.call(doc.querySelectorAll('[id*="user" i],[class*="user" i],[id*="profile" i],[class*="profile" i]')).find(function(el){
              return /\\(\\s*\\d{4,8}\\s*\\)/.test((el.textContent||'').trim());
            });
            if(uEl){
              var ut=(uEl.textContent||'').replace(/\\s+/g,' ').trim();
              var mu=ut.match(/(?:USER\\s*[:\\-]?\\s*)?([\\u0E00-\\u0E7FA-Za-z. ]{2,60}?)\\s*\\(\\s*\\d{4,8}\\s*\\)/i);
              if(mu&&mu[1]) return firstOnly(mu[1]);
            }
            return '';
          }
          var uName=findUser(document);
          if(!uName){
            [].slice.call(document.querySelectorAll('iframe')).forEach(function(f){
              try{if(!uName&&f.contentDocument)uName=findUser(f.contentDocument);}catch(e){}
            });
          }
          var tabs=[].slice.call(document.querySelectorAll('a,button,li,[role="tab"],.nav-link'));
          var wp=tabs.find(function(e){return e.id!=='bookmarklet-link' && /work\\s*permit/i.test(e.textContent||'');});
          if(wp && !wp.classList.contains('active')) wp.click();
          setTimeout(function(){
            var re=/[A-Z0-9]+\\/[A-Z0-9\\u0E00-\\u0E7F.\\s-]+\\/\\d+\\/\\d+/i;
            var tRe=/(cold\\s*work|hot\\s*work[^\\t]*|confined\\s*space|crane|hiab|excavat\\w*|electr\\w*|scaffold\\w*|radio|งานร้อน|งานเย็น|อับอากาศ|เครน|ขุดเจาะ|ไฟฟ้า|นั่งร้าน|รังสี)/i;
            var sHead=/สถานะ|status/i, closeRe=/^close[d]?$/i;
            var out=[],seen={};
            document.querySelectorAll('table').forEach(function(tbl){
              var hr=tbl.querySelector('thead tr')||tbl.querySelector('tr');
              var sIdx=-1;
              if(hr){[].slice.call(hr.querySelectorAll('th,td')).forEach(function(c,i){if(sIdx===-1&&sHead.test(c.textContent||''))sIdx=i;});}
              tbl.querySelectorAll('tbody tr, tr').forEach(function(tr){
                var tds=[].slice.call(tr.querySelectorAll('td')).map(function(d){return d.textContent.replace(/\\s+/g,' ').trim();});
                if(!tds.length)return;
                var pCell=tds.find(function(t){return re.test(t);});
                if(!pCell)return;
                var isClose=sIdx!==-1?closeRe.test(tds[sIdx]||''):tds.some(function(t){return closeRe.test(t);});
                if(!isClose)return;
                var no=pCell.match(re)[0].trim();
                if(seen[no])return; seen[no]=1;
                var ty=tds.find(function(t){return t!==pCell && tRe.test(t);})||'';
                out.push({permitNo:no,rawType:ty});
              });
            });
            if(!out.length){alert('ไม่พบรายการ Work Permit สถานะ Close ในหน้านี้');return;}
            var url=${JSON.stringify(baseUrl)}+'#bm=1&permits='+encodeURIComponent(JSON.stringify(out))+(plant?'&plant='+encodeURIComponent(plant):'')+(mDate?'&date='+encodeURIComponent(mDate):'')+(uName?'&user='+encodeURIComponent(uName):'');
            window.open(url,'_blank');
          },500);
        })();`
      : `(function(){
          var tabs=[].slice.call(document.querySelectorAll('a,button,li,[role="tab"],.nav-link'));
          var wp=tabs.find(function(e){return e.id!=='bookmarklet-link' && /work\\s*permit/i.test(e.textContent||'');});
          if(wp && !wp.classList.contains('active')) wp.click();
          setTimeout(function(){
            var re=/[A-Z0-9]+\\/[A-Z0-9\\u0E00-\\u0E7F.\\s-]+\\/\\d+\\/\\d+/i;
            var tRe=/(cold\\s*work|hot\\s*work[^\\t]*|confined\\s*space|crane|hiab|excavat\\w*|electr\\w*|scaffold\\w*|radio|งานร้อน|งานเย็น|อับอากาศ|เครน|ขุดเจาะ|ไฟฟ้า|นั่งร้าน|รังสี)/i;
            var sHead=/สถานะ|status/i, closeRe=/^close[d]?$/i;
            var lines=[],seen={};
            document.querySelectorAll('table').forEach(function(tbl){
              var hr=tbl.querySelector('thead tr')||tbl.querySelector('tr');
              var sIdx=-1;
              if(hr){[].slice.call(hr.querySelectorAll('th,td')).forEach(function(c,i){if(sIdx===-1&&sHead.test(c.textContent||''))sIdx=i;});}
              tbl.querySelectorAll('tbody tr, tr').forEach(function(tr){
                var tds=[].slice.call(tr.querySelectorAll('td')).map(function(d){return d.textContent.replace(/\\s+/g,' ').trim();});
                if(!tds.length)return;
                var pCell=tds.find(function(t){return re.test(t);});
                if(!pCell)return;
                var isClose=sIdx!==-1?closeRe.test(tds[sIdx]||''):tds.some(function(t){return closeRe.test(t);});
                if(!isClose)return;
                var no=pCell.match(re)[0].trim();
                if(seen[no])return; seen[no]=1;
                var ty=tds.find(function(t){return t!==pCell && tRe.test(t);})||'';
                lines.push(no+'\\t'+ty+'\\tClose');
              });
            });
            if(!lines.length){alert('ไม่พบรายการ Work Permit สถานะ Close ในหน้านี้');return;}
            navigator.clipboard.writeText(lines.join('\\n')).then(function(){
              alert('คัดลอก Work Permit (สถานะ Close) '+lines.length+' รายการแล้ว! กลับมาหน้า Permit Proof แล้วกด Ctrl+V ได้เลย');
            });
          },500);
        })();`;

    const minified = 'javascript:' + scriptBody.replace(/\s+/g, ' ').trim();
    elBookmarkletLink.setAttribute('href', minified);
    elBookmarkletLink.addEventListener('click', (e) => {
      e.preventDefault();
      showToast(
        'ปุ่มนี้ไม่ต้องกดในหน้านี้ครับ — ให้คลิกค้างแล้ว "ลากขึ้นไปวางบนแถบ Bookmark" จากนั้นค่อยไปกดตอนเปิดหน้า GSP Daily Report',
        'warning',
        6500
      );
    });

    elBookmarkletHint.textContent = isHttp
      ? '(โหมดเว็บ: กดที่หน้า Report แล้วเด้งเปิดหน้านี้พร้อมข้อมูลทันที)'
      : '(โหมดไฟล์ในเครื่อง: กดที่หน้า Report เพื่อคัดลอกอัตโนมัติ แล้วกลับมาวาง Ctrl+V)';
  }

  function mapImportedPlantToAreaAndDept(rawPlant) {
    const clean = String(rawPlant || '').trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();

    if (/utilit|gsp\s*#?\s*1.*ut\b|\but\b.*gsp\s*#?\s*1/i.test(lower)) {
      return { workArea: 'GSP#1', auditorDept: 'GSP#1 Utility (ปผ.)' };
    }
    if (/^gsp\s*#?\s*1\b/i.test(lower)) {
      return { workArea: 'GSP#1', auditorDept: 'GSP#1 Process (ปผ.)' };
    }
    if (/^gsp\s*#?\s*2\b/i.test(lower)) {
      return { workArea: 'GSP#2', auditorDept: 'GSP#2 (ปผ.)' };
    }
    if (/^gsp\s*#?\s*3\b/i.test(lower)) {
      return { workArea: 'GSP#3', auditorDept: 'GSP#3 (ปผ.)' };
    }
    if (/^esp\b/i.test(lower)) {
      return { workArea: 'ESP', auditorDept: 'ESP (ปอ.)' };
    }
    if (/^gsp\s*#?\s*5\b/i.test(lower)) {
      return { workArea: 'GSP#5', auditorDept: 'GSP#5 (ปต.)' };
    }
    if (/^gsp\s*#?\s*6\b/i.test(lower)) {
      return { workArea: 'GSP#6', auditorDept: 'GSP#6 (ปล.)' };
    }
    if (/^gppp\b/i.test(lower)) {
      return { workArea: 'GPPP', auditorDept: 'GPPP (ปก.)' };
    }
    if (/tank\s*farm/i.test(lower)) {
      return { workArea: 'Tank Farm', auditorDept: 'Tank Farm & CWWTP (คธ.)' };
    }
    if (/cwwtp/i.test(lower)) {
      return { workArea: 'CWWTP', auditorDept: 'Tank Farm & CWWTP (คธ.)' };
    }
    if (/^lab\b/i.test(lower)) {
      return { workArea: 'Lab', auditorDept: null };
    }
    if (/คลังสารเคมี/.test(clean)) {
      return { workArea: 'คลังสารเคมี', auditorDept: null };
    }
    return null;
  }

  function applyImportedPlant(rawPlant) {
    const mapped = mapImportedPlantToAreaAndDept(rawPlant);
    if (!mapped || !WORK_AREAS.includes(mapped.workArea)) {
      if (rawPlant && String(rawPlant).trim()) {
        showToast(
          `ดึง Plant "${String(rawPlant).trim()}" จาก Daily Report แล้ว แต่ไม่มีตัวเลือกนี้ในระบบ PTW — กรุณาเลือกพื้นที่ปฏิบัติงานด้วยตนเอง`,
          'warning',
          6000
        );
      }
      return false;
    }

    elWorkArea.value = mapped.workArea;
    syncDepartmentsForArea(mapped.workArea, mapped.auditorDept || elAuditorDept.value);
    persistSettings();
    const deptLabel = elAuditorDept.value ? ` (${elAuditorDept.value})` : '';
    showToast(`เลือกพื้นที่อัตโนมัติจาก Daily Report: ${mapped.workArea}${deptLabel}`, 'success', 4500);
    return true;
  }

  function applyImportedDate(rawDate) {
    const clean = String(rawDate || '').trim();
    if (!clean) return false;
    let y = 0;
    let m = 0;
    let d = 0;
    const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
      y = Number(isoMatch[1]);
      m = Number(isoMatch[2]);
      d = Number(isoMatch[3]);
    } else {
      const dm = clean.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
      if (dm) {
        y = Number(dm[3]);
        if (y > 2400) y -= 543;
        m = Number(dm[2]);
        d = Number(dm[1]);
      }
    }
    if (!y || !m || !d || !elAuditDate) return false;
    const reportDt = new Date(Date.UTC(y, m - 1, d));
    if (Number.isNaN(reportDt.getTime())) return false;
    const reportIso = `${reportDt.getUTCFullYear()}-${String(reportDt.getUTCMonth() + 1).padStart(2, '0')}-${String(reportDt.getUTCDate()).padStart(2, '0')}`;
    reportDt.setUTCDate(reportDt.getUTCDate() - 1);
    const iso = `${reportDt.getUTCFullYear()}-${String(reportDt.getUTCMonth() + 1).padStart(2, '0')}-${String(reportDt.getUTCDate()).padStart(2, '0')}`;
    elAuditDate.value = iso;
    refreshDuplicateStatuses();
    showToast(`ดึงวันที่จาก Daily Report (${formatIsoDateShort(reportIso)}) → ตั้งเป็น ${formatIsoDateShort(iso)} (-1 วัน)`, 'success', 4500);
    return true;
  }

  function applyImportedUser(rawUser) {
    const clean = String(rawUser || '')
      .replace(/^USER\s*[:\-]?\s*/i, '')
      .replace(/\s*\(\s*\d{4,8}\s*\)\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')[0] || '';
    if (!clean || !elAuditorName) return false;
    elAuditorName.value = clean;
    persistSettings();
    showToast(`ดึงชื่อผู้ตรวจอัตโนมัติ: ${clean}`, 'success', 4500);
    return true;
  }

  function checkUrlHashImport() {
    const hash = window.location.hash || '';
    if (!hash || (!hash.includes('permits=') && !hash.includes('plant=') && !hash.includes('date=') && !hash.includes('user=') && !hash.includes('bm='))) return;
    try {
      const params = new URLSearchParams(hash.slice(1));
      // Auto-detect that user successfully used the Bookmarklet -> collapse setup banner
      if (params.get('bm') === '1' || params.has('permits')) {
        try {
          localStorage.setItem('permit_proof_bm_installed_v1', '1');
        } catch {
          // ignore
        }
        const bmSec = document.getElementById('bm-setup-section');
        const bmExp = document.getElementById('bm-expanded-view');
        const bmCol = document.getElementById('bm-collapsed-view');
        if (bmSec && bmExp && bmCol) {
          bmExp.hidden = true;
          bmCol.hidden = false;
          bmSec.classList.add('is-collapsed');
        }
      }
      const plantParam = params.get('plant');
      if (plantParam) {
        applyImportedPlant(plantParam);
      }
      const dateParam = params.get('date');
      if (dateParam) {
        applyImportedDate(dateParam);
      }
      const userParam = params.get('user');
      if (userParam) {
        applyImportedUser(userParam);
      }
      const permitsParam = params.get('permits');
      if (permitsParam) {
        const data = JSON.parse(permitsParam);
        if (Array.isArray(data) && data.length > 0) {
          loadExtractedPermits(data);
        }
      }
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (err) {
      console.error('Hash import failed:', err);
    }
  }

  // ==========================================
  // 9. RENDER PERMIT LIST & MANUAL ADD
  // ==========================================
  function renderPermitList() {
    elPermitList.replaceChildren();

    if (permits.length === 0) {
      elPermitCountBadge.hidden = true;
      elEmptyState.hidden = false;
      elPermitSection.hidden = true;
      return;
    }

    elPermitCountBadge.textContent = `${permits.length} รายการ`;
    elPermitCountBadge.hidden = false;
    elEmptyState.hidden = true;
    elPermitSection.hidden = false;

    permits.forEach((item) => {
      const isLocked = item.status === 'done' || item.status === 'exists_ptw';
      const li = document.createElement('li');
      li.className = 'permit-item';
      if (item.selected && !isLocked) li.classList.add('is-selected');
      if (item.status === 'done') li.classList.add('is-done');
      if (item.status === 'error') li.classList.add('is-error');
      if (item.status === 'exists_ptw') li.classList.add('is-exists-ptw');

      const mainDiv = document.createElement('div');
      mainDiv.className = 'permit-main';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isLocked ? false : item.selected;
      cb.disabled = isBusy || isLocked;
      cb.addEventListener('change', () => {
        item.selected = cb.checked;
        li.classList.toggle('is-selected', item.selected);
        updateToolbar();
      });

      const info = document.createElement('div');
      const noDiv = document.createElement('div');
      noDiv.className = 'permit-no';
      noDiv.textContent = item.permitNo;
      info.appendChild(noDiv);

      if (item.status === 'exists_ptw' && item.ptwInfo) {
        const ptwMeta = document.createElement('div');
        ptwMeta.className = 'permit-meta';
        const deptPart = item.ptwInfo.auditorDept ? ` (${item.ptwInfo.auditorDept})` : '';
        const datePart = item.ptwInfo.date ? ` • วันที่ ${formatThaiDateBE(item.ptwInfo.date)}` : '';
        ptwMeta.textContent = `มีในหน้า PTW แล้ว โดย: ${item.ptwInfo.auditorName}${deptPart}${datePart}`;
        info.appendChild(ptwMeta);
      } else if (item.rawType) {
        const meta = document.createElement('div');
        meta.className = 'permit-meta';
        meta.textContent = `จาก Report: ${item.rawType}`;
        info.appendChild(meta);
      }

      if (item.errorMsg) {
        const errDiv = document.createElement('div');
        errDiv.className = 'permit-error';
        errDiv.textContent = item.errorMsg;
        info.appendChild(errDiv);
      }

      mainDiv.append(cb, info);

      const sel = document.createElement('select');
      sel.className = 'permit-type-select';
      sel.disabled = isBusy || isLocked;
      sel.setAttribute('aria-label', `ประเภทใบอนุญาตของ ${item.permitNo}`);
      PERMIT_TYPES.forEach((pt) => {
        const opt = document.createElement('option');
        opt.value = pt;
        opt.textContent = pt;
        sel.appendChild(opt);
      });
      sel.value = item.permitType;
      sel.addEventListener('change', () => {
        item.permitType = sel.value;
      });

      const badge = document.createElement('span');
      badge.className = `item-badge ${item.status}`;
      badge.textContent = getStatusText(item.status);

      li.append(mainDiv, sel, badge);
      elPermitList.appendChild(li);
    });

    updateToolbar();
  }

  function getStatusText(status) {
    switch (status) {
      case 'running': return 'กำลังบันทึก...';
      case 'done': return 'บันทึก PTW + OneDrive ✓';
      case 'exists_ptw': return 'มีใน PTW แล้ว';
      case 'duplicate': return 'เคยส่งแล้ว';
      case 'error': return 'ผิดพลาด';
      default: return 'รอส่ง';
    }
  }

  function updateToolbar() {
    const selectable = permits.filter((p) => p.status !== 'done' && p.status !== 'exists_ptw');
    const selected = selectable.filter((p) => p.selected);

    elSelectAll.disabled = isBusy || selectable.length === 0;
    elSelectAll.checked = selectable.length > 0 && selected.length === selectable.length;
    elSelectAll.indeterminate = selected.length > 0 && selected.length < selectable.length;

    const ptwCount = permits.filter((p) => p.status === 'exists_ptw').length;
    const extra = ptwCount > 0 ? ` (มีใน PTW แล้ว ${ptwCount})` : '';
    elSelectedSummary.textContent = `เลือก ${selected.length} / ${permits.length} รายการ${extra}`;
    btnSubmitAll.textContent = `บันทึกผลการตรวจประเมิน (${selected.length} รายการ)`;
    btnSubmitAll.disabled = isBusy || selected.length === 0;
  }

  function handleAddManual() {
    const permitNo = elManualPermitNo.value.trim();
    if (!permitNo) {
      setBanner('กรุณากรอกเลขที่ใบอนุญาตทำงานก่อนเพิ่ม', 'warning');
      elManualPermitNo.focus();
      return;
    }

    const exists = permits.some((p) => p.permitNo.toUpperCase() === permitNo.toUpperCase());
    if (exists) {
      setBanner(`เลขที่ ${permitNo} อยู่ในรายการแล้ว`, 'warning');
      return;
    }

    const ptwInfo = getPtwExistingInfo(permitNo);
    const alreadyLocal = isAlreadySubmitted(permitNo);
    const status = ptwInfo ? 'exists_ptw' : (alreadyLocal ? 'duplicate' : 'pending');
    permits.push({
      id: `m_${Date.now()}`,
      permitNo,
      rawType: 'เพิ่มเอง (Manual)',
      permitType: elManualPermitType.value,
      selected: status === 'pending',
      status,
      ptwInfo: ptwInfo || null,
      errorMsg: ''
    });

    elManualPermitNo.value = '';
    renderPermitList();
    if (ptwInfo) {
      setBanner(
        `เลขที่ ${permitNo} มีในหน้า PTW แล้ว (โดย ${ptwInfo.auditorName}) — ระบบปิดไม่ให้เลือกซ้ำ`,
        'warning'
      );
    } else {
      setBanner(`เพิ่ม ${permitNo} เข้ารายการแล้ว`, 'info');
    }
  }

  // ==========================================
  // 10. DOCX FORM GENERATOR & FILE SAVER
  // ==========================================
  function getCurrentSettings() {
    return {
      workArea: elWorkArea.value,
      auditorDept: elAuditorDept.value,
      auditorName: elAuditorName.value.trim(),
      date: elAuditDate.value || getTodayDateString(),
      isTA: elIsTA.checked,
      autoSaveDocx: true,
      onedriveWebhook: ONEDRIVE_WEBHOOK_URL.trim()
    };
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function uploadDocxToOneDriveWebhook(webhookUrl, fileName, blob, dateStr, workArea) {
    const base64 = await blobToBase64(blob);
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName,
        date: dateStr,
        workArea,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        base64
      })
    });
    if (!res.ok) {
      throw new Error(`OneDrive Webhook ตอบกลับสถานะ ${res.status}`);
    }
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function formatThaiDateBE(isoDate) {
    const parts = (isoDate || getTodayDateString()).split('-');
    if (parts.length !== 3) return isoDate || '';
    const yearBE = parseInt(parts[0], 10) + 543;
    return `${parts[2]}/${parts[1]}/${yearBE}`;
  }

  function sanitizeFilename(name) {
    return String(name || 'permit')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  async function buildFilledDocxBlob(item, settings) {
    if (typeof JSZip === 'undefined' || !window.PTW_DOCX_TEMPLATE_BASE64) {
      throw new Error('ไม่พบไลบรารี JSZip หรือเทมเพลตแบบฟอร์ม Word');
    }

    const zip = await JSZip.loadAsync(window.PTW_DOCX_TEMPLATE_BASE64, { base64: true });
    let docXml = await zip.file('word/document.xml').async('string');

    const pt = item.permitType || 'Cold Work';
    const isHW1 = pt === 'Hot Work Class I';
    const isHW2 = pt === 'Hot Work Class II';
    const isCold = pt === 'Cold Work';
    const isOther = !isHW1 && !isHW2 && !isCold;

    const replacements = {
      '{{WORK_AREA}}': escapeXml(settings.workArea),
      '{{AUDIT_DATE}}': escapeXml(formatThaiDateBE(settings.date)),
      '{{CHK_HW1}}': isHW1 ? '☑' : '☐',
      '{{CHK_HW2}}': isHW2 ? '☑' : '☐',
      '{{CHK_COLD}}': isCold ? '☑' : '☐',
      '{{CHK_OTHER}}': isOther ? '☑' : '☐',
      '{{OTHER_TYPE}}': isOther ? escapeXml(pt) : '________________',
      '{{CHK_CONFORM}}': '☑',
      '{{CHK_NONCONFORM}}': '☐',
      '{{PERMIT_NO}}': escapeXml(item.permitNo),
      '{{SPECIAL_PERMIT_NO}}': '-',
      '{{AUDITOR_NAME}}': escapeXml(settings.auditorName),
      '{{AUDITOR_DEPT}}': escapeXml(settings.auditorDept)
    };

    for (const [token, val] of Object.entries(replacements)) {
      docXml = docXml.split(token).join(val);
    }

    zip.file('word/document.xml', docXml);
    const blob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });

    const safeNo = sanitizeFilename(item.permitNo);
    const fileName = `PTW_Audit_${settings.date}_${safeNo}.docx`;
    return { fileName, blob };
  }

  async function saveSingleDocx(fileName, blob) {
    const settings = getCurrentSettings();
    if (!settings.onedriveWebhook) {
      throw new Error('ยังไม่ได้ตั้งค่า Power Automate URL ของ OneDrive ในไฟล์ webapp.js');
    }
    await uploadDocxToOneDriveWebhook(
      settings.onedriveWebhook,
      fileName,
      blob,
      settings.date,
      settings.workArea
    );
    return 'onedrive';
  }

  async function saveBatchDocx(generatedFiles, dateStr) {
    if (!generatedFiles.length) return { ok: false, message: '' };

    const settings = getCurrentSettings();
    if (!settings.onedriveWebhook) {
      throw new Error('ยังไม่ได้ตั้งค่า Power Automate URL ของ OneDrive ในไฟล์ webapp.js');
    }

    for (const f of generatedFiles) {
      await uploadDocxToOneDriveWebhook(
        settings.onedriveWebhook,
        f.fileName,
        f.blob,
        dateStr,
        settings.workArea
      );
    }
    return {
      ok: true,
      message: `บันทึกไฟล์แบบฟอร์ม (${generatedFiles.length} ไฟล์) ลง OneDrive เรียบร้อยแล้ว ✓`
    };
  }

  // ==========================================
  // 11. 1-CLICK SUBMIT DIRECTLY TO PTW FIRESTORE + SAVE DOCX
  // ==========================================
  async function handleSubmitAll() {
    if (isBusy) return;

    if (!db) {
      setBanner('ไม่สามารถเชื่อมต่อฐานข้อมูล PTW ได้ (กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต)', 'error');
      return;
    }

    const settings = getCurrentSettings();

    if (!settings.workArea || !settings.auditorDept || !settings.auditorName || !settings.date) {
      setBanner('กรุณากรอก พื้นที่ปฏิบัติงาน, หน่วยงาน, ชื่อผู้ตรวจประเมิน และวันที่ ให้ครบก่อนบันทึก', 'error');
      if (!settings.auditorName) elAuditorName.focus();
      return;
    }

    const queue = permits.filter((p) => p.selected && p.status !== 'done' && p.status !== 'exists_ptw');
    if (queue.length === 0) return;

    persistSettings();
    isBusy = true;
    elProgressWrap.hidden = false;
    elProgressBar.style.width = '0%';
    elProgressText.textContent = 'กำลังตรวจสอบข้อมูลซ้ำล่าสุดจากหน้า PTW...';
    renderPermitList();

    // Fresh server check right before writing to prevent simultaneous duplicate submissions
    try {
      const latestSnap = await db.collection('audits').orderBy('date', 'desc').get();
      const freshMap = new Map();
      latestSnap.forEach((doc) => {
        const d = doc.data() || {};
        const rawNo = typeof d.permitNo === 'string' ? d.permitNo.trim() : '';
        if (!rawNo) return;
        const info = {
          permitNo: rawNo,
          auditorName: d.auditorName || 'ไม่ระบุชื่อ',
          auditorDept: d.auditorDept || '',
          date: d.date || ''
        };
        const fullKey = normalizePermitKey(rawNo);
        const shortKey = stripLeadingN(fullKey);
        if (!freshMap.has(fullKey)) freshMap.set(fullKey, info);
        if (!freshMap.has(shortKey)) freshMap.set(shortKey, info);
      });
      ptwExistingMap = freshMap;
    } catch (checkErr) {
      console.warn('Pre-submit PTW check warning:', checkErr);
    }

    let okCount = 0;
    let skipCount = 0;
    let errCount = 0;
    const generatedDocxFiles = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      const existingOnPtw = getPtwExistingInfo(item.permitNo);
      if (existingOnPtw) {
        item.status = 'exists_ptw';
        item.ptwInfo = existingOnPtw;
        item.selected = false;
        skipCount++;
        elProgressBar.style.width = `${Math.round(((i + 1) / queue.length) * 100)}%`;
        renderPermitList();
        continue;
      }

      item.status = 'running';
      item.errorMsg = '';
      renderPermitList();

      elProgressText.textContent = `กำลังบันทึก ${i + 1}/${queue.length}: ${item.permitNo}`;
      elProgressBar.style.width = `${Math.round((i / queue.length) * 100)}%`;

      try {
        const newAudit = {
          permitNo: item.permitNo,
          permitType: item.permitType,
          workArea: settings.workArea,
          date: settings.date,
          auditorName: settings.auditorName,
          auditorDept: settings.auditorDept,
          checklist: { ...DEFAULT_CHECKLIST },
          status: 'conformance',
          remarks: '',
          isTA: settings.isTA,
          attachments: [],
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('audits').add(newAudit);
        item.status = 'done';
        item.selected = false;
        okCount++;
        markSubmitted(item.permitNo);

        if (settings.autoSaveDocx) {
          try {
            const docFile = await buildFilledDocxBlob(item, settings);
            generatedDocxFiles.push(docFile);
          } catch (docErr) {
            console.error('DOCX generation error:', docErr);
          }
        }
      } catch (err) {
        console.error('Save failed for', item.permitNo, err);
        item.status = 'error';
        item.errorMsg = err.message || 'ไม่สามารถบันทึกได้';
        errCount++;
      }

      elProgressBar.style.width = `${Math.round(((i + 1) / queue.length) * 100)}%`;
      renderPermitList();
    }

    let docxSummary = '';
    if (generatedDocxFiles.length > 0) {
      try {
        elProgressText.textContent = `กำลังบันทึกไฟล์แบบฟอร์ม (${generatedDocxFiles.length} ไฟล์) ลง OneDrive...`;
        const saveRes = await saveBatchDocx(generatedDocxFiles, settings.date);
        docxSummary = saveRes.message;
        if (saveRes.ok) {
          showToast(saveRes.message, 'success', 5000);
        }
      } catch (saveErr) {
        console.error('OneDrive upload error:', saveErr);
        docxSummary = `บันทึกไฟล์ลง OneDrive ไม่สำเร็จ: ${saveErr.message}`;
        showToast(docxSummary, 'error', 6000);
      }
    }

    isBusy = false;
    renderPermitList();

    const docSuffix = docxSummary ? ` | ${docxSummary}` : '';
    if (errCount === 0 && skipCount === 0) {
      elProgressText.textContent = `บันทึกครบทั้งหมด ${okCount} รายการเรียบร้อย`;
      setBanner(`บันทึกผลเข้า PTW สำเร็จทั้งหมด ${okCount} รายการ ✓${docSuffix}`, 'success');
    } else if (errCount === 0) {
      elProgressText.textContent = `บันทึกใหม่ ${okCount} / ข้ามที่ซ้ำใน PTW ${skipCount} รายการ`;
      setBanner(
        `บันทึกสำเร็จ ${okCount} รายการ (ข้าม ${skipCount} รายการที่ซ้ำใน PTW)${docSuffix}`,
        okCount > 0 ? 'success' : 'warning'
      );
    } else {
      elProgressText.textContent = `สำเร็จ ${okCount} / ข้ามซ้ำ ${skipCount} / ผิดพลาด ${errCount} รายการ`;
      setBanner(
        `บันทึกสำเร็จ ${okCount} รายการ, ข้ามซ้ำ ${skipCount} รายการ, ผิดพลาด ${errCount} รายการ${docSuffix}`,
        'warning'
      );
    }
  }

  init();
})();
