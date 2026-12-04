import { bnStaffAdmin } from './bn-staff-admin.ts';
import { bnStaffHistory } from './bn-staff-history.ts';
import { bnStaffLive } from './bn-staff-live.ts';
import { bnStaffPrivacyOps } from './bn-staff-privacy-ops.ts';
import { bnStationStaff } from './bn-station-staff.ts';
import { bnSymbolsAudit } from './bn-symbols-audit.ts';
import { bnStaffReports } from './bn-staff-reports.ts';
import type { MessageKey } from './en.ts';

/**
 * Bangla UI string catalogue (DOC-052, FR-106, FR-107, DEC-029).
 *
 * Typed as Record<MessageKey, string>: a key missing here is a compile error (LOC-01 / USE-011).
 *
 * Review status (DOC-052 §1 "Rule for Bangla wording", §12-13):
 *  - Keys listed in BN_RESEARCH_QUOTED_KEYS (./index.ts) carry Bangla quoted from the research
 *    (Track 3 / Track 13 via DOC-052 §5-6).
 *  - Every other Bangla string is a DRAFT written for implementation and MUST be checked by the
 *    native Bangla reviewer (and, for station text, the child usability round) before the pilot
 *    (LOC-04). The catalogue status is therefore 'Draft' for those keys.
 *  - Child text uses the familiar 'tumi' register (DOC-052 §4).
 */
export const bn: Record<MessageKey, string> = {
  // Application
  'app.name': 'বিকেএল হাজিরা',
  'app.staff_title': 'বিকেএল হাজিরা - কর্মী',
  'app.skip_to_content': 'মূল অংশে যান',

  // Common words and states
  'common.loading': 'লোড হচ্ছে…',
  'common.retry': 'আবার চেষ্টা করুন',
  'common.cancel': 'বাতিল',
  'common.close': 'বন্ধ করুন',
  'common.save': 'সংরক্ষণ করুন',
  'common.confirm': 'নিশ্চিত করুন',
  'common.continue': 'এগিয়ে যান',
  'common.undo': 'আগের অবস্থায় ফেরান',
  'common.back': 'পেছনে',
  'common.search': 'খুঁজুন',
  'common.actions': 'কাজ',
  'common.required': '(আবশ্যক)',
  'common.optional': '(ঐচ্ছিক)',
  'common.no_data': '- কোনো তথ্য নেই',
  'common.yes': 'হ্যাঁ',
  'common.no': 'না',
  'common.error_prefix': 'ত্রুটি:',
  'common.busy': 'অপেক্ষা করুন…',
  'common.select_placeholder': 'বেছে নিন…',
  'common.date_format_hint': 'দিন, মাস ও বছর',
  'common.saved': 'সংরক্ষিত হয়েছে',

  // Tables, pagination, dialogs, toasts
  'table.empty': 'দেখানোর মতো কিছু নেই।',
  'table.error': 'এই তালিকা লোড করা যায়নি।',
  'table.loading': 'সারি লোড হচ্ছে…',
  'table.sort_by': '{column} অনুযায়ী সাজান',
  'table.sorted_ascending': 'ছোট থেকে বড় ক্রমে সাজানো',
  'table.sorted_descending': 'বড় থেকে ছোট ক্রমে সাজানো',
  'pagination.label': 'পাতা',
  'pagination.previous': 'আগের পাতা',
  'pagination.next': 'পরের পাতা',
  'pagination.page': 'পাতা {page}',
  'dialog.close': 'ডায়ালগ বন্ধ করুন',
  'toast.region': 'বিজ্ঞপ্তি',
  'toast.dismiss': 'বিজ্ঞপ্তি সরান',
  'toast.undone': 'পরিবর্তন ফেরানো হয়েছে',
  'toast.undo_seconds': 'ফেরান ({seconds} সে.)',
  'panel.close': 'প্যানেল বন্ধ করুন',

  // Shell
  'shell.nav_label': 'প্রধান মেনু',
  'shell.mobile_nav_label': 'দ্রুত মেনু',
  'shell.menu_open': 'মেনু খুলুন',
  'shell.menu_close': 'মেনু বন্ধ করুন',
  'shell.more': 'আরও',
  'shell.sidebar_collapse': 'মেনু ছোট করুন',
  'shell.sidebar_expand': 'মেনু বড় করুন',
  'shell.center_label': 'সেন্টার',
  'shell.center_scope': 'দেখানো হচ্ছে: {center}',
  'shell.no_center': 'কোনো সেন্টার দেওয়া হয়নি',
  'shell.language_label': 'ভাষা',
  'shell.language_bn': 'বাংলা',
  'shell.language_en': 'English',
  'shell.signed_in_as': '{name} হিসেবে সাইন ইন করা আছে',
  'shell.sign_out': 'সাইন আউট',
  'shell.help': 'সাহায্য',
  'shell.break_glass_active': 'জরুরি প্রবেশাধিকার {time} পর্যন্ত চালু আছে। প্রতিটি কাজ রেকর্ড হচ্ছে।',
  'shell.role_list': 'ভূমিকা: {roles}',

  // Navigation
  'stf.nav.group_daily': 'প্রতিদিনের কাজ',
  'stf.nav.group_admin': 'প্রশাসন',
  'stf.nav.today': 'আজ',
  'stf.nav.students': 'শিক্ষার্থী',
  'stf.nav.history': 'ইতিহাস',
  'stf.nav.corrections': 'সংশোধন ও অনুমোদন',
  'stf.nav.reports': 'রিপোর্ট',
  'stf.nav.imports': 'শিক্ষার্থী আমদানি',
  'stf.nav.devices': 'স্টেশন',
  'stf.nav.users': 'ব্যবহারকারী ও ভূমিকা',
  'stf.nav.settings': 'সেন্টার ও সেটিংস',
  'stf.nav.audit': 'অডিট লগ',
  'stf.nav.privacy': 'গোপনীয়তা অনুরোধ',
  'stf.nav.help': 'সাহায্য',

  'page.empty_title': 'এখনও দেখানোর মতো কিছু নেই',
  'page.empty_body': 'বেছে নেওয়া সেন্টারের জন্য এখানে কিছু নেই।',

  // Sign-in, MFA, password change
  'auth.title': 'সাইন ইন',
  'auth.intro': 'নিজের কর্মী অ্যাকাউন্ট ব্যবহার করুন। কারও সঙ্গে শেয়ার করবেন না।',
  'auth.login_label': 'ব্যবহারকারীর নাম',
  'auth.password_label': 'পাসওয়ার্ড',
  'auth.show_password': 'পাসওয়ার্ড দেখান',
  'auth.hide_password': 'পাসওয়ার্ড লুকান',
  'auth.submit': 'সাইন ইন করুন',
  'auth.error_invalid': 'ব্যবহারকারীর নাম বা পাসওয়ার্ড ভুল।',
  'auth.error_locked_minutes': 'অনেকবার চেষ্টা হয়েছে। {minutes} মিনিট পরে আবার চেষ্টা করুন।',
  'auth.error_locked': 'অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
  'auth.error_required': 'ব্যবহারকারীর নাম ও পাসওয়ার্ড লিখুন।',
  'auth.mfa_title': 'যাচাই কোড লিখুন',
  'auth.mfa_intro': 'ফোনের অথেনটিকেটর অ্যাপ খুলে ৬ অঙ্কের কোডটি লিখুন।',
  'auth.mfa_code_label': '৬ অঙ্কের কোড',
  'auth.mfa_submit': 'যাচাই করুন',
  'auth.mfa_error_invalid': 'কোডটি কাজ করেনি। ফোনের সময় ঠিক আছে কি না দেখে আবার চেষ্টা করুন।',
  'auth.mfa_error_format': 'অ্যাপে দেখানো ৬টি অঙ্ক লিখুন।',
  'auth.enrol_title': 'দুই ধাপে সাইন ইন চালু করুন',
  'auth.enrol_intro':
    'আপনার ভূমিকার জন্য সাইন ইনে দ্বিতীয় ধাপ লাগবে। ফোনের অথেনটিকেটর অ্যাপ দিয়ে এই QR কোড স্ক্যান করুন, তারপর অ্যাপে দেখানো ৬ অঙ্কের কোড লিখুন।',
  'auth.enrol_qr_alt': 'অথেনটিকেটর অ্যাপে আপনার অ্যাকাউন্ট যোগ করার QR কোড',
  'auth.enrol_manual': 'স্ক্যান করতে না পারলে এই কী-টি অ্যাপে লিখুন:',
  'auth.enrol_submit': 'চালু করা শেষ করুন',
  'auth.enrol_loading': 'আপনার QR কোড তৈরি হচ্ছে…',
  'auth.password_title': 'নতুন পাসওয়ার্ড বেছে নিন',
  'auth.password_intro': 'এগিয়ে যাওয়ার আগে পাসওয়ার্ড বদলাতে হবে।',
  'auth.password_current': 'বর্তমান পাসওয়ার্ড',
  'auth.password_new': 'নতুন পাসওয়ার্ড',
  'auth.password_confirm': 'নতুন পাসওয়ার্ড আবার লিখুন',
  'auth.password_rule': 'কমপক্ষে {min}টি অক্ষর। ছোট একটি বাক্য মনে রাখা সহজ।',
  'auth.password_error_short': 'কমপক্ষে {min}টি অক্ষর ব্যবহার করুন।',
  'auth.password_error_mismatch': 'দুটি নতুন পাসওয়ার্ড এক নয়।',
  'auth.password_error_same': 'বর্তমান পাসওয়ার্ড থেকে আলাদা একটি পাসওয়ার্ড বেছে নিন।',
  'auth.password_error_current': 'বর্তমান পাসওয়ার্ড ভুল।',
  'auth.password_error_rejected': 'এই পাসওয়ার্ড ব্যবহার করা যাবে না। অন্য একটি বেছে নিন।',
  'auth.password_submit': 'পাসওয়ার্ড বদলান',
  'auth.password_changed': 'আপনার পাসওয়ার্ড বদলানো হয়েছে।',
  'auth.use_other_account': 'বাতিল করে অন্য অ্যাকাউন্ট ব্যবহার করুন',
  'auth.signed_out': 'আপনি সাইন আউট করেছেন।',
  'auth.reason_idle': 'কিছুক্ষণ কোনো কাজ না হওয়ায় আপনাকে সাইন আউট করা হয়েছে।',
  'auth.reason_expired': 'আপনার সেশন শেষ হয়েছে। আবার সাইন ইন করুন।',
  'auth.reason_required': 'এগিয়ে যেতে সাইন ইন করুন।',
  'auth.step_label': 'ধাপ {step}, মোট {total}',

  // Idle timeout warning
  'idle.title': 'আপনি কি এখনও আছেন?',
  'idle.body': 'নিরাপত্তার জন্য {seconds} সেকেন্ড পরে আপনাকে সাইন আউট করা হবে।',
  'idle.stay': 'সাইন ইন রাখুন',
  'idle.sign_out': 'এখনই সাইন আউট',

  // System pages
  'page.forbidden_title': 'এই পাতায় আপনার প্রবেশাধিকার নেই',
  'page.forbidden_body':
    'আপনার ভূমিকায় এই পাতা নেই। প্রয়োজন হলে আপনার সেন্টার লিড বা এইচকিউ প্রশাসককে বলুন।',
  'page.go_home': 'শুরুর পাতায় যান',
  'page.not_found_title': 'পাতাটি পাওয়া যায়নি',
  'page.not_found_body': 'ঠিকানা ভুল হতে পারে, অথবা পাতাটি সরানো হয়েছে।',
  'page.offline_title': 'সার্ভারের সঙ্গে সংযোগ নেই',
  'page.offline_body':
    'এই ডিভাইস হাজিরা সার্ভারে পৌঁছাতে পারছে না। স্ক্যানগুলো স্টেশনে সংরক্ষিত হচ্ছে এবং সংযোগ ফিরলে পাঠানো হবে।',
  'page.error_title': 'কিছু একটা ভুল হয়েছে',
  'page.error_body': 'এই পাতা দেখানো যায়নি। আগে সংরক্ষিত তথ্য নিরাপদ আছে।',
  'page.error_reload': 'পাতাটি আবার লোড করুন',
  'page.error_reference': 'রেফারেন্স: {id}',
  'page.no_access_title': 'কোনো পাতা খোলা নেই',
  'page.no_access_body':
    'আপনার অ্যাকাউন্টে এখনও কোনো পাতার জন্য ভূমিকা দেওয়া হয়নি। এইচকিউ প্রশাসককে একটি ভূমিকা দিতে বলুন।',

  // Help
  'help.title': 'সাহায্য',
  'help.intro': 'প্রতিদিনের পাঁচটি কাজ, আর কিছু কাজ না করলে কী করবেন।',
  'help.task_readiness': 'ক্লাসের আগে: স্টেশনে "কোড এখানে দেখাও" লেখা আছে কি না দেখুন।',
  'help.task_present': 'ক্লাস চলাকালে: আজ পাতায় দেখুন কে কে সেন্টারে আছে।',
  'help.task_missing': 'কোনো শিশু স্ক্যান করতে ভুলে গেলে: আজ পাতা থেকে আগমন বা প্রস্থান যোগ করুন।',
  'help.task_close': 'বন্ধের সময়: প্রত্যেক শিশুর চেক-আউট হয়েছে বা কারণ লেখা আছে কি না নিশ্চিত করুন।',
  'help.task_report': 'মাসের শেষে: রিপোর্ট খুলে মাসিক হাজিরা ডাউনলোড করুন।',
  'help.fallback':
    'স্টেশন বা ইন্টারনেট কাজ না করলে কাগজের হাজিরা খাতা ব্যবহার চালিয়ে যান এবং সেন্টার লিডকে জানান। আগে করা স্ক্যান স্টেশনে সংরক্ষিত থাকে।',
  'help.support': 'কারিগরি সমস্যার জন্য নিমিখ সাপোর্টের সঙ্গে যোগাযোগ করুন।',

  // Staff terms
  'stf.term.checkin': 'চেক-ইন',
  'stf.term.checkout': 'চেক-আউট',
  'stf.term.visit': 'উপস্থিতি',
  'stf.term.code': 'ওয়ার্কশিট কোড',
  'stf.term.saved': 'অনলাইনে সংরক্ষিত',
  'stf.offline.queue': 'স্টেশনে সংরক্ষিত, পাঠানোর অপেক্ষায় ({n})',
  'stf.offline.last': 'শেষ সংরক্ষিত স্ক্যান {time}',

  // Freshness
  'stf.fresh.live': 'লাইভ',
  'stf.fresh.live_detail': 'লাইভ ({time} এ হালনাগাদ)',
  'stf.fresh.delayed': 'দেরি হচ্ছে',
  'stf.fresh.delayed_detail': 'হালনাগাদ হচ্ছে…',
  'stf.fresh.stale': 'পুরনো তথ্য',
  'stf.fresh.stale_detail': '{time} এর পর হালনাগাদ হয়নি। উপস্থিত তালিকা ভুল হতে পারে।',
  'stf.fresh.offline': 'অফলাইন',
  'stf.fresh.offline_detail': 'অফলাইন - স্ক্যানগুলো স্টেশনে সংরক্ষিত হচ্ছে',
  'stf.fresh.never': 'এখনও হালনাগাদ হয়নি',
  'stf.fresh.updated_at': '{time} এ হালনাগাদ',
  'stf.fresh.label': 'তথ্যের অবস্থা',

  // Visit states and flags
  'stf.session.open': 'সেন্টারে আছে',
  'stf.session.closed': 'সম্পূর্ণ',
  'stf.session.incomplete': 'দেখা দরকার',
  'stf.session.voided': 'বাতিল',
  'stf.flag.corrected': 'সংশোধিত',
  'stf.flag.manual': 'কর্মী যোগ করেছেন',
  'stf.flag.late_sync': 'দেরিতে অনলাইনে সংরক্ষিত',
  'stf.flag.presence_uncertain': 'উপস্থিতি নিশ্চিত নয়',
  'stf.flag.changed_after_reporting': 'রিপোর্টের পরে বদলানো',
  'stf.flag.needs_review': 'দেখা দরকার',
  'stf.flag.second_visit': 'দ্বিতীয়বার আসা',
  'stf.flag.clock_offset': 'স্টেশনের ঘড়ি ভুল ছিল',
  'stf.flag.assisted': 'কর্মীর সাহায্যে',
  'stf.flag.invalid_times': 'সময় সঠিক নয়',
  'stf.flag.long_stay': 'দীর্ঘ সময় অবস্থান',
  'stf.flag.departure_not_recorded': 'প্রস্থান রেকর্ড হয়নি',
  'stf.flag.re_entry_merged': 'আবার ঢুকেছে, আগের উপস্থিতির সাথে যুক্ত',
  'stf.flag.sync_conflict': 'স্টেশন সিঙ্কের পরে পরিবর্তিত',
  'stf.flag.out_of_order': 'ক্রমের বাইরে স্ক্যান',
  'stf.flag.guest': 'অতিথি উপস্থিতি',

  // Sources
  'stf.source.scan': 'স্ক্যান করা',
  'stf.source.staff': 'কর্মী যোগ করেছেন',
  'stf.source.paper': 'কাগজ থেকে',
  'stf.source.system': 'সিস্টেম',

  // Raw scan outcomes (staff only)
  'stf.outcome.arrival': 'আগমন',
  'stf.outcome.departure': 'প্রস্থান',
  'stf.outcome.ignored_repeat': 'পুনরায় স্ক্যান, গণনা হয়নি',
  'stf.outcome.unknown': 'অজানা ওয়ার্কশিট কোড',
  'stf.outcome.revoked': 'কোডটি আর বৈধ নয়',
  'stf.outcome.inactive': 'শিক্ষার্থী সক্রিয় নয়',
  'stf.outcome.other_center': 'শিক্ষার্থী অন্য সেন্টারের',
  'stf.reason.student_record_incomplete': 'রেকর্ড অসম্পূর্ণ',
  'stf.outcome.checked_out_today': 'আজ আগেই চেক-আউট হয়েছে',
  'stf.outcome.suppressed': 'খুব তাড়াতাড়ি স্ক্যান, গণনা হয়নি',
  'stf.outcome.error': 'প্রক্রিয়া করা যায়নি',

  // Correction reasons
  'stf.reason.missed': 'স্ক্যান বাদ পড়েছে',
  'stf.reason.forgot': 'শিট আনতে ভুলে গেছে',
  'stf.reason.scanner': 'স্ক্যানার বন্ধ ছিল',
  'stf.reason.wrongsheet': 'ভুল শিট ব্যবহার হয়েছে',
  'stf.reason.duplicate': 'একই স্ক্যান দুবার',
  'stf.reason.stafferror': 'কর্মীর ভুল',
  'stf.reason.paper': 'কাগজের রেকর্ড',
  'stf.reason.other': 'অন্যান্য',
  'stf.reason.other_note': '১০ থেকে ২০০ অক্ষরের একটি নোট লিখুন।',

  // Roles
  'role.center_staff': 'সেন্টার কর্মী',
  'role.center_lead': 'সেন্টার লিড',
  'role.hq_viewer': 'এইচকিউ দর্শক',
  'role.hq_admin': 'এইচকিউ প্রশাসক',
  'role.technical_admin': 'কারিগরি প্রশাসক',
  'role.auditor': 'নিরীক্ষক',

  // Station readiness (staff)
  'stf.readiness.ready': 'প্রস্তুত',
  'stf.readiness.not_detected': 'স্ক্যানার পাওয়া যায়নি',
  'stf.readiness.not_ready': 'প্রস্তুত নয়',
  'stf.readiness.unknown': 'জানা নেই',
  'stf.readiness.degraded': 'সমস্যা নিয়ে চলছে',
  'stf.readiness.last_scan': 'শেষ স্ক্যান পাওয়া গেছে {time}',
  'stf.readiness.not_connected': 'সংযুক্ত নয়',

  // Formats
  'fmt.datetime': '{time}, {date}',
  'fmt.duration_hm': '{h} ঘণ্টা {mm} মিনিট',
  'fmt.duration_m': '{m} মিনিট',

  // Problem types
  'err.validation-error': 'কিছু তথ্য নেই বা সঠিক নয়। চিহ্নিত ঘরগুলো দেখুন।',
  'err.unknown-credential':
    'এই ওয়ার্কশিট কোড চেনা যায়নি। কোডটি দেখুন বা কোনো শিক্ষার্থীর সঙ্গে যুক্ত করুন।',
  'err.idempotency-key-required': 'অনুরোধটি ঠিকভাবে পাঠানো যায়নি। পাতাটি আবার লোড করে চেষ্টা করুন।',
  'err.idempotency-key-mismatch':
    'এই অনুরোধ আগেই অন্য তথ্য দিয়ে পাঠানো হয়েছে। পাতাটি আবার লোড করে ফলাফল দেখুন।',
  'err.request-in-progress': 'অনুরোধটি এখনও প্রক্রিয়া হচ্ছে। একটু অপেক্ষা করে আবার চেষ্টা করুন।',
  'err.unauthenticated': 'আপনি সাইন ইন করা নেই। আবার সাইন ইন করুন।',
  'err.mfa-required': 'এগিয়ে যেতে যাচাই কোড লিখুন।',
  'err.forbidden': 'এই কাজ করার অনুমতি আপনার নেই। প্রয়োজন হলে সেন্টার লিড বা এইচকিউ প্রশাসককে বলুন।',
  'err.not-found': 'এটি পাওয়া যায়নি। হয়তো সরিয়ে ফেলা হয়েছে। পেছনে গিয়ে তালিকাটি আবার লোড করুন।',
  'err.conflict': 'একই সময়ে অন্য কেউ এটি বদলেছেন। সর্বশেষ অবস্থা দেখতে আবার লোড করুন, তারপর চেষ্টা করুন।',
  'err.period-locked':
    'এই মাস রিপোর্টের জন্য আগেই বন্ধ করা হয়েছে। অনুমোদিত পরিবর্তনের অনুরোধ করতে সেন্টার লিডকে বলুন।',
  'err.rate-limited': 'অনেক বেশি অনুরোধ। একটু অপেক্ষা করে আবার চেষ্টা করুন।',
  'err.payload-too-large': 'ফাইল বা তথ্য খুব বড়। ছোট একটি ব্যবহার করুন।',
  'err.unsupported-media-type':
    'এই ধরনের ফাইল বা তথ্য সমর্থিত নয়। সমর্থিত ধরনের একটি ফাইল দিয়ে আবার চেষ্টা করুন।',
  'err.method-not-allowed': 'এখানে এই কাজটি করা যায় না। পাতাটি আবার লোড করে চেষ্টা করুন।',
  'err.server-error': 'সার্ভারে কিছু ভুল হয়েছে। একটু পরে আবার চেষ্টা করুন।',
  'err.service-unavailable': 'সার্ভার ব্যস্ত বা হালনাগাদ হচ্ছে। কয়েক মিনিট পরে আবার চেষ্টা করুন।',
  'err.network': 'সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
  'err.invalid-response':
    'সার্ভার থেকে অপ্রত্যাশিত উত্তর এসেছে। আবার চেষ্টা করুন; বারবার হলে সাপোর্টে জানান।',
  'err.unknown': 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।',
  'err.request_id': 'রেফারেন্স: {id}',

  // Station (child) messages - DOC-052 §5 (tumi register)
  'stn.s0.wait': 'একটু অপেক্ষা করো',
  'stn.s1.ready': 'কোড এখানে দেখাও',
  'stn.s2.checking': 'দেখা হচ্ছে',
  'stn.s3.arrival': 'স্বাগতম! চেক-ইন হয়েছে',
  'stn.s4.departure': 'আবার দেখা হবে!',
  'stn.s5.already': 'তুমি আগেই স্ক্যান করেছ',
  'stn.s6.ask': 'শিক্ষককে বলো',
  'stn.s8.resting': 'একটু অপেক্ষা করো, শিক্ষককে জানাও',
  'stn.s9.notsaved': 'সংরক্ষণ হয়নি - শিক্ষককে বলো',

  // Result family names
  'stn.family.youre_in': 'চেক-ইন হয়েছে',
  'stn.family.goodbye': 'বিদায়',
  'stn.family.already_done': 'আগেই হয়েছে',
  'stn.family.ask_teacher': 'শিক্ষককে বলো',
  'stn.family.not_saved': 'সংরক্ষণ হয়নি',

  // Station kiosk (WP-D1/D2/D3) - ALL DRAFT, native Bangla review required (LOC-04).
  // Child-facing: stn.s11.staff, stn.indicator.*; staff text uses the 'apni' register.
  'stn.s11.staff': 'শিক্ষার্থীদের জন্য নয়',
  'stn.indicator.saved_on_station': 'স্টেশনে সংরক্ষিত',
  'stn.enrol.title': 'এই স্টেশন চালু করুন',
  'stn.enrol.intro': 'কর্মী অ্যাপ থেকে পাওয়া এককালীন পেয়ারিং কোডটি লিখুন। এটি শুধু একবার করতে হবে।',
  'stn.enrol.code': 'পেয়ারিং কোড',
  'stn.enrol.pin': 'স্টেশনের কর্মী পিন (৬-১২ অঙ্ক)',
  'stn.enrol.pin_again': 'পিনটি আবার লিখুন',
  'stn.enrol.pin_hint':
    'স্টেশনের সেটিংস খুলতে কর্মীরা এই পিন ব্যবহার করবেন। এটি শুধু এই স্টেশনেই রাখা হয়।',
  'stn.enrol.submit': 'স্টেশন চালু করুন',
  'stn.enrol.working': 'চালু করা হচ্ছে…',
  'stn.enrol.err.invalid_code': 'কোডটি সঠিক নয় বা এর মেয়াদ শেষ। নতুন কোড চেয়ে নিন।',
  'stn.enrol.err.pin_format': 'পিন ৬ থেকে ১২ অঙ্কের হতে হবে।',
  'stn.enrol.err.pin_mismatch': 'দুটি পিন এক নয়।',
  'stn.enrol.err.storage':
    'এই ব্রাউজার স্টেশনের তথ্য সংরক্ষণ করতে পারছে না। প্রাইভেট উইন্ডো ব্যবহার করবেন না।',
  'stn.pin.title': 'কর্মী পিন',
  'stn.pin.label': 'স্টেশনের কর্মী পিন লিখুন',
  'stn.pin.submit': 'খুলুন',
  'stn.pin.wrong': 'পিন সঠিক নয়।',
  'stn.pin.locked': 'অনেকবার ভুল হয়েছে। {time}-এর পরে আবার চেষ্টা করুন।',
  'stn.pin.not_set': 'এই স্টেশনে কোনো কর্মী পিন নেই। স্টেশনটি আবার চালু করুন।',
  'stn.staff.title': 'স্টেশনের সেটিংস',
  'stn.staff.exit': 'স্ক্যানিংয়ে ফিরে যান',
  'stn.staff.station': 'স্টেশন: {label}',
  'stn.staff.version': 'অ্যাপ সংস্করণ {v}',
  'stn.staff.section.scanner': 'স্ক্যানার',
  'stn.staff.readiness.receiving': 'স্ক্যান ইনপুট: গ্রহণের জন্য প্রস্তুত',
  'stn.staff.readiness.verified': '{time}-এ টেস্ট কার্ড দিয়ে যাচাই করা হয়েছে',
  'stn.staff.readiness.not_verified': 'এখনও যাচাই হয়নি। টেস্ট কার্ড স্ক্যান করুন।',
  'stn.staff.readiness.input_not_ready':
    'স্ক্যান ইনপুট প্রস্তুত নয় - এই উইন্ডোটি সামনে আনতে স্ক্রিনে ট্যাপ করুন',
  'stn.staff.readiness.connected': 'স্ক্যানার সংযুক্ত',
  'stn.staff.readiness.disconnected': 'স্ক্যানার সংযুক্ত নয়',
  'stn.staff.readiness.none': 'এখনও কোনো স্ক্যান আসেনি',
  'stn.staff.test.title': 'স্ক্যানার পরীক্ষা',
  'stn.staff.test.hint': 'এখন যেকোনো কোড স্ক্যান করুন। এটি সংরক্ষণ করা হবে না।',
  'stn.staff.test.result_ok': '{ms} মিলিসেকেন্ডে {length}টি অক্ষর পাওয়া গেছে: {masked}',
  'stn.staff.test.result_bad': '{length}টি অক্ষর পাওয়া গেছে - সঠিক কোড নয়',
  'stn.staff.mode': 'স্ক্যানারের ধরন',
  'stn.staff.mode.keyboard_wedge': 'ইউএসবি কিবোর্ড স্ক্যানার',
  'stn.staff.mode.web_serial': 'সিরিয়াল (COM) স্ক্যানার',
  'stn.staff.mode.serial_unsupported': 'সিরিয়াল স্ক্যানারের জন্য Chrome বা Edge লাগবে।',
  'stn.staff.baud': 'গতি (baud)',
  'stn.staff.serial.choose': 'স্ক্যানারের পোর্ট বেছে নিন',
  'stn.staff.section.connection': 'সংযোগ',
  'stn.staff.connection.ok': 'সংযুক্ত (শেষ যোগাযোগ {time})',
  'stn.staff.connection.checklist':
    'নেটওয়ার্ক তার বা ওয়াই-ফাই এবং রাউটার চালু আছে কি না দেখুন, তারপর এখনই পাঠান চাপুন।',
  'stn.staff.clock': 'ঘড়ির পার্থক্য: {s} সেকেন্ড',
  'stn.staff.clock.warn': 'স্টেশনের ঘড়ি {s} সেকেন্ডের বেশি ভুল। কম্পিউটারের সময় ঠিক করুন।',
  'stn.staff.clock.unknown': 'ঘড়ির পার্থক্য: এখনও জানা নেই',
  'stn.staff.section.queue': 'সংরক্ষিত স্ক্যান',
  'stn.staff.queue.all_sent': 'সব স্ক্যান পাঠানো হয়েছে',
  'stn.staff.queue.oldest': 'সবচেয়ে পুরোনোটি {time} থেকে অপেক্ষায়',
  'stn.staff.queue.unsent_alert': 'কিছু স্ক্যান ৩০ মিনিটের বেশি অপেক্ষায় আছে। সংযোগ দেখুন।',
  'stn.staff.queue.rejected': 'সার্ভার গ্রহণ করেনি: {n}',
  'stn.staff.sync_now': 'এখনই পাঠান',
  'stn.staff.resend': 'গত ৭ দিনের স্ক্যান আবার পাঠান',
  'stn.staff.resend.done': '{n}টি স্ক্যান আবার পাঠানো হবে',
  'stn.staff.section.storage': 'সংরক্ষণ',
  'stn.staff.storage.persisted': 'স্থায়ী সংরক্ষণ: অনুমতি আছে',
  'stn.staff.storage.not_persisted':
    'স্থায়ী সংরক্ষণ: অনুমতি নেই - ব্রাউজার সংরক্ষিত স্ক্যান মুছে ফেলতে পারে',
  'stn.staff.storage.unsupported': 'স্থায়ী সংরক্ষণ: এই ব্রাউজারে নেই',
  'stn.staff.storage.private': 'এটি প্রাইভেট উইন্ডো মনে হচ্ছে। সংরক্ষিত স্ক্যান হারিয়ে যেতে পারে।',
  'stn.staff.storage.nearly_full': 'জায়গা প্রায় শেষ ({pct}%)',
  'stn.staff.storage.failed': 'এই স্টেশনে স্ক্যান সংরক্ষণ করা যাচ্ছে না',
  'stn.staff.storage.usage': '{quota}-এর মধ্যে {used} ব্যবহৃত',
  'stn.staff.roster': 'শিক্ষার্থী তালিকা: সংস্করণ {version}, {n}টি কোড',
  'stn.staff.roster.none': 'শিক্ষার্থী তালিকা এখনও নামানো হয়নি',
  'stn.staff.roster.refresh': 'শিক্ষার্থী তালিকা হালনাগাদ করুন',
  'stn.staff.diagnostics': 'ডায়াগনস্টিকস কপি করুন',
  'stn.staff.diagnostics.copied': 'ডায়াগনস্টিকস কপি হয়েছে',
  'stn.staff.diagnostics.manual': 'নিচের লেখাটি বেছে নিয়ে কপি করুন',
  'stn.staff.pin.change': 'কর্মী পিন বদলান',
  'stn.staff.pin.new': 'নতুন পিন (৬-১২ অঙ্ক)',
  'stn.staff.pin.changed': 'পিন বদলানো হয়েছে',
  'stn.staff.deenrol': 'এই স্টেশন সরিয়ে ফেলুন',
  'stn.staff.deenrol.confirm': '{n}টি স্ক্যান এখনও পাঠানো হয়নি, সেগুলো হারিয়ে যাবে। তবুও সরাবেন?',
  'stn.staff.deenrol.confirm_empty': 'এই স্টেশন সরাবেন? আবার চালু করতে নতুন কোড লাগবে।',
  'stn.staff.reenrol.needed': 'সার্ভার আর এই স্টেশন গ্রহণ করছে না। নতুন কোড দিয়ে আবার চালু করুন।',
  'stn.staff.repair': 'নতুন কোড দিয়ে আবার চালু করুন',
  'stn.staff.repair.done': 'স্টেশন আবার চালু হয়েছে',

  // Staff administration screens (WP-D6 / WP-D8): drafts, see ./bn-staff-admin.ts
  ...bnStaffAdmin,
  // Today screen (WP-D4) and stations (WP-D8 devices): drafts, see ./bn-staff-live.ts
  ...bnStaffLive,
  // Reports and exports (WP-D7): drafts, see ./bn-staff-reports.ts
  ...bnStaffReports,
  // History, corrections, approvals, close the day, periods, paper, audit (WP-D5, WP-D8 audit):
  // drafts, see ./bn-staff-history.ts
  ...bnStaffHistory,
  // Privacy, operations and the station update / version gate (WP-D8, OPS-015, NFR-094):
  // drafts, see ./bn-staff-privacy-ops.ts
  ...bnStaffPrivacyOps,
  // Station staff sign-in (FR-012) and assisted scanning (UX-024), see ./bn-station-staff.ts
  ...bnStationStaff,
  // Personal symbol names and picker (FR-034) and the staff account review (NFR-046): drafts,
  // see ./bn-symbols-audit.ts
  ...bnSymbolsAudit,
};
