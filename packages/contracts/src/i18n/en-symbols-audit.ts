/**
 * English strings for the personal symbol picker and symbol names (FR-034, OQ-021) and for the HQ
 * staff account review (NFR-046, TC-NFR-014). Spread into `en` (./en.ts); the Bangla drafts live in
 * ./bn-symbols-audit.ts with the same keys and placeholders. Shown to staff only.
 *
 * Symbol names (`sym.<code>`) follow STUDENT_SYMBOLS (../enums.ts): one key per code, so the staff
 * screens can name every picture (the pictures themselves are never the only cue, UX-018).
 */
export const enSymbolsAudit = {
  // Personal symbol names (FR-034; provisional set until the educator review, OQ-021).
  'sym.mango': 'Mango',
  'sym.jackfruit': 'Jackfruit',
  'sym.banana': 'Banana',
  'sym.pineapple': 'Pineapple',
  'sym.boat': 'Boat',
  'sym.fish': 'Fish',
  'sym.water_lily': 'Water lily',
  'sym.sun': 'Sun',
  'sym.tree': 'Tree',
  'sym.leaf': 'Leaf',
  'sym.bird': 'Bird',
  'sym.duck': 'Duck',
  'sym.butterfly': 'Butterfly',
  'sym.elephant': 'Elephant',
  'sym.rabbit': 'Rabbit',
  'sym.cat': 'Cat',
  'sym.kite': 'Kite',
  'sym.ball': 'Ball',
  'sym.umbrella': 'Umbrella',
  'sym.house': 'House',

  // Student form: symbol picker (FR-034).
  'stu.field.symbol': 'Personal symbol',
  'stu.field.symbol_hint':
    'The station shows this picture after a scan when the center confirms with symbols. Several students may have the same picture.',
  'stu.symbol.none': 'No symbol',
  'stu.symbol.not_offered': '{name} (no longer offered)',
  'stu.symbol.loading': 'Loading the symbols…',
  'stu.symbol.unavailable': 'The list of symbols could not be loaded. The symbol stays as it is.',
  'adm.code.symbol_not_allowed': 'HQ no longer offers this symbol. Choose another one.',

  // Staff account review (NFR-046, TC-NFR-014).
  'usr.tab.audit': 'Account review',
  'usr.audit.intro':
    'Check that every HQ, administrator and support account belongs to one named person and uses two-step sign-in.',
  'usr.audit.scope': 'Accounts',
  'usr.audit.scope.privileged': 'HQ, administrator and support accounts',
  'usr.audit.scope.all': 'All accounts',
  'usr.audit.include_deactivated': 'Include deactivated accounts',
  'usr.audit.dormant_days': 'Not used for more than (days)',
  'usr.audit.dormant_hint': 'From 7 to 730 days',
  'usr.audit.dormant_invalid': 'Enter a number of days from 7 to 730.',
  'usr.audit.refresh': 'Check again',
  'usr.audit.generated': 'Checked at {time}',
  'usr.audit.summary': 'Summary',
  'usr.audit.summary.accounts': 'Accounts checked',
  'usr.audit.summary.mfa_required': 'Must use two-step sign-in',
  'usr.audit.summary.mfa_enrolled': 'Two-step sign-in set up',
  'usr.audit.summary.compliant': 'No findings',
  'usr.audit.summary.with_findings': 'With findings',
  'usr.audit.all_ok': 'Every account checked meets the rules.',
  'usr.audit.some_findings': '{n} accounts need attention.',
  'usr.audit.caption': 'Account review results',
  'usr.audit.findings': 'Findings',
  'usr.audit.none': 'No accounts match these filters.',
  'usr.audit.finding.mfa_missing': 'Two-step sign-in missing',
  'usr.audit.finding.privileged_without_mfa': 'HQ or support account without two-step sign-in',
  'usr.audit.finding.never_signed_in': 'Never signed in',
  'usr.audit.finding.dormant': 'Not used for more than {n} days',
  'usr.audit.finding.password_change_pending': 'First password not changed yet',
  'usr.audit.finding.generic_login': 'Shared or general sign-in name',
} as const;
