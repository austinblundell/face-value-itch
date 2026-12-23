const centMix = {
  indian: [51, 29, 14, 5, 1, 0],
  teens: [46, 31, 15, 6, 1, 1],
  twenties: [23, 39, 24, 10, 3, 1],
  thirties: [4, 18, 40, 28, 8, 2],
  forties: [1, 7, 25, 43, 20, 4],
  steel: [1, 5, 19, 39, 29, 7],
  fifties: [0, 2, 9, 35, 44, 10],
  earlyMemorial: [0, 1, 6, 30, 47, 16],
  lateCopper: [0, 0, 3, 13, 52, 32]
};
const wearMix = {
  libertyNickel: [59, 27, 10, 3, 1, 0],
  dateless: [100, 0, 0, 0, 0, 0],
  buffaloEarly: [52, 29, 13, 5, 1, 0],
  buffaloLate: [24, 34, 25, 12, 4, 1],
  warNickel: [10, 23, 35, 22, 8, 2],
  oldJefferson: [4, 14, 34, 31, 14, 3],
  midJefferson: [0, 3, 12, 35, 40, 10],
  barber: [59, 26, 10, 4, 1, 0],
  mercuryEarly: [37, 34, 19, 8, 2, 0],
  mercuryLate: [7, 16, 31, 28, 15, 3],
  silverDime: [1, 6, 18, 36, 31, 8],
  standingEarly: [48, 31, 15, 5, 1, 0],
  standingLate: [22, 32, 27, 13, 5, 1],
  oldWashington: [12, 24, 31, 22, 9, 2],
  silverQuarter: [1, 5, 17, 35, 32, 10],
  earlyClad: [0, 3, 14, 37, 35, 11],
  lateClad: [0, 0, 4, 21, 49, 26],
  recent: [0, 0, 1, 9, 43, 47],
  newest: [0, 0, 0, 2, 22, 76],
  walkerEarly: [42, 32, 17, 7, 2, 0],
  walkerLate: [6, 16, 32, 28, 15, 3],
  franklin: [0, 2, 10, 33, 39, 16],
  silverKennedy: [0, 0, 2, 12, 39, 47],
  cladKennedy: [0, 0, 2, 13, 43, 42],
  setIssue: [0, 0, 0, 2, 17, 81],
  ike: [0, 1, 5, 20, 44, 30],
  anthony: [0, 0, 2, 10, 38, 50],
  golden: [0, 0, 2, 13, 40, 45]
};
const dies = {
  LIBERTY_NICKEL: 5,
  BUFFALO: 6,
  JEFFERSON: 7,
  WAR_NICKEL: 8,
  NEW_NICKEL: 9,
  BARBER_DIME: 10,
  MERCURY: 11,
  ROOSEVELT: 12,
  BARBER_QUARTER: 13,
  STANDING: 14,
  WASHINGTON: 15,
  DRUMMER: 16,
  STATE_QUARTER: 17,
  BARBER_HALF: 18,
  WALKER: 19,
  FRANKLIN: 20,
  KENNEDY: 21,
  HALL: 22,
  IKE: 23,
  IKE_BELL: 24,
  ANTHONY: 25,
  SACAGAWEA: 26,
  PRESIDENT: 27,
  NATIVE: 28,
  WOMEN_QUARTER: 29
};
export function centFinish(coin) {
  if (coin.den !== 'cent' || coin.note || coin.proof || coin.plated ||
      coin.wear === 0 || coin.metal === 'zinc' || coin.y > 1982) return null;
  const { d, y, m = '' } = coin;
  const type = d === 'wheat' ? 1 : d === 'steel' ? 2 : d === 'indian' ? 3 : d === 'memorial' ? 4 : 0;
  if (!type) return null;
  const group = type === 3 ? 'indian' : type === 2 ? 'steel' :
    type === 4 ? (y < 1970 ? 'earlyMemorial' : 'lateCopper') :
    y < 1920 ? 'teens' : y < 1930 ? 'twenties' : y < 1940 ? 'thirties' :
    y < 1950 ? 'forties' : 'fifties';

  return projectFinish(coin, type, group, centMix[group]);
}
function projectFinish(coin, type, group, weights) {
  const { y, m = '' } = coin;
  // Separate, repeatable draws for relief, oxidation, rub and the locations
  // of surface features. Keep all 24 bits of the pattern in one WebGL float.
  let x = (Math.floor((coin.seed ?? 0) * 1048576) ^ Math.imul(y, 0x85ebca6b) ^
    Math.imul((m || '').charCodeAt(0) || 0, 0x9e3779b1) ^ type) >>> 0;
  function draw() {
    let v = x = (x + 0x9e3779b9) >>> 0;
    v = Math.imul(v ^ (v >>> 16), 0x21f0aaad);
    v = Math.imul(v ^ (v >>> 15), 0x735a2d97);
    return ((v ^ (v >>> 15)) >>> 0) / 4294967296;
  }
  let bin = 0, roll = draw() * 100;
  while (bin < weights.length - 1 && roll >= weights[bin]) roll -= weights[bin++];
  const sat = a => Math.max(0, Math.min(1, a));
  const grade = ['G','VG','F','VF','XF','AU'][bin];
  const center = [.936, .778, .614, .427, .237, .084][bin];
  // The desk reserves values below .03 for "fresh from the Mint".
  const wear = Math.max(.03, sat(center + (draw() - .5) * (bin === 0 || bin === 5 ? .064 : .116)
    + ((coin.wear ?? .65) - .65) * .058));
  // Oxidation can remain strong on a high-grade find. Preserve the penny
  // sequence and use the same number of random draws across the other metals.
  const stain = draw();
  let tone;
  if (type <= 4) {
    tone = sat(.13 + .53 * stain + .19 * wear + .13 * (coin.tone ?? .8)
      - (type === 4 ? .10 : 0) - (bin === 5 ? .09 : 0));
  } else {
    const brass = coin.den === 'dollar' && y >= 2000;
    const age = sat((2026 - y) / (brass ? 12 : 48));
    tone = sat(.028 + (.27 + .19*age) * stain + .22*wear + .18*(coin.tone ?? .35)
      + (brass ? .09 : 0) + (type === dies.WAR_NICKEL ? .13 : 0) - (bin === 5 ? .05 : 0));
  }
  const grime = sat(.07 + .32 * draw() + .39 * (coin.grime ?? .45) + .18 * wear);
  const luster = (.37 + .52 * draw()) * Math.pow(1 - wear, 4) * (1 - .58 * tone);
  const pattern = Math.floor(draw() * 16777216);
  return { type, group, grade, wear, grime, tone, luster, pattern };
}
export function coinFinish(coin) {
  if (coin.den === 'cent') return centFinish(coin);
  const { den, d, y, m } = coin;
  if (!d || !y || coin.note || coin.proof || coin.plated || coin.wear === 0 ||
      y >= 2024 || m === 'W') return null;
  const project = (type, group) => projectFinish(coin, type, group, wearMix[group]);
  const modern = y < 1980 ? 'earlyClad' : y < 1999 ? 'lateClad' : y < 2015 ? 'recent' : 'newest';
  switch (den) {
    case 'nickel':
      if (d === 'vnick') return project(dies.LIBERTY_NICKEL, 'libertyNickel');
      if (d === 'buffalo') return project(dies.BUFFALO,
        coin.nodate ? 'dateless' : y < 1930 ? 'buffaloEarly' : 'buffaloLate');
      if (d === 'war') return project(dies.WAR_NICKEL, 'warNickel');
      if (d === 'jefferson') return project(dies.JEFFERSON,
        y < 1960 ? 'oldJefferson' : y < 1980 ? 'midJefferson' : modern);
      if (d === 'monticello' || y === 2004 || y === 2005) return project(dies.NEW_NICKEL, modern);
      break;
    case 'dime':
      if (d === 'barber') return project(dies.BARBER_DIME,'barber');
      if (d === 'mercury') return project(dies.MERCURY, y < 1935 ? 'mercuryEarly' : 'mercuryLate');
      if (d === 'roosevelt_silver' || d === 'roosevelt') return project(dies.ROOSEVELT, y < 1965 ? 'silverDime' : modern);
      break;
    case 'quarter':
      if (d === 'barber') return project(dies.BARBER_QUARTER, 'barber');
      if (d === 'slq') return project(dies.STANDING, y < 1925 ? 'standingEarly' : 'standingLate');
      if (d === 'washington_silver') return project(dies.WASHINGTON, y < 1946 ? 'oldWashington' : 'silverQuarter');
      if (d === 'bicentennial') return project(dies.DRUMMER,'earlyClad');
      if (d === 'washington') return project(dies.WASHINGTON, modern);
      if (y >= 1999) return project(y >= 2022 ? dies.WOMEN_QUARTER : dies.STATE_QUARTER, modern);
      break;
    case 'half':
      if (d === 'barber') return project(dies.BARBER_HALF, 'barber');
      if (d === 'walker') return project(dies.WALKER, y < 1934 ? 'walkerEarly' : 'walkerLate');
      if (d === 'franklin') return project(dies.FRANKLIN, 'franklin');
      if (d === 'kennedy_bicentennial') return project(dies.HALL, 'cladKennedy');
      if (d.startsWith('kennedy')) return project(dies.KENNEDY,
        y === 1970 || y === 1987 || (y >= 2002 && y <= 2020) ? 'setIssue' :
        y < 1971 ? 'silverKennedy' : y < 2002 ? 'cladKennedy' : 'newest');
      break;
    case 'dollar':
      if (d === 'ike_bicentennial') return project(dies.IKE_BELL, 'ike');
      if (d === 'ike') return project(dies.IKE, y === 1973 ? 'setIssue' : 'ike');
      if (d === 'sba') return project(dies.ANTHONY, 'anthony');
      if (d === 'sacagawea') return project(dies.SACAGAWEA, y < 2002 ? 'golden' : 'setIssue');
      if (d.startsWith('pres_') || d.startsWith('native_'))
        return project(d.startsWith('pres_') ? dies.PRESIDENT : dies.NATIVE, y < 2012 ? 'golden' : 'setIssue');
  }
  return null;
}
