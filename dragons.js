import { writeFileSync } from 'node:fs'
for (const fire of [true, false]) {
  const ink = fire ? '#49141a' : '#05244f'
  const base = fire ? '#ff5021' : '#0bdced'
  const light = fire ? '#ffac26' : '#84fffb'
  const shade = fire ? '#c2191a' : '#006fb2'
  const belly = fire ? '#ffe494' : '#c2fff8'
  const crest = fire ? '#ffdb29' : '#a1ffff'
  const svg = `<svg viewBox="0 0 102 88" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="skin" x2="0" y2="1"><stop stop-color="${light}"/><stop offset=".53" stop-color="${base}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
   <linearGradient id="crest" x2="0" y2="1"><stop stop-color="${crest}"/><stop offset=".5" stop-color="${light}"/><stop offset="1" stop-color="${base}"/></linearGradient>
  </defs>
  <g stroke="${ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
   <path d="M47 56Q17 75 12 44C0 63 19 81 50 70" fill="url(#skin)"/>
   <path fill="url(#crest)" stroke="${shade}" d="${fire ? 'M14 52C-6 48 16 30 5 22Q26 31 19 42L26 38Q25 52 14 52' : 'M13 53C-6 37 6 17 20 24Q29 29 20 37Q20 29 14 33C5 40 26 45 13 53'}"/>
   <path d="M12 46Q8 43 13 35" fill="none" stroke="#fff7af"/>
   <path d="M41 54Q26 58 30 74L25 78Q25 85 42 83L51 73 57 81Q72 85 72 78L68 75 71 54Z" fill="url(#skin)"/>
   <path d="M35 55Q41 37 65 45Q87 56 74 73L77 79Q75 85 61 83L56 76 45 76 42 81Q35 85 28 80Q24 65 35 55Z" fill="url(#skin)"/>
   <path fill="${belly}" stroke="none" d="M57 58L75 52Q80 65 68 74L58 73Z"/>
   <path d="M54 64Q57 70 53 78L57 80Q59 85 43 83Q39 80 41 72" fill="url(#skin)"/>
   <path d="M23 58Q38 61 44 47Q43 64 23 58" fill="${light}"/>
   <path d="M49 32Q41 21 29 23Q25 28 21 31Q20 18 34 17C50 17 57 16 45 2Q67 6 70 19Q76 9 74 7Q86 14 83 32Z" fill="url(#crest)" stroke="${shade}"/>
   <path d="M39 20Q59 21 55 10L68 22" stroke="${crest}" fill="none" stroke-width="4"/>
   <path d="M45 38Q48 21 71 21Q89 21 91 41Q103 47 95 55Q89 64 65 63Q40 61 42 41Z" fill="url(#skin)"/>
   <path d="${fire ? 'M53 32Q38 30 31 15Q29 31 46 38Z' : 'M52 30Q36 23 24 31L34 36 27 43Q43 48 53 35Z'}" fill="${belly}"/>
   <path d="M58 54Q62 49 79 49Q88 46 96 46Q103 54 89 59Q70 67 56 56Z" fill="${belly}" stroke="none"/>
   <path d="M44 44 34 41Q33 52 51 54" fill="${light}" stroke-width="2"/>
   <ellipse cx="68" cy="40" rx="9.6" ry="11.3" fill="#fffdf6"/>
   <ellipse cx="71" cy="40" rx="6.4" ry="9.2" fill="${ink}"/>
   <ellipse cx="70" cy="36" rx="3.3" ry="3.7" fill="#fff" stroke="none"/>
   <ellipse cx="88" cy="38" rx="3.2" ry="6.8" fill="${ink}"/>
   <circle cx="88" cy="36" r="1.8" fill="#fff" stroke="none"/>
   <path d="M79 53Q85 58 92 52M93 46l1 1" fill="none" stroke-width="1.8"/>
   <path d="M49 51l5 -1M38 66l-3 2" stroke="${crest}" stroke-width="3"/>
  </g>
  </svg>`
  writeFileSync('public/art/' + (fire ? 'fire' : 'water') + '.svg', svg)
}
