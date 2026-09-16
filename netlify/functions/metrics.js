/**
 * Turns a flat REDCap record export into the numbers the dashboard shows.
 * Pure functions, no network — so this can be unit tested on its own.
 */

const C = require('./study-config');

const DAY = 86400000;

function parseDate(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (!s) return null;
  // REDCap exports raw dates as Y-M-D regardless of the display format,
  // datetimes as "Y-M-D H:M".
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toISO(date) {
  return date ? date.toISOString().slice(0, 10) : null;
}

function addDays(date, n) {
  return new Date(date.getTime() + n * DAY);
}

function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

function firstDate(row, fields) {
  for (const f of fields) {
    const d = parseDate(row[f]);
    if (d) return d;
  }
  return null;
}

function hasAnyValue(row, skip) {
  return Object.keys(row).some(
    (k) => !skip.has(k) && row[k] !== '' && row[k] !== null && row[k] !== undefined
  );
}

const STRUCTURAL = new Set([
  'record_id',
  'redcap_event_name',
  'redcap_repeat_instrument',
  'redcap_repeat_instance',
  'redcap_data_access_group',
]);

function armFromEvent(eventName) {
  const m = /_arm_(\d+)[a-z]?$/.exec(eventName || '');
  return m ? Number(m[1]) : null;
}

/** Normalise a name for loose comparison: lowercase, letters and digits only. */
function normalise(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Turn a raw DAG name into something readable: "dimamo_hdss" -> "Dimamo Hdss". */
function prettifyDag(dag) {
  return String(dag)
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Match a Data Access Group to a study site.
 *
 * Order: explicit override, then exact normalised match against SITES, then
 * substring in either direction (so "uct_masiphumelele" finds "Masiphumelele").
 * Returns null when nothing matches, so the caller can decide what to show.
 */
function siteFromDag(dag) {
  if (!dag) return null;
  const overrides = C.DAG_SITE_OVERRIDES || {};
  for (const [key, value] of Object.entries(overrides)) {
    if (normalise(key) === normalise(dag)) return value;
  }
  const n = normalise(dag);
  if (!n) return null;
  const names = Object.values(C.SITES);

  // Exact match first.
  for (const name of names) {
    if (normalise(name) === n) return name;
  }

  // Then prefix-tolerant matching. REDCap truncates DAG unique names, so
  // "wc_uctli_masiphume" is a clipped "Masiphumelele" and a plain substring test
  // fails. Look for the longest leading run of a site name that appears anywhere in
  // the DAG, and take the site with the longest such match. MIN_PREFIX guards
  // against coincidental short overlaps; every SENTINEL site is distinct well
  // before five characters.
  const MIN_PREFIX = 5;
  let best = null;
  let bestLen = 0;
  for (const name of names) {
    const ns = normalise(name);
    if (!ns) continue;
    if (n.includes(ns) || ns.includes(n)) {
      if (ns.length > bestLen) { best = name; bestLen = ns.length; }
      continue;
    }
    for (let len = ns.length - 1; len >= MIN_PREFIX; len--) {
      if (n.includes(ns.slice(0, len))) {
        if (len > bestLen) { best = name; bestLen = len; }
        break;
      }
    }
  }
  return best;
}

/**
 * Decide which site a participant belongs to.
 *
 * The Enrolment eCRF field wins when present, because it is the recorded clinical
 * datum. The DAG fills the gap for anyone who never reached enrolment — screen
 * failures and participants still in screening — which is where most "Unassigned"
 * rows came from. An unrecognised DAG is shown under its own tidied name rather
 * than being lumped into Unassigned, so nothing disappears.
 */
function resolveSite(siteCode, dag) {
  const fromField = siteCode ? C.SITES[siteCode] || `Site ${siteCode}` : null;
  const fromDag = siteFromDag(dag);

  if (fromField) {
    return {
      site: fromField,
      source: 'eCRF',
      mismatch: !!(fromDag && fromDag !== fromField),
      dagSite: fromDag,
    };
  }
  if (fromDag) return { site: fromDag, source: 'DAG', mismatch: false, dagSite: fromDag };
  if (dag) return { site: prettifyDag(dag), source: 'DAG', mismatch: false, dagSite: null };
  return { site: null, source: null, mismatch: false, dagSite: null };
}

/**
 * Group a flat export into { record_id: { arm, events: { eventName: mergedRow } } }.
 * Repeating instances are merged so that "did anything get captured in this event"
 * stays true even when data sits on instance 2+.
 */
function groupRecords(rows) {
  const byRecord = new Map();
  for (const row of rows) {
    const id = row.record_id;
    if (id === undefined || id === '') continue;
    const eventName = row.redcap_event_name || '';
    if (!byRecord.has(id)) {
      byRecord.set(id, { id, arm: null, events: {}, dag: row.redcap_data_access_group || null });
    }
    const rec = byRecord.get(id);
    const arm = armFromEvent(eventName);
    if (arm && !rec.arm) rec.arm = arm;
    if (!rec.events[eventName]) rec.events[eventName] = {};
    const target = rec.events[eventName];
    for (const [k, v] of Object.entries(row)) {
      if (STRUCTURAL.has(k)) continue;
      if (v !== '' && v !== null && v !== undefined) target[k] = v;
    }
  }
  return [...byRecord.values()];
}

function eventHasData(events, name) {
  const row = events[name];
  return !!row && hasAnyValue(row, new Set());
}

/** Was a visit actually conducted for this event? */
function visitOutcome(events, name) {
  const row = events[name];
  if (!row) return { status: 'none', date: null, reason: null };

  const date = firstDate(row, C.VISIT_DATE_FIELDS);
  const conducted = row.visit_conducted;

  if (conducted === '0') {
    return { status: 'not_conducted', date, reason: row.reasons || null };
  }
  if (date || conducted === '1') {
    return { status: 'conducted', date, reason: null };
  }
  // Data captured but no date and no explicit yes/no
  if (hasAnyValue(row, new Set())) {
    return { status: 'partial', date: null, reason: null };
  }
  return { status: 'none', date: null, reason: null };
}

function classifyScheduled(visit, expected, windowStart, windowEnd, today) {
  if (visit.status === 'conducted') {
    let timing = 'in_window';
    if (visit.date) {
      if (visit.date < windowStart) timing = 'early';
      else if (visit.date > windowEnd) timing = 'late';
    }
    return { state: 'done', timing };
  }
  if (visit.status === 'not_conducted') return { state: 'missed', timing: null };
  if (today > windowEnd) return { state: 'overdue', timing: null };
  if (today >= windowStart) return { state: 'due', timing: null };
  return { state: 'upcoming', timing: null };
}

/**
 * eCRF completeness for one event: the share of instruments designated to that event
 * whose <form>_complete status is 2 (Complete).
 *
 * This is form-level completion status, not field-level. REDCap's own "Complete" flag is
 * set by the data capturer, so this reports what the site has declared finished rather
 * than a field-by-field audit — which cannot be reconstructed from an export because it
 * would require evaluating branching logic per record.
 */
function eventCompleteness(events, eventName) {
  const forms = C.EVENT_FORMS[eventName];
  const row = events[eventName];
  if (!forms || !forms.length || !row) return null;
  let done = 0;
  for (const f of forms) {
    if (String(row[`${f}_complete`]) === '2') done += 1;
  }
  return { done, total: forms.length };
}

/**
 * Extract every safety event on a record: adverse events from the five AE log slots,
 * and clinical asthma exacerbations from the CAE assessment.
 *
 * One row per event occurrence, not per participant, so a participant with three AEs
 * across two visits produces three rows.
 */
function extractSafetyEvents(events) {
  const out = [];

  for (const [eventName, row] of Object.entries(events)) {
    // ---- adverse events: five fixed log slots on the Adverse Events eCRF
    C.AE_SLOTS.forEach((slot, i) => {
      const term = row[slot.term];
      const start = row[slot.start];
      // A slot counts as populated if it has a term or a start date. Severity alone is
      // not enough — a stray radio click should not create a phantom AE.
      if ((term === undefined || term === '') && (start === undefined || start === '')) return;

      const sae = row[slot.sae] === '1';
      const severity = C.AE_SEVERITY[row[slot.severity]] || null;
      const outcome = C.AE_OUTCOME[row[slot.outcome]] || null;
      const stop = row[slot.stop] || null;

      const details = [severity, outcome, stop ? `ended ${toISO(parseDate(stop)) || stop}` : null]
        .filter(Boolean).join(' · ');

      out.push({
        type: sae ? 'SAE' : 'AE',
        slot: i + 1,
        event: eventName,
        term: term || 'Term not recorded',
        start: toISO(parseDate(start)) || start || null,
        stop: toISO(parseDate(stop)) || stop || null,
        severity,
        outcome,
        relationship: C.AE_RELATIONSHIP[row[slot.relationship]] || null,
        sae,
        details: details || '—',
      });
    });

    // ---- clinical asthma exacerbations
    //
    // The gate question is answered at every visit. Option 3 ("No - no suspected CAE")
    // is the routine answer when nothing happened, so only options 1, 2 and 4 describe
    // an actual episode. Treating any non-blank answer as an event previously produced
    // one phantom CAE per routine visit.
    const confirmed = row[C.CAE.confirmed];
    const caeStart = row[C.CAE.start] || row[C.CAE.visitDate];
    if (C.CAE.episodeValues.includes(String(confirmed))) {
      const swab = row[C.CAE.nasalSwab];
      const outcome = C.CAE.outcomeLabels[row[C.CAE.outcome]] || null;
      const details = [
        outcome,
        swab === '1' ? 'nasal swab collected' : swab === '0' ? 'nasal swab NOT collected' : null,
        row[C.CAE.hospitalised] === '1' ? 'hospitalised' : null,
        C.CAE.settingLabels[row[C.CAE.setting]] || null,
      ].filter(Boolean).join(' · ');

      out.push({
        type: 'CAE',
        event: eventName,
        term: C.CAE.confirmedLabels[confirmed] || 'CAE episode recorded',
        start: toISO(parseDate(caeStart)) || caeStart || null,
        stop: null,
        severity: C.CAE.settingLabels[row[C.CAE.setting]] || null,
        outcome,
        nasalSwab: swab === '1' ? true : swab === '0' ? false : null,
        confirmed: String(confirmed) === C.CAE.confirmedValue,
        doctorConfirmed: row[C.CAE.doctorConfirmed] === '1',
        hospitalised: row[C.CAE.hospitalised] === '1',
        details: details || '—',
      });
    }
  }

  out.sort((a, b) => String(a.start).localeCompare(String(b.start)));
  return out;
}

/**
 * Per-participant safety tallies.
 *
 * AE, SAE and CAE are counted as three separate, non-overlapping categories: an event
 * flagged serious is counted as an SAE only and is not also included in the AE total.
 */
function countAdverseEvents(safetyEvents) {
  return {
    ae: safetyEvents.filter((e) => e.type === 'AE').length,
    sae: safetyEvents.filter((e) => e.type === 'SAE').length,
    cae: safetyEvents.filter((e) => e.type === 'CAE' && e.confirmed).length,
    caeAll: safetyEvents.filter((e) => e.type === 'CAE').length,
    total: safetyEvents.filter((e) => e.type !== 'CAE' || e.confirmed).length,
  };
}

function buildParticipant(rec, today) {
  const arm = rec.arm || 1;
  const events = rec.events;
  const screeningEvent = `screening_arm_${arm}`;
  const enrolmentEvent = `enrolment_w0_arm_${arm}`;

  const screeningRow = events[screeningEvent] || {};
  const enrolmentRow = events[enrolmentEvent] || {};

  const screeningDate = firstDate(screeningRow, C.SCREENING_DATE_FIELDS);
  const screened = !!screeningDate || hasAnyValue(screeningRow, new Set());

  // ---------------------------------------------------------------- Eligibility
  //
  // A REDCap calc field sums unanswered yes/no questions as 0, so a half-completed
  // eligibility form yields a low score that is indistinguishable from a genuine
  // failure. Everything below therefore works from the INDIVIDUAL criteria: a
  // failure needs an explicit "No" on an inclusion question or an explicit "Yes" on
  // an exclusion question. A low score with no explicit failing answer means the
  // assessment is still in progress, not that the participant failed.
  const el = C.ELIGIBILITY[arm];
  const inclusion = enrolmentRow[el.inclusionField];
  const exclusion = enrolmentRow[el.exclusionField];

  const answered = (f) => enrolmentRow[f] !== undefined && enrolmentRow[f] !== '';
  const inclusionAnswered = el.inclusionFields.filter(answered);
  const exclusionAnswered = el.exclusionFields.filter(answered);

  // Explicit failing answers, with the criterion that failed.
  const failedInclusion = el.inclusionFields.filter((f) => enrolmentRow[f] === '0');
  const failedExclusion = el.exclusionFields.filter((f) => enrolmentRow[f] === '1');

  const eligibilityStarted = inclusionAnswered.length + exclusionAnswered.length > 0;
  const eligibilityComplete =
    String(enrolmentRow[el.completeField]) === '2' ||
    (inclusionAnswered.length === el.inclusionFields.length &&
      exclusionAnswered.length === el.exclusionFields.length);

  const inclusionMet = Number(inclusion) === el.inclusionTotal;
  const exclusionClear = exclusion === undefined || exclusion === '' || Number(exclusion) === 0;

  // Matches the project's own eligible / ineligible banner logic, but only trusted
  // once the assessment is actually finished.
  const eligibilityAssessed = eligibilityComplete;
  const eligible = eligibilityComplete ? inclusionMet && exclusionClear : null;

  // Consent declined outright anywhere in the record.
  const consentDeclined = Object.values(events).some((row) =>
    C.CONSENT_DECLINE_FIELDS.some((f) => row[f] === '0')
  );

  const eligibilityComments =
    enrolmentRow[el.commentsField] || screeningRow[el.commentsField] || null;

  // Enrolment
  const enrolledRaw = enrolmentRow.enrolled;
  const enrolled = enrolledRaw === '1';
  const enrolmentDecided = enrolledRaw === '1' || enrolledRaw === '0';
  const enrolmentDate = enrolled
    ? firstDate(enrolmentRow, C.VISIT_DATE_FIELDS) || screeningDate
    : null;

  let screenFail = false;
  let screenFailReason = null;
  let screenFailCategory = null;
  let screenFailBasis = null;
  const failedCriteria = [];
  if (screened) {
    const label = (f) => C.CRITERION_LABELS[f] || f;
    failedInclusion.forEach((f) => failedCriteria.push({ field: f, label: label(f), type: 'inclusion' }));
    failedExclusion.forEach((f) => failedCriteria.push({ field: f, label: label(f), type: 'exclusion' }));

    if (enrolledRaw === '0') {
      // The site has explicitly said this person was not enrolled. Definitive.
      screenFail = true;
      screenFailBasis = 'Enrolment eCRF: not enrolled';
      screenFailCategory = failedInclusion.length
        ? 'Inclusion criteria not met'
        : failedExclusion.length
        ? 'Exclusion criterion present'
        : consentDeclined
        ? 'Consent declined'
        : 'Other';
      screenFailReason =
        enrolmentRow.reason ||
        (failedCriteria.length ? failedCriteria.map((c) => c.label).join('; ') : null) ||
        eligibilityComments ||
        'No reason recorded on the Enrolment eCRF';
    } else if (consentDeclined) {
      screenFail = true;
      screenFailBasis = 'Consent process: did not agree to join';
      screenFailCategory = 'Consent declined';
      screenFailReason = enrolmentRow.reason || eligibilityComments || 'Consent not given';
    } else if (failedExclusion.length) {
      screenFail = true;
      screenFailBasis = 'Explicit "Yes" on an exclusion criterion';
      screenFailCategory = 'Exclusion criterion present';
      screenFailReason =
        enrolmentRow.reason || failedExclusion.map(label).join('; ') || eligibilityComments;
    } else if (failedInclusion.length) {
      screenFail = true;
      screenFailBasis = 'Explicit "No" on an inclusion criterion';
      screenFailCategory = 'Inclusion criteria not met';
      screenFailReason =
        enrolmentRow.reason || failedInclusion.map(label).join('; ') || eligibilityComments;
    }
    // Note: a low asiqcalculation / hciqcalculation score with no explicit failing
    // answer is NOT a screen failure. It means the form is part-completed, and the
    // participant stays in screening.
  }

  // End of study
  const discontinued = [];
  for (const [name, row] of Object.entries(events)) {
    if (row.discontinue === '1') {
      discontinued.push({
        event: name,
        date: toISO(parseDate(row.discdate)),
        type: C.DISCONTINUATION_TYPES[row.discontinuationtype] || 'Not specified',
        typeCode: row.discontinuationtype || null,
      });
    }
  }
  discontinued.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const exit = discontinued.length ? discontinued[discontinued.length - 1] : null;
  const exitDate = exit && exit.date ? parseDate(exit.date) : null;
  // Temporary discontinuation does not stop the visit schedule
  const stoppedFollowUp = !!exit && exit.typeCode !== '2';

  // Scheduled follow-ups
  const followUps = [];
  const contactAttempts = [];
  if (enrolled && enrolmentDate) {
    for (const fu of C.FOLLOW_UPS[arm]) {
      const expected = addDays(enrolmentDate, fu.offset - C.ANCHOR_OFFSET);
      const windowStart = addDays(expected, -fu.before);
      const windowEnd = addDays(expected, fu.after);
      const visit = visitOutcome(events, fu.event);
      let cls = classifyScheduled(visit, expected, windowStart, windowEnd, today);

      // Once a participant has permanently exited, remaining visits are not "overdue"
      if (stoppedFollowUp && cls.state !== 'done' && cls.state !== 'missed') {
        const recordedHere = exit && exit.event === fu.event;
        if (recordedHere || !exitDate || windowStart >= exitDate) {
          cls = { state: 'exited', timing: null };
        }
      }

      const row = events[fu.event] || {};
      if (row.pidcontacted !== undefined) {
        contactAttempts.push({
          visit: fu.label,
          contacted: row.pidcontacted === '1',
          method: C.CONTACT_METHODS[row.contactmethod] || null,
          outcome: C.CONTACT_OUTCOMES[row.contactoutcome] || null,
          when: row.datetimecontact || null,
        });
      }

      followUps.push({
        label: fu.label,
        event: fu.event,
        completeness: eventCompleteness(events, fu.event),
        expected: toISO(expected),
        windowStart: toISO(windowStart),
        windowEnd: toISO(windowEnd),
        actual: toISO(visit.date),
        state: cls.state,
        timing: cls.timing,
        daysOut:
          cls.state === 'overdue' ? daysBetween(windowEnd, today) : null,
        reason: visit.reason,
      });
    }
  }

  // Intensive monitoring blocks
  const monitoring = C.MONITORING_BLOCKS.map((block) => {
    const days = C.MONITORING_DAYS.map((d) => {
      const eventName = C.monitoringEventName(block.prefix, arm, d.suffix);
      const visit = visitOutcome(events, eventName);
      return {
        label: d.label,
        event: eventName,
        dayFromD1: d.dayFromD1,
        span: d.span,
        actual: toISO(visit.date),
        status: visit.status,
        reason: visit.reason,
      };
    });

    const d1 = days[0];
    const anchor = d1.actual ? parseDate(d1.actual) : null;
    for (const d of days) {
      if (anchor && !block.triggered) {
        d.expected = toISO(addDays(anchor, d.dayFromD1));
      } else if (anchor) {
        d.expected = toISO(addDays(anchor, d.dayFromD1));
      } else {
        d.expected = null;
      }
      if (d.status === 'conducted' || d.status === 'partial') d.state = 'done';
      else if (d.status === 'not_conducted') d.state = 'missed';
      else if (!anchor) d.state = 'not_started';
      else if (d.expected && parseDate(d.expected) < today) d.state = 'overdue';
      else d.state = 'upcoming';
    }

    const done = days.filter((d) => d.state === 'done').length;
    let state = 'not_started';
    if (done === days.length) state = 'complete';
    else if (done > 0) state = 'in_progress';
    else if (days.some((d) => d.state === 'missed')) state = 'in_progress';

    return {
      key: block.key,
      label: block.label,
      triggered: block.triggered,
      started: toISO(anchor),
      done,
      total: days.length,
      state,
      days,
    };
  });

  const siteCode = enrolmentRow.site1 || screeningRow.site1 || null;
  const siteInfo = resolveSite(siteCode, rec.dag);
  const safetyEvents = extractSafetyEvents(events);

  return {
    id: rec.id,
    arm,
    armLabel: C.ARMS[arm] ? C.ARMS[arm].short : `Arm ${arm}`,
    site: siteInfo.site,
    siteSource: siteInfo.source,
    siteMismatch: siteInfo.mismatch,
    dag: rec.dag,
    householdId: enrolmentRow.hid || null,
    age: screeningRow.age ? Number(screeningRow.age) : null,
    sex: screeningRow.sexatbirth === '1' ? 'M' : screeningRow.sexatbirth === '2' ? 'F' : null,
    screened,
    screeningDate: toISO(screeningDate),
    screeningCompleteness: eventCompleteness(events, screeningEvent),
    eligibilityAssessed,
    eligible,
    enrolmentDecided,
    enrolled,
    enrolmentDate: toISO(enrolmentDate),
    screenFail,
    screenFailReason,
    screenFailCategory,
    screenFailBasis,
    failedCriteria,
    eligibilityStarted,
    eligibilityComplete,
    eligibilityComments,
    inclusionAnswered: inclusionAnswered.length,
    inclusionTotal: el.inclusionFields.length,
    exclusionAnswered: exclusionAnswered.length,
    exclusionTotal: el.exclusionFields.length,
    adverse: countAdverseEvents(safetyEvents),
    safetyEvents,
    enrolmentCompleteness: eventCompleteness(events, enrolmentEvent),
    exit,
    status: !screened
      ? 'unknown'
      : screenFail
      ? 'screen_fail'
      : enrolled
      ? exit
        ? exit.typeCode === '2'
          ? 'paused'
          : 'exited'
        : 'active'
      : 'in_screening',
    followUps,
    monitoring,
    contactAttempts,
  };
}

function emptyCounts() {
  return {
    screened: 0, screenFailed: 0, inScreening: 0, enrolled: 0, active: 0, exited: 0,
    // enrolled split by arm, so a site row shows its sentinel / household mix
    enrolledSent: 0, enrolledHh: 0,
  };
}

function summarise(participants, today) {
  const totals = emptyCounts();
  const bySite = new Map();
  const byArm = { 1: emptyCounts(), 2: emptyCounts() };
  const screenFailReasons = new Map();
  const exitTypes = new Map();

  const visitTotals = { done: 0, missed: 0, due: 0, overdue: 0, upcoming: 0, exited: 0 };
  const visitByLabel = new Map();
  const overdueList = [];
  const dueList = [];

  const monitoringTotals = {};
  for (const b of C.MONITORING_BLOCKS) {
    monitoringTotals[b.key] = { label: b.label, notStarted: 0, inProgress: 0, complete: 0, visitsDone: 0, visitsExpected: 0 };
  }

  const screeningByMonth = new Map();
  const enrolmentByMonth = new Map();
  const siteQuality = { fromEcrf: 0, fromDag: 0, unassigned: 0, mismatches: [] };

  for (const p of participants) {
    if (p.siteSource === 'eCRF') siteQuality.fromEcrf += 1;
    else if (p.siteSource === 'DAG') siteQuality.fromDag += 1;
    else siteQuality.unassigned += 1;
    if (p.siteMismatch) {
      siteQuality.mismatches.push({ id: p.id, ecrf: p.site, dag: p.dag });
    }

    const siteKey = p.site || 'Unassigned';
    if (!bySite.has(siteKey)) bySite.set(siteKey, emptyCounts());
    const site = bySite.get(siteKey);
    const arm = byArm[p.arm] || byArm[1];

    const bump = (field) => {
      totals[field] += 1;
      site[field] += 1;
      arm[field] += 1;
    };

    if (p.screened) {
      bump('screened');
      if (p.screeningDate) {
        const m = p.screeningDate.slice(0, 7);
        screeningByMonth.set(m, (screeningByMonth.get(m) || 0) + 1);
      }
    }
    if (p.screenFail) {
      bump('screenFailed');
      const r = p.screenFailReason || 'Not recorded';
      screenFailReasons.set(r, (screenFailReasons.get(r) || 0) + 1);
    }
    if (p.status === 'in_screening') bump('inScreening');
    if (p.enrolled) {
      bump('enrolled');
      bump(p.arm === 2 ? 'enrolledHh' : 'enrolledSent');
      if (p.enrolmentDate) {
        const m = p.enrolmentDate.slice(0, 7);
        enrolmentByMonth.set(m, (enrolmentByMonth.get(m) || 0) + 1);
      }
    }
    if (p.status === 'active' || p.status === 'paused') bump('active');
    if (p.status === 'exited') {
      bump('exited');
      const t = p.exit ? p.exit.type : 'Not specified';
      exitTypes.set(t, (exitTypes.get(t) || 0) + 1);
    }

    for (const fu of p.followUps) {
      visitTotals[fu.state] = (visitTotals[fu.state] || 0) + 1;
      if (!visitByLabel.has(fu.label)) {
        visitByLabel.set(fu.label, { label: fu.label, done: 0, missed: 0, due: 0, overdue: 0, upcoming: 0, exited: 0 });
      }
      const bucket = visitByLabel.get(fu.label);
      bucket[fu.state] = (bucket[fu.state] || 0) + 1;

      if (fu.state === 'overdue') {
        overdueList.push({
          id: p.id, arm: p.armLabel, site: p.site, visit: fu.label,
          expected: fu.expected, windowEnd: fu.windowEnd, daysOut: fu.daysOut,
        });
      } else if (fu.state === 'due') {
        dueList.push({
          id: p.id, arm: p.armLabel, site: p.site, visit: fu.label,
          expected: fu.expected, windowEnd: fu.windowEnd,
        });
      }
    }

    for (const block of p.monitoring) {
      const t = monitoringTotals[block.key];
      if (!t) continue;
      if (block.state === 'complete') t.complete += 1;
      else if (block.state === 'in_progress') t.inProgress += 1;
      else t.notStarted += 1;
      t.visitsDone += block.done;
      if (block.started) t.visitsExpected += block.total;
    }
  }

  overdueList.sort((a, b) => (b.daysOut || 0) - (a.daysOut || 0));
  dueList.sort((a, b) => String(a.windowEnd).localeCompare(String(b.windowEnd)));

  const expectedToDate = visitTotals.done + visitTotals.missed + visitTotals.due + visitTotals.overdue;
  const adherence = expectedToDate ? Math.round((visitTotals.done / expectedToDate) * 1000) / 10 : null;

  const monthKeys = [...new Set([...screeningByMonth.keys(), ...enrolmentByMonth.keys()])].sort();

  return {
    totals: {
      ...totals,
      screenFailRate: totals.screened ? Math.round((totals.screenFailed / totals.screened) * 1000) / 10 : null,
      enrolmentRate: totals.screened ? Math.round((totals.enrolled / totals.screened) * 1000) / 10 : null,
    },
    byArm: Object.entries(byArm).map(([arm, counts]) => ({
      arm: Number(arm),
      label: C.ARMS[arm] ? C.ARMS[arm].label : `Arm ${arm}`,
      ...counts,
    })),
    bySite: [...bySite.entries()]
      .map(([site, counts]) => ({ site, ...counts }))
      .sort((a, b) => b.enrolled - a.enrolled || a.site.localeCompare(b.site)),
    siteQuality,
    screenFailReasons: [...screenFailReasons.entries()]
      .map(([reason, n]) => ({ reason, n }))
      .sort((a, b) => b.n - a.n),
    exitTypes: [...exitTypes.entries()].map(([type, n]) => ({ type, n })).sort((a, b) => b.n - a.n),
    visits: {
      ...visitTotals,
      expectedToDate,
      adherence,
      byLabel: [...visitByLabel.values()],
    },
    overdue: overdueList,
    dueNow: dueList,
    monitoring: Object.entries(monitoringTotals).map(([key, v]) => ({ key, ...v })),
    accrual: monthKeys.map((m) => ({
      month: m,
      screened: screeningByMonth.get(m) || 0,
      enrolled: enrolmentByMonth.get(m) || 0,
    })),
  };
}

/**
 * Resolve which site this deployment reports on. Returns null for an all-sites build.
 * Throws when the name is not a known site, so a typo in DASHBOARD_SITE shows up as a
 * clear error instead of an empty dashboard.
 */
function resolveScope(requested) {
  const wanted = requested === undefined ? C.SITE_SCOPE : requested;
  if (!wanted) return null;
  const match = Object.values(C.SITES).find((s) => normalise(s) === normalise(wanted));
  if (!match) {
    throw new Error(
      `Unknown site "${wanted}". DASHBOARD_SITE must be one of: ${Object.values(C.SITES).join(', ')}.`
    );
  }
  return match;
}

function build(rows, now = new Date(), siteScope) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const scope = resolveScope(siteScope);
  const everyone = groupRecords(rows).map((r) => buildParticipant(r, today));

  // Site filter. Site placement follows the all-sites dashboard exactly (Enrolment
  // eCRF first, Data Access Group otherwise), so the counts here match that site's
  // row on the main dashboard. Records that cannot be placed at any site are left
  // out, but counted, so they can be followed up on the main dashboard.
  const participants = scope ? everyone.filter((p) => p.site === scope) : everyone;
  const unplaced = scope ? everyone.filter((p) => !p.site).length : 0;

  participants.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));

  const targets = scope
    ? {
        ...C.TARGETS,
        totalSentinels: (C.TARGETS.bySite || {})[scope] || C.TARGETS.perSite,
        bySite: { [scope]: (C.TARGETS.bySite || {})[scope] || C.TARGETS.perSite },
      }
    : C.TARGETS;

  return {
    generatedAt: now.toISOString(),
    asOf: toISO(today),
    config: {
      targets,
      rag: C.RAG,
      sites: scope ? [scope] : Object.values(C.SITES),
      siteScope: scope,
      unplacedRecords: unplaced,
    },
    summary: summarise(participants, today),
    participants,
  };
}

module.exports = { build, resolveScope, groupRecords, buildParticipant, summarise, parseDate, toISO };
