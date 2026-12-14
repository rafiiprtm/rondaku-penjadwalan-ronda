import test from 'node:test';
import assert from 'node:assert/strict';

// Core algorithm function replica for testing and verification
function generateSchedule({
  participants,
  unavailableMap = {},
  year,
  month, // 1-indexed (1 to 12)
  slotsPerNight = 2,
  activeDays = [0, 1, 2, 3, 4, 5, 6] // 0=Sunday, ..., 6=Saturday
}) {
  // Days in month
  const daysInMonth = new Date(year, month, 0).getDate();
  const schedule = [];
  const dutyCounts = {};
  const lastAssignedIndex = {};
  
  participants.forEach(p => {
    dutyCounts[p.id] = 0;
    lastAssignedIndex[p.id] = -999;
  });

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
      // Find candidate pool:
      // 1. Not already assigned tonight
      // 2. Not marked unavailable for this date
      const candidates = participants.filter(p => {
        if (assignedTonight.some(a => a.id === p.id)) return false;
        const unavail = unavailableMap[p.id];
        if (unavail && (Array.isArray(unavail) ? unavail.includes(dutyDate.dateStr) : unavail[dutyDate.dateStr])) {
          return false;
        }
        return true;
      });

      if (candidates.length === 0) {
        break; // No more available candidates
      }

      // Sort deterministically:
      // Criteria 1: Consecutive night avoidance
      // (Did this participant work on the previous scheduled night: lastAssignedIndex === dateIndex - 1?)
      // We prioritize candidates who did NOT work last night.
      // Criteria 2: Fewest duties so far (dutyCounts[p.id] asc)
      // Criteria 3: Longest time since last assigned (lastAssignedIndex[p.id] asc)
      // Criteria 4: Order in original participant list
      const sorted = [...candidates].sort((a, b) => {
        const workedPrevNightA = lastAssignedIndex[a.id] === dateIndex - 1 ? 1 : 0;
        const workedPrevNightB = lastAssignedIndex[b.id] === dateIndex - 1 ? 1 : 0;
        if (workedPrevNightA !== workedPrevNightB) {
          return workedPrevNightA - workedPrevNightB;
        }

        const countDiff = dutyCounts[a.id] - dutyCounts[b.id];
        if (countDiff !== 0) {
          return countDiff;
        }

        const lastAssignedDiff = lastAssignedIndex[a.id] - lastAssignedIndex[b.id];
        if (lastAssignedDiff !== 0) {
          return lastAssignedDiff;
        }

        const indexA = participants.findIndex(p => p.id === a.id);
        const indexB = participants.findIndex(p => p.id === b.id);
        return indexA - indexB;
      });

      const chosen = sorted[0];
      assignedTonight.push(chosen);
      dutyCounts[chosen.id]++;
      lastAssignedIndex[chosen.id] = dateIndex;
    }

    const shortfall = needed - assignedTonight.length;
    if (shortfall > 0) {
      warnings.push({
        date: dutyDate.dateStr,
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
      totalSlots: datesToSchedule.length * slotsPerNight,
      filledSlots: Object.values(dutyCounts).reduce((a, b) => a + b, 0),
      emptySlots: warnings.reduce((sum, w) => sum + w.shortfall, 0)
    }
  };
}

test('Deterministic output: same inputs always produce identical schedule', () => {
  const participants = [
    { id: 'p1', name: 'Pak Joko', houseNumber: 'A1/01' },
    { id: 'p2', name: 'Pak Rudi', houseNumber: 'A1/02' },
    { id: 'p3', name: 'Pak Bambang', houseNumber: 'A1/03' },
    { id: 'p4', name: 'Pak Agus', houseNumber: 'A1/04' },
    { id: 'p5', name: 'Pak Slamet', houseNumber: 'A1/05' },
    { id: 'p6', name: 'Pak Hendra', houseNumber: 'A1/06' },
  ];

  const res1 = generateSchedule({ participants, year: 2026, month: 11, slotsPerNight: 2 });
  const res2 = generateSchedule({ participants, year: 2026, month: 11, slotsPerNight: 2 });

  assert.deepEqual(res1.schedule, res2.schedule);
  assert.deepEqual(res1.dutyCounts, res2.dutyCounts);
});

test('Duty balancing: difference <= 1 on test dataset (18 participants, 30 days, 2 per night)', () => {
  const participants = Array.from({ length: 18 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Warga ${i + 1}`,
    houseNumber: `Blok ${String.fromCharCode(65 + Math.floor(i / 5))}/${(i % 5) + 1}`
  }));

  // 30 days in November, 2 slots per night = 60 slots across 18 participants
  // 60 / 18 = 3.33 -> 12 participants get 3 duties, 6 participants get 4 duties
  // max - min should be exactly 1!
  const res = generateSchedule({ participants, year: 2026, month: 11, slotsPerNight: 2 });

  assert.equal(res.stats.difference <= 1, true, `Expected difference <= 1, got ${res.stats.difference}`);
  assert.equal(res.stats.emptySlots, 0);
});

test('Unavailability constraint: no participant scheduled on unavailable dates', () => {
  const participants = [
    { id: 'p1', name: 'Pak Joko', houseNumber: 'A1/01' },
    { id: 'p2', name: 'Pak Rudi', houseNumber: 'A1/02' },
    { id: 'p3', name: 'Pak Bambang', houseNumber: 'A1/03' },
    { id: 'p4', name: 'Pak Agus', houseNumber: 'A1/04' },
  ];

  // Pak Joko is unavailable on 2026-11-01, 2026-11-02, 2026-11-03
  const unavailableMap = {
    p1: ['2026-11-01', '2026-11-02', '2026-11-03']
  };

  const res = generateSchedule({ participants, unavailableMap, year: 2026, month: 11, slotsPerNight: 2 });

  for (const dateStr of ['2026-11-01', '2026-11-02', '2026-11-03']) {
    const daySchedule = res.schedule.find(s => s.date === dateStr);
    assert.equal(daySchedule.assigned.some(p => p.id === 'p1'), false, `p1 scheduled on ${dateStr} when unavailable`);
  }
});

test('Shortfall warning when available candidates are fewer than required slots', () => {
  const participants = [
    { id: 'p1', name: 'Pak Joko', houseNumber: 'A1/01' },
    { id: 'p2', name: 'Pak Rudi', houseNumber: 'A1/02' },
  ];

  // 3 slots per night but only 2 participants total
  const res = generateSchedule({ participants, year: 2026, month: 11, slotsPerNight: 3 });

  assert.equal(res.warnings.length > 0, true);
  assert.equal(res.warnings[0].shortfall, 1);
});
