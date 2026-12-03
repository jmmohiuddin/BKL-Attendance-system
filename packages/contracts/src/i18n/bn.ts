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
  'err.forbidden': 'এই কাজ করার অনুমতি আপনার নেই।',
  'err.not-found': 'এটি পাওয়া যায়নি। হয়তো সরিয়ে ফেলা হয়েছে।',
  'err.conflict': 'একই সময়ে অন্য কেউ এটি বদলেছেন। সর্বশেষ অবস্থা দেখতে আবার লোড করুন, তারপর চেষ্টা করুন।',
  'err.period-locked':
    'এই মাস রিপোর্টের জন্য আগেই বন্ধ করা হয়েছে। অনুমোদিত পরিবর্তনের অনুরোধ করতে সেন্টার লিডকে বলুন।',
  'err.rate-limited': 'অনেক বেশি অনুরোধ। একটু অপেক্ষা করে আবার চেষ্টা করুন।',
  'err.payload-too-large': 'ফাইল বা তথ্য খুব বড়। ছোট একটি ব্যবহার করুন।',
  'err.unsupported-media-type': 'এই ধরনের ফাইল বা তথ্য সমর্থিত নয়।',
  'err.method-not-allowed': 'এখানে এই কাজটি করা যায় না।',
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
};
