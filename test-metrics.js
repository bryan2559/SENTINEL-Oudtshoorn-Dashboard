const metrics = require('./netlify/functions/metrics');

const rows = [
  // P1: Sentinel, enrolled 2025-09-01, attended W4 and W8, W12 overdue, S1 partly done
  { record_id: '1', redcap_event_name: 'screening_arm_1', date: '2025-08-25', consentdate1: '2025-08-25', age: '9', sexatbirth: '1' },
  { record_id: '1', redcap_event_name: 'enrolment_w0_arm_1', esdate: '2025-09-01', asiqcalculation: '13', eqcalculation: '0', enrolled: '1', hid: 'H001', site1: '1', date13: '2025-09-01' },
  { record_id: '1', redcap_event_name: 'followup_w4_arm_1', date5: '2025-09-29', visit_conducted: '1', pidcontacted: '1', contactmethod: '2', contactoutcome: '1' },
  { record_id: '1', redcap_event_name: 'followup_w8_arm_1', medsdate: '2025-10-28', visit_conducted: '1' },
  { record_id: '1', redcap_event_name: 's1_2week_monitorin_arm_1', date13: '2025-11-03' },
  { record_id: '1', redcap_event_name: 's1_2week_monitorin_arm_1b', ddate1: '2025-11-04' },

  // P2: Sentinel screen failure (exclusion criterion)
  { record_id: '2', redcap_event_name: 'screening_arm_1', date: '2025-09-10', age: '12', sexatbirth: '2', redcap_data_access_group: 'oudtshoorn' },
  { record_id: '2', redcap_event_name: 'enrolment_w0_arm_1', esdate: '2025-09-12', asiqcalculation: '13', eqcalculation: '1', enrolled: '0', reason: 'Current TB treatment', site1: '2' },

  // P3: Household contact, enrolled, missed W4, withdrew at W8
  { record_id: '3', redcap_event_name: 'screening_arm_2', date: '2025-09-15', age: '7', sexatbirth: '1' },
  { record_id: '3', redcap_event_name: 'enrolment_w0_arm_2', esdate_v2: '2025-09-20', hciqcalculation_v2: '3', eqcalculation_v2: '0', enrolled: '1', hid: 'H001', site1: '1', date13: '2025-09-20' },
  { record_id: '3', redcap_event_name: 'followup_w12_arm_2', visit_conducted: '0', reasons: 'Family away', pidcontacted: '1', contactmethod: '1', contactoutcome: '2' },
  { record_id: '3', redcap_event_name: 'followup_w26_arm_2', discontinue: '1', discdate: '2026-03-25', discontinuationtype: '4' },

  // P4: screened only, no eligibility yet
  { record_id: '4', redcap_event_name: 'screening_arm_1', date: '2026-07-20', age: '10', sexatbirth: '2', redcap_data_access_group: 'dimamo_hdss' },

  // P5: screen failure with no enrolment eCRF at all — site must come from the DAG
  { record_id: '5', redcap_event_name: 'screening_arm_1', date: '2026-01-14', age: '11', sexatbirth: '1', redcap_data_access_group: 'uct_ganyesa' },
  { record_id: '5', redcap_event_name: 'enrolment_w0_arm_1', asiqcalculation: '11', eqcalculation: '0', redcap_data_access_group: 'uct_ganyesa' },

  // P7: Oudtshoorn screen-in-progress known only by REDCap's truncated DAG name
  { record_id: '7', redcap_event_name: 'screening_arm_1', date: '2026-07-01', age: '8', redcap_data_access_group: 'wc_uctli_oudtshoor' },

  // P6: DAG that matches no known site — should appear under its own tidied name
  { record_id: '6', redcap_event_name: 'screening_arm_2', date: '2026-02-02', age: '6', redcap_data_access_group: 'new_clinic_site' },
];

const now = new Date('2026-08-03T09:00:00Z');
const out = metrics.build(rows, now); // default scope: Oudtshoorn (study-config.js)

// ---- site-scope checks
const assert = require('assert');
assert.strictEqual(out.config.siteScope, 'Oudtshoorn');
assert.ok(out.participants.every((p) => p.site === 'Oudtshoorn'), 'only Oudtshoorn participants are returned');
assert.deepStrictEqual(out.participants.map((p) => p.id), ['2', '7'], 'eCRF site and truncated DAG both resolve to Oudtshoorn');
assert.strictEqual(out.config.targets.totalSentinels, 40);
assert.deepStrictEqual(Object.keys(out.config.targets.bySite), ['Oudtshoorn']);
const all = metrics.build(rows, now, '');
assert.strictEqual(all.participants.length, 7, 'empty scope gives the all-sites view');
assert.strictEqual(metrics.build(rows, now, 'masiphumelele').participants.length, 2, 'scope is case-insensitive');
assert.throws(() => metrics.build(rows, now, 'Oudsthoorn'), /Unknown site/, 'misspelt site is rejected');
console.log('site-scope checks passed');


console.log('asOf', out.asOf);
console.log('totals', out.summary.totals);
console.log('visits', { ...out.summary.visits, byLabel: undefined });
console.log('overdue (top 5)', out.summary.overdue.slice(0, 5));
console.log('screenFailReasons', out.summary.screenFailReasons);
console.log('exitTypes', out.summary.exitTypes);
console.log('bySite', out.summary.bySite);
console.log('siteQuality', out.summary.siteQuality);
console.log('monitoring', out.summary.monitoring);
console.log('accrual', out.summary.accrual);
console.log('---');
for (const p of out.participants) {
  console.log(p.id, p.armLabel, p.status, 'site=' + p.site + '(' + p.siteSource + ')', 'enrol=' + p.enrolmentDate,
    'fu=' + p.followUps.map((f) => `${f.label}:${f.state}`).join(','),
    's1=' + p.monitoring[0].done + '/' + p.monitoring[0].total + ':' + p.monitoring[0].state);
}
