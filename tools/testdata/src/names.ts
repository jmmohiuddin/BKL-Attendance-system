import type { Rng } from './rng.ts';

/**
 * Synthetic Bangladeshi-style names (DOC-035 §8, TEST-016, SEC-042). Every name is assembled at random
 * from common given-name and family-name parts, in Latin and Bangla script, so that rendering,
 * trigram search in either script and conjunct-heavy Bangla text are exercised. They are invented for
 * testing: no list here is taken from BKL data, and every generated record is additionally marked as
 * synthetic through its student number (`SYN-…`), its import batch and its center code (see
 * `SYNTHETIC_MARKERS`), which is what `verify` checks.
 */

export interface NamePart {
  readonly en: string;
  readonly bn: string;
}

const GIVEN_F: readonly NamePart[] = [
  { en: 'Rina', bn: 'রিনা' },
  { en: 'Ayesha', bn: 'আয়েশা' },
  { en: 'Nusrat', bn: 'নুসরাত' },
  { en: 'Tahmina', bn: 'তাহমিনা' },
  { en: 'Farzana', bn: 'ফারজানা' },
  { en: 'Sumaiya', bn: 'সুমাইয়া' },
  { en: 'Lamia', bn: 'লামিয়া' },
  { en: 'Tasnim', bn: 'তাসনিম' },
  { en: 'Sadia', bn: 'সাদিয়া' },
  { en: 'Anika', bn: 'আনিকা' },
  { en: 'Ishrat', bn: 'ইশরাত' },
  { en: 'Raisa', bn: 'রাইসা' },
  { en: 'Sharmin', bn: 'শারমিন' },
  { en: 'Nabila', bn: 'নাবিলা' },
  { en: 'Moumita', bn: 'মৌমিতা' },
  // conjunct-heavy (rendering and search, DOC-035 §8)
  { en: 'Shraboni', bn: 'শ্রাবণী' },
  { en: 'Spriha', bn: 'স্পৃহা' },
  { en: 'Trishna', bn: 'তৃষ্ণা' },
  { en: 'Priyanka', bn: 'প্রিয়াঙ্কা' },
  { en: 'Shreya', bn: 'শ্রেয়া' },
];

const GIVEN_M: readonly NamePart[] = [
  { en: 'Arif', bn: 'আরিফ' },
  { en: 'Rafiq', bn: 'রফিক' },
  { en: 'Tanvir', bn: 'তানভীর' },
  { en: 'Sakib', bn: 'সাকিব' },
  { en: 'Imran', bn: 'ইমরান' },
  { en: 'Fahim', bn: 'ফাহিম' },
  { en: 'Rahat', bn: 'রাহাত' },
  { en: 'Mahin', bn: 'মাহিন' },
  { en: 'Abrar', bn: 'আবরার' },
  { en: 'Tahsin', bn: 'তাহসিন' },
  { en: 'Sourav', bn: 'সৌরভ' },
  { en: 'Joy', bn: 'জয়' },
  { en: 'Shuvo', bn: 'শুভ' },
  { en: 'Mushfiq', bn: 'মুশফিক' },
  { en: 'Zubayer', bn: 'জুবায়ের' },
  // conjunct-heavy
  { en: 'Prottoy', bn: 'প্রত্যয়' },
  { en: 'Srijon', bn: 'সৃজন' },
  { en: 'Swapnil', bn: 'স্বপ্নিল' },
  { en: 'Arnab', bn: 'অর্ণব' },
  { en: 'Rudra', bn: 'রুদ্র' },
];

const FAMILY: readonly NamePart[] = [
  { en: 'Rahman', bn: 'রহমান' },
  { en: 'Hossain', bn: 'হোসেন' },
  { en: 'Akter', bn: 'আক্তার' },
  { en: 'Islam', bn: 'ইসলাম' },
  { en: 'Ahmed', bn: 'আহমেদ' },
  { en: 'Chowdhury', bn: 'চৌধুরী' },
  { en: 'Khan', bn: 'খান' },
  { en: 'Sarker', bn: 'সরকার' },
  { en: 'Das', bn: 'দাস' },
  { en: 'Roy', bn: 'রায়' },
  { en: 'Talukder', bn: 'তালুকদার' },
  { en: 'Haque', bn: 'হক' },
  { en: 'Kabir', bn: 'কবির' },
  { en: 'Saha', bn: 'সাহা' },
  { en: 'Majumder', bn: 'মজুমদার' },
  { en: 'Barua', bn: 'বড়ুয়া' },
  { en: 'Siddique', bn: 'সিদ্দিকী' },
  // conjunct-heavy
  { en: 'Chakraborty', bn: 'চক্রবর্তী' },
  { en: 'Bhattacharjee', bn: 'ভট্টাচার্য' },
  { en: 'Mitra', bn: 'মিত্র' },
];

/** Neighbourhood labels only (centers are named "Synthetic Center NN (<area>)"). */
const AREAS = [
  'Mirpur',
  'Uttara',
  'Dhanmondi',
  'Mohammadpur',
  'Banani',
  'Bashundhara',
  'Motijheel',
  'Rampura',
  'Badda',
  'Khilgaon',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Bogura',
  'Mymensingh',
  'Rangpur',
] as const;

export interface SyntheticName {
  displayName: string;
  displayNameAlt: string;
  shortDisplayName: string;
}

export const SYNTHETIC_MARKERS = {
  /** Every synthetic student number starts with this (DOC-035 ENV-05 check). */
  studentNumberPrefix: 'SYN-',
  /** Every synthetic center code starts with this. */
  centerCodePrefix: 'SYN',
  /** Credential values use the DOC-035 test format TEST-QR-…. */
  credentialPrefix: 'TEST-QR-',
  /** Import batch file name of every synthetic load. */
  batchFilePrefix: 'synthetic-',
  /** Staff logins. */
  loginPrefix: 'syn-',
} as const;

function truncate(s: string, max: number): string {
  return [...s].length <= max ? s : [...s].slice(0, max).join('');
}

export function syntheticName(rng: Rng): SyntheticName {
  const female = rng.chance(0.5);
  const given = rng.pick(female ? GIVEN_F : GIVEN_M);
  // A minority carry a second given name (longer names, search on a middle part).
  const middle = rng.chance(0.15) ? rng.pick(female ? GIVEN_F : GIVEN_M) : null;
  const family = rng.pick(FAMILY);
  const en = [given.en, middle?.en, family.en].filter(Boolean).join(' ');
  const bn = [given.bn, middle?.bn, family.bn].filter(Boolean).join(' ');
  // Short name for the station confirmation (<= 20 characters); about a third in Bangla script.
  const short = rng.chance(0.3)
    ? `${given.bn} ${[...family.bn][0]}.`
    : `${given.en} ${family.en[0]}.`;
  // Half the records are entered Bangla-first (display name in Bangla, alternative in Latin).
  const bnFirst = rng.chance(0.5);
  return {
    displayName: truncate(bnFirst ? bn : en, 120),
    displayNameAlt: truncate(bnFirst ? en : bn, 120),
    shortDisplayName: truncate(short, 20),
  };
}

export function centerName(index: number): string {
  const area = AREAS[index % AREAS.length]!;
  return `Synthetic Center ${String(index + 1).padStart(2, '0')} (${area})`;
}

export function staffDisplayName(rng: Rng, role: string): string {
  const given = rng.pick(rng.chance(0.5) ? GIVEN_F : GIVEN_M);
  const family = rng.pick(FAMILY);
  return `${given.en} ${family.en} (synthetic ${role.replace(/_/g, ' ')})`;
}
