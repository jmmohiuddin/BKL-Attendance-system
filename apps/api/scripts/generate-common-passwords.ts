/**
 * Generates apps/api/data/common-passwords.txt: the bundled blocklist of commonly used and
 * easily guessed passwords checked at password change (FR-076, NIST SP 800-63B-4 §3.1.1.2).
 *
 * The list is built offline and deterministically (no network): well-known weak base words from
 * public breach-frequency rankings, keyboard walks, digit sequences, dates and local terms, expanded
 * with the mutations people typically apply (capitalisation, digit/year/symbol suffixes, leet
 * substitutions). It is NOT a breach corpus; operators may replace the file with a larger list
 * (one lowercase entry per line) without code changes.
 *
 * Run: pnpm --filter @bkl/api passwords:generate
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../data/common-passwords.txt');

const BASE_WORDS = `
password passw0rd pass passwd secret letmein welcome login admin administrator root master
qwerty qwertyuiop asdfgh asdfghjkl zxcvbn zxcvbnm azerty qazwsx qweasd qweasdzxc 1qaz2wsx
abc abcd abcde abcdef abcdefg abcdefgh abc123 iloveyou loveyou love lovely lover princess
sunshine shadow monkey dragon football baseball basketball soccer cricket hockey tennis golf
superman batman spiderman ironman starwars pokemon naruto michael jennifer jordan hunter
trustno1 whatever freedom flower hello hellothere charlie thomas daniel robert jessica ashley
nicole maggie summer winter spring autumn ginger cookie cheese pepper butter banana orange
apple mango chocolate coffee computer internet google facebook youtube twitter yahoo hotmail
gmail microsoft windows samsung nokia iphone android mobile phone killer tigger tiger lion
eagle falcon panther jaguar mustang ferrari porsche mercedes bmw honda toyota yamaha suzuki
harley pussy fuckyou fuckoff asshole bitch sexy hottie babygirl baby angel angels heaven
jesus christ god allah bismillah inshallah mashallah alhamdulillah amen faith hope peace
family friend friends forever happy smile money dollar rich lucky lucky7 star stars rainbow
purple yellow silver golden diamond crystal secret1 private access access14 test test123
testing tester guest user user1 demo sample default changeme change temp temporary qwerty123
qwer1234 zaq12wsx zaq1xsw2 1q2w3e4r 1q2w3e 1q2w3e4r5t q1w2e3r4 a1b2c3 a1b2c3d4 aa123456
asd123 asdf asdf1234 zxc123 qwe123 password1 football1 monkey1 dragon1 master1 welcome1
school student teacher college university class classroom homework study exam result math
maths mathematics english science reading kumon brac bkl bkl123 brac123 kumon123 bangladesh
bangla bengali dhaka chittagong chattogram sylhet khulna rajshahi barisal barishal rangpur
mymensingh comilla cumilla gazipur narayanganj bogra bogura jessore jashore padma meghna
jamuna buriganga sundarbans tiger7 joybangla shonarbangla amarbangla banglades bdesh
shakib tamim mashrafe mushfiq mustafiz liton taskin rubel sabbir ashraful bashar bdcricket
tigers bangabandhu mujib hasina khaleda ziaur rahman ahmed hossain hussain islam uddin
mohammad muhammad mohammed rahim karim hasan hassan ali fatema fatima ayesha aisha khadija
nusrat sumaiya tasnim farhana sadia sharmin nasrin shirin rina mina rupa ruma shapla
rose jasmine lily lotus shapla1 bokul joba kodom krishnachura
eid ramadan ramzan puja durga boishakh pohela falgun ekushey february21 21february
mother father sister brother daughter son wife husband ammu abbu amma abba apu bhai
dada didi nana nani mama khala chacha phupu
secretpass mypassword mypass yourpassword nopassword newpassword oldpassword
letmein1 welcome123 admin123 admin1234 root123 toor administrator1 superuser sysadmin
office office123 company business manager staff center centre branch attendance
scanner station device tablet laptop desktop server network wifi router
january february march april may june july august september october november december
monday tuesday wednesday thursday friday saturday sunday
one two three four five six seven eight nine ten zero hundred thousand million
red blue green black white pink brown grey gray violet
cat dog puppy kitten bird fish horse cow goat chicken duck rabbit
moon sun earth world planet galaxy universe cosmos sky cloud rain storm thunder
fire water ice snow wind ocean sea river mountain forest
king queen prince princess1 knight lord lady boss chief leader hero legend
ninja samurai warrior soldier sniper gamer player game games gaming minecraft fortnite
pubg freefire roblox counter strike valorant dota
music guitar piano drums singer song dance party
pizza burger biryani kacchi fuchka chotpoti mishti roshogolla
qwertyu qwertz azertyuiop 1234qwer qwerty1 qwerty12 asdfg zxcvb mnbvcxz poiuytrewq
lkjhgfdsa ytrewq 0987654321 987654321 9876543210 1029384756 147258369 159753 159357
741852963 963852741 123qwe 123abc 321abc abc321 147852 258369 456789 789456 654321
112233 121212 131313 123123 111222 112211 101010 202020 696969 777777 888888 999999
000000 111111 222222 333333 444444 555555 666666 1111 2222 1212 1313 6969 7777 4321
`;

const SUFFIXES = [
  '',
  '1',
  '2',
  '3',
  '7',
  '9',
  '0',
  '01',
  '07',
  '10',
  '11',
  '12',
  '13',
  '21',
  '22',
  '23',
  '69',
  '77',
  '88',
  '99',
  '00',
  '007',
  '100',
  '111',
  '123',
  '321',
  '1234',
  '12345',
  '123456',
  '!',
  '!!',
  '@',
  '#',
  '$',
  '*',
  '.',
  '1!',
  '12!',
  '123!',
  '@123',
  '#1',
  '_1',
  '@1',
];
const YEARS: string[] = [];
for (let y = 1990; y <= 2030; y++) YEARS.push(String(y));
const RECENT_YEARS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027'];
const SHORT_YEARS = [
  '90',
  '95',
  '98',
  '00',
  '05',
  '10',
  '15',
  '18',
  '19',
  '20',
  '21',
  '22',
  '23',
  '24',
  '25',
  '26',
];

const LEET: Record<string, string> = { a: '@', e: '3', i: '1', o: '0', s: '$' };

function leet(word: string): string {
  return word.replace(/[aeios]/g, (c) => LEET[c] ?? c);
}

const out = new Set<string>();
const add = (s: string) => {
  const v = s.toLowerCase();
  if (v.length >= 4 && v.length <= 64) out.add(v);
};

const words = [...new Set(BASE_WORDS.split(/\s+/).filter(Boolean))];
for (const w of words) {
  for (const suf of SUFFIXES) {
    add(w + suf);
    add(leet(w) + suf);
  }
  for (const y of YEARS) add(w + y);
  for (const y of RECENT_YEARS) {
    add(`${w}@${y}`);
    add(`${w}${y}!`);
  }
  for (const y of SHORT_YEARS) add(w + y);
  add(w + w);
  add(`${w}${w}123`);
  add(`my${w}`);
  add(`i love ${w}`.replace(/ /g, ''));
}

// Digit runs, repeats and sequences of length 4..12.
for (let len = 4; len <= 12; len++) {
  for (let d = 0; d <= 9; d++) add(String(d).repeat(len));
  let asc = '';
  let desc = '';
  for (let i = 0; i < len; i++) {
    asc += String((i + 1) % 10);
    desc += String((9 - i + 10) % 10);
  }
  add(asc);
  add(desc);
  add(asc.replace(/^1/, '0'));
}
// Pairs/triples repeated: 1212..., 123123...
for (let a = 0; a <= 9; a++) {
  for (let b = 0; b <= 9; b++) {
    add(`${a}${b}`.repeat(3));
    add(`${a}${b}`.repeat(4));
    add(`${a}${a}${b}${b}`.repeat(2));
  }
}
// Dates ddmmyyyy / yyyymmdd / ddmmyy for 1970..2026 (first of each month and common birthdays).
for (let y = 1970; y <= 2026; y++) {
  for (let m = 1; m <= 12; m++) {
    for (const d of [1, 15]) {
      const dd = String(d).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      add(`${dd}${mm}${y}`);
      add(`${y}${mm}${dd}`);
      add(`${dd}${mm}${String(y).slice(2)}`);
    }
  }
}
// Keyboard walks.
const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
for (const row of ROWS) {
  for (let len = 4; len <= row.length; len++) {
    for (let i = 0; i + len <= row.length; i++) {
      const walk = row.slice(i, i + len);
      add(walk);
      add([...walk].reverse().join(''));
      add(`${walk}1`);
      add(`${walk}123`);
      add(`${walk}!`);
    }
  }
}

const list = [...out].sort();
writeFileSync(
  OUT,
  `# Bundled common-password blocklist (generated by scripts/generate-common-passwords.ts; ${list.length} entries).\n` +
    `# One lowercase entry per line; lines starting with # are ignored.\n${list.join('\n')}\n`,
);
console.log(`wrote ${list.length} entries to ${OUT}`);
