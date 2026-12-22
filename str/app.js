import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  setDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

// ===========================
// Firebase & Cloudinary Config
// ===========================
const firebaseConfig = {
  apiKey: 'AIzaSyBM4mwdnRp4-9WbCezlqTgc7FYdknKiUg8',
  authDomain: 'str-cleaning-dd471.firebaseapp.com',
  projectId: 'str-cleaning-dd471',
  storageBucket: 'str-cleaning-dd471.firebasestorage.app',
  messagingSenderId: '654583475287',
  appId: '1:654583475287:web:1bb5d2757ea9279ba5c712',
};

const CLOUDINARY_CONFIG = {
  cloudName: 'likky',
  uploadPreset: 'report-oper',
  folder: 'str_cleaning',
};

const COLLECTION_NAME = 'str_cleaning_records';
const SETTINGS_COLLECTION = 'str_cleaning_settings';
const SETTINGS_DOC_ID = 'alerts';
const ALERT_SETTINGS_STORAGE_KEY = 'str_cleaning_alert_days_v1';
const DEFAULT_ALERT_DAYS = {
  airCompDays: 15,
  rawWaterDays: 15,
};
const TYPE_AIR_COMP = 'STR air comp. cleaning';
const TYPE_RAW_WATER = 'STR raw water cleaning';
const TYPE_OTHER = 'Other';
const LAST_OPERATOR_KEY = 'str_cleaning_last_operator';
const LAST_SHIFT_KEY = 'str_cleaning_last_shift';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const recordsRef = collection(db, COLLECTION_NAME);
const alertSettingsRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);

// ===========================
// DOM Elements
// ===========================
const openGuideBtn = document.getElementById('openGuideBtn');
const printPdfBtn = document.getElementById('printPdfBtn');
const openAddModalBtn = document.getElementById('openAddModalBtn');
const emptyAddBtn = document.getElementById('emptyAddBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const searchInput = document.getElementById('searchInput');
const toggleFiltersBtn = document.getElementById('toggleFiltersBtn');
const extraFiltersPanel = document.getElementById('extraFiltersPanel');
const shiftFilter = document.getElementById('shiftFilter');
const dateFromFilter = document.getElementById('dateFromFilter');
const dateToFilter = document.getElementById('dateToFilter');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const filterPills = document.querySelectorAll('#extraFiltersPanel .filter-pill');

// Tracker Cards
const trackerAirComp = document.getElementById('trackerAirComp');
const trackerAirStatus = document.getElementById('trackerAirStatus');
const trackerAirNum = document.getElementById('trackerAirNum');
const trackerAirSub = document.getElementById('trackerAirSub');
const trackerAirBar = document.getElementById('trackerAirBar');
const trackerAirMeta = document.getElementById('trackerAirMeta');
const trackerRawWater = document.getElementById('trackerRawWater');
const trackerRawStatus = document.getElementById('trackerRawStatus');
const trackerRawNum = document.getElementById('trackerRawNum');
const trackerRawSub = document.getElementById('trackerRawSub');
const trackerRawBar = document.getElementById('trackerRawBar');
const trackerRawMeta = document.getElementById('trackerRawMeta');
const airCompDaysLabel = document.getElementById('airCompDaysLabel');
const rawWaterDaysLabel = document.getElementById('rawWaterDaysLabel');
const cycleOpenBtns = document.querySelectorAll('.cycle-open-btn');

// Alert Cycle Modal
const alertCycleModal = document.getElementById('alertCycleModal');
const alertCycleForm = document.getElementById('alertCycleForm');
const alertCycleSubtitle = document.getElementById('alertCycleSubtitle');
const alertCycleDaysInput = document.getElementById('alertCycleDaysInput');
const alertCycleMinusBtn = document.getElementById('alertCycleMinusBtn');
const alertCyclePlusBtn = document.getElementById('alertCyclePlusBtn');
const closeAlertCycleBtn = document.getElementById('closeAlertCycleBtn');
const cancelAlertCycleBtn = document.getElementById('cancelAlertCycleBtn');
const cyclePresetBtns = document.querySelectorAll('.cycle-preset-btn');

// Print Header
const printDateText = document.getElementById('printDateText');
const printFilterSummary = document.getElementById('printFilterSummary');

// Guide Modal
const guideModal = document.getElementById('guideModal');
const closeGuideBtn = document.getElementById('closeGuideBtn');

// Operator Autocomplete
const operatorSuggestions = document.getElementById('operatorSuggestions');

const countAllEl = document.getElementById('countAll');
const countAirCompEl = document.getElementById('countAirComp');
const countRawWaterEl = document.getElementById('countRawWater');
const countOtherEl = document.getElementById('countOther');

const recordsTableBody = document.getElementById('recordsTableBody');
const emptyState = document.getElementById('emptyState');

// Record Modal
const recordModal = document.getElementById('recordModal');
const recordForm = document.getElementById('recordForm');
const modalTitle = document.getElementById('modalTitle');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelModalBtn = document.getElementById('cancelModalBtn');
const saveBtn = document.getElementById('saveBtn');

const editingIdInput = document.getElementById('editingId');
const seqInput = document.getElementById('seqInput');
const dateInput = document.getElementById('dateInput');
const dateError = document.getElementById('dateError');
const timeInput = document.getElementById('timeInput');
const timeError = document.getElementById('timeError');
const operatorInput = document.getElementById('operatorInput');
const operatorError = document.getElementById('operatorError');
const shiftSelect = document.getElementById('shiftSelect');
const typeSelect = document.getElementById('typeSelect');
const otherTypeGroup = document.getElementById('otherTypeGroup');
const otherTypeInput = document.getElementById('otherTypeInput');
const otherTypeError = document.getElementById('otherTypeError');
const imageInput = document.getElementById('imageInput');
const addImageBtn = document.getElementById('addImageBtn');
const imagePreviewGrid = document.getElementById('imagePreviewGrid');
const remarkInput = document.getElementById('remarkInput');

// Lightbox Modal
const lightboxModal = document.getElementById('lightboxModal');
const lightboxImage = document.getElementById('lightboxImage');
const lightboxCaption = document.getElementById('lightboxCaption');
const closeLightboxBtn = document.getElementById('closeLightboxBtn');

// Confirm Delete Modal
const confirmDeleteModal = document.getElementById('confirmDeleteModal');
const confirmMessage = document.getElementById('confirmMessage');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

// Connection Error Modal
const connectionErrorModal = document.getElementById('connectionErrorModal');
const connectionErrorMessage = document.getElementById('connectionErrorMessage');
const closeConnectionErrorBtn = document.getElementById('closeConnectionErrorBtn');
const retryConnectionBtn = document.getElementById('retryConnectionBtn');

// Toast
const toastEl = document.getElementById('toast');

// ===========================
// State
// ===========================
let records = [];
let alertSettings = loadLocalAlertSettings();
let currentFilter = 'all';
let currentShiftFilter = 'all';
let currentDateFrom = '';
let currentDateTo = '';
let currentSearch = '';
let draftImages = []; // { name, url, publicId, blob, isUploaded }
let pendingDeleteId = null;
let activeAlertCycleKey = 'airCompDays';
let isSaving = false;
let toastTimer = null;
let saveSettingsTimer = null;
let unsubscribeRecords = null;
let unsubscribeSettings = null;

function clampAlertDays(val, fallback = 15) {
  const num = parseInt(val, 10);
  if (Number.isNaN(num)) return fallback;
  return Math.min(365, Math.max(1, num));
}

function loadLocalAlertSettings() {
  try {
    const raw = localStorage.getItem(ALERT_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ALERT_DAYS };
    const parsed = JSON.parse(raw);
    return {
      airCompDays: clampAlertDays(parsed.airCompDays, DEFAULT_ALERT_DAYS.airCompDays),
      rawWaterDays: clampAlertDays(parsed.rawWaterDays, DEFAULT_ALERT_DAYS.rawWaterDays),
    };
  } catch {
    return { ...DEFAULT_ALERT_DAYS };
  }
}

function persistAlertSettings(nextSettings) {
  alertSettings = {
    airCompDays: clampAlertDays(nextSettings.airCompDays, DEFAULT_ALERT_DAYS.airCompDays),
    rawWaterDays: clampAlertDays(nextSettings.rawWaterDays, DEFAULT_ALERT_DAYS.rawWaterDays),
  };

  try {
    localStorage.setItem(ALERT_SETTINGS_STORAGE_KEY, JSON.stringify(alertSettings));
  } catch {
    // Ignore storage errors
  }

  updateTrackers();

  clearTimeout(saveSettingsTimer);
  saveSettingsTimer = setTimeout(async () => {
    try {
      await setDoc(
        alertSettingsRef,
        {
          ...alertSettings,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Failed to sync alert settings:', err);
    }
  }, 200);
}

// ===========================
// Utility Helpers
// ===========================
function showConnectionError(detail = '') {
  connectionErrorMessage.textContent = detail
    ? `กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต หรือสิทธิ์ Firestore Rules (${detail})`
    : 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต หรือสิทธิ์การเข้าถึง Firestore Rules แล้วลองใหม่อีกครั้ง';
  if (!connectionErrorModal.open) {
    connectionErrorModal.showModal();
  }
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentTimeHHMM() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDateDisplay(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

function showToast(message, durationMs = 2800) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, durationMs);
}

function setSaveButtonState(loading, label = 'Save') {
  isSaving = loading;
  saveBtn.disabled = loading;
  cancelModalBtn.disabled = loading;
  closeModalBtn.disabled = loading;
  const labelSpan = saveBtn.querySelector('span');
  if (labelSpan) {
    labelSpan.textContent = label;
  }
}

/**
 * Resize & compress image file to a lightweight JPEG Blob + preview URL
 * before uploading to Cloudinary to save storage and bandwidth.
 */
function compressImage(file, maxDimension = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const previewUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('ไม่สามารถบีบอัดรูปภาพได้'));
              return;
            }
            resolve({
              name: file.name,
              url: previewUrl,
              publicId: '',
              blob,
              isUploaded: false,
            });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload compressed image Blob to Cloudinary (folder: str_cleaning)
 */
async function uploadToCloudinary(imgItem) {
  const formData = new FormData();
  const safeFileName = (imgItem.name || `str_${Date.now()}.jpg`).replace(/\.[^.]+$/, '') + '.jpg';
  formData.append('file', imgItem.blob, safeFileName);
  formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
  formData.append('folder', CLOUDINARY_CONFIG.folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
      mode: 'cors',
    }
  );

  const data = await response.json();
  if (!response.ok || !data.secure_url) {
    const msg = data?.error?.message || `HTTP ${response.status}`;
    throw new Error(`อัปโหลดรูปภาพไม่สำเร็จ: ${msg}`);
  }

  return {
    name: imgItem.name || safeFileName,
    url: data.secure_url,
    publicId: data.public_id || '',
  };
}

// ===========================
// Rendering
// ===========================
function updateCounts() {
  const airCompCount = records.filter((r) => r.type === TYPE_AIR_COMP).length;
  const rawWaterCount = records.filter((r) => r.type === TYPE_RAW_WATER).length;
  const otherCount = records.filter((r) => r.type === TYPE_OTHER).length;

  countAllEl.textContent = String(records.length);
  countAirCompEl.textContent = String(airCompCount);
  countRawWaterEl.textContent = String(rawWaterCount);
  countOtherEl.textContent = String(otherCount);
}

function getTypeBadgeClass(type) {
  if (type === TYPE_RAW_WATER) return 'is-raw-water';
  if (type === TYPE_OTHER) return 'is-other';
  return 'is-air-comp';
}

function updateOperatorSuggestions() {
  if (!operatorSuggestions) return;
  const names = Array.from(
    new Set(records.map((r) => (r.operator || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'th'));

  operatorSuggestions.innerHTML = '';
  names.forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    operatorSuggestions.appendChild(opt);
  });
}

function getDaysSince(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - target) / 86400000);
}

function addDaysToISO(isoDate, daysToAdd) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + daysToAdd);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function updateTrackerCard(type, dueDays, cardEl, statusEl, numEl, subEl, barEl, metaEl) {
  cardEl.classList.toggle('is-selected', currentFilter === type);
  const matching = records
    .filter((r) => r.type === type && r.date)
    .sort((a, b) => {
      const cmp = (b.date || '').localeCompare(a.date || '');
      if (cmp !== 0) return cmp;
      return (b.time || '').localeCompare(a.time || '');
    });

  statusEl.classList.remove('is-ok', 'is-warn', 'is-overdue', 'is-empty');
  numEl.classList.remove('is-ok', 'is-warn', 'is-overdue', 'is-empty');
  barEl.classList.remove('is-ok', 'is-warn', 'is-overdue');

  if (matching.length === 0) {
    statusEl.classList.add('is-empty');
    statusEl.textContent = 'ยังไม่มีข้อมูล';
    numEl.classList.add('is-empty');
    numEl.textContent = '-';
    subEl.textContent = 'ยังไม่มีประวัติการล้าง';
    barEl.style.width = '0%';
    metaEl.textContent = 'ยังไม่มีประวัติการล้าง';
    return;
  }

  const latest = matching[0];
  const diffDays = getDaysSince(latest.date);
  // Day-1 counting: cleaning day = 1, next day = 2, etc.
  const dayCount = diffDays === null ? null : Math.max(1, diffDays + 1);
  const warnThreshold = Math.max(1, Math.ceil(dueDays * 0.7));

  if (dayCount === null) {
    statusEl.classList.add('is-empty');
    statusEl.textContent = 'ไม่ทราบวันที่';
    numEl.classList.add('is-empty');
    numEl.textContent = '-';
    subEl.textContent = '-';
    barEl.style.width = '0%';
  } else {
    numEl.textContent = String(dayCount);
    const pct = Math.min(100, Math.round((dayCount / dueDays) * 100));
    barEl.style.width = `${pct}%`;

    if (dayCount >= dueDays) {
      statusEl.classList.add('is-overdue');
      numEl.classList.add('is-overdue');
      barEl.classList.add('is-overdue');
      statusEl.textContent =
        dayCount === dueDays ? 'ครบกำหนดวันนี้' : `เกินกำหนด +${dayCount - dueDays} วัน`;
      subEl.textContent = 'ควรล้างทันที';
    } else if (dayCount >= warnThreshold) {
      const remain = dueDays - dayCount;
      statusEl.classList.add('is-warn');
      numEl.classList.add('is-warn');
      barEl.classList.add('is-warn');
      statusEl.textContent = `ใกล้ครบ (อีก ${remain} วัน)`;
      subEl.textContent = `${pct}% ของรอบ`;
    } else {
      const remain = dueDays - dayCount;
      statusEl.classList.add('is-ok');
      numEl.classList.add('is-ok');
      barEl.classList.add('is-ok');
      statusEl.textContent = 'ปกติ';
      subEl.textContent = dayCount === 1 ? 'ล้างวันนี้' : `เหลืออีก ${remain} วัน`;
    }
  }

  const nextDueISO = addDaysToISO(latest.date, Math.max(0, dueDays - 1));
  const nextDueText = nextDueISO ? ` • ถัดไป ${formatDateDisplay(nextDueISO)}` : '';
  metaEl.textContent = `ล่าสุด ${formatDateDisplay(latest.date)}${nextDueText}`;
}

function updateTrackers() {
  airCompDaysLabel.textContent = String(alertSettings.airCompDays);
  rawWaterDaysLabel.textContent = String(alertSettings.rawWaterDays);
  updateTrackerCard(
    TYPE_AIR_COMP,
    alertSettings.airCompDays,
    trackerAirComp,
    trackerAirStatus,
    trackerAirNum,
    trackerAirSub,
    trackerAirBar,
    trackerAirMeta
  );
  updateTrackerCard(
    TYPE_RAW_WATER,
    alertSettings.rawWaterDays,
    trackerRawWater,
    trackerRawStatus,
    trackerRawNum,
    trackerRawSub,
    trackerRawBar,
    trackerRawMeta
  );
}

function updateClearFiltersVisibility() {
  const hasFilter =
    currentFilter !== 'all' ||
    currentShiftFilter !== 'all' ||
    Boolean(currentDateFrom) ||
    Boolean(currentDateTo) ||
    Boolean(currentSearch.trim());
  clearFiltersBtn.classList.toggle('is-hidden', !hasFilter);
}

function getFilteredRecords() {
  const q = currentSearch.trim().toLowerCase();
  return records.filter((rec) => {
    if (currentFilter !== 'all' && rec.type !== currentFilter) {
      return false;
    }
    if (currentShiftFilter !== 'all' && rec.shift !== currentShiftFilter) {
      return false;
    }
    if (currentDateFrom && (!rec.date || rec.date < currentDateFrom)) {
      return false;
    }
    if (currentDateTo && (!rec.date || rec.date > currentDateTo)) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      rec.date,
      formatDateDisplay(rec.date),
      rec.time || '',
      rec.operator || '',
      rec.shift ? `shift ${rec.shift}` : '',
      rec.shift || '',
      rec.type,
      rec.otherDetail || '',
      rec.remark || '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

function renderTable() {
  updateCounts();
  updateTrackers();
  updateOperatorSuggestions();
  updateClearFiltersVisibility();
  const filtered = getFilteredRecords();

  recordsTableBody.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.remove('is-hidden');
    const titleEl = emptyState.querySelector('.empty-title');
    const descEl = emptyState.querySelector('.empty-desc');
    if (records.length > 0) {
      titleEl.textContent = 'ไม่พบข้อมูลที่ค้นหา';
      descEl.textContent = 'ลองเปลี่ยนคำค้นหาหรือตัวกรองประเภทงาน';
      emptyAddBtn.classList.add('is-hidden');
    } else {
      titleEl.textContent = 'ยังไม่มีข้อมูลที่บันทึก';
      descEl.innerHTML = 'กดปุ่ม <strong>+</strong> ด้านบนเพื่อเพิ่มรายการบันทึก STR cleaning ใหม่';
      emptyAddBtn.classList.remove('is-hidden');
    }
    return;
  }

  emptyState.classList.add('is-hidden');

  filtered.forEach((rec, idx) => {
    const displaySeq = records.findIndex((item) => item.id === rec.id) + 1;
    const tr = document.createElement('tr');

    // 1. Sequence
    const tdSeq = document.createElement('td');
    tdSeq.className = 'col-seq';
    const seqSpan = document.createElement('span');
    seqSpan.className = 'seq-badge';
    seqSpan.textContent = String(displaySeq > 0 ? displaySeq : idx + 1);
    tdSeq.appendChild(seqSpan);

    // 2. Date & Time
    const tdDate = document.createElement('td');
    tdDate.className = 'col-date';
    const dateMain = document.createElement('div');
    dateMain.className = 'date-main';
    dateMain.textContent = formatDateDisplay(rec.date);
    tdDate.appendChild(dateMain);
    if (rec.time) {
      const timeSub = document.createElement('div');
      timeSub.className = 'time-sub';
      timeSub.textContent = `${rec.time} น.`;
      tdDate.appendChild(timeSub);
    }

    // 3. Operator
    const tdOperator = document.createElement('td');
    tdOperator.className = 'col-operator';
    tdOperator.textContent = rec.operator && rec.operator.trim() ? rec.operator : '-';

    // 4. Shift
    const tdShift = document.createElement('td');
    tdShift.className = 'col-shift';
    if (rec.shift) {
      const shiftBadge = document.createElement('span');
      shiftBadge.className = `shift-badge shift-${rec.shift}`;
      shiftBadge.textContent = rec.shift;
      tdShift.appendChild(shiftBadge);
    } else {
      tdShift.textContent = '-';
    }

    // 5. Type (STR air comp. cleaning / STR raw water cleaning / Other + detail)
    const tdType = document.createElement('td');
    tdType.className = 'col-type';
    const typeBadge = document.createElement('span');
    typeBadge.className = `type-badge ${getTypeBadgeClass(rec.type)}`;
    typeBadge.textContent = rec.type;
    tdType.appendChild(typeBadge);

    if (rec.type === TYPE_OTHER && rec.otherDetail) {
      const detailEl = document.createElement('span');
      detailEl.className = 'type-other-detail';
      detailEl.textContent = rec.otherDetail;
      tdType.appendChild(detailEl);
    }

    // 6. Images (Cloudinary URLs)
    const tdImages = document.createElement('td');
    tdImages.className = 'col-images';
    if (Array.isArray(rec.images) && rec.images.length > 0) {
      const thumbsWrap = document.createElement('div');
      thumbsWrap.className = 'table-thumbs';

      rec.images.forEach((imgObj, imgIdx) => {
        const imgSrc = imgObj.url || imgObj.dataUrl || '';
        if (!imgSrc) return;

        const thumbBtn = document.createElement('button');
        thumbBtn.type = 'button';
        thumbBtn.className = 'table-thumb-btn';
        thumbBtn.title = imgObj.name || `รูปภาพที่ ${imgIdx + 1}`;
        thumbBtn.addEventListener('click', () => {
          openLightbox(
            imgSrc,
            `ลำดับที่ ${displaySeq} • ${formatDateDisplay(rec.date)} (${imgObj.name || `รูปที่ ${imgIdx + 1}`})`
          );
        });

        const imgEl = document.createElement('img');
        imgEl.src = imgSrc;
        imgEl.alt = imgObj.name || `รูปภาพประกอบลำดับที่ ${displaySeq}`;
        imgEl.loading = 'lazy';
        thumbBtn.appendChild(imgEl);
        thumbsWrap.appendChild(thumbBtn);
      });

      tdImages.appendChild(thumbsWrap);
    } else {
      const emptyImg = document.createElement('span');
      emptyImg.className = 'no-image-text';
      emptyImg.textContent = 'ไม่มีรูปภาพ';
      tdImages.appendChild(emptyImg);
    }

    // 7. Remark
    const tdRemark = document.createElement('td');
    const remarkP = document.createElement('p');
    if (rec.remark && rec.remark.trim()) {
      remarkP.className = 'remark-text';
      remarkP.textContent = rec.remark;
    } else {
      remarkP.className = 'remark-text remark-empty';
      remarkP.textContent = '-';
    }
    tdRemark.appendChild(remarkP);

    // 8. Actions (Edit / Delete)
    const tdActions = document.createElement('td');
    tdActions.className = 'col-actions';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-icon';
    editBtn.title = 'แก้ไขรายการ';
    editBtn.setAttribute('aria-label', `แก้ไขลำดับที่ ${displaySeq}`);
    editBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    `;
    editBtn.addEventListener('click', () => openEditModal(rec.id, displaySeq));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-icon btn-icon-danger';
    deleteBtn.title = 'ลบรายการ';
    deleteBtn.setAttribute('aria-label', `ลบลำดับที่ ${displaySeq}`);
    deleteBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        <path d="M10 11v6" />
        <path d="M14 11v6" />
        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      </svg>
    `;
    deleteBtn.addEventListener('click', () => openDeleteConfirm(rec.id, displaySeq));

    actionsWrap.appendChild(editBtn);
    actionsWrap.appendChild(deleteBtn);
    tdActions.appendChild(actionsWrap);

    tr.append(tdSeq, tdDate, tdOperator, tdShift, tdType, tdImages, tdRemark, tdActions);
    recordsTableBody.appendChild(tr);
  });
}

function renderDraftImages() {
  imagePreviewGrid.innerHTML = '';

  draftImages.forEach((imgObj, index) => {
    const item = document.createElement('div');
    item.className = 'preview-item';

    const img = document.createElement('img');
    img.src = imgObj.url;
    img.alt = imgObj.name || `รูปภาพที่ ${index + 1}`;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'preview-remove';
    removeBtn.setAttribute('aria-label', 'ลบรูปภาพนี้');
    removeBtn.innerHTML = '&times;';
    removeBtn.addEventListener('click', () => {
      if (isSaving) return;
      draftImages.splice(index, 1);
      renderDraftImages();
    });

    item.append(img, removeBtn);
    imagePreviewGrid.appendChild(item);
  });
}

// ===========================
// Modal Logic
// ===========================
function clearValidation() {
  dateError.textContent = '';
  timeError.textContent = '';
  operatorError.textContent = '';
  otherTypeError.textContent = '';
  dateInput.classList.remove('is-invalid');
  timeInput.classList.remove('is-invalid');
  operatorInput.classList.remove('is-invalid');
  otherTypeInput.classList.remove('is-invalid');
}

function syncOtherField(shouldFocus = false) {
  const isOther = typeSelect.value === TYPE_OTHER;
  otherTypeGroup.classList.toggle('is-hidden', !isOther);
  otherTypeInput.required = isOther;

  if (!isOther) {
    otherTypeInput.value = '';
    otherTypeError.textContent = '';
    otherTypeInput.classList.remove('is-invalid');
  } else if (shouldFocus) {
    otherTypeInput.focus();
  }
}

function openAddModal() {
  clearValidation();
  setSaveButtonState(false, 'Save');
  editingIdInput.value = '';
  modalTitle.textContent = 'เพิ่มข้อมูลใหม่';
  seqInput.value = String(records.length + 1);
  dateInput.value = getTodayISO();
  timeInput.value = getCurrentTimeHHMM();
  try {
    operatorInput.value = localStorage.getItem(LAST_OPERATOR_KEY) || '';
    shiftSelect.value = localStorage.getItem(LAST_SHIFT_KEY) || 'A';
  } catch {
    operatorInput.value = '';
    shiftSelect.value = 'A';
  }
  typeSelect.value = TYPE_AIR_COMP;
  otherTypeInput.value = '';
  remarkInput.value = '';
  draftImages = [];
  imageInput.value = '';

  syncOtherField(false);
  renderDraftImages();
  recordModal.showModal();
}

function openEditModal(id, seqNumber) {
  const rec = records.find((r) => r.id === id);
  if (!rec) return;

  clearValidation();
  setSaveButtonState(false, 'Save');
  editingIdInput.value = rec.id;
  modalTitle.textContent = `แก้ไขข้อมูลลำดับที่ ${seqNumber}`;
  seqInput.value = String(seqNumber);
  dateInput.value = rec.date || getTodayISO();
  timeInput.value = rec.time || getCurrentTimeHHMM();
  operatorInput.value = rec.operator || '';
  shiftSelect.value = rec.shift || 'A';
  typeSelect.value = rec.type || TYPE_AIR_COMP;
  otherTypeInput.value = rec.otherDetail || '';
  remarkInput.value = rec.remark || '';
  draftImages = Array.isArray(rec.images)
    ? rec.images.map((i) => ({
        name: i.name || '',
        url: i.url || i.dataUrl || '',
        publicId: i.publicId || '',
        blob: null,
        isUploaded: true,
      }))
    : [];
  imageInput.value = '';

  syncOtherField(false);
  renderDraftImages();
  recordModal.showModal();
}

function closeRecordModal() {
  if (isSaving) return;
  recordModal.close();
}

function openLightbox(src, caption) {
  lightboxImage.src = src;
  lightboxCaption.textContent = caption || '';
  lightboxModal.showModal();
}

function openDeleteConfirm(id, seqNumber) {
  pendingDeleteId = id;
  confirmMessage.textContent = `คุณต้องการลบรายการลำดับที่ ${seqNumber} ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้`;
  confirmDeleteModal.showModal();
}

function enableBackdropDismiss(dialogEl) {
  dialogEl.addEventListener('click', (event) => {
    if (event.target === dialogEl && !isSaving) {
      dialogEl.close();
    }
  });
}

// ===========================
// Form Submission & Image Handling
// ===========================
async function handleImageFiles(files) {
  const fileList = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
  if (fileList.length === 0) return;

  for (const file of fileList) {
    try {
      const compressed = await compressImage(file);
      draftImages.push(compressed);
    } catch (err) {
      console.error(err);
      showToast(`ไม่สามารถโหลดไฟล์ ${file.name} ได้`);
    }
  }

  renderDraftImages();
  imageInput.value = '';
}

async function handleFormSubmit(event) {
  event.preventDefault();
  if (isSaving) return;
  clearValidation();

  let isValid = true;
  const dateVal = dateInput.value.trim();
  const timeVal = timeInput.value.trim();
  const operatorVal = operatorInput.value.trim();
  const shiftVal = shiftSelect.value;
  const typeVal = typeSelect.value;
  const otherDetailVal = otherTypeInput.value.trim();
  const remarkVal = remarkInput.value.trim();

  if (!dateVal) {
    dateError.textContent = 'กรุณาเลือกวันที่';
    dateInput.classList.add('is-invalid');
    isValid = false;
  }

  if (!timeVal) {
    timeError.textContent = 'กรุณาเลือกเวลา';
    timeInput.classList.add('is-invalid');
    isValid = false;
  }

  if (!operatorVal) {
    operatorError.textContent = 'กรุณากรอกชื่อผู้ปฏิบัติงาน';
    operatorInput.classList.add('is-invalid');
    isValid = false;
  }

  if (typeVal === TYPE_OTHER && !otherDetailVal) {
    otherTypeError.textContent = 'กรุณากรอกข้อมูลเมื่อเลือก Other';
    otherTypeInput.classList.add('is-invalid');
    isValid = false;
  }

  if (!isValid) {
    const firstInvalid = recordForm.querySelector('.is-invalid');
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  const editingId = editingIdInput.value;

  try {
    // 1. Upload any newly added images to Cloudinary (folder: str_cleaning)
    const pendingUploads = draftImages.filter((img) => !img.isUploaded && img.blob);
    if (pendingUploads.length > 0) {
      setSaveButtonState(true, `กำลังอัปโหลดรูป (${pendingUploads.length})...`);
    } else {
      setSaveButtonState(true, 'กำลังบันทึก...');
    }

    const uploadedImages = [];
    for (const img of draftImages) {
      if (img.isUploaded) {
        uploadedImages.push({
          name: img.name || '',
          url: img.url,
          publicId: img.publicId || '',
        });
      } else if (img.blob) {
        const uploaded = await uploadToCloudinary(img);
        uploadedImages.push(uploaded);
      }
    }

    // 2. Save record to Firebase Firestore
    setSaveButtonState(true, 'กำลังบันทึก...');
    const payload = {
      date: dateVal,
      time: timeVal,
      operator: operatorVal,
      shift: shiftVal,
      type: typeVal,
      otherDetail: typeVal === TYPE_OTHER ? otherDetailVal : '',
      images: uploadedImages,
      remark: remarkVal,
      updatedAt: serverTimestamp(),
    };

    if (editingId) {
      await updateDoc(doc(db, COLLECTION_NAME, editingId), payload);
    } else {
      await addDoc(recordsRef, {
        ...payload,
        createdAtMs: Date.now(),
        createdAt: serverTimestamp(),
      });
    }

    // Remember operator & shift for faster next entry
    try {
      localStorage.setItem(LAST_OPERATOR_KEY, operatorVal);
      localStorage.setItem(LAST_SHIFT_KEY, shiftVal);
    } catch {
      // Ignore storage quota / private mode errors
    }

    setSaveButtonState(false, 'Save');
    recordModal.close();
    showToast(editingId ? 'แก้ไขข้อมูลเรียบร้อยแล้ว' : 'บันทึกข้อมูลขึ้น Cloud เรียบร้อยแล้ว');
  } catch (err) {
    console.error('Save failed:', err);
    setSaveButtonState(false, 'Save');
    showToast(err.message || 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 4000);
  }
}

// ===========================
// Export CSV
// ===========================
function exportCSV() {
  if (records.length === 0) {
    showToast('ยังไม่มีข้อมูลสำหรับส่งออก');
    return;
  }

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'ลำดับ',
    'วันที่',
    'เวลา',
    'ผู้ปฏิบัติงาน',
    'Shift',
    'ประเภทงาน',
    'รายละเอียด (Other)',
    'จำนวนรูปภาพ',
    'ลิงก์รูปภาพ',
    'Remark',
  ];

  const rows = records.map((rec, index) => {
    const imgs = Array.isArray(rec.images) ? rec.images : [];
    const imgLinks = imgs.map((i) => i.url || '').filter(Boolean).join(' | ');
    return [
      index + 1,
      formatDateDisplay(rec.date),
      rec.time || '',
      rec.operator || '',
      rec.shift || '',
      rec.type,
      rec.type === TYPE_OTHER ? rec.otherDetail || '' : '',
      imgs.length,
      imgLinks,
      rec.remark || '',
    ];
  });

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `STR_cleaning_${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
}

// ===========================
// Firestore Real-time Subscription
// ===========================
function startRealtimeSync() {
  if (typeof unsubscribeRecords === 'function') {
    unsubscribeRecords();
    unsubscribeRecords = null;
  }

  const q = query(recordsRef, orderBy('createdAtMs', 'asc'));

  unsubscribeRecords = onSnapshot(
    q,
    (snapshot) => {
      if (connectionErrorModal.open) {
        connectionErrorModal.close();
      }
      records = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const normalizedType = data.type === 'STR cleaning' ? TYPE_AIR_COMP : data.type;
        return {
          id: docSnap.id,
          ...data,
          type: normalizedType,
        };
      });
      renderTable();
    },
    (err) => {
      console.error('Firestore listener error:', err);
      showConnectionError(err?.code || err?.message || '');
    }
  );

  if (typeof unsubscribeSettings === 'function') {
    unsubscribeSettings();
    unsubscribeSettings = null;
  }

  unsubscribeSettings = onSnapshot(
    alertSettingsRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        alertSettings = {
          airCompDays: clampAlertDays(data.airCompDays, DEFAULT_ALERT_DAYS.airCompDays),
          rawWaterDays: clampAlertDays(data.rawWaterDays, DEFAULT_ALERT_DAYS.rawWaterDays),
        };
        try {
          localStorage.setItem(ALERT_SETTINGS_STORAGE_KEY, JSON.stringify(alertSettings));
        } catch {
          // Ignore storage errors
        }
        updateTrackers();
      }
    },
    (err) => {
      console.warn('Alert settings sync skipped:', err?.code || err);
    }
  );
}

// ===========================
// Print / Export PDF Report
// ===========================
function printPdfReport() {
  const filtered = getFilteredRecords();
  if (filtered.length === 0) {
    showToast('ยังไม่มีข้อมูลสำหรับพิมพ์รายงาน');
    return;
  }

  const now = new Date();
  printDateText.textContent = `วันที่พิมพ์: ${formatDateDisplay(getTodayISO())} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} น.`;

  const parts = [];
  if (currentFilter !== 'all') parts.push(`ประเภท: ${currentFilter}`);
  if (currentShiftFilter !== 'all') parts.push(`Shift: ${currentShiftFilter}`);
  if (currentDateFrom || currentDateTo) {
    parts.push(`ช่วงวันที่: ${currentDateFrom ? formatDateDisplay(currentDateFrom) : '...'} – ${currentDateTo ? formatDateDisplay(currentDateTo) : '...'}`);
  }
  parts.push(`รวม ${filtered.length} รายการ`);
  printFilterSummary.textContent = parts.join(' • ');

  window.print();
}

// ===========================
// Event Listeners
// ===========================
openGuideBtn.addEventListener('click', () => guideModal.showModal());
closeGuideBtn.addEventListener('click', () => guideModal.close());
printPdfBtn.addEventListener('click', printPdfReport);
openAddModalBtn.addEventListener('click', openAddModal);
emptyAddBtn.addEventListener('click', openAddModal);
exportCsvBtn.addEventListener('click', exportCSV);

toggleFiltersBtn.addEventListener('click', () => {
  const isHidden = extraFiltersPanel.classList.toggle('is-hidden');
  toggleFiltersBtn.setAttribute('aria-expanded', String(!isHidden));
});

function setTypeFilter(typeValue) {
  currentFilter = typeValue;
  filterPills.forEach((p) => {
    p.classList.toggle('is-active', (p.dataset.filter || 'all') === typeValue);
  });
  renderTable();
}

function syncAlertPresetHighlight() {
  const val = clampAlertDays(alertCycleDaysInput.value, 15);
  cyclePresetBtns.forEach((btn) => {
    btn.classList.toggle('is-active', parseInt(btn.dataset.presetDays || '0', 10) === val);
  });
}

function openAlertCycleModal(key) {
  activeAlertCycleKey = key;
  alertCycleSubtitle.textContent = key === 'rawWaterDays' ? TYPE_RAW_WATER : TYPE_AIR_COMP;
  alertCycleDaysInput.value = String(alertSettings[key] || 15);
  syncAlertPresetHighlight();
  alertCycleModal.showModal();
}

trackerAirComp.addEventListener('click', (e) => {
  if (e.target.closest('.cycle-open-btn')) return;
  setTypeFilter(currentFilter === TYPE_AIR_COMP ? 'all' : TYPE_AIR_COMP);
});

trackerAirComp.addEventListener('keydown', (e) => {
  if (e.target.closest('.cycle-open-btn')) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    setTypeFilter(currentFilter === TYPE_AIR_COMP ? 'all' : TYPE_AIR_COMP);
  }
});

trackerRawWater.addEventListener('click', (e) => {
  if (e.target.closest('.cycle-open-btn')) return;
  setTypeFilter(currentFilter === TYPE_RAW_WATER ? 'all' : TYPE_RAW_WATER);
});

trackerRawWater.addEventListener('keydown', (e) => {
  if (e.target.closest('.cycle-open-btn')) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    setTypeFilter(currentFilter === TYPE_RAW_WATER ? 'all' : TYPE_RAW_WATER);
  }
});

cycleOpenBtns.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const key = btn.dataset.cycleTarget;
    if (key) openAlertCycleModal(key);
  });
});

alertCycleMinusBtn.addEventListener('click', () => {
  alertCycleDaysInput.value = String(clampAlertDays(parseInt(alertCycleDaysInput.value || '15', 10) - 1));
  syncAlertPresetHighlight();
});

alertCyclePlusBtn.addEventListener('click', () => {
  alertCycleDaysInput.value = String(clampAlertDays(parseInt(alertCycleDaysInput.value || '15', 10) + 1));
  syncAlertPresetHighlight();
});

alertCycleDaysInput.addEventListener('input', syncAlertPresetHighlight);

cyclePresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    alertCycleDaysInput.value = btn.dataset.presetDays || '15';
    syncAlertPresetHighlight();
  });
});

closeAlertCycleBtn.addEventListener('click', () => alertCycleModal.close());
cancelAlertCycleBtn.addEventListener('click', () => alertCycleModal.close());

alertCycleForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const nextVal = clampAlertDays(alertCycleDaysInput.value, alertSettings[activeAlertCycleKey]);
  persistAlertSettings({ ...alertSettings, [activeAlertCycleKey]: nextVal });
  alertCycleModal.close();
  showToast(`ตั้งค่ารอบแจ้งเตือนเป็น ${nextVal} วันแล้ว`);
});

shiftFilter.addEventListener('change', (e) => {
  currentShiftFilter = e.target.value;
  renderTable();
});

dateFromFilter.addEventListener('change', (e) => {
  currentDateFrom = e.target.value;
  renderTable();
});

dateToFilter.addEventListener('change', (e) => {
  currentDateTo = e.target.value;
  renderTable();
});

clearFiltersBtn.addEventListener('click', () => {
  currentShiftFilter = 'all';
  currentDateFrom = '';
  currentDateTo = '';
  currentSearch = '';
  shiftFilter.value = 'all';
  dateFromFilter.value = '';
  dateToFilter.value = '';
  searchInput.value = '';
  setTypeFilter('all');
});

closeModalBtn.addEventListener('click', closeRecordModal);
cancelModalBtn.addEventListener('click', closeRecordModal);
recordForm.addEventListener('submit', handleFormSubmit);

typeSelect.addEventListener('change', () => syncOtherField(true));
addImageBtn.addEventListener('click', () => imageInput.click());
imageInput.addEventListener('change', (e) => handleImageFiles(e.target.files));

closeLightboxBtn.addEventListener('click', () => lightboxModal.close());
cancelDeleteBtn.addEventListener('click', () => {
  pendingDeleteId = null;
  confirmDeleteModal.close();
});

confirmDeleteBtn.addEventListener('click', async () => {
  if (!pendingDeleteId) {
    confirmDeleteModal.close();
    return;
  }

  const targetId = pendingDeleteId;
  pendingDeleteId = null;
  confirmDeleteBtn.disabled = true;

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, targetId));
    showToast('ลบรายการเรียบร้อยแล้ว');
  } catch (err) {
    console.error('Delete failed:', err);
    showToast('ลบรายการไม่สำเร็จ กรุณาลองใหม่', 3500);
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmDeleteModal.close();
  }
});

enableBackdropDismiss(recordModal);
enableBackdropDismiss(lightboxModal);
enableBackdropDismiss(confirmDeleteModal);
enableBackdropDismiss(connectionErrorModal);
enableBackdropDismiss(guideModal);
enableBackdropDismiss(alertCycleModal);

closeConnectionErrorBtn.addEventListener('click', () => connectionErrorModal.close());
retryConnectionBtn.addEventListener('click', () => {
  connectionErrorModal.close();
  startRealtimeSync();
});

window.addEventListener('offline', () => {
  showConnectionError('อุปกรณ์ออฟไลน์');
});

filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    setTypeFilter(pill.dataset.filter || 'all');
  });
});

searchInput.addEventListener('input', (e) => {
  currentSearch = e.target.value;
  renderTable();
});

// Start real-time Firestore sync
startRealtimeSync();
