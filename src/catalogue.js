export function layoutCoinAlbum(den, pools, items, preview) {
  const [columns, rows] = {
    cent: [6, 6], nickel: [5, 7], dime: [6, 7],
    quarter: [4, 6], half: [4, 5], dollar: [4, 6]
  }[den];
  const key = coin => [coin.y, coin.d, coin.m, Number(!!coin.proof)].join('|');
  // Design order within a year and the short legends printed under the date.
  // The actual issues, mint marks and full names still come from the game.
  const labels = {
    'indian': 'Indian Head', 'wheat': 'Wheat', 'barber': 'Barber', 'slq': 'Standing Lib.', 'mercury': 'Mercury',
    'buffalo': 'Buffalo', 'jefferson': 'Jefferson', 'war': 'Wartime',
    '2004_louisiana': 'Peace Medal', '2004_keelboat': 'Keelboat', '2005_american': 'Bison', '2005_ocean': 'Ocean',
    '2009_birth': 'Birth', '2009_youth': 'Youth', '2009_professional': 'Career', '2009_presidency': 'President',
    '1999_delaware': 'Delaware', '1999_pennsylvania': 'Pennsylvania', '1999_new-jersey': 'New Jersey', '1999_georgia': 'Georgia', '1999_connecticut': 'Connecticut',
    '2000_massachusetts': 'Massachusetts', '2000_maryland': 'Maryland', '2000_south-carolina': 'S. Carolina', '2000_new-hampshire': 'N. Hampshire', '2000_virginia': 'Virginia',
    '2001_new-york': 'New York', '2001_north-carolina': 'N. Carolina', '2001_rhode-island': 'Rhode Is.', '2001_vermont': 'Vermont', '2001_kentucky': 'Kentucky',
    '2002_tennessee': 'Tennessee', '2002_ohio': 'Ohio', '2002_louisiana': 'Louisiana', '2002_indiana': 'Indiana', '2002_mississippi': 'Mississippi',
    '2003_illinois': 'Illinois', '2003_alabama': 'Alabama', '2003_maine': 'Maine', '2003_missouri': 'Missouri', '2003_arkansas': 'Arkansas',
    '2004_michigan': 'Michigan', '2004_florida': 'Florida', '2004_texas': 'Texas', '2004_iowa': 'Iowa', '2004_wisconsin': 'Wisconsin',
    '2005_california': 'California', '2005_minnesota': 'Minnesota', '2005_oregon': 'Oregon', '2005_kansas': 'Kansas', '2005_west-virginia': 'W. Virginia',
    '2006_nevada': 'Nevada', '2006_nebraska': 'Nebraska', '2006_colorado': 'Colorado', '2006_north-dakota': 'N. Dakota', '2006_south-dakota': 'S. Dakota',
    '2007_montana': 'Montana', '2007_washington': 'Washington', '2007_idaho': 'Idaho', '2007_wyoming': 'Wyoming', '2007_utah': 'Utah',
    '2008_oklahoma': 'Oklahoma', '2008_new-mexico': 'New Mexico', '2008_arizona': 'Arizona', '2008_alaska': 'Alaska', '2008_hawaii': 'Hawaii',
    '2009_district-of-columbia': 'D.C.', '2009_puerto-rico': 'Puerto Rico', '2009_guam': 'Guam', '2009_american-samoa': 'Am. Samoa', '2009_united-states-virgin-islands': 'U.S. Virgin Is.', '2009_northern-mariana-islands': 'N. Marianas',
    '2010_hot-springs-arkansas': 'Hot Springs', '2010_yellowstone-wyoming': 'Yellowstone', '2010_yosemite-california': 'Yosemite', '2010_grand-canyon-arizona': 'Grand Canyon', '2010_mount-hood-oregon': 'Mt. Hood',
    '2011_gettysburg-pennsylvania': 'Gettysburg', '2011_glacier-wyoming': 'Glacier', '2011_olympic-washington': 'Olympic', '2011_vicksburg-mississippi': 'Vicksburg', '2011_chickasaw-oklahoma': 'Chickasaw',
    '2012_el-yunque-puerto-rico': 'El Yunque', '2012_chaco-culture-new-mexico': 'Chaco', '2012_acadia-maine': 'Acadia', '2012_hawaii-volcanoes-hawaii': 'Volcanoes', '2012_denali-alaska': 'Denali',
    '2013_white-mountain-new-hampshire': 'White Mtn.', '2013_perrys-victory-ohio': 'Perry’s', '2013_great-basin-nevada': 'Great Basin', '2013_fort-mchenry-maryland': 'Ft. McHenry', '2013_mount-rushmore-south-dakota': 'Mt. Rushmore',
    '2014_great-smoky-mountains-tennessee': 'Smokies', '2014_shenandoah-virginia': 'Shenandoah', '2014_arches-utah': 'Arches', '2014_great-sand-dunes-colorado': 'Sand Dunes', '2014_everglades-florida': 'Everglades',
    '2015_homestead-nebraska': 'Homestead', '2015_kisatchie-louisiana': 'Kisatchie', '2015_blue-ridge-parkway-north-carolina': 'Blue Ridge', '2015_bombay-hook-delaware': 'Bombay Hook', '2015_saratoga-new-york': 'Saratoga',
    '2016_shawnee-illinois': 'Shawnee', '2016_cumberland-gap-kentucky': 'Cumb. Gap', '2016_harpers-ferry-west-virginia': 'Harpers Ferry', '2016_theodore-roosevelt-north-dakota': 'Roosevelt', '2016_fort-moultrie-south-carolina': 'Ft. Moultrie',
    '2017_effigy-mounds-iowa': 'Effigy Mounds', '2017_frederick-douglass-district-of-columbia': 'Douglass', '2017_ozark-riverways-missouri': 'Ozark', '2017_ellis-island-new-jersey': 'Ellis Island', '2017_george-rogers-clark-indiana': 'G. R. Clark',
    '2018_pictured-rocks-michigan': 'Pict. Rocks', '2018_apostle-islands-wisconsin': 'Apostle Is.', '2018_voyageurs-minnesota': 'Voyageurs', '2018_cumberland-island-georgia': 'Cumb. Island', '2018_block-island-rhode-island': 'Block Island',
    '2019_lowell-massachusetts': 'Lowell', '2019_american-memorial-park-northern-mariana-islands': 'Memorial Pk.', '2019_war-in-the-pacific-guam': 'Pacific', '2019_san-antonio-missions-texas': 'San Antonio', '2019_river-of-no-return-wilderness-idaho': 'No Return',
    '2020_national-park-of-american-samoa': 'Am. Samoa', '2020_weir-farm-connecticut': 'Weir Farm', '2020_salt-river-bay-us-virgin-islands': 'Salt River', '2020_marsh-billings-rockefeller-vermont': 'M–B–R', '2020_tallgrass-prairie-kansas': 'Tallgrass',
    '2021_tuskegee-airmen-alabama': 'Tuskegee', '2021_crossing': 'Delaware',
    '2022_maya-angelou': 'Angelou', '2022_sally-ride': 'Ride', '2022_wilma-mankiller': 'Mankiller', '2022_nina-otero-warren': 'Otero-Warren', '2022_anna-may-wong': 'Wong',
    '2023_bessie-coleman': 'Coleman', '2023_edith-kanakaole': 'Kanakaʻole', '2023_eleanor-roosevelt': 'Roosevelt', '2023_jovita-idar': 'Idar', '2023_maria-tallchief': 'Tallchief',
    '2024_pauli-murray': 'Murray', '2024_patsy-takemoto-mink': 'Mink', '2024_mary-edwards-walker': 'Walker', '2024_celia-cruz': 'Cruz', '2024_zitkala-sa': 'Zitkala-Ša',
    '2025_ida-wells': 'Wells', '2025_juliette-gordon-low': 'Low', '2025_vera-rubin': 'Rubin', '2025_stacey-park-milbern': 'Milbern', '2025_althea-gibson': 'Gibson',
    '2026_mayflower': 'Mayflower', '2026_revwar': 'Revolution', '2026_declaration': 'Declaration', '2026_constitution': 'Constitution', '2026_gettysburg': 'Gettysburg',
    'sacagawea': 'Sacagawea',
    'pres_2007_george-washington': 'Washington', 'pres_2007_john-adams': 'Adams', 'pres_2007_thomas-jefferson': 'Jefferson', 'pres_2007_james-madison': 'Madison',
    'pres_2008_james-monroe': 'Monroe', 'pres_2008_john-quincy-adams': 'J. Q. Adams', 'pres_2008_andrew-jackson': 'Jackson', 'pres_2008_martin-van-buren': 'Van Buren',
    'pres_2009_william-henry-harrison': 'Harrison', 'pres_2009_john-tyler': 'Tyler', 'pres_2009_james-knox-polk': 'Polk', 'pres_2009_zachary-taylor': 'Taylor',
    'pres_2010_millard-fillmore': 'Fillmore', 'pres_2010_franklin-pierce': 'Pierce', 'pres_2010_james-buchanan': 'Buchanan', 'pres_2010_abraham-lincoln': 'Lincoln',
    'pres_2011_andrew-johnson': 'Johnson', 'pres_2011_ulysses-s-grant': 'Grant', 'pres_2011_rutherford-b-hayes': 'Hayes', 'pres_2011_james-garfield': 'Garfield',
    'pres_2012_chester-arthur': 'Arthur', 'pres_2012_grover-cleveland-first-term': 'Cleveland I', 'pres_2012_benjamin-harrison': 'Harrison', 'pres_2012_grover-cleveland-second-term': 'Cleveland II',
    'pres_2013_william-mckinley': 'McKinley', 'pres_2013_theodore-roosevelt': 'Roosevelt', 'pres_2013_william-howard-taft': 'Taft', 'pres_2013_woodrow-wilson': 'Wilson',
    'pres_2014_warren-g-harding': 'Harding', 'pres_2014_calvin-coolidge': 'Coolidge', 'pres_2014_herbert-hoover': 'Hoover', 'pres_2014_franklin-d-roosevelt': 'Roosevelt',
    'pres_2015_harry-s-truman': 'Truman', 'pres_2015_dwight-d-eisenhower': 'Eisenhower', 'pres_2015_john-f-kennedy': 'Kennedy', 'pres_2015_lyndon-b-johnson': 'Johnson',
    'pres_2016_richard-nixon': 'Nixon', 'pres_2016_gerald-ford': 'Ford', 'pres_2016_ronald-reagan': 'Reagan',
    'pres_2020_george-hw-bush': 'Bush',
    '2026_trump': 'Trump'
  };
  const order = new Map(Object.keys(labels).map((d, i) => [d, i]));
  const rank = d => d.startsWith('native_') ? -1 : order.get(d) ?? order.size;
  const mint = mark => ['', 'P', 'D', 'S', 'O', 'W'].indexOf(mark);
  const issues = Object.values(pools).flat().sort((a, b) =>
    a.y - b.y || rank(a.d) - rank(b.d) || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) ||
    mint(a.m) - mint(b.m) || (a.proof || 0) - (b.proof || 0));
  // Print a design caption for every issue of a year with multiple designs.
  const varied = new Set();
  for (let i = 1; i < issues.length; i++) {
    const a = issues[i - 1], b = issues[i];
    if (a.y === b.y && a.d !== b.d) varied.add(a.y);
  }
  const slots = issues.map(issue => ({ issue, count: 0, coin: null, legend: issue.proof ? 'Proof' :
    varied.has(issue.y) ? (issue.d.startsWith('native_') ? 'Native Am.' : labels[issue.d]) : '' }));
  const byKey = new Map(slots.map(slot => [key(slot.issue), slot]));
  const slotFor = coin => coin && coin.den === den && !coin.note && !coin.nodate
    ? byKey.get(key(coin)) : null;
  let latest, filled = 0, repeats = 0, unplaced = 0;
  for (const coin of items) {
    if (coin.den !== den || coin.note) continue;
    const slot = slotFor(coin);
    if (!slot) { unplaced++; continue; }
    if (slot.count++) repeats++;
    else filled++;
    slot.coin = coin;
    latest = slot;
  }

  // A year must be reachable from exactly one entry in the year picker.
  // For each possible final year, remember the layout with the least wasted
  // space. Squaring unused positions keeps the last spread from being sparse.
  const capacity = columns * rows;
  const cuts = [0];
  for (let i = 1; i <= slots.length; i++)
    if (issues[i - 1].y !== issues[i]?.y) cuts.push(i);
  const cost = [0], from = [];
  for (let i = 1; i < cuts.length; i++) {
    cost[i] = Infinity;
    for (let j = i - 1; j >= 0; j--) {
      const spare = 2 * capacity - (cuts[i] - cuts[j]);
      if (spare < 0) break;
      const score = cost[j] + spare ** 2;
      if (score < cost[i]) { cost[i] = score; from[i] = j; }
    }
  }
  const spreads = [];
  for (let i = cuts.length - 1; i > 0; i = from[i]) {
    const spread = slots.slice(cuts[from[i]], cuts[i]);
    // Prefer turning the leaf between years or designs where space permits.
    let split, best = Infinity;
    for (let k = Math.max(1, spread.length - capacity); k <= Math.min(capacity, spread.length); k++) {
      const a = spread[k - 1].issue, b = spread[k]?.issue;
      const score = Math.abs(k - spread.length / 2) + (a.y !== b?.y ? 0 : a.d !== b.d ? 2 : 4);
      if (score < best) { split = k; best = score; }
    }
    spreads.unshift([spread.slice(0, split), spread.slice(split)]);
  }
  // Point at the actual port without counting the incoming coin or displacing
  // the previous copy. Its existing portrait stays in place until touchdown.
  const target = slotFor(preview) || null;
  const focus = target || latest;
  const initial = focus ? spreads.findIndex(pair => pair.some(leaf => leaf.includes(focus))) : 0;
  return { columns, rows, spreads, initial, filled, repeats, unplaced, total: slots.length, target, slotFor };
}
