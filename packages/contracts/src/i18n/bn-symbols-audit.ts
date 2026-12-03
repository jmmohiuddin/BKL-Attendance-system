import type { enSymbolsAudit } from './en-symbols-audit.ts';

/**
 * Bangla DRAFTS for the personal symbol names and picker (FR-034) and the HQ staff account review
 * (NFR-046). Every string here was written for implementation and MUST be reviewed by the native
 * Bangla reviewer before the pilot (DOC-052 §1, §12-13; LOC-04); the symbol names also go to the
 * educator review of the symbol list (OQ-021, DOC-052 §11). Same keys and placeholders as
 * ./en-symbols-audit.ts (type-checked). "দুই-ধাপ সাইন-ইন" follows the existing usr.mfa draft.
 */
export const bnSymbolsAudit: Record<keyof typeof enSymbolsAudit, string> = {
  'sym.mango': 'আম',
  'sym.jackfruit': 'কাঁঠাল',
  'sym.banana': 'কলা',
  'sym.pineapple': 'আনারস',
  'sym.boat': 'নৌকা',
  'sym.fish': 'মাছ',
  'sym.water_lily': 'শাপলা',
  'sym.sun': 'সূর্য',
  'sym.tree': 'গাছ',
  'sym.leaf': 'পাতা',
  'sym.bird': 'পাখি',
  'sym.duck': 'হাঁস',
  'sym.butterfly': 'প্রজাপতি',
  'sym.elephant': 'হাতি',
  'sym.rabbit': 'খরগোশ',
  'sym.cat': 'বিড়াল',
  'sym.kite': 'ঘুড়ি',
  'sym.ball': 'বল',
  'sym.umbrella': 'ছাতা',
  'sym.house': 'ঘর',

  'stu.field.symbol': 'নিজস্ব প্রতীক',
  'stu.field.symbol_hint':
    'কেন্দ্র প্রতীক দিয়ে নিশ্চিত করলে স্ক্যানের পর স্টেশন এই ছবিটি দেখায়। একাধিক শিক্ষার্থীর একই ছবি থাকতে পারে।',
  'stu.symbol.none': 'কোনো প্রতীক নেই',
  'stu.symbol.not_offered': '{name} (আর দেওয়া হয় না)',
  'stu.symbol.loading': 'প্রতীকগুলো আসছে…',
  'stu.symbol.unavailable': 'প্রতীকের তালিকা আনা যায়নি। প্রতীক যেমন ছিল তেমনই থাকবে।',
  'adm.code.symbol_not_allowed': 'এইচকিউ এই প্রতীক আর দেয় না। অন্য একটি বেছে নিন।',

  'usr.tab.audit': 'অ্যাকাউন্ট পর্যালোচনা',
  'usr.audit.intro':
    'দেখুন, এইচকিউ, প্রশাসক ও সহায়তার প্রতিটি অ্যাকাউন্ট একজন নির্দিষ্ট ব্যক্তির এবং তাতে দুই-ধাপ সাইন-ইন চালু আছে।',
  'usr.audit.scope': 'অ্যাকাউন্ট',
  'usr.audit.scope.privileged': 'এইচকিউ, প্রশাসক ও সহায়তার অ্যাকাউন্ট',
  'usr.audit.scope.all': 'সব অ্যাকাউন্ট',
  'usr.audit.include_deactivated': 'নিষ্ক্রিয় অ্যাকাউন্টও দেখান',
  'usr.audit.dormant_days': 'এত দিনের বেশি ব্যবহার হয়নি (দিন)',
  'usr.audit.dormant_hint': '৭ থেকে ৭৩০ দিন',
  'usr.audit.dormant_invalid': '৭ থেকে ৭৩০-এর মধ্যে দিনের সংখ্যা লিখুন।',
  'usr.audit.refresh': 'আবার দেখুন',
  'usr.audit.generated': '{time}-এ দেখা হয়েছে',
  'usr.audit.summary': 'সারসংক্ষেপ',
  'usr.audit.summary.accounts': 'দেখা অ্যাকাউন্ট',
  'usr.audit.summary.mfa_required': 'দুই-ধাপ সাইন-ইন দরকার',
  'usr.audit.summary.mfa_enrolled': 'দুই-ধাপ সাইন-ইন চালু আছে',
  'usr.audit.summary.compliant': 'কোনো সমস্যা নেই',
  'usr.audit.summary.with_findings': 'সমস্যা আছে',
  'usr.audit.all_ok': 'দেখা প্রতিটি অ্যাকাউন্ট নিয়ম মেনে চলছে।',
  'usr.audit.some_findings': '{n}টি অ্যাকাউন্টে মনোযোগ দরকার।',
  'usr.audit.caption': 'অ্যাকাউন্ট পর্যালোচনার ফল',
  'usr.audit.findings': 'সমস্যা',
  'usr.audit.none': 'এই ফিল্টারে কোনো অ্যাকাউন্ট নেই।',
  'usr.audit.finding.mfa_missing': 'দুই-ধাপ সাইন-ইন নেই',
  'usr.audit.finding.privileged_without_mfa': 'এইচকিউ বা সহায়তার অ্যাকাউন্টে দুই-ধাপ সাইন-ইন নেই',
  'usr.audit.finding.never_signed_in': 'কখনো সাইন-ইন হয়নি',
  'usr.audit.finding.dormant': '{n} দিনের বেশি ব্যবহার হয়নি',
  'usr.audit.finding.password_change_pending': 'প্রথম পাসওয়ার্ড এখনো বদলানো হয়নি',
  'usr.audit.finding.generic_login': 'যৌথ বা সাধারণ সাইন-ইন নাম',
};
