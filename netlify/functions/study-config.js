/**
 * SENTINEL-01 study configuration.
 *
 * Everything here is derived from the REDCap project exports:
 *   - SENTINELStudy_Arms.csv
 *   - SENTINELStudy_Events.csv
 *   - SENTINELStudy_InstrumentDesignations.csv
 *   - SENTINELStudy_DataDictionary.csv
 *
 * If the REDCap project changes (new events, renamed fields), this is the
 * only file that needs editing.
 */

const ARMS = {
  1: { key: 'sentinel', label: 'Sentinel Child Participants', short: 'Sentinel' },
  2: { key: 'household', label: 'Household Child Participants', short: 'Household' },
};

const SITES = {
  1: 'Masiphumelele',
  2: 'Oudtshoorn',
  3: 'DIMAMO HDSS',
  4: 'Ganyesa',
  5: 'Klerksdorp',
  6: 'Potchefstroom',
};

/**
 * Mapping from REDCap Data Access Group to site name.
 *
 * The dashboard first tries to match a DAG against the SITES list above by
 * normalising both (lowercase, letters and digits only), then by substring. That
 * handles the usual auto-generated DAG names — "masiphumelele", "dimamo_hdss",
 * "ganyesa" — without any configuration.
 *
 * Add an entry here only when a DAG name does not resemble its site, e.g.
 *   'uct_site_a': 'Masiphumelele',
 * Keys are matched case-insensitively against the raw DAG name.
 */
const DAG_SITE_OVERRIDES = {
  // 'some_dag_name': 'Site Name',
};


/**
 * Recruitment targets. Sentinel arm only — the household arm is descriptive and has no
 * enrolment target. DIMAMO HDSS covers two protocol sites so carries double the nominal
 * per-site target.
 *
 * Edit these when the protocol or the recruitment window changes.
 */
const TARGETS = {
  totalSentinels: 300,
  perSite: 40,                    // default for any site not listed below
  studyStart: '2026-02-16',       // first site activation
  deadline: '2027-03-30',         // recruitment target deadline
  bySite: {
    'DIMAMO HDSS': 80,            // two protocol sites
    'Masiphumelele': 60,
    'Oudtshoorn': 40,
    'Ganyesa': 40,
    'Klerksdorp': 40,
    'Potchefstroom': 40,
  },
};

/** RAG thresholds, as percentages. */
const RAG = {
  enrolment: { green: 75, amber: 50 },
  completion: { green: 90, amber: 80 },
};


/**
 * Adverse event log. The Adverse Events eCRF holds five fixed log slots per event
 * (not a REDCap repeating instrument), so each slot's fields carry a numeric suffix.
 * Slot 1 has no suffix except `relationship_1`.
 */
const AE_SLOTS = [
  { term: 'adverse_event_term', start: 'start_date', stop: 'stop_date', severity: 'maximum_severity', sae: 'sae', relationship: 'relationship_1', outcome: 'outcome_ae_log', action: 'action_taken_ae_log' },
  { term: 'adverse_event_term_2', start: 'start_date_2', stop: 'stop_date_2', severity: 'maximum_severity_2', sae: 'sae_2', relationship: 'relationship_2', outcome: 'outcome_ae_log_2', action: 'action_taken_ae_log_2' },
  { term: 'adverse_event_term_3', start: 'start_date_3', stop: 'stop_date_3', severity: 'maximum_severity_3', sae: 'sae_3', relationship: 'relationship_3', outcome: 'outcome_ae_log_3', action: 'action_taken_ae_log_3' },
  { term: 'adverse_event_term_4', start: 'start_date_4', stop: 'stop_date_4', severity: 'maximum_severity_4', sae: 'sae_4', relationship: 'relationship_4', outcome: 'outcome_ae_log_4', action: 'action_taken_ae_log_4' },
  { term: 'adverse_event_term_5', start: 'start_date_5', stop: 'stop_date_5', severity: 'maximum_severity_5', sae: 'sae_5', relationship: 'relationship_5', outcome: 'outcome_ae_log_5', action: 'action_taken_ae_log_5' },
];

const AE_SEVERITY = { 1: 'Mild', 2: 'Moderate', 3: 'Severe', 4: 'Life threatening', 5: 'Death' };
const AE_OUTCOME = { 1: 'Resolved', 2: 'Resolving', 3: 'Not resolved', 4: 'Resolved with sequelae', 5: 'Fatal' };
const AE_RELATIONSHIP = { 1: 'Not related', 2: 'Unlikely', 3: 'Possibly', 4: 'Probably', 5: 'Definitely' };

/**
 * CAE assessment.
 *
 * `caeconfirmeddefinition` is the gate question, asked at every visit:
 *   1 = Yes, meets criteria        -> a confirmed CAE
 *   2 = No, suspected not confirmed-> an episode occurred but did not meet the definition
 *   3 = No, no suspected CAE       -> NOTHING HAPPENED. This is the routine answer at a
 *                                     normal visit and must never produce a CAE row.
 *   4 = Unclear, doctor discretion -> an episode under review
 *
 * Only 1, 2 and 4 describe an actual episode — REDCap's own branching logic confirms it,
 * since every downstream question (start date, symptoms, swab, outcome) is shown for
 * `= '1' or = '2' or = '4'` and hidden for 3. Only option 1 counts as a confirmed CAE.
 */
const CAE = {
  confirmed: 'caeconfirmeddefinition',
  /** Values that mean an episode actually occurred. Anything else is not an event. */
  episodeValues: ['1', '2', '4'],
  confirmedValue: '1',
  confirmedLabels: {
    1: 'Confirmed clinical asthma exacerbation',
    2: 'Suspected, not confirmed',
    3: 'No suspected CAE',
    4: 'Unclear — doctor discretion',
  },
  doctorConfirmed: 'caeconfirmeddoctor',
  setting: 'caesettingmanaged',
  settingLabels: { 1: 'Outpatient clinic', 2: 'Emergency department', 3: 'Hospital admission', 4: 'ICU', 5: 'Other' },
  start: 'caestartdate',
  visitDate: 'caevisitdate',
  nasalSwab: 'nasalswab',
  outcome: 'caeoutcome',
  outcomeLabels: { 1: 'Resolved', 2: 'Ongoing at time of report', 3: 'Worsened', 4: 'Death' },
  hospitalised: 'caehospitalised',
};

const DISCONTINUATION_TYPES = {
  1: 'Permanent discontinuation',
  2: 'Temporary discontinuation',
  3: 'Study withdrawal',
  4: 'Lost to follow-up',
};

const CONTACT_METHODS = { 1: 'SMS', 2: 'WhatsApp', 3: 'Phone call', 4: 'Home visit' };
const CONTACT_OUTCOMES = { 1: 'Completed', 2: 'No response', 3: 'Disconnected' };

/**
 * Scheduled follow-up visits.
 *
 * `offset` is the REDCap day_offset from the events export. Enrolment W0 sits at
 * day_offset 1, so days-from-enrolment = offset - ANCHOR_OFFSET.
 * `before` / `after` are the REDCap offset_min / offset_max window in days.
 */
const ANCHOR_OFFSET = 1; // Enrolment W0

const FOLLOW_UPS = {
  1: [
    { event: 'followup_w4_arm_1', label: 'W4', offset: 28, before: 7, after: 7 },
    { event: 'followup_w8_arm_1', label: 'W8', offset: 56, before: 7, after: 7 },
    { event: 'followup_w12_arm_1', label: 'W12', offset: 84, before: 7, after: 7 },
    { event: 'followup_w16_arm_1', label: 'W16', offset: 112, before: 7, after: 7 },
    { event: 'followup_w20_arm_1', label: 'W20', offset: 140, before: 7, after: 7 },
    { event: 'followup_w26_arm_1', label: 'W26', offset: 182, before: 14, after: 14 },
    { event: 'followup_w30_arm_1', label: 'W30', offset: 210, before: 7, after: 7 },
    { event: 'followup_w34_arm_1', label: 'W34', offset: 238, before: 7, after: 7 },
    { event: 'followup_w38_arm_1', label: 'W38', offset: 266, before: 7, after: 7 },
    { event: 'followup_w42_arm_1', label: 'W42', offset: 294, before: 7, after: 7 },
    { event: 'followup_w46_arm_1', label: 'W46', offset: 322, before: 7, after: 7 },
    { event: 'followup_w52_arm_1', label: 'W52', offset: 364, before: 14, after: 14 },
  ],
  // Household contacts attend four scheduled follow-ups. The W4, W8, W16, W20, W30,
  // W34, W42 and W46 events exist in the REDCap arm but have no instruments
  // designated, so they are not visits and are deliberately excluded here.
  2: [
    { event: 'followup_w12_arm_2', label: 'W12', offset: 84, before: 14, after: 14 },
    { event: 'followup_w26_arm_2', label: 'W26', offset: 182, before: 14, after: 14 },
    { event: 'followup_w38_arm_2', label: 'W38', offset: 266, before: 14, after: 14 },
    { event: 'followup_w52_arm_2', label: 'W52', offset: 364, before: 14, after: 14 },
  ],
};

/**
 * Intensive monitoring blocks.
 *
 * These events carry placeholder day_offsets (983-997) in REDCap, so they have no
 * protocol-defined date. Each block is anchored on its own D1 visit date and the
 * remaining days are derived from it: D2-6 = D1+1..+5, D7 = D1+6, D8-13 = D1+7..+12,
 * D14 = D1+13. EWE blocks are weather-triggered and have no expected date at all.
 */
/**
 * Intensive monitoring, derived from the instrument designations rather than assumed.
 *
 * The two arms are NOT the same shape. Sentinels run all five sub-visits of Season 1,
 * Season 2 and the extreme-weather block. Household contacts have only D1 and D14 of
 * Season 1 and Season 2, and no extreme-weather block at all: the other sub-events exist
 * in the REDCap arm but carry no instruments, so they are not visits.
 *
 * Both the blocks and the days are therefore filtered against EVENT_FORMS at load time.
 * Regenerating EVENT_FORMS from a fresh instrument-designations export is enough to keep
 * this correct; nothing here needs editing by hand.
 */
const MONITORING_BLOCK_TEMPLATE = [
  { key: 's1', label: 'Season 1', prefix: 's1_2week_monitorin', triggered: false },
  { key: 's2', label: 'Season 2', prefix: 's2_2week_monitorin', triggered: false },
  { key: 'ewe', label: 'Extreme weather', prefix: 'ewe_2week_monitori', triggered: true },
];

// suffix -> day index within the block, relative to D1
const MONITORING_DAY_TEMPLATE = [
  { suffix: '', label: 'D1', dayFromD1: 0, span: 1 },
  { suffix: 'b', label: 'D2-6', dayFromD1: 1, span: 5 },
  { suffix: 'c', label: 'D7', dayFromD1: 6, span: 1 },
  { suffix: 'd', label: 'D8-13', dayFromD1: 7, span: 6 },
  { suffix: 'e', label: 'D14', dayFromD1: 13, span: 1 },
];

/** The sub-visits that actually exist for this block in this arm. */
function monitoringDays(prefix, arm) {
  return MONITORING_DAY_TEMPLATE.filter((d) => {
    const forms = EVENT_FORMS[monitoringEventName(prefix, arm, d.suffix)];
    return forms && forms.length > 0;
  });
}

/** The monitoring blocks that exist for this arm, each with its real sub-visits. */
function monitoringBlocks(arm) {
  return MONITORING_BLOCK_TEMPLATE
    .map((b) => ({ ...b, days: monitoringDays(b.prefix, arm) }))
    .filter((b) => b.days.length > 0);
}

function monitoringEventName(prefix, arm, suffix) {
  return `${prefix}_arm_${arm}${suffix}`;
}

/**
 * Anchor for the whole follow-up schedule: the enrolment date.
 *
 * The Enrolment eCRF has no clinical "date of enrolment" field — its only dates are
 * `datecaptured14` ("Date Captured") and `qcdate14` ("QC Date"). By study decision the
 * anchor is `datecaptured14`.
 *
 * Caveat worth knowing: `datecaptured14` is a plain TEXT field with no date validation,
 * so it can hold anything a capturer typed. It is parsed leniently (see parseLooseDate
 * in metrics.js) and, when it cannot be read or is blank, the fields below it are tried
 * in order. Every participant records which field supplied their anchor, and the
 * dashboard flags any that fell back.
 */
const ENROLMENT_ANCHOR_FIELDS = [
  'datecaptured14', // Enrolment eCRF — Date Captured  (the study's chosen anchor)
  'esdate',         // Eligibility assessment (Sentinel) — Date
  'esdate_v2',      // Eligibility assessment (Household contact) — Date
  'date13',         // Vital signs — Date
  'date5',          // Specimen handling — Date
  'medsdate',       // Medication use — Date
];

/** Friendly names for the anchor fields, for the dashboard's provenance note. */
const ANCHOR_FIELD_LABELS = {
  datecaptured14: 'Enrolment eCRF — Date Captured',
  esdate: 'Eligibility Assessment — Date',
  esdate_v2: 'Eligibility Assessment — Date',
  date13: 'Vital Signs — Date',
  date5: 'Specimen Handling — Date',
  medsdate: 'Medication Use — Date',
  screening: 'Screening date (last resort)',
};

/**
 * Date fields that mark "this visit actually happened", in priority order.
 * The first populated one for a given record+event is taken as the visit date.
 */
const VISIT_DATE_FIELDS = [
  'date13', // Vital signs
  'caevisitdate', // CAE assessment
  'date5', // Specimen handling
  'date6', // Environmental specimen handling
  'medsdate', // Medication use
  'ddate1', // Asthma control diary, day 1
  'esdate', // Eligibility assessment (Sentinel)
  'esdate_v2', // Eligibility assessment (Household contact)
];

const SCREENING_DATE_FIELDS = [
  'date', // Demographics of child participant
  'consentdate1', // ICF UCT
  'consentdate1_v2', // ICF UL
  'consentdate1_v2_v2', // ICF NWU
  'asdate', // Asthma diagnosis visit date
  'date13',
];


/**
 * Instruments designated to each event, from the REDCap instrument designations export.
 * Used as the denominator for eCRF completeness: a form counts as done when its
 * <form>_complete field equals 2 (Complete).
 */
const EVENT_FORMS = {
  'screening_arm_1': ['assessment_of_understanding', 'asthma_diagnosis', 'caregiver_genetic_consent_process', 'caregiver_main_consent_process', 'caregiver_questionnaire_on_child_health_adapted', 'child_participant_genetic_assent_process', 'child_participant_main_assent_process', 'clinical_tests', 'daily_activities_mapping_tool', 'demographics_of_child_participant', 'household_characteristics_questionnaire_adapted', 'informed_consent_forms_nwu_2', 'informed_consent_forms_uct', 'informed_consent_forms_ul', 'isaac_core_modules_1215_years', 'isaac_core_modules_611_years', 'medical_and_medication_history', 'mini_paqlq_6_11_years', 'modified_acq67', 'overall_icf_process_qc', 'physical_examination', 'pulmonary_function_tests', 'social_history', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'enrolment_w0_arm_1': ['adverse_events', 'cae_assessment', 'eligibility_assessment_sentinel', 'enrolment', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'specimen_handling', 'vital_signs'],
  'followup_w4_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w8_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w12_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w16_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w20_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w26_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'specimen_handling', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'followup_w30_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w34_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w38_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w42_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w46_arm_1': ['adverse_events', 'cae_assessment', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'specimen_handling'],
  'followup_w52_arm_1': ['adverse_events', 'cae_assessment', 'caregiver_questionnaire_on_child_health_adapted', 'isaac_core_modules_1215_years', 'isaac_core_modules_611_years', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'specimen_handling', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  's1_2week_monitorin_arm_1': ['adverse_events', 'cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'specimen_handling', 'vital_signs'],
  's1_2week_monitorin_arm_1b': ['cae_assessment'],
  's1_2week_monitorin_arm_1c': ['cae_assessment'],
  's1_2week_monitorin_arm_1d': ['cae_assessment'],
  's1_2week_monitorin_arm_1e': ['adverse_events', 'asthma_control_diary', 'cae_assessment', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'pulmonary_function_tests', 'pulmonary_function_tests_2', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  's2_2week_monitorin_arm_1': ['adverse_events', 'cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'specimen_handling', 'vital_signs'],
  's2_2week_monitorin_arm_1b': ['cae_assessment'],
  's2_2week_monitorin_arm_1c': ['cae_assessment'],
  's2_2week_monitorin_arm_1d': ['cae_assessment'],
  's2_2week_monitorin_arm_1e': ['adverse_events', 'asthma_control_diary', 'cae_assessment', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'pulmonary_function_tests', 'pulmonary_function_tests_2', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'ewe_2week_monitori_arm_1': ['cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'specimen_handling'],
  'ewe_2week_monitori_arm_1b': ['cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'specimen_handling'],
  'ewe_2week_monitori_arm_1c': ['cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'specimen_handling'],
  'ewe_2week_monitori_arm_1d': ['cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'specimen_handling'],
  'ewe_2week_monitori_arm_1e': ['asthma_control_diary', 'cae_assessment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted', 'pulmonary_function_tests_2', 'specimen_handling'],
  'unscheduled_visits_arm_1': ['adverse_events', 'asthma_control_diary', 'cae_assessment', 'environmental_specimen_handling', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'pulmonary_function_tests_2', 'specimen_handling', 'vital_signs'],
  'screening_arm_2': ['assessment_of_understanding', 'caregiver_genetic_consent_process', 'caregiver_main_consent_process', 'caregiver_questionnaire_on_child_health_adapted', 'child_participant_genetic_assent_process', 'child_participant_main_assent_process', 'clinical_tests', 'daily_activities_mapping_tool', 'demographics_of_child_participant', 'informed_consent_forms_nwu_2', 'informed_consent_forms_uct', 'informed_consent_forms_ul', 'isaac_core_modules_1215_years', 'isaac_core_modules_611_years', 'medical_and_medication_history', 'mini_paqlq_6_11_years', 'modified_acq67', 'overall_icf_process_qc', 'physical_examination', 'pulmonary_function_tests', 'social_history', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'enrolment_w0_arm_2': ['adverse_events', 'eligibility_assessment_household_contact', 'enrolment', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'specimen_handling', 'vital_signs'],
  'followup_w12_arm_2': ['participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking'],
  'followup_w26_arm_2': ['adverse_events', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'followup_w38_arm_2': ['participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking'],
  'followup_w52_arm_2': ['adverse_events', 'caregiver_questionnaire_on_child_health_adapted', 'isaac_core_modules_1215_years', 'isaac_core_modules_611_years', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  's1_2week_monitorin_arm_2': ['adverse_events', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'vital_signs'],
  's1_2week_monitorin_arm_2e': ['adverse_events', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'pulmonary_function_tests', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  's2_2week_monitorin_arm_2': ['adverse_events', 'medication_use', 'modified_acq67', 'pulmonary_function_tests', 'vital_signs'],
  's2_2week_monitorin_arm_2e': ['adverse_events', 'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67', 'pulmonary_function_tests', 'standard_paqlq_12_15_years_adapted', 'vital_signs'],
  'unscheduled_visits_arm_2': ['adverse_events', 'medication_use', 'modified_acq67', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking', 'pulmonary_function_tests', 'specimen_handling', 'vital_signs'],
};

/** Every instrument in the project; <form>_complete fields are requested for these. */
const ALL_FORMS = [
  'adverse_events', 'assessment_of_understanding', 'asthma_control_diary',
  'asthma_diagnosis', 'cae_assessment', 'caregiver_genetic_consent_process',
  'caregiver_main_consent_process', 'caregiver_questionnaire_on_child_health_adapted', 'child_participant_genetic_assent_process',
  'child_participant_main_assent_process', 'clinical_tests', 'daily_activities_mapping_tool',
  'demographics_of_child_participant', 'eligibility_assessment_household_contact', 'eligibility_assessment_sentinel',
  'enrolment', 'environmental_specimen_handling', 'household_characteristics_questionnaire_adapted',
  'informed_consent_forms_nwu_2', 'informed_consent_forms_uct', 'informed_consent_forms_ul',
  'isaac_core_modules_1215_years', 'isaac_core_modules_611_years', 'medical_and_medication_history',
  'medication_use', 'mini_paqlq_6_11_years', 'modified_acq67',
  'overall_icf_process_qc', 'participant_end_of_study_outcome', 'participant_study_visit_reminder_tracking',
  'physical_examination', 'pulmonary_function_tests', 'pulmonary_function_tests_2',
  'social_history', 'specimen_handling', 'standard_paqlq_12_15_years_adapted',
  'vital_signs',
];

/** Exact field list requested from the REDCap API. Keep this tight — it is the
 *  minimum needed to build the dashboard, and deliberately excludes every field
 *  flagged as an identifier in the data dictionary (names, DOB, address,
 *  telephone numbers, GPS coordinates). */
const REDCAP_FIELDS = [
  'record_id',
  // screening / consent
  'date',
  'consentdate1',
  'consentdate1_v2',
  'consentdate1_v2_v2',
  'asdate',
  'age',
  'sexatbirth',
  // eligibility — Sentinel
  'esdate',
  'asiqcalculation',
  'eqcalculation',
  // eligibility — Household contact
  'esdate_v2',
  'hciqcalculation_v2',
  'eqcalculation_v2',
  // enrolment
  'enrolled',
  'datecaptured14',
  'hid',
  'site1',
  'reason',
  // visit dates
  'date13',
  'caevisitdate',
  'date5',
  'date6',
  'medsdate',
  'ddate1',
  // visit reminder tracking
  'pidcontacted',
  'datetimecontact',
  'contactmethod',
  'contactoutcome',
  'visit_conducted',
  'reasons',
  // end of study
  'discontinue',
  'discdate',
  'discontinuationtype',
  // form completion status
  'enrolment_complete',
  'eligibility_assessment_sentinel_complete',
  'eligibility_assessment_household_contact_complete',
  'participant_study_visit_reminder_tracking_complete',
  'participant_end_of_study_outcome_complete',
  // eligibility — individual criteria, needed to tell a real failure from a blank form
  'aged', 'consentassent', 'bmi', 'fev1', 'asthma', 'spirometry', 'asthmamedication',
  'aeroallergen', 'female', 'household', 'personalmonitoring', 'monitoringequipment',
  'school', 'residence',
  'comorbidity', 'noncommdisease', 'infectiousdisease', 'therapies', 'substanceabuse',
  'substanceabuse1', 'homevisitchallenges',
  'aged_v2', 'consentassent_v2', 'memberhousehold_v2',
  'comorbidity_v2', 'noncommdisease_v2', 'infectiousdisease_v2', 'therapies_v2',
  'substanceabuse_v2', 'substanceabuse1_v2', 'homevisitchallenges_v2',
  // comments captured on the eligibility and consent forms
  'comments15', 'comments16', 'notes',
  // consent process — an outright decline
  'understandvoluntarilyjoin', 'adultconsentchild',
  // adverse events — the five fixed log slots
  'ae',
  'adverse_event_term', 'start_date', 'stop_date', 'maximum_severity', 'sae', 'relationship_1', 'outcome_ae_log', 'action_taken_ae_log',
  'adverse_event_term_2', 'start_date_2', 'stop_date_2', 'maximum_severity_2', 'sae_2', 'relationship_2', 'outcome_ae_log_2', 'action_taken_ae_log_2',
  'adverse_event_term_3', 'start_date_3', 'stop_date_3', 'maximum_severity_3', 'sae_3', 'relationship_3', 'outcome_ae_log_3', 'action_taken_ae_log_3',
  'adverse_event_term_4', 'start_date_4', 'stop_date_4', 'maximum_severity_4', 'sae_4', 'relationship_4', 'outcome_ae_log_4', 'action_taken_ae_log_4',
  'adverse_event_term_5', 'start_date_5', 'stop_date_5', 'maximum_severity_5', 'sae_5', 'relationship_5', 'outcome_ae_log_5', 'action_taken_ae_log_5',
  // clinical asthma exacerbations
  'caeconfirmeddefinition', 'caestartdate', 'nasalswab', 'caeoutcome', 'caehospitalised',
  'caeconfirmeddoctor', 'caesettingmanaged',
]
  // eCRF completeness: one <form>_complete status per instrument
  .concat(ALL_FORMS.map((f) => `${f}_complete`))
  .filter((v, i, a) => a.indexOf(v) === i);

/** Inclusion-criteria counts that mean "all criteria met" for each arm. */
/**
 * Eligibility, defined exactly as the REDCap project defines it.
 *
 * The eligible / ineligible banners on each form fire on:
 *   Sentinel  : [asiqcalculation] = 13 and [eqcalculation] = 0
 *   Household : [hciqcalculation_v2] = 3 and [eqcalculation_v2] = 0
 *
 * `inclusionFields` and `exclusionFields` are the individual questions the calc fields
 * sum. They matter because a REDCap calc field treats an unanswered yes/no as 0, so a
 * half-completed eligibility form produces a low score that looks identical to a genuine
 * failure. Screen failure is therefore only declared on an EXPLICIT failing answer, never
 * on a low score alone.
 *
 * Note: sentinel inclusion criterion 9 (`female` — not pregnant or breastfeeding) is
 * deliberately excluded from asiqcalculation by the project, because it does not apply to
 * male participants. It is requested and displayed but does not drive the failure count.
 */
const ELIGIBILITY = {
  1: {
    inclusionField: 'asiqcalculation',
    inclusionTotal: 13,
    exclusionField: 'eqcalculation',
    completeField: 'eligibility_assessment_sentinel_complete',
    inclusionFields: [
      'aged', 'consentassent', 'bmi', 'fev1', 'asthma', 'spirometry', 'asthmamedication',
      'aeroallergen', 'household', 'personalmonitoring', 'monitoringequipment', 'school',
      'residence',
    ],
    exclusionFields: [
      'comorbidity', 'noncommdisease', 'infectiousdisease', 'therapies', 'substanceabuse',
      'substanceabuse1', 'homevisitchallenges',
    ],
    commentsField: 'comments15',
  },
  2: {
    inclusionField: 'hciqcalculation_v2',
    inclusionTotal: 3,
    exclusionField: 'eqcalculation_v2',
    completeField: 'eligibility_assessment_household_contact_complete',
    inclusionFields: ['aged_v2', 'consentassent_v2', 'memberhousehold_v2'],
    exclusionFields: [
      'comorbidity_v2', 'noncommdisease_v2', 'infectiousdisease_v2', 'therapies_v2',
      'substanceabuse_v2', 'substanceabuse1_v2', 'homevisitchallenges_v2',
    ],
    commentsField: 'comments16',
  },
};

/** Human labels for the eligibility questions, used in the screen-failure detail list. */
const CRITERION_LABELS = {
  aged: 'Aged 6–15 years',
  consentassent: 'Consent and assent obtainable',
  bmi: 'BMI 5th–95th percentile',
  fev1: 'Baseline FEV1 > 40% predicted',
  asthma: 'Clinical diagnosis of asthma (GINA)',
  spirometry: 'Acceptable spirometry performance',
  asthmamedication: 'Stable asthma treatment ≥ 1 month',
  aeroallergen: 'Sensitisation to ≥ 1 aeroallergen',
  household: 'Household access for air-quality monitoring',
  personalmonitoring: 'Willing to wear personal monitoring',
  monitoringequipment: 'Within 30 km of monitoring equipment',
  school: 'School within 20 km of household',
  residence: 'Fixed verifiable residence',
  female: 'Not pregnant or breastfeeding (if applicable)',
  comorbidity: 'Significant comorbid illness',
  noncommdisease: 'Immunodeficiency or genetic disease',
  infectiousdisease: 'HIV infection / current TB',
  therapies: 'Systemic immunosuppressive therapy',
  substanceabuse: 'Participant history of substance abuse',
  substanceabuse1: 'Guardian history of substance abuse',
  homevisitchallenges: 'Home visit safety concerns',
  aged_v2: 'Aged 6–15 years',
  consentassent_v2: 'Consent and assent obtainable',
  memberhousehold_v2: 'Member of a recruited sentinel household',
  comorbidity_v2: 'Significant comorbid illness',
  noncommdisease_v2: 'Immunodeficiency or genetic disease',
  infectiousdisease_v2: 'Current TB',
  therapies_v2: 'Systemic immunosuppressive therapy',
  substanceabuse_v2: 'Participant history of substance abuse',
  substanceabuse1_v2: 'Guardian history of substance abuse',
  homevisitchallenges_v2: 'Home visit safety concerns',
};

/** Consent-process fields that record a decline outright. */
const CONSENT_DECLINE_FIELDS = ['understandvoluntarilyjoin', 'adultconsentchild'];

module.exports = {
  ARMS,
  SITES,
  DAG_SITE_OVERRIDES,
  TARGETS,
  RAG,
  EVENT_FORMS,
  ALL_FORMS,
  CRITERION_LABELS,
  CONSENT_DECLINE_FIELDS,
  AE_SLOTS,
  AE_SEVERITY,
  AE_OUTCOME,
  AE_RELATIONSHIP,
  CAE,
  DISCONTINUATION_TYPES,
  CONTACT_METHODS,
  CONTACT_OUTCOMES,
  ANCHOR_OFFSET,
  ENROLMENT_ANCHOR_FIELDS,
  ANCHOR_FIELD_LABELS,
  FOLLOW_UPS,
  MONITORING_BLOCK_TEMPLATE,
  MONITORING_DAY_TEMPLATE,
  monitoringBlocks,
  monitoringDays,
  monitoringEventName,
  VISIT_DATE_FIELDS,
  SCREENING_DATE_FIELDS,
  REDCAP_FIELDS,
  ELIGIBILITY,
};
