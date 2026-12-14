/**
 * RondaKu - Sistem Penjadwalan Giliran Ronda Malam RT Berbasis Web
 * Logika Aplikasi & Pengendali Antarmuka (Vanilla JavaScript)
 */

// ==========================================
// 1. DATA CONTOH AWAL (SEED DEMO DATA)
// ==========================================
const DEFAULT_PARTICIPANTS = [
  { id: 'p01', name: 'Pak Joko Susilo', houseNumber: 'Blok A1/01' },
  { id: 'p02', name: 'Pak Rudi Hartono', houseNumber: 'Blok A1/05' },
  { id: 'p03', name: 'Pak Bambang Pamungkas', houseNumber: 'Blok A2/03' },
  { id: 'p04', name: 'Pak Agus Setiawan', houseNumber: 'Blok A2/08' },
  { id: 'p05', name: 'Pak Slamet Riyadi', houseNumber: 'Blok B1/02' },
  { id: 'p06', name: 'Pak Hendra Wijaya', houseNumber: 'Blok B1/07' },
  { id: 'p07', name: 'Pak Budi Santoso', houseNumber: 'Blok B2/04' },
  { id: 'p08', name: 'Pak Dwi Cahyono', houseNumber: 'Blok B2/09' },
  { id: 'p09', name: 'Pak Eko Prasetyo', houseNumber: 'Blok C1/01' },
  { id: 'p10', name: 'Pak Fajar Nugroho', houseNumber: 'Blok C1/06' },
  { id: 'p11', name: 'Pak Gunawan Wibowo', houseNumber: 'Blok C2/03' },
  { id: 'p12', name: 'Pak Hari Sudarsono', houseNumber: 'Blok C2/08' },
  { id: 'p13', name: 'Pak Indra Kusuma', houseNumber: 'Blok D1/02' },
  { id: 'p14', name: 'Pak Jaya Perkasa', houseNumber: 'Blok D1/05' },
  { id: 'p15', name: 'Pak Krisna Murti', houseNumber: 'Blok D2/01' },
  { id: 'p16', name: 'Pak Lukman Hakim', houseNumber: 'Blok D2/06' },
  { id: 'p17', name: 'Pak Mulyadi', houseNumber: 'Blok D3/02' },
  { id: 'p18', name: 'Pak Nanang Hidayat', houseNumber: 'Blok D3/07' }
];

const DEFAULT_UNAVAILABLE = {
  'p01': ['2026-11-05', '2026-11-12'],
  'p02': ['2026-11-08'],
  'p07': ['2026-11-14', '2026-11-15'],
  'p05': ['2026-11-20']
};

const DEFAULT_SETTINGS = {
  month: 11, // November
  year: 2026,
  slotsPerNight: 2,
  dutyDaysType: 'all', // 'all' or 'custom'
  customDays: [0, 1, 2, 3, 4, 5, 6] // 0=Minggu, 1=Senin, ..., 6=Sabtu
};

// ==========================================
// 2. HELPER FORMATTING & DATE UTILITIES
// ==========================================
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

const DAY_NAMES = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
];

function formatDateID(dateStr, withDay = false) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  const dateObj = new Date(y, m - 1, d);
  const dayName = DAY_NAMES[dateObj.getDay()];
  const monthName = MONTH_NAMES_SHORT[m - 1];
  const dateFormatted = `${d} ${monthName} ${y}`;
  return withDay ? `${dayName}, ${dateFormatted}` : dateFormatted;
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

// ==========================================
// 3. CORE SCHEDULING ALGORITHM (DETERMINISTIC)
// ==========================================
/**
 * Aturan Penjadwalan Otomatis:
 * 1. Tiap malam, pilih petugas dari peserta yang tidak berhalangan pada tanggal itu.
 * 2. Utamakan peserta yang jumlah gilirannya paling sedikit sejauh ini (greedy balancing).
 * 3. Jika sama, utamakan yang terakhir bertugas paling lama, lalu urutan dalam daftar.
 * 4. Hindari menjadwalkan orang yang sama di dua malam berturut-turut jika ada pilihan lain.
 * 5. Jika peserta yang tersedia kurang dari jumlah petugas, jangan memaksa. Biarkan slot kosong & tampilkan peringatan.
 */
function generateSchedule({
  participants,
  unavailableMap = {},
  year,
  month,
  slotsPerNight = 2,
  dutyDaysType = 'all',
  customDays = [0, 1, 2, 3, 4, 5, 6]
}) {
  const daysInMonth = getDaysInMonth(year, month);
  const schedule = [];
  const dutyCounts = {};
  const lastAssignedIndex = {};

  participants.forEach(p => {
    dutyCounts[p.id] = 0;
    lastAssignedIndex[p.id] = -999;
  });

  const activeDays = dutyDaysType === 'all' ? [0, 1, 2, 3, 4, 5, 6] : customDays;
  const datesToSchedule = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month - 1, d);
    const dayOfWeek = dateObj.getDay();
    if (activeDays.includes(dayOfWeek)) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      datesToSchedule.push({ dayNumber: d, dateStr, dayOfWeek });
    }
  }

  const warnings = [];

  datesToSchedule.forEach((dutyDate, dateIndex) => {
    const assignedTonight = [];
    const needed = slotsPerNight;

    for (let slot = 0; slot < needed; slot++) {
      // Saring kandidat:
      // a. Belum ditugaskan malam ini
      // b. Tidak sedang berhalangan di tanggal ini
      const candidates = participants.filter(p => {
        if (assignedTonight.some(a => a.id === p.id)) return false;
        const unavailList = unavailableMap[p.id] || [];
        if (unavailList.includes(dutyDate.dateStr)) return false;
        return true;
      });

      if (candidates.length === 0) {
        break; // Tidak ada lagi warga yang dapat bertugas
      }

      // Pemilihan deterministik bertingkat:
      const sorted = [...candidates].sort((a, b) => {
        // 1. Hindari berturut-turut (jika bertugas tepat di malam sebelumnya: penalti 1 vs 0)
        const workedPrevA = lastAssignedIndex[a.id] === dateIndex - 1 ? 1 : 0;
        const workedPrevB = lastAssignedIndex[b.id] === dateIndex - 1 ? 1 : 0;
        if (workedPrevA !== workedPrevB) {
          return workedPrevA - workedPrevB;
        }

        // 2. Utamakan yang jumlah gilirannya paling sedikit sejauh ini
        const countDiff = dutyCounts[a.id] - dutyCounts[b.id];
        if (countDiff !== 0) {
          return countDiff;
        }

        // 3. Utamakan yang terakhir bertugas paling lama (lastAssignedIndex terkecil)
        const lastAssignedDiff = lastAssignedIndex[a.id] - lastAssignedIndex[b.id];
        if (lastAssignedDiff !== 0) {
          return lastAssignedDiff;
        }

        // 4. Urutan stabil dalam daftar peserta
        const idxA = participants.findIndex(p => p.id === a.id);
        const idxB = participants.findIndex(p => p.id === b.id);
        return idxA - idxB;
      });

      const selected = sorted[0];
      assignedTonight.push({
        id: selected.id,
        name: selected.name,
        houseNumber: selected.houseNumber
      });
      dutyCounts[selected.id]++;
      lastAssignedIndex[selected.id] = dateIndex;
    }

    const shortfall = needed - assignedTonight.length;
    if (shortfall > 0) {
      warnings.push({
        date: dutyDate.dateStr,
        dayNumber: dutyDate.dayNumber,
        shortfall,
        assignedCount: assignedTonight.length,
        requiredCount: needed
      });
    }

    schedule.push({
      date: dutyDate.dateStr,
      dayNumber: dutyDate.dayNumber,
      dayOfWeek: dutyDate.dayOfWeek,
      assigned: assignedTonight,
      shortfall
    });
  });

  const countsArray = Object.values(dutyCounts);
  const minDuties = countsArray.length > 0 ? Math.min(...countsArray) : 0;
  const maxDuties = countsArray.length > 0 ? Math.max(...countsArray) : 0;
  const difference = maxDuties - minDuties;

  return {
    schedule,
    dutyCounts,
    warnings,
    stats: {
      minDuties,
      maxDuties,
      difference,
      scheduledNights: datesToSchedule.length,
      totalSlots: datesToSchedule.length * slotsPerNight,
      filledSlots: Object.values(dutyCounts).reduce((a, b) => a + b, 0),
      emptySlots: warnings.reduce((sum, w) => sum + w.shortfall, 0)
    }
  };
}

// ==========================================
// 4. STATE MANAGEMENT & LOCAL STORAGE
// ==========================================
class RondaKuState {
  constructor() {
    this.participants = JSON.parse(JSON.stringify(DEFAULT_PARTICIPANTS));
    this.unavailable = JSON.parse(JSON.stringify(DEFAULT_UNAVAILABLE));
    this.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    this.currentRole = 'pengurus';
    this.selectedResidentId = this.participants[0]?.id || '';
    this.swapHistory = [];
    this.schedule = [];
    this.warnings = [];
    this.currentTab = 'dashboard';
    this.calendarViewMode = 'calendar';

    this.loadState();
  }

  loadState() {
    try {
      const savedRole = localStorage.getItem('rondaku_role');
      if (savedRole && savedRole !== 'undefined' && savedRole !== 'null') {
        this.currentRole = savedRole;
      }

      const savedResident = localStorage.getItem('rondaku_selected_resident');
      if (savedResident && savedResident !== 'undefined' && savedResident !== 'null') {
        this.selectedResidentId = savedResident;
      }

      const savedParticipants = localStorage.getItem('rondaku_participants');
      if (savedParticipants) {
        const parsed = JSON.parse(savedParticipants);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.participants = parsed;
        }
      }

      // Pastikan selectedResidentId valid di dalam daftar peserta
      if (!this.participants.some(p => p.id === this.selectedResidentId)) {
        this.selectedResidentId = this.participants[0]?.id || '';
      }

      const savedUnavailable = localStorage.getItem('rondaku_unavailable');
      if (savedUnavailable) {
        this.unavailable = JSON.parse(savedUnavailable);
      }

      const savedSettings = localStorage.getItem('rondaku_settings');
      if (savedSettings) {
        this.settings = JSON.parse(savedSettings);
      }

      const savedSwapHistory = localStorage.getItem('rondaku_swap_history');
      if (savedSwapHistory) {
        this.swapHistory = JSON.parse(savedSwapHistory);
      }

      const savedSchedule = localStorage.getItem('rondaku_schedule');
      const savedWarnings = localStorage.getItem('rondaku_warnings');
      if (savedSchedule) {
        this.schedule = JSON.parse(savedSchedule);
        this.warnings = savedWarnings ? JSON.parse(savedWarnings) : [];
      } else {
        this.recalculateSchedule();
      }
    } catch (e) {
      console.error('Error loading state, restoring defaults:', e);
      this.resetToDefaults();
    }
  }

  save() {
    try {
      localStorage.setItem('rondaku_participants', JSON.stringify(this.participants));
      localStorage.setItem('rondaku_unavailable', JSON.stringify(this.unavailable));
      localStorage.setItem('rondaku_settings', JSON.stringify(this.settings));
      localStorage.setItem('rondaku_schedule', JSON.stringify(this.schedule));
      localStorage.setItem('rondaku_warnings', JSON.stringify(this.warnings));
      localStorage.setItem('rondaku_swap_history', JSON.stringify(this.swapHistory));
      localStorage.setItem('rondaku_role', this.currentRole);
      localStorage.setItem('rondaku_selected_resident', this.selectedResidentId);
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  resetToDefaults() {
    try {
      localStorage.removeItem('rondaku_participants');
      localStorage.removeItem('rondaku_unavailable');
      localStorage.removeItem('rondaku_settings');
      localStorage.removeItem('rondaku_schedule');
      localStorage.removeItem('rondaku_warnings');
      localStorage.removeItem('rondaku_swap_history');
      localStorage.removeItem('rondaku_role');
      localStorage.removeItem('rondaku_selected_resident');
    } catch (e) {}

    this.participants = JSON.parse(JSON.stringify(DEFAULT_PARTICIPANTS));
    this.unavailable = JSON.parse(JSON.stringify(DEFAULT_UNAVAILABLE));
    this.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    this.swapHistory = [];
    this.selectedResidentId = this.participants[0]?.id || '';
    this.currentRole = 'pengurus';
    this.currentTab = 'dashboard';
    this.calendarViewMode = 'calendar';
    this.recalculateSchedule();
    this.save();
  }

  recalculateSchedule() {
    const res = generateSchedule({
      participants: this.participants,
      unavailableMap: this.unavailable,
      year: this.settings.year,
      month: this.settings.month,
      slotsPerNight: this.settings.slotsPerNight,
      dutyDaysType: this.settings.dutyDaysType,
      customDays: this.settings.customDays
    });

    this.schedule = res.schedule;
    this.warnings = res.warnings;
    this.stats = res.stats;
    this.save();
  }

  getDutyCountForResident(residentId) {
    let count = 0;
    this.schedule.forEach(night => {
      if (night.assigned.some(p => p.id === residentId)) {
        count++;
      }
    });
    return count;
  }

  getDutySummary() {
    const counts = {};
    this.participants.forEach(p => {
      counts[p.id] = 0;
    });

    this.schedule.forEach(night => {
      night.assigned.forEach(p => {
        if (counts[p.id] !== undefined) {
          counts[p.id]++;
        }
      });
    });

    const entries = this.participants.map(p => ({
      ...p,
      duties: counts[p.id] || 0
    }));

    const dutyValues = entries.map(e => e.duties);
    const minDuties = dutyValues.length > 0 ? Math.min(...dutyValues) : 0;
    const maxDuties = dutyValues.length > 0 ? Math.max(...dutyValues) : 0;

    const mostDuties = entries.filter(e => e.duties === maxDuties);
    const leastDuties = entries.filter(e => e.duties === minDuties);

    return {
      entries,
      minDuties,
      maxDuties,
      difference: maxDuties - minDuties,
      mostDuties,
      leastDuties
    };
  }

  // Pengurus: Tambah Peserta
  addParticipant(name, houseNumber) {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newParticipant = { id, name: name.trim(), houseNumber: houseNumber.trim() };
    this.participants.push(newParticipant);
    this.save();
    return newParticipant;
  }

  // Pengurus: Ubah Peserta
  updateParticipant(id, name, houseNumber) {
    const idx = this.participants.findIndex(p => p.id === id);
    if (idx !== -1) {
      this.participants[idx].name = name.trim();
      this.participants[idx].houseNumber = houseNumber.trim();
      // Perbarui juga data di jadwal saat ini
      this.schedule.forEach(night => {
        night.assigned.forEach(p => {
          if (p.id === id) {
            p.name = name.trim();
            p.houseNumber = houseNumber.trim();
          }
        });
      });
      this.save();
      return true;
    }
    return false;
  }

  // Pengurus: Hapus Peserta
  deleteParticipant(id) {
    this.participants = this.participants.filter(p => p.id !== id);
    delete this.unavailable[id];
    // Hapus dari slot jadwal saat ini
    this.schedule.forEach(night => {
      night.assigned = night.assigned.filter(p => p.id !== id);
      night.shortfall = Math.max(0, this.settings.slotsPerNight - night.assigned.length);
    });
    if (this.selectedResidentId === id && this.participants.length > 0) {
      this.selectedResidentId = this.participants[0].id;
    }
    this.save();
  }

  // Pengurus: Tambah Tanggal Berhalangan
  addUnavailableDate(participantId, dateStr) {
    if (!this.unavailable[participantId]) {
      this.unavailable[participantId] = [];
    }
    if (!this.unavailable[participantId].includes(dateStr)) {
      this.unavailable[participantId].push(dateStr);
      this.unavailable[participantId].sort();
      this.save();
    }
  }

  // Pengurus: Hapus Tanggal Berhalangan
  removeUnavailableDate(participantId, dateStr) {
    if (this.unavailable[participantId]) {
      this.unavailable[participantId] = this.unavailable[participantId].filter(d => d !== dateStr);
      this.save();
    }
  }

  // Pengurus: Ubah Manual Giliran Pada Suatu Malam
  manualReplaceDuty(dateStr, oldResidentId, newResidentId) {
    const night = this.schedule.find(s => s.date === dateStr);
    if (!night) return { success: false, message: 'Tanggal tidak ditemukan dalam jadwal.' };

    const newResident = this.participants.find(p => p.id === newResidentId);
    if (!newResident) return { success: false, message: 'Warga pengganti tidak valid.' };

    // Cek apakah warga baru sudah ada di malam yang sama
    if (night.assigned.some(p => p.id === newResidentId)) {
      return { success: false, message: `${newResident.name} sudah terjadwal bertugas pada malam ${formatDateID(dateStr)}.` };
    }

    // Cek apakah berhalangan
    const isUnavail = (this.unavailable[newResidentId] || []).includes(dateStr);
    if (isUnavail) {
      return {
        success: false,
        warning: true,
        message: `PERINGATAN: ${newResident.name} tercatat BERHALANGAN pada ${formatDateID(dateStr)}. Apakah Anda yakin tetap ingin menugaskannya?`
      };
    }

    // Eksekusi penggantian
    const slotIdx = night.assigned.findIndex(p => p.id === oldResidentId);
    if (slotIdx !== -1) {
      night.assigned[slotIdx] = {
        id: newResident.id,
        name: newResident.name,
        houseNumber: newResident.houseNumber
      };
    } else {
      // Jika mengisi slot kosong
      night.assigned.push({
        id: newResident.id,
        name: newResident.name,
        houseNumber: newResident.houseNumber
      });
      night.shortfall = Math.max(0, this.settings.slotsPerNight - night.assigned.length);
    }

    this.save();
    return { success: true, message: `Petugas berhasil diubah menjadi ${newResident.name}.` };
  }

  // Pengurus: Tukar Giliran Antara Dua Warga
  swapDuties({ residentAId, dateA, residentBId, dateB, notes = '' }) {
    const nightA = this.schedule.find(s => s.date === dateA);
    const nightB = this.schedule.find(s => s.date === dateB);

    if (!nightA || !nightB) {
      return { success: false, message: 'Tanggal penugasan tidak valid.' };
    }

    const resA = this.participants.find(p => p.id === residentAId);
    const resB = this.participants.find(p => p.id === residentBId);

    if (!resA || !resB) {
      return { success: false, message: 'Data warga tidak ditemukan.' };
    }

    // Validasi apakah A sudah ada di Tanggal B
    if (dateA !== dateB && nightB.assigned.some(p => p.id === residentAId)) {
      return { success: false, message: `${resA.name} sudah memiliki jadwal ronda di tanggal ${formatDateID(dateB)}.` };
    }

    // Validasi apakah B sudah ada di Tanggal A
    if (dateA !== dateB && nightA.assigned.some(p => p.id === residentBId)) {
      return { success: false, message: `${resB.name} sudah memiliki jadwal ronda di tanggal ${formatDateID(dateA)}.` };
    }

    // Validasi tanggal berhalangan
    const aUnavailAtB = (this.unavailable[residentAId] || []).includes(dateB);
    const bUnavailAtA = (this.unavailable[residentBId] || []).includes(dateA);

    if (aUnavailAtB || bUnavailAtA) {
      const issues = [];
      if (aUnavailAtB) issues.push(`${resA.name} berhalangan pada ${formatDateID(dateB)}`);
      if (bUnavailAtA) issues.push(`${resB.name} berhalangan pada ${formatDateID(dateA)}`);
      return {
        success: false,
        warning: true,
        message: `PERINGATAN: ${issues.join(' dan ')}. Penukaran tidak disarankan.`
      };
    }

    // Lakukan pertukaran slot
    const slotIdxA = nightA.assigned.findIndex(p => p.id === residentAId);
    const slotIdxB = nightB.assigned.findIndex(p => p.id === residentBId);

    if (slotIdxA === -1 || slotIdxB === -1) {
      return { success: false, message: 'Posisi giliran tidak ditemukan pada tanggal terkait.' };
    }

    nightA.assigned[slotIdxA] = { id: resB.id, name: resB.name, houseNumber: resB.houseNumber };
    nightB.assigned[slotIdxB] = { id: resA.id, name: resA.name, houseNumber: resA.houseNumber };

    // Catat ke riwayat
    const now = new Date();
    const recordedAt = `${now.getDate()} ${MONTH_NAMES_SHORT[now.getMonth()]} ${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    this.swapHistory.unshift({
      id: 'sw_' + Date.now(),
      recordedAt,
      residentA: { id: resA.id, name: resA.name, houseNumber: resA.houseNumber },
      dateA,
      residentB: { id: resB.id, name: resB.name, houseNumber: resB.houseNumber },
      dateB,
      notes: notes || 'Tukar giliran ronda'
    });

    this.save();
    return { success: true, message: `Sukses! Giliran antara ${resA.name} dan ${resB.name} berhasil ditukar.` };
  }
}

// Global instance
const appState = new RondaKuState();
window.appState = appState;

// ==========================================
// 5. UI CONTROLLERS & RENDERING ENGINE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  setupNavigation();
  setupRoleSwitcher();
  setupModalHandlers();
  renderApp();
}

function setupRoleSwitcher() {
  const rolePengurusBtn = document.getElementById('btn-role-pengurus');
  const roleWargaBtn = document.getElementById('btn-role-warga');
  const residentSelectorContainer = document.getElementById('resident-selector-container');
  const residentSelect = document.getElementById('resident-select');

  function updateRoleButtons() {
    const isPengurus = appState.currentRole === 'pengurus';
    
    // Style active buttons with strong contrast and accessible states
    if (isPengurus) {
      rolePengurusBtn.className = 'px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-800 text-white shadow-sm ring-2 ring-emerald-500 focus:outline-none';
      rolePengurusBtn.setAttribute('aria-pressed', 'true');
      roleWargaBtn.className = 'px-4 py-2 text-sm font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition focus:outline-none';
      roleWargaBtn.setAttribute('aria-pressed', 'false');
      residentSelectorContainer.classList.add('hidden');
    } else {
      roleWargaBtn.className = 'px-4 py-2 text-sm font-semibold rounded-lg bg-blue-800 text-white shadow-sm ring-2 ring-blue-500 focus:outline-none';
      roleWargaBtn.setAttribute('aria-pressed', 'true');
      rolePengurusBtn.className = 'px-4 py-2 text-sm font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition focus:outline-none';
      rolePengurusBtn.setAttribute('aria-pressed', 'false');
      residentSelectorContainer.classList.remove('hidden');
    }

    // Populate resident select dropdown
    residentSelect.innerHTML = appState.participants.map(p => `
      <option value="${p.id}" ${p.id === appState.selectedResidentId ? 'selected' : ''}>
        ${p.name} (${p.houseNumber})
      </option>
    `).join('');

    // Toggle navigation tab visibility according to role
    const pengurusTabs = document.querySelectorAll('.tab-pengurus-only');
    pengurusTabs.forEach(el => {
      if (isPengurus) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });

    // If current tab is pengurus-only and we switch to warga, switch to jadwal
    if (!isPengurus && (appState.currentTab === 'peserta' || appState.currentTab === 'pengaturan')) {
      appState.currentTab = 'jadwal';
    }
  }

  rolePengurusBtn.addEventListener('click', () => {
    appState.currentRole = 'pengurus';
    appState.save();
    updateRoleButtons();
    renderApp();
  });

  roleWargaBtn.addEventListener('click', () => {
    appState.currentRole = 'warga';
    appState.save();
    updateRoleButtons();
    renderApp();
  });

  residentSelect.addEventListener('change', (e) => {
    appState.selectedResidentId = e.target.value;
    appState.save();
    renderApp();
  });

  updateRoleButtons();
}

function setupNavigation() {
  const navButtons = document.querySelectorAll('[data-tab-target]');
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab-target');
      appState.currentTab = target;
      updateActiveTabStyles();
      renderCurrentTab();
    });
  });

  // Tombol Reset Data Contoh
  const resetBtn = document.getElementById('btn-reset-demo');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('Kembalikan semua data ke data contoh prototipe RT 04 (18 warga & pengaturan awal)?')) {
        appState.resetToDefaults();
        showToast('Data contoh prototipe berhasil dimuat ulang!');
        setupRoleSwitcher();
        renderApp();
      }
    });
  }
}

function updateActiveTabStyles() {
  const navButtons = document.querySelectorAll('[data-tab-target]');
  navButtons.forEach(btn => {
    const target = btn.getAttribute('data-tab-target');
    if (target === appState.currentTab) {
      btn.className = 'tab-btn flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-emerald-700 text-white shadow-sm';
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.className = 'tab-btn flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition';
      btn.removeAttribute('aria-current');
    }
  });
}

function renderApp() {
  updateActiveTabStyles();
  renderCurrentTab();
}

function renderCurrentTab() {
  const mainContainer = document.getElementById('main-tab-content');
  if (!mainContainer) return;

  switch (appState.currentTab) {
    case 'dashboard':
      renderDashboard(mainContainer);
      break;
    case 'jadwal':
      renderJadwal(mainContainer);
      break;
    case 'peserta':
      renderPeserta(mainContainer);
      break;
    case 'pengaturan':
      renderPengaturan(mainContainer);
      break;
    case 'riwayat':
      renderRiwayat(mainContainer);
      break;
    default:
      renderDashboard(mainContainer);
  }
}

// ==========================================
// 6. DASHBOARD PENGURUS & WARGA
// ==========================================
function renderDashboard(container) {
  const isPengurus = appState.currentRole === 'pengurus';
  const summary = appState.getDutySummary();
  const monthName = MONTH_NAMES[appState.settings.month - 1];
  const year = appState.settings.year;

  // Tanggal hari ini dan besok
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  let tonightDuty = appState.schedule.find(s => s.date === todayStr);
  let tomorrowDuty = appState.schedule.find(s => s.date === tomorrowStr);

  // Jika malam ini ada di jadwal riil, gunakan itu. Jika tidak, gunakan jadwal pertama di bulan aktif
  const sampleTonight = tonightDuty || appState.schedule[0];

  // Untuk besok malam: pastikan selalu malam setelahnya agar menampilkan dua malam berurutan yang berbeda
  let sampleTomorrow = null;
  if (tonightDuty && tomorrowDuty && tomorrowDuty.date !== tonightDuty.date) {
    sampleTomorrow = tomorrowDuty;
  } else {
    const tonightIdx = appState.schedule.findIndex(s => s.date === sampleTonight?.date);
    sampleTomorrow = (tonightIdx !== -1 && appState.schedule[tonightIdx + 1]) ? appState.schedule[tonightIdx + 1] : appState.schedule[1];
  }

  const totalEmptySlots = appState.warnings.reduce((sum, w) => sum + w.shortfall, 0);

  let residentGreeting = '';
  if (!isPengurus) {
    const resident = appState.participants.find(p => p.id === appState.selectedResidentId);
    const myDuties = appState.schedule.filter(s => s.assigned.some(p => p.id === appState.selectedResidentId));
    
    residentGreeting = `
      <div class="mb-6 p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl shadow-sm">
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 mb-2">
              <span class="w-2 h-2 rounded-full bg-blue-600"></span>
              Profil Warga Aktif
            </span>
            <h2 class="text-xl sm:text-2xl font-bold text-slate-900">Halo, ${resident?.name || 'Warga'}!</h2>
            <p class="text-sm text-slate-600 mt-1">Nomor Rumah: <span class="font-semibold text-slate-800">${resident?.houseNumber || '-'}</span></p>
          </div>
          <div class="text-left sm:text-right bg-white p-3.5 rounded-xl border border-blue-100 shadow-sm min-w-[160px]">
            <p class="text-xs text-slate-500 uppercase tracking-wide font-medium">Beban Giliran Anda</p>
            <p class="text-2xl font-extrabold text-blue-700">${myDuties.length} <span class="text-sm font-normal text-slate-600">Malam</span></p>
            <p class="text-xs text-emerald-700 font-medium mt-0.5">Bulan ${monthName} ${year}</p>
          </div>
        </div>

        ${myDuties.length > 0 ? `
          <div class="mt-4 pt-4 border-t border-blue-200/60">
            <p class="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Jadwal Penugasan Anda Bulan Ini:</p>
            <div class="flex flex-wrap gap-2">
              ${myDuties.map(d => `
                <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold bg-white text-blue-900 border border-blue-300 shadow-xs">
                  <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                  </svg>
                  ${formatDateID(d.date, true)}
                </span>
              `).join('')}
            </div>
          </div>
        ` : `
          <div class="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
            Anda belum dijadwalkan bertugas pada bulan ${monthName} ${year}.
          </div>
        `}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="space-y-6">
      ${residentGreeting}

      <!-- Header Banner / Info Bulan Aktif -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-emerald-700">Periode Jadwal Terpilih</span>
          <h1 class="text-2xl font-bold text-slate-900 flex items-center gap-2 mt-0.5">
            ${monthName} ${year}
            <span class="text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-100 text-emerald-800">
              ${appState.settings.slotsPerNight} Petugas / Malam
            </span>
          </h1>
          <p class="text-sm text-slate-600 mt-1">
            ${appState.settings.dutyDaysType === 'all' ? 'Jadwal berlaku setiap malam (Senin - Minggu)' : 'Jadwal berlaku pada hari tertentu'}
          </p>
        </div>
        <div class="flex items-center gap-2">
          ${isPengurus ? `
            <button id="btn-quick-recalc" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm focus:outline-none min-h-[44px]">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              Susun Ulang Otomatis
            </button>
            <button id="btn-quick-swap" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 focus:outline-none min-h-[44px]">
              <svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
              </svg>
              Catat Tukar Giliran
            </button>
          ` : `
            <button id="btn-view-full-schedule" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 shadow-sm focus:outline-none min-h-[44px]">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
              Lihat Kalender Lengkap
            </button>
          `}
        </div>
      </div>

      <!-- Ringkasan Statistik Kartu (4 Metrik Utama) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- 1. Total Peserta -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Peserta Ronda</span>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
              </svg>
            </div>
          </div>
          <div class="mt-4">
            <p class="text-3xl font-extrabold text-slate-900">${appState.participants.length} <span class="text-sm font-medium text-slate-500">Warga</span></p>
            <p class="text-xs text-slate-600 mt-1">Terdaftar aktif dalam RT</p>
          </div>
        </div>

        <!-- 2. Malam Terjadwal -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Malam Terjadwal</span>
            <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
            </div>
          </div>
          <div class="mt-4">
            <p class="text-3xl font-extrabold text-slate-900">${appState.schedule.length} <span class="text-sm font-medium text-slate-500">Malam</span></p>
            <p class="text-xs text-slate-600 mt-1">${appState.schedule.length * appState.settings.slotsPerNight} total slot giliran</p>
          </div>
        </div>

        <!-- 3. Slot Kosong / Peringatan -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Slot Kosong</span>
            <div class="w-10 h-10 rounded-xl ${totalEmptySlots > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-emerald-700'} flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                ${totalEmptySlots > 0 ? `
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                ` : `
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                `}
              </svg>
            </div>
          </div>
          <div class="mt-4">
            <p class="text-3xl font-extrabold ${totalEmptySlots > 0 ? 'text-amber-600' : 'text-emerald-700'}">
              ${totalEmptySlots} <span class="text-sm font-medium text-slate-500">Slot</span>
            </p>
            <p class="text-xs ${totalEmptySlots > 0 ? 'text-amber-700 font-semibold' : 'text-slate-600'} mt-1">
              ${totalEmptySlots > 0 ? 'Perlu perhatian pengurus' : 'Semua kuota ronda terpenuhi'}
            </p>
          </div>
        </div>

        <!-- 4. Indeks Keadilan Giliran (Target Selisih <= 1) -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Pemerataan Giliran</span>
            <div class="w-10 h-10 rounded-xl ${summary.difference <= 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'} flex items-center justify-center font-bold">
              Δ ${summary.difference}
            </div>
          </div>
          <div class="mt-4">
            <div class="flex items-baseline gap-2">
              <span class="text-3xl font-extrabold text-slate-900">${summary.difference}</span>
              <span class="text-xs px-2 py-0.5 rounded font-semibold ${summary.difference <= 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                ${summary.difference <= 1 ? 'Target Tercapai (≤ 1)' : 'Perlu Evaluasi'}
              </span>
            </div>
            <p class="text-xs text-slate-600 mt-1">
              Maks: <strong>${summary.maxDuties}x</strong> | Min: <strong>${summary.minDuties}x</strong>
            </p>
          </div>
        </div>
      </div>

      <!-- Jadwal Petugas Malam Ini & Besok -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Malam Ini -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
          <div class="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-full -mr-6 -mt-6 pointer-events-none" aria-hidden="true"></div>
          <div class="flex items-center justify-between mb-3">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-900">
              <svg class="w-3.5 h-3.5 text-indigo-600" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"></path>
              </svg>
              Petugas Malam Ini
            </span>
            <span class="text-xs font-semibold text-slate-700">
              ${sampleTonight ? formatDateID(sampleTonight.date, true) : 'Tidak ada jadwal'}
            </span>
          </div>

          <div class="space-y-2 mt-4">
            ${sampleTonight && sampleTonight.assigned.length > 0 ? sampleTonight.assigned.map((p, idx) => `
              <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                    ${idx + 1}
                  </div>
                  <div>
                    <p class="text-sm font-bold text-slate-900">${p.name}</p>
                    <p class="text-xs text-slate-500">${p.houseNumber}</p>
                  </div>
                </div>
                <span class="text-xs px-2.5 py-1 bg-white font-medium border border-slate-200 rounded-lg text-slate-700">
                  Petugas Ronda
                </span>
              </div>
            `).join('') : `
              <div class="p-4 bg-amber-50 rounded-xl text-xs text-amber-800 text-center">
                Belum ada petugas yang dijadwalkan untuk malam ini.
              </div>
            `}
          </div>
        </div>

        <!-- Besok Malam -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
          <div class="absolute top-0 right-0 w-24 h-24 bg-teal-50 rounded-full -mr-6 -mt-6 pointer-events-none" aria-hidden="true"></div>
          <div class="flex items-center justify-between mb-3">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-900">
              <svg class="w-3.5 h-3.5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path>
              </svg>
              Petugas Besok Malam
            </span>
            <span class="text-xs font-semibold text-slate-700">
              ${sampleTomorrow ? formatDateID(sampleTomorrow.date, true) : 'Tidak ada jadwal'}
            </span>
          </div>

          <div class="space-y-2 mt-4">
            ${sampleTomorrow && sampleTomorrow.assigned.length > 0 ? sampleTomorrow.assigned.map((p, idx) => `
              <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold text-xs">
                    ${idx + 1}
                  </div>
                  <div>
                    <p class="text-sm font-bold text-slate-900">${p.name}</p>
                    <p class="text-xs text-slate-500">${p.houseNumber}</p>
                  </div>
                </div>
                <span class="text-xs px-2.5 py-1 bg-white font-medium border border-slate-200 rounded-lg text-slate-700">
                  Petugas Ronda
                </span>
              </div>
            `).join('') : `
              <div class="p-4 bg-amber-50 rounded-xl text-xs text-amber-800 text-center">
                Belum ada petugas yang dijadwalkan untuk besok malam.
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- Ringkasan Transparansi Beban Giliran Seluruh Warga -->
      <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 class="text-lg font-bold text-slate-900">Distribusi Giliran Warga RT</h2>
            <p class="text-xs text-slate-600">Transparansi jumlah penugasan ronda antarwarga pada bulan ${monthName} ${year}</p>
          </div>
          <span class="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg inline-flex items-center gap-1">
            <svg class="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
            </svg>
            Selisih Maks - Min: ${summary.difference} kali
          </span>
        </div>

        <div class="mt-4 overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 border-y border-slate-200 text-slate-700 text-xs font-semibold uppercase">
                <th class="py-3 px-4">Nama Warga</th>
                <th class="py-3 px-4">Nomor Rumah</th>
                <th class="py-3 px-4 text-center">Jumlah Giliran</th>
                <th class="py-3 px-4 text-center">Status Pembagian</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${summary.entries.map(e => {
                const isSelected = !isPengurus && e.id === appState.selectedResidentId;
                return `
                  <tr class="${isSelected ? 'bg-blue-50/80 font-semibold' : 'hover:bg-slate-50/80'} transition">
                    <td class="py-3 px-4 font-medium text-slate-900 flex items-center gap-2">
                      ${e.name}
                      ${isSelected ? '<span class="text-xs bg-blue-700 text-white px-2 py-0.5 rounded-full">Anda</span>' : ''}
                    </td>
                    <td class="py-3 px-4 text-slate-600">${e.houseNumber}</td>
                    <td class="py-3 px-4 text-center">
                      <span class="inline-flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm bg-slate-100 text-slate-800">
                        ${e.duties}x
                      </span>
                    </td>
                    <td class="py-3 px-4 text-center">
                      <span class="text-xs px-2.5 py-1 rounded-full font-medium ${
                        e.duties === summary.maxDuties ? 'bg-blue-100 text-blue-800' :
                        e.duties === summary.minDuties ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                      }">
                        ${e.duties === summary.maxDuties ? 'Giliran Terbanyak' : e.duties === summary.minDuties ? 'Giliran Terkecil' : 'Rata-rata'}
                      </span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Attach quick button listeners
  const quickRecalc = document.getElementById('btn-quick-recalc');
  if (quickRecalc) {
    quickRecalc.addEventListener('click', () => {
      appState.recalculateSchedule();
      showToast('Jadwal bulan ini berhasil disusun ulang secara otomatis!');
      renderApp();
    });
  }

  const quickSwap = document.getElementById('btn-quick-swap');
  if (quickSwap) {
    quickSwap.addEventListener('click', () => {
      openSwapModal();
    });
  }

  const viewFullSchedule = document.getElementById('btn-view-full-schedule');
  if (viewFullSchedule) {
    viewFullSchedule.addEventListener('click', () => {
      appState.currentTab = 'jadwal';
      renderApp();
    });
  }
}

// ==========================================
// 7. HALAMAN JADWAL RONDA
// ==========================================
function renderJadwal(container) {
  const isPengurus = appState.currentRole === 'pengurus';
  const monthName = MONTH_NAMES[appState.settings.month - 1];
  const year = appState.settings.year;
  const totalEmptySlots = appState.warnings.reduce((sum, w) => sum + w.shortfall, 0);

  // Penjelasan Aturan Penjadwalan Sesuai Arahan Pengguna
  const explanationBox = `
    <div class="p-4 sm:p-5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-slate-800">
      <div class="flex items-start gap-3">
        <div class="p-2 bg-emerald-700 text-white rounded-xl mt-0.5" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
        </div>
        <div class="space-y-1.5 flex-1 text-sm">
          <h2 class="font-bold text-slate-900 text-base">Aturan Penyusunan Jadwal Otomatis (RondaKu)</h2>
          <p class="text-slate-700 leading-relaxed">
            Sistem membuat jadwal satu bulan secara <strong>deterministik tanpa acak</strong> (hasil selalu sama untuk masukan yang sama):
          </p>
          <ul class="list-disc pl-5 space-y-1 text-slate-700">
            <li><strong>Bebas Berhalangan:</strong> Petugas hanya dipilih dari peserta yang tidak tercatat berhalangan pada tanggal tersebut.</li>
            <li><strong>Pemerataan Beban:</strong> Mengutamakan peserta dengan jumlah giliran paling sedikit sejauh ini (selisih terjaga ≤ 1).</li>
            <li><strong>Prioritas Istirahat:</strong> Jika jumlah giliran sama, mengutamakan yang paling lama belum bertugas, lalu berdasarkan urutan daftar warga.</li>
            <li><strong>Jeda Malam:</strong> Menghindari penugasan peserta yang sama di dua malam berturut-turut bila masih ada pilihan warga lain.</li>
            <li><strong>Kuota Transparan:</strong> Bila warga yang tersedia kurang dari kebutuhan petugas, slot dibiarkan kosong dan sistem menampilkan peringatan resmi.</li>
          </ul>
        </div>
      </div>
    </div>
  `;

  // Warning banner bila ada slot kosong
  let warningBanner = '';
  if (appState.warnings.length > 0) {
    warningBanner = `
      <div class="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl text-amber-900">
        <div class="flex items-center gap-2 font-bold mb-1">
          <svg class="w-5 h-5 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
          </svg>
          Peringatan: Terdapat ${totalEmptySlots} Slot Ronda Kosong!
        </div>
        <p class="text-xs text-amber-800 mb-2">Warga yang tersedia tidak mencukupi kuota pada tanggal berikut karena berhalangan bersamaan:</p>
        <div class="flex flex-wrap gap-2">
          ${appState.warnings.map(w => `
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white text-xs font-bold border border-amber-300 text-amber-900">
              📅 ${formatDateID(w.date)}: Kurang ${w.shortfall} Petugas (Terisi ${w.assignedCount}/${w.requiredCount})
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="space-y-6">
      ${explanationBox}
      ${warningBanner}

      <!-- Control Bar: Toggle Tampilan (Kalender vs Tabel) & Aksi Pengurus -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div class="flex items-center gap-3">
          <h1 class="text-xl font-bold text-slate-900">Jadwal Ronda: ${monthName} ${year}</h1>
          <span class="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-semibold text-slate-700">
            ${appState.schedule.length} Malam Ronda
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- View Switcher -->
          <div class="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200" role="group" aria-label="Mode Tampilan">
            <button id="view-calendar-btn" class="px-3.5 py-1.5 text-xs font-semibold rounded-lg ${appState.calendarViewMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
              Kalender
            </button>
            <button id="view-table-btn" class="px-3.5 py-1.5 text-xs font-semibold rounded-lg ${appState.calendarViewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
              Tabel
            </button>
          </div>

          ${isPengurus ? `
            <button id="btn-recreate-schedule" class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm min-h-[44px]">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              Buat Ulang Otomatis
            </button>
            <button id="btn-open-swap-modal" class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 min-h-[44px]">
              <svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
              </svg>
              Tukar Giliran
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Content View: Kalender atau Tabel -->
      <div id="schedule-display-container">
        ${appState.calendarViewMode === 'calendar' ? getCalendarViewHTML() : getTableViewHTML()}
      </div>
    </div>
  `;

  // Attach view toggle listeners
  document.getElementById('view-calendar-btn').addEventListener('click', () => {
    appState.calendarViewMode = 'calendar';
    renderJadwal(container);
  });
  document.getElementById('view-table-btn').addEventListener('click', () => {
    appState.calendarViewMode = 'table';
    renderJadwal(container);
  });

  if (isPengurus) {
    const recalcBtn = document.getElementById('btn-recreate-schedule');
    if (recalcBtn) {
      recalcBtn.addEventListener('click', () => {
        if (confirm('Susun ulang seluruh jadwal otomatis satu bulan ini?')) {
          appState.recalculateSchedule();
          showToast('Jadwal baru berhasil dibuat secara otomatis!');
          renderJadwal(container);
        }
      });
    }

    const swapBtn = document.getElementById('btn-open-swap-modal');
    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        openSwapModal();
      });
    }

    // Attach row/card action buttons (Ubah Manual)
    attachScheduleActionListeners();
  }
}

function getCalendarViewHTML() {
  const isPengurus = appState.currentRole === 'pengurus';
  const year = appState.settings.year;
  const month = appState.settings.month;
  const daysInMonth = getDaysInMonth(year, month);
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0 = Minggu

  const dayHeaders = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  let cells = [];
  // Empty cells before 1st day of month
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(`<div class="min-h-[110px] bg-slate-50/50 rounded-xl border border-slate-100 hidden sm:block"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const scheduleItem = appState.schedule.find(s => s.date === dateStr);
    
    // Cek apakah warga yang login bertugas hari ini
    const isMyDuty = !isPengurus && scheduleItem && scheduleItem.assigned.some(p => p.id === appState.selectedResidentId);

    if (!scheduleItem) {
      // Hari tidak aktif ronda
      cells.push(`
        <div class="min-h-[90px] sm:min-h-[110px] p-2.5 bg-slate-50/60 rounded-xl border border-slate-200/60 flex flex-col justify-between opacity-60">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-400">
              <span class="sm:hidden font-normal mr-1">${DAY_NAMES[new Date(year, month - 1, day).getDay()]},</span>${day} ${MONTH_NAMES_SHORT[month - 1]}
            </span>
            <span class="text-[10px] text-slate-400">Libur Ronda</span>
          </div>
        </div>
      `);
      continue;
    }

    const isShortfall = scheduleItem.shortfall > 0;

    cells.push(`
      <div class="min-h-[110px] sm:min-h-[120px] p-2.5 rounded-xl border flex flex-col justify-between transition ${
        isMyDuty ? 'bg-blue-50 border-2 border-blue-500 shadow-sm' :
        isShortfall ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-slate-200 hover:border-slate-300'
      }">
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-xs font-bold ${isMyDuty ? 'text-blue-900 bg-blue-200 px-1.5 py-0.5 rounded' : 'text-slate-800'}">
              <span class="sm:hidden font-semibold text-slate-500 mr-1">${DAY_NAMES[scheduleItem.dayOfWeek]},</span>${day} ${MONTH_NAMES_SHORT[month - 1]}
            </span>
            ${isMyDuty ? `
              <span class="text-[10px] font-bold text-white bg-blue-700 px-1.5 py-0.5 rounded-full">Giliran Anda</span>
            ` : isShortfall ? `
              <span class="text-[10px] font-bold text-amber-800 bg-amber-200 px-1 py-0.5 rounded">Kurang ${scheduleItem.shortfall}</span>
            ` : ''}
          </div>

          <div class="space-y-1">
            ${scheduleItem.assigned.map(p => {
              const isMe = !isPengurus && p.id === appState.selectedResidentId;
              return `
                <div class="p-1 rounded text-xs leading-tight ${isMe ? 'bg-blue-600 text-white font-bold' : 'bg-slate-100 text-slate-800'} flex items-center justify-between">
                  <span class="truncate">${p.name}</span>
                  <span class="text-[10px] opacity-80 shrink-0 ml-1">${p.houseNumber}</span>
                </div>
              `;
            }).join('')}

            ${isShortfall ? `
              <div class="p-1 rounded text-[11px] bg-amber-200/70 text-amber-900 font-medium text-center">
                ⚠️ Slot Kosong (${scheduleItem.shortfall})
              </div>
            ` : ''}
          </div>
        </div>

        ${isPengurus ? `
          <div class="mt-2 pt-1 border-t border-slate-100 flex items-center justify-end gap-1">
            <button class="btn-edit-manual text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 p-1 rounded hover:bg-emerald-50" data-date="${dateStr}" title="Ubah Petugas Manual">
              Ubah
            </button>
          </div>
        ` : ''}
      </div>
    `);
  }

  return `
    <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
      <div class="hidden sm:grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">
        ${dayHeaders.map(h => `<div>${h}</div>`).join('')}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-7 gap-2">
        ${cells.join('')}
      </div>
    </div>
  `;
}

function getTableViewHTML() {
  const isPengurus = appState.currentRole === 'pengurus';

  return `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-semibold uppercase">
              <th class="py-3 px-4">Tanggal Ronda</th>
              <th class="py-3 px-4">Hari</th>
              <th class="py-3 px-4">Petugas Bertugas</th>
              <th class="py-3 px-4 text-center">Status</th>
              ${isPengurus ? '<th class="py-3 px-4 text-right">Aksi</th>' : ''}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${appState.schedule.map(item => {
              const isMyNight = !isPengurus && item.assigned.some(p => p.id === appState.selectedResidentId);
              return `
                <tr class="${isMyNight ? 'bg-blue-50/80 font-medium' : 'hover:bg-slate-50/80'} transition">
                  <td class="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                    ${formatDateID(item.date)}
                  </td>
                  <td class="py-3 px-4 text-slate-600 whitespace-nowrap">
                    ${DAY_NAMES[item.dayOfWeek]}
                  </td>
                  <td class="py-3 px-4">
                    <div class="flex flex-wrap gap-1.5">
                      ${item.assigned.map(p => {
                        const isMe = !isPengurus && p.id === appState.selectedResidentId;
                        return `
                          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                            isMe ? 'bg-blue-700 text-white font-bold' : 'bg-slate-100 text-slate-800 border border-slate-200'
                          }">
                            ${p.name} (${p.houseNumber})
                            ${isMe ? '⭐' : ''}
                          </span>
                        `;
                      }).join('')}
                      ${item.shortfall > 0 ? `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          ⚠️ Kurang ${item.shortfall}
                        </span>
                      ` : ''}
                    </div>
                  </td>
                  <td class="py-3 px-4 text-center whitespace-nowrap">
                    ${item.shortfall > 0 ? `
                      <span class="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-100 text-amber-800">
                        Tidak Lengkap
                      </span>
                    ` : `
                      <span class="text-xs px-2.5 py-1 rounded-full font-bold bg-emerald-100 text-emerald-800">
                        Lengkap
                      </span>
                    `}
                  </td>
                  ${isPengurus ? `
                    <td class="py-3 px-4 text-right whitespace-nowrap">
                      <button class="btn-edit-manual inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition min-h-[36px]" data-date="${item.date}">
                        Ubah Petugas
                      </button>
                    </td>
                  ` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function attachScheduleActionListeners() {
  document.querySelectorAll('.btn-edit-manual').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const dateStr = btn.getAttribute('data-date');
      openManualEditModal(dateStr);
    });
  });
}

// ==========================================
// 8. KELOLA DATA PESERTA & BERHALANGAN (PENGURUS)
// ==========================================
function renderPeserta(container) {
  if (appState.currentRole !== 'pengurus') {
    container.innerHTML = `<div class="p-6 bg-amber-50 text-amber-900 rounded-xl">Halaman ini hanya dapat diakses oleh Pengurus RT.</div>`;
    return;
  }

  const month = appState.settings.month;
  const monthName = MONTH_NAMES[month - 1];
  const year = appState.settings.year;

  container.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Kelola Peserta Ronda & Tanggal Berhalangan</h1>
          <p class="text-xs text-slate-600 mt-1">
            Tambah, perbarui, hapus data warga, serta kelola tanggal ketika warga berhalangan ronda pada bulan ${monthName} ${year}.
          </p>
        </div>
        <button id="btn-open-add-resident" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm min-h-[44px]">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
          </svg>
          Tambah Peserta Baru
        </button>
      </div>

      <!-- Tabel Daftar Peserta -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-semibold uppercase">
                <th class="py-3.5 px-4">Nama Lengkap</th>
                <th class="py-3.5 px-4">Nomor Rumah</th>
                <th class="py-3.5 px-4">Tanggal Berhalangan (${monthName} ${year})</th>
                <th class="py-3.5 px-4 text-center">Giliran Terjadwal</th>
                <th class="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${appState.participants.map(p => {
                const unavail = (appState.unavailable[p.id] || []).filter(d => d.startsWith(`${year}-${String(month).padStart(2, '0')}`));
                const dutyCount = appState.getDutyCountForResident(p.id);

                return `
                  <tr class="hover:bg-slate-50/80 transition">
                    <td class="py-3.5 px-4 font-bold text-slate-900">
                      ${p.name}
                    </td>
                    <td class="py-3.5 px-4 text-slate-600 font-mono text-xs">
                      ${p.houseNumber}
                    </td>
                    <td class="py-3.5 px-4">
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${unavail.length > 0 ? unavail.map(d => `
                          <span class="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded font-medium">
                            ${formatDateID(d)}
                            <button class="btn-remove-unavail text-rose-500 hover:text-rose-700 ml-0.5" data-id="${p.id}" data-date="${d}" title="Hapus tanggal berhalangan" aria-label="Hapus ${d}">
                              &times;
                            </button>
                          </span>
                        `).join('') : '<span class="text-xs text-slate-400 italic">Siap setiap saat (tidak berhalangan)</span>'}
                        <button class="btn-add-unavail text-xs text-emerald-700 font-bold hover:underline px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 ml-1" data-id="${p.id}" data-name="${p.name}">
                          + Catat Libur
                        </button>
                      </div>
                    </td>
                    <td class="py-3.5 px-4 text-center">
                      <span class="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                        ${dutyCount}x
                      </span>
                    </td>
                    <td class="py-3.5 px-4 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-2">
                        <button class="btn-edit-resident text-xs font-semibold text-slate-700 hover:text-slate-950 p-2 rounded-lg hover:bg-slate-100 min-h-[44px] min-w-[44px] inline-flex items-center justify-center" data-id="${p.id}" data-name="${p.name}" data-house="${p.houseNumber}" aria-label="Ubah data ${p.name}">
                          Ubah
                        </button>
                        <button class="btn-delete-resident text-xs font-semibold text-rose-700 hover:text-rose-900 p-2 rounded-lg hover:bg-rose-50 min-h-[44px] min-w-[44px] inline-flex items-center justify-center" data-id="${p.id}" data-name="${p.name}" aria-label="Hapus data ${p.name}">
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Attach button listeners
  document.getElementById('btn-open-add-resident').addEventListener('click', () => {
    openResidentModal('add');
  });

  document.querySelectorAll('.btn-edit-resident').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      const house = btn.getAttribute('data-house');
      openResidentModal('edit', { id, name, houseNumber: house });
    });
  });

  document.querySelectorAll('.btn-delete-resident').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      if (confirm(`Hapus warga "${name}" dari daftar peserta ronda?`)) {
        appState.deleteParticipant(id);
        showToast(`Warga ${name} berhasil dihapus.`);
        setupRoleSwitcher();
        renderPeserta(container);
      }
    });
  });

  document.querySelectorAll('.btn-add-unavail').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      openUnavailableModal(id, name);
    });
  });

  document.querySelectorAll('.btn-remove-unavail').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const dateStr = btn.getAttribute('data-date');
      appState.removeUnavailableDate(id, dateStr);
      showToast(`Tanggal berhalangan berhasil dihapus.`);
      renderPeserta(container);
    });
  });
}

// ==========================================
// 9. PENGATURAN JADWAL
// ==========================================
function renderPengaturan(container) {
  if (appState.currentRole !== 'pengurus') {
    container.innerHTML = `<div class="p-6 bg-amber-50 text-amber-900 rounded-xl">Halaman ini hanya dapat diakses oleh Pengurus RT.</div>`;
    return;
  }

  const s = appState.settings;

  container.innerHTML = `
    <div class="space-y-6 max-w-3xl">
      <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h1 class="text-xl font-bold text-slate-900 mb-1">Pengaturan Parameter Jadwal Ronda</h1>
        <p class="text-xs text-slate-600 mb-6">
          Sesuaikan periode bulan, kuota jumlah petugas, serta hari pelaksanaan ronda malam RT.
        </p>

        <form id="settings-form" class="space-y-5">
          <!-- Pilih Bulan & Tahun -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="setting-month" class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Bulan Penjadwalan
              </label>
              <select id="setting-month" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]">
                ${MONTH_NAMES.map((m, idx) => `
                  <option value="${idx + 1}" ${idx + 1 === s.month ? 'selected' : ''}>${m}</option>
                `).join('')}
              </select>
            </div>

            <div>
              <label for="setting-year" class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Tahun
              </label>
              <select id="setting-year" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]">
                ${[2025, 2026, 2027, 2028].map(y => `
                  <option value="${y}" ${y === s.year ? 'selected' : ''}>${y}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Jumlah Petugas per Malam -->
          <div>
            <label for="setting-slots" class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Jumlah Petugas per Malam (Kuota)
            </label>
            <input type="number" id="setting-slots" min="1" max="10" value="${s.slotsPerNight}" class="w-full sm:w-48 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]" required>
            <p class="text-xs text-slate-500 mt-1">Harus bilangan bulat positif lebih besar dari nol (contoh: 2 atau 3 petugas).</p>
          </div>

          <!-- Hari Pelaksanaan Ronda -->
          <div>
            <label class="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
              Hari Pelaksanaan Ronda
            </label>
            <div class="space-y-3">
              <label class="flex items-center gap-2 cursor-pointer text-sm">
                <input type="radio" name="dutyDaysType" value="all" ${s.dutyDaysType === 'all' ? 'checked' : ''} class="w-4 h-4 text-emerald-700 focus:ring-emerald-500">
                <span class="font-medium text-slate-800">Setiap Malam (Senin sampai Minggu penuh)</span>
              </label>

              <label class="flex items-center gap-2 cursor-pointer text-sm">
                <input type="radio" name="dutyDaysType" value="custom" ${s.dutyDaysType === 'custom' ? 'checked' : ''} class="w-4 h-4 text-emerald-700 focus:ring-emerald-500">
                <span class="font-medium text-slate-800">Hari Tertentu Saja:</span>
              </label>

              <!-- Checkbox Hari Tertentu -->
              <div id="custom-days-group" class="pl-6 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 ${s.dutyDaysType === 'all' ? 'opacity-50 pointer-events-none' : ''}">
                ${DAY_NAMES.map((dName, dayIdx) => `
                  <label class="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                    <input type="checkbox" name="customDay" value="${dayIdx}" ${s.customDays.includes(dayIdx) ? 'checked' : ''} class="w-4 h-4 text-emerald-700 rounded">
                    <span>${dName}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- Error message display area -->
          <div id="settings-error" class="hidden p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold"></div>

          <div class="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm focus:outline-none min-h-[44px]">
              Simpan & Susun Jadwal Otomatis
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  // Radio button interactivity
  const radios = container.querySelectorAll('input[name="dutyDaysType"]');
  const customDaysGroup = document.getElementById('custom-days-group');

  radios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'custom') {
        customDaysGroup.classList.remove('opacity-50', 'pointer-events-none');
      } else {
        customDaysGroup.classList.add('opacity-50', 'pointer-events-none');
      }
    });
  });

  // Handle submit form
  const form = document.getElementById('settings-form');
  const errorBox = document.getElementById('settings-error');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.classList.add('hidden');
    errorBox.textContent = '';

    const newMonth = parseInt(document.getElementById('setting-month').value, 10);
    const newYear = parseInt(document.getElementById('setting-year').value, 10);
    const slots = parseInt(document.getElementById('setting-slots').value, 10);
    const dutyDaysType = container.querySelector('input[name="dutyDaysType"]:checked').value;

    // Validasi
    if (isNaN(slots) || slots <= 0) {
      errorBox.textContent = 'Jumlah petugas per malam harus berupa bilangan bulat lebih dari 0.';
      errorBox.classList.remove('hidden');
      return;
    }

    let selectedCustomDays = [];
    if (dutyDaysType === 'custom') {
      const checkboxes = container.querySelectorAll('input[name="customDay"]:checked');
      selectedCustomDays = Array.from(checkboxes).map(cb => parseInt(cb.value, 10));
      if (selectedCustomDays.length === 0) {
        errorBox.textContent = 'Harap pilih minimal satu hari pelaksanaan ronda.';
        errorBox.classList.remove('hidden');
        return;
      }
    } else {
      selectedCustomDays = [0, 1, 2, 3, 4, 5, 6];
    }

    appState.settings.month = newMonth;
    appState.settings.year = newYear;
    appState.settings.slotsPerNight = slots;
    appState.settings.dutyDaysType = dutyDaysType;
    appState.settings.customDays = selectedCustomDays;

    appState.recalculateSchedule();
    showToast('Pengaturan disimpan dan jadwal otomatis berhasil diperbarui!');
    appState.currentTab = 'jadwal';
    renderApp();
  });
}

// ==========================================
// 10. RIWAYAT TUKAR GILIRAN
// ==========================================
function renderRiwayat(container) {
  const history = appState.swapHistory;

  container.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Riwayat Catatan Tukar Giliran</h1>
          <p class="text-xs text-slate-600 mt-1">
            Rekam jejak resmi penukaran jadwal ronda antara dua warga yang telah disetujui pengurus.
          </p>
        </div>
        ${appState.currentRole === 'pengurus' ? `
          <button id="btn-open-swap-from-history" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm min-h-[44px]">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
            </svg>
            Catat Tukar Giliran Baru
          </button>
        ` : ''}
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        ${history.length > 0 ? `
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-semibold uppercase">
                  <th class="py-3 px-4">Waktu Pencatatan</th>
                  <th class="py-3 px-4">Warga Pertama (A)</th>
                  <th class="py-3 px-4">Warga Kedua (B)</th>
                  <th class="py-3 px-4">Detail Perubahan Tanggal</th>
                  <th class="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${history.map(item => `
                  <tr class="hover:bg-slate-50/80 transition">
                    <td class="py-3.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                      ${item.recordedAt}
                    </td>
                    <td class="py-3.5 px-4 font-bold text-slate-900">
                      ${item.residentA.name} <span class="text-xs font-normal text-slate-500">(${item.residentA.houseNumber})</span>
                    </td>
                    <td class="py-3.5 px-4 font-bold text-slate-900">
                      ${item.residentB.name} <span class="text-xs font-normal text-slate-500">(${item.residentB.houseNumber})</span>
                    </td>
                    <td class="py-3.5 px-4 text-xs">
                      <div class="space-y-1">
                        <div>
                          <span class="font-semibold text-slate-700">${item.residentA.name}:</span>
                          <span class="line-through text-slate-400 mr-1">${formatDateID(item.dateA)}</span>
                          <span class="text-emerald-700 font-bold">➔ ${formatDateID(item.dateB)}</span>
                        </div>
                        <div>
                          <span class="font-semibold text-slate-700">${item.residentB.name}:</span>
                          <span class="line-through text-slate-400 mr-1">${formatDateID(item.dateB)}</span>
                          <span class="text-blue-700 font-bold">➔ ${formatDateID(item.dateA)}</span>
                        </div>
                      </div>
                    </td>
                    <td class="py-3.5 px-4 text-xs text-slate-600 italic">
                      ${item.notes || '-'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="p-10 text-center">
            <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <p class="text-base font-bold text-slate-800">Belum Ada Riwayat Tukar Giliran</p>
            <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Ketika ada dua warga yang bertukar jadwal ronda dan dicatat oleh pengurus, riwayatnya akan tersimpan secara otomatis di sini.
            </p>
          </div>
        `}
      </div>
    </div>
  `;

  const btnOpen = document.getElementById('btn-open-swap-from-history');
  if (btnOpen) {
    btnOpen.addEventListener('click', () => {
      openSwapModal();
    });
  }
}

// ==========================================
// 11. MODAL CONTROLLERS & DIALOGS
// ==========================================
function setupModalHandlers() {
  // Backdrop close listener
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeAllModals();
      }
    });
  });

  // ESC key listener
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllModals();
    }
  });

  // Close buttons
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeAllModals();
    });
  });
}

function closeAllModals() {
  document.querySelectorAll('.modal-container').forEach(m => m.classList.add('hidden'));
}

// Modal: Tambah / Ubah Peserta
function openResidentModal(mode = 'add', data = null) {
  closeAllModals();
  const modal = document.getElementById('modal-resident');
  const title = document.getElementById('modal-resident-title');
  const idInput = document.getElementById('resident-form-id');
  const nameInput = document.getElementById('resident-form-name');
  const houseInput = document.getElementById('resident-form-house');
  const errorBox = document.getElementById('resident-form-error');

  errorBox.classList.add('hidden');
  errorBox.textContent = '';

  if (mode === 'edit' && data) {
    title.textContent = 'Ubah Data Peserta Ronda';
    idInput.value = data.id;
    nameInput.value = data.name;
    houseInput.value = data.houseNumber;
  } else {
    title.textContent = 'Tambah Peserta Ronda Baru';
    idInput.value = '';
    nameInput.value = '';
    houseInput.value = '';
  }

  modal.classList.remove('hidden');
  nameInput.focus();

  const form = document.getElementById('form-resident');
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const house = houseInput.value.trim();

    if (!name || !house) {
      errorBox.textContent = 'Nama dan nomor rumah wajib diisi!';
      errorBox.classList.remove('hidden');
      return;
    }

    if (mode === 'edit') {
      appState.updateParticipant(idInput.value, name, house);
      showToast(`Data warga ${name} berhasil diperbarui.`);
    } else {
      appState.addParticipant(name, house);
      showToast(`Warga baru ${name} berhasil ditambahkan.`);
    }

    closeAllModals();
    setupRoleSwitcher();
    renderApp();
  };
}

// Modal: Catat Tanggal Berhalangan Warga
function openUnavailableModal(residentId, residentName) {
  closeAllModals();
  const modal = document.getElementById('modal-unavail');
  const nameLabel = document.getElementById('unavail-resident-name');
  const dateInput = document.getElementById('unavail-date-input');
  const listContainer = document.getElementById('unavail-dates-list');
  const errorBox = document.getElementById('unavail-error');

  nameLabel.textContent = residentName;
  errorBox.classList.add('hidden');

  // Set min & max date sesuai bulan yang dipilih
  const year = appState.settings.year;
  const month = appState.settings.month;
  const daysInMonth = getDaysInMonth(year, month);
  const minDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const maxDate = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  
  dateInput.min = minDate;
  dateInput.max = maxDate;
  dateInput.value = minDate;

  function refreshList() {
    const list = (appState.unavailable[residentId] || []).filter(d => d.startsWith(`${year}-${String(month).padStart(2, '0')}`));
    if (list.length === 0) {
      listContainer.innerHTML = `<p class="text-xs text-slate-400 italic">Belum ada tanggal berhalangan yang dicatat.</p>`;
    } else {
      listContainer.innerHTML = list.map(d => `
        <div class="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <span class="font-bold text-slate-800">${formatDateID(d, true)}</span>
          <button class="btn-del-unavail text-rose-700 hover:text-rose-900 font-bold px-2 py-1 rounded hover:bg-rose-50" data-date="${d}">
            Hapus
          </button>
        </div>
      `).join('');

      listContainer.querySelectorAll('.btn-del-unavail').forEach(btn => {
        btn.onclick = () => {
          appState.removeUnavailableDate(residentId, btn.getAttribute('data-date'));
          refreshList();
          renderPeserta(document.getElementById('main-tab-content'));
        };
      });
    }
  }

  refreshList();

  const addBtn = document.getElementById('btn-add-single-unavail');
  addBtn.onclick = () => {
    errorBox.classList.add('hidden');
    const selectedDate = dateInput.value;
    if (!selectedDate) {
      errorBox.textContent = 'Pilih tanggal berhalangan terlebih dahulu.';
      errorBox.classList.remove('hidden');
      return;
    }

    if (!selectedDate.startsWith(`${year}-${String(month).padStart(2, '0')}`)) {
      errorBox.textContent = `Tanggal harus berada dalam bulan ${MONTH_NAMES[month - 1]} ${year}.`;
      errorBox.classList.remove('hidden');
      return;
    }

    appState.addUnavailableDate(residentId, selectedDate);
    showToast(`Tanggal ${formatDateID(selectedDate)} dicatat sebagai berhalangan.`);
    refreshList();
    renderPeserta(document.getElementById('main-tab-content'));
  };

  modal.classList.remove('hidden');
}

// Modal: Ubah Manual Jadwal Petugas Suatu Malam
function openManualEditModal(dateStr) {
  closeAllModals();
  const modal = document.getElementById('modal-manual-edit');
  const dateTitle = document.getElementById('manual-edit-date-title');
  const slotList = document.getElementById('manual-edit-slots');
  const errorBox = document.getElementById('manual-edit-error');

  errorBox.classList.add('hidden');
  dateTitle.textContent = formatDateID(dateStr, true);

  const night = appState.schedule.find(s => s.date === dateStr);
  if (!night) return;

  function renderSlots() {
    let slotsHTML = '';
    const slotsCount = appState.settings.slotsPerNight;

    for (let i = 0; i < slotsCount; i++) {
      const assignedPerson = night.assigned[i] || null;

      slotsHTML += `
        <div class="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-700 uppercase">Slot Petugas ${i + 1}</span>
            ${assignedPerson ? `
              <span class="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">Terisi</span>
            ` : `
              <span class="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">Slot Kosong</span>
            `}
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select class="manual-slot-select flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none min-h-[44px]" data-slot-index="${i}">
              <option value="">-- Pilih Warga Pengganti --</option>
              ${appState.participants.map(p => {
                const isCurrent = assignedPerson && assignedPerson.id === p.id;
                const isAlreadyAssigned = night.assigned.some(a => a.id === p.id && a.id !== (assignedPerson ? assignedPerson.id : ''));
                const isUnavail = (appState.unavailable[p.id] || []).includes(dateStr);
                
                let badge = '';
                if (isAlreadyAssigned) badge = ' (Sudah Ditugaskan Malam Ini)';
                if (isUnavail) badge = ' ⚠️ (BERHALANGAN)';

                return `
                  <option value="${p.id}" ${isCurrent ? 'selected' : ''} ${isAlreadyAssigned ? 'disabled' : ''}>
                    ${p.name} - ${p.houseNumber}${badge}
                  </option>
                `;
              }).join('')}
            </select>

            <button class="btn-save-slot-change px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs rounded-lg transition min-h-[44px]" data-slot-index="${i}">
              Simpan
            </button>
          </div>
        </div>
      `;
    }

    slotList.innerHTML = slotsHTML;

    // Attach slot save button listeners
    slotList.querySelectorAll('.btn-save-slot-change').forEach(btn => {
      btn.onclick = () => {
        errorBox.classList.add('hidden');
        const slotIdx = parseInt(btn.getAttribute('data-slot-index'), 10);
        const select = slotList.querySelector(`select[data-slot-index="${slotIdx}"]`);
        const newResidentId = select.value;

        if (!newResidentId) {
          errorBox.textContent = 'Silakan pilih warga pengganti terlebih dahulu.';
          errorBox.classList.remove('hidden');
          return;
        }

        const oldResidentId = night.assigned[slotIdx] ? night.assigned[slotIdx].id : null;
        const res = appState.manualReplaceDuty(dateStr, oldResidentId, newResidentId);

        if (!res.success && res.warning) {
          if (confirm(`${res.message}`)) {
            // Paksa simpan jika dikonfirmasi pengurus
            const newResObj = appState.participants.find(p => p.id === newResidentId);
            if (oldResidentId) {
              night.assigned[slotIdx] = { id: newResObj.id, name: newResObj.name, houseNumber: newResObj.houseNumber };
            } else {
              night.assigned.push({ id: newResObj.id, name: newResObj.name, houseNumber: newResObj.houseNumber });
              night.shortfall = Math.max(0, appState.settings.slotsPerNight - night.assigned.length);
            }
            appState.save();
            showToast('Perubahan petugas berhasil disimpan.');
            renderSlots();
            renderApp();
          }
          return;
        }

        if (!res.success) {
          errorBox.textContent = res.message;
          errorBox.classList.remove('hidden');
          return;
        }

        showToast(res.message);
        renderSlots();
        renderApp();
      };
    });
  }

  renderSlots();
  modal.classList.remove('hidden');
}

// Modal: Catat Tukar Giliran (Swap)
function openSwapModal() {
  closeAllModals();
  const modal = document.getElementById('modal-swap');
  const dateASelect = document.getElementById('swap-date-a');
  const residentASelect = document.getElementById('swap-resident-a');
  const dateBSelect = document.getElementById('swap-date-b');
  const residentBSelect = document.getElementById('swap-resident-b');
  const notesInput = document.getElementById('swap-notes');
  const errorBox = document.getElementById('swap-error');
  const submitBtn = document.getElementById('btn-execute-swap');

  errorBox.classList.add('hidden');
  notesInput.value = '';

  // Isi dropdown tanggal A & B dengan semua malam yang terjadwal
  const dateOptionsHTML = appState.schedule.map(night => `
    <option value="${night.date}">${formatDateID(night.date, true)} (${night.assigned.length} Petugas)</option>
  `).join('');

  dateASelect.innerHTML = dateOptionsHTML;
  dateBSelect.innerHTML = dateOptionsHTML;

  // Pilih tanggal kedua secara otomatis untuk kenyamanan user
  if (appState.schedule.length > 1) {
    dateBSelect.selectedIndex = 1;
  }

  function updateResidentAOptions() {
    const selectedDate = dateASelect.value;
    const night = appState.schedule.find(s => s.date === selectedDate);
    if (!night || night.assigned.length === 0) {
      residentASelect.innerHTML = '<option value="">-- Tidak ada petugas di tanggal ini --</option>';
      return;
    }
    residentASelect.innerHTML = night.assigned.map(p => `
      <option value="${p.id}">${p.name} (${p.houseNumber})</option>
    `).join('');
  }

  function updateResidentBOptions() {
    const selectedDate = dateBSelect.value;
    const night = appState.schedule.find(s => s.date === selectedDate);
    if (!night || night.assigned.length === 0) {
      residentBSelect.innerHTML = '<option value="">-- Tidak ada petugas di tanggal ini --</option>';
      return;
    }
    residentBSelect.innerHTML = night.assigned.map(p => `
      <option value="${p.id}">${p.name} (${p.houseNumber})</option>
    `).join('');
  }

  dateASelect.onchange = updateResidentAOptions;
  dateBSelect.onchange = updateResidentBOptions;

  updateResidentAOptions();
  updateResidentBOptions();

  submitBtn.onclick = () => {
    errorBox.classList.add('hidden');
    const dateA = dateASelect.value;
    const residentAId = residentASelect.value;
    const dateB = dateBSelect.value;
    const residentBId = residentBSelect.value;
    const notes = notesInput.value.trim();

    if (!residentAId || !residentBId) {
      errorBox.textContent = 'Harap pilih kedua warga yang akan bertukar giliran.';
      errorBox.classList.remove('hidden');
      return;
    }

    if (dateA === dateB && residentAId === residentBId) {
      errorBox.textContent = 'Tidak bisa menukar giliran untuk warga yang sama pada tanggal yang sama.';
      errorBox.classList.remove('hidden');
      return;
    }

    const res = appState.swapDuties({
      residentAId,
      dateA,
      residentBId,
      dateB,
      notes
    });

    if (!res.success && res.warning) {
      errorBox.textContent = res.message;
      errorBox.classList.remove('hidden');
      return;
    }

    if (!res.success) {
      errorBox.textContent = res.message;
      errorBox.classList.remove('hidden');
      return;
    }

    showToast(res.message);
    closeAllModals();
    renderApp();
  };

  modal.classList.remove('hidden');
}

// ==========================================
// 12. TOAST NOTIFICATION UTILITY
// ==========================================
function showToast(message) {
  const toast = document.getElementById('global-toast');
  const toastMsg = document.getElementById('toast-message');
  if (!toast || !toastMsg) return;

  toastMsg.textContent = message;
  toast.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
  toast.classList.add('translate-y-0', 'opacity-100');

  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
  }, 3500);
}

// Module export for Node testing compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    generateSchedule,
    RondaKuState,
    DEFAULT_PARTICIPANTS,
    DEFAULT_UNAVAILABLE,
    DEFAULT_SETTINGS
  };
}
