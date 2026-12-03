import type { enStationStaff } from './en-station-staff.ts';

/**
 * Bangla DRAFTS for station staff sign-in (FR-012), assisted scanning at the station (UX-024) and
 * the Today "incomplete records" count (FR-062).
 * Every string here was written for implementation and MUST be reviewed by the native Bangla
 * reviewer before the pilot (DOC-052 §1, §12-13; LOC-04). Same keys and placeholders as
 * ./en-station-staff.ts (type-checked). "কর্মীর সাহায্যে" follows the existing stf.flag.assisted draft.
 */
export const bnStationStaff: Record<keyof typeof enStationStaff, string> = {
  'stn.signin.title': 'কর্মী সাইন ইন',
  'stn.signin.intro':
    'স্টেশনের সেটিংস শুধু কর্মীদের জন্য। নিজের কর্মী অ্যাকাউন্ট দিয়ে সাইন ইন করুন। সেটিংস থেকে বের হলে আপনি সাইন আউট হয়ে যাবেন।',
  'stn.signin.not_allowed': 'আপনার অ্যাকাউন্ট দিয়ে এই স্টেশনের সেটিংস খোলা যায় না।',
  'stn.signin.mfa_setup':
    'আপনার অ্যাকাউন্টে দুই ধাপের সাইন ইন দরকার। আগে কর্মী অ্যাপে এটি চালু করুন, তারপর এখানে সাইন ইন করুন।',
  'stn.signin.password_change':
    'আগে নতুন পাসওয়ার্ড বেছে নিতে হবে। কর্মী অ্যাপে এটি করুন, তারপর এখানে সাইন ইন করুন।',
  'stn.signin.offline': 'সার্ভারে পৌঁছানো যাচ্ছে না। কর্মী সাইন ইনের জন্য সংযোগ দরকার।',
  'stn.signin.failed': 'সাইন ইন হয়নি। আবার চেষ্টা করুন।',
  'stn.staff.signed_in': '{name} হিসেবে সাইন ইন করা আছে।',
  'stn.staff.signout_hint':
    'স্ক্যানিংয়ে ফিরে গেলে, বা ২ মিনিট ব্যবহার না করলে, আপনি সাইন আউট হয়ে যাবেন।',
  'stn.assist.title': 'শিক্ষার্থীকে স্ক্যান করতে সাহায্য করুন',
  'stn.assist.hint':
    'কোনো শিক্ষার্থীর সাহায্য দরকার হলে এটি ব্যবহার করুন। তার স্ক্যান সাধারণ উপস্থিতি হিসেবে সংরক্ষিত হবে এবং "কর্মীর সাহায্যে" চিহ্ন থাকবে।',
  'stn.assist.start': 'শিক্ষার্থীকে স্ক্যান করতে সাহায্য করুন',
  'stn.assist.active': 'কর্মী সাহায্য করছেন - স্ক্যানে "কর্মীর সাহায্যে" চিহ্ন থাকবে',
  'stn.assist.stop': 'স্টেশনের সেটিংসে ফিরে যান',
  'tdy.strip.incomplete': '{n}টি অসম্পূর্ণ শিক্ষার্থী রেকর্ড',
  'tdy.strip.incomplete_open': 'সম্পূর্ণ করুন',
};
