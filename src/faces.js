// Which face maps a coin uses, and where its date and mint mark are struck.
// Positions are in coin radii: x to the right, y down, (0,0) the centre. Angles are in degrees, clockwise.
import { privyOf } from "./odds.js";

const D = Math.PI / 180;
// text on a straight line: centre, height, tilt, gap between characters
const line = (style, cx, cy, h, tilt = 0, gap = .022) => ({ style, cx, cy, h, tilt, gap });
// characters at a fixed angular step along a circle; out = 1 when their tops point outward (text running down the right side)
const arc = (style, R, at, step, h, out = 0) => ({ style, R, at, step, h, out });
const mark = (x, y, h, rot = 0) => ({ x, y, h, rot });

// design of each obverse / reverse: date layout, mint mark layout
const OBV = {
  c_obv:    { date: line("mI", .598, .333, .118, 0, .020), mm: mark(.597, .508, .082) },
  c_obv_old:{ date: line("o", .575, .325, .128, 0, .032), mm: mark(.572, .475, .066) },
  c_ind_o:  { date: arc("f", .815, 91.2, 9.2, .135) },
  n_v_o:    { date: arc("f", .807, 91.8, 10.45, .147) },
  n_buff_o: { date: line("m", -.405, .728, .145, 6, .004) },
  n_obv38:  { date: arc("m", .838, 20.4, 7.3, .112, 1), mm: { ...polar(.852, 40.2), h: .078, rot: 130 } },
  n_obv05:  { mm: mark(.524, .482, .074) },
  n_obv06:  { date: line("m", .366, .645, .124, 0, .020), mm: mark(.370, .772, .086) },
  n_26_o:   { mm: mark(.353, .775, .088) }, d_26_o: { mm: mark(.541, .148, .092) }, h_26_o: { mm: mark(-.049, .738, .064) },
  q_26_mayflower_o: { mm: mark(.731, -.053, .068) }, q_26_revwar_o: { mm: mark(.580, .238, .074) }, q_26_declaration_o: { mm: mark(.588, .331, .076) }, q_26_constitution_o: { mm: mark(.494, .462, .074) }, q_26_gettysburg_o: { mm: mark(.575, .322, .074) },
  d_obv:    { date: line("m", .420, .686, .118, 0, .016), mm: mark(.560, .478, .094) },
  d_merc_o: { date: line("m", .350, .738, .104, -15, .014) },
  d_barb_o: { date: arc("s", .835, 94.8, 8.0, .122) },
  q_obv32:  { date: arc("m", .872, 91, 12.6, .132), mm: mark(.730, .365, .074) },
  q_obv99:  { mm: mark(.669, .372, .076) },
  q_obv22:  { date: line("m", .478, .565, .102, 0, .016), mm: mark(.488, .700, .076) },
  q_barb_o: { date: arc("s", .812, 97.3, 8.0, .123) },
  q_slq_o:  { date: line("m", .0, .825, .094, 0, .050), mm: mark(-.437, .712, .050) },
  h_obv:    { date: arc("m", .868, 90.2, 23.4, .134), mm: mark(.006, .706, .062) },
  h_frank_o:{ date: line("m", .487, .319, .119, 0, .026), mm: null },
  h_walk_o: { date: arc("m", .862, 90.3, 6.2, .084), mm: mark(.660, .412, .052) },
  h_barb_o: { date: arc("s", .8115, 95.8, 7.75, .140) },
  i_obv:    { date: arc("m", .856, 88.1, 15.1, .160), mm: mark(.193, .657, .042) },
  a_obv:    { date: arc("m", .782, 91.4, 9.3, .155), mm: mark(-.540, .392, .052) },
  s_obv00:  { date: arc("m", .838, 90, 8.4, .119), mm: mark(.514, .645, .087) },
};
// mint marks that sit on the reverse of older coins
const REV_MM = {
  n_mont: mark(.876, .085, .062), n_war: mark(0, -.655, .145), n_buff_r: mark(.000, .905, .055), n_v_r: mark(-.500, .664, .056),
  d_rev: mark(-.115, .470, .062), d_merc_r: mark(-.280, .830, .066), d_barb_r: mark(0, .86, .07),
  q_eagle: mark(.0, .735, .060), q_barb_r: mark(.042, .713, .054), h_rev: mark(-.262, .570, .046), h_frank_r: mark(.014, -.735, .050), h_walk_r: mark(-.752, .478, .052), h_barb_r: mark(.028, .690, .062), c_ind_r: mark(0, .84, .06),
};
// privy marks, always on the front
const PRIVY = { v75: mark(-.765, .068, .1485), july4: mark(-.5285, .170, .2594), r911: mark(-.679, .155, .1754) };
function polar(R, a) { return { x: R * Math.cos(a * D), y: R * Math.sin(a * D) }; }

const Q26 = { mayflower: 1, revwar: 1, declaration: 1, constitution: 1, gettysburg: 1 };

// -> { o, r } face ids
export function facesOf(c) {
  const { den, d, y } = c;
  if (den === "cent") return d === "indian" ? { o: "c_ind_o", r: "c_ind_r" } : d === "wheat" || d === "steel" ? { o: "c_obv_old", r: "c_wheat" } : { o: y < 1969 ? "c_obv_old" : "c_obv", r: d === "memorial" ? "c_mem" : d === "shield" ? "c_shield" : "c_09" + d.slice(5) };
  if (den === "nickel") {
    if (d === "vnick") return { o: "n_v_o", r: "n_v_r" }; if (d === "buffalo") return { o: "n_buff_o", r: "n_buff_r" };
    if (d === "war") return { o: "n_obv38", r: "n_mont" }; if (d === "jefferson") return { o: "n_obv38", r: "n_mont" };
    if (d === "monticello") return { o: "n_obv06", r: "n_mont06" }; if (d === "2026_nickel") return { o: "n_26_o", r: "n_26_r" };
    return { o: d.startsWith("2004") ? "n_obv38" : "n_obv05", r: "n_" + d.slice(2) };
  }
  if (den === "dime") return d === "barber" ? { o: "d_barb_o", r: "d_barb_r" } : d === "mercury" ? { o: "d_merc_o", r: "d_merc_r" } : d === "2026_emerging" ? { o: "d_26_o", r: "d_26_r" } : { o: "d_obv", r: "d_rev" };
  if (den === "quarter") {
    if (d === "barber") return { o: "q_barb_o", r: "q_barb_r" }; if (d === "slq") return { o: "q_slq_o", r: "q_slq_r" };
    if (d === "washington_silver" || d === "washington") return { o: "q_obv32", r: "q_eagle" }; if (d === "bicentennial") return { o: "q_obv32", r: "q_drum" };
    if (d === "2021_crossing") return { o: "q_obv32", r: "q_2021_crossing" };
    if (y === 2026 && Q26[d.slice(5)]) return { o: "q_26_" + d.slice(5) + "_o", r: "q_26_" + d.slice(5) + "_r" };
    return { o: y >= 2022 ? "q_obv22" : "q_obv99", r: "q_" + d };
  }
  if (den === "half") return d === "barber" ? { o: "h_barb_o", r: "h_barb_r" } : d === "walker" ? { o: "h_walk_o", r: "h_walk_r" } : d === "franklin" ? { o: "h_frank_o", r: "h_frank_r" } : d === "2026_enduring" ? { o: "h_26_o", r: "h_26_r" } : { o: "h_obv", r: d === "kennedy_bicentennial" ? "h_rev76" : "h_rev" };
  if (d === "ike") return { o: "i_obv", r: "i_rev" }; if (d === "ike_bicentennial") return { o: "i_obv", r: "i_rev76" }; if (d === "sba") return { o: "a_obv", r: "a_rev" };
  if (d === "2026_trump") return { o: "t_26_o", r: "t_26_r" };
  if (d === "sacagawea") return { o: "s_obv00", r: "s_rev00" }; if (d.startsWith("native")) return { o: "s_obv09", r: "s_" + d.slice(7) };
  return { o: "p_" + d.slice(5), r: "p_rev" };
}
// the side that tells you the date: state and park quarters carry it on the back
export const dateSide = c => c.den === "quarter" && c.y >= 1999 && c.y <= 2021 && c.d !== "2021_crossing" ? "r" : "o";

// characters to strike on one side: [{ g, x, y, h, rot }]
export function stamps(c, side, atlas) {
  // Standing Liberty quarters and the first-year Walking Liberty halves carried the mint mark on the front
  const f = facesOf(c), id = f[side], out = [], y = c.y, fore = c.d === "slq" || (c.d === "walker" && y === 1916);
  if (side === "o") {
    const s = OBV[id]; if (!s) return out;
    if (s.date && y && !c.nodate && !(c.den === "dollar" && y >= 2009)) {
      const bi = c.d === "bicentennial" || c.d === "kennedy_bicentennial" || c.d === "ike_bicentennial";
      if (bi) { const L = { q_obv32: [.876, 6.5, .108], h_obv: [.872, 7.0, .112], i_obv: [.856, 6.9, .118] }[id]; place("1776.1976", arc("m", L[0], 90, L[1], L[2]), out, atlas); }
      else place(String(y), id === "c_obv_old" && y >= 1959 ? { ...s.date, style: "mI", h: .122, gap: .022 } : s.date, out, atlas);
      if (c.v === "ddo") for (const g of [...out]) out.push({ ...g, x: g.x + (y === 1955 ? .020 : .010), y: g.y - (y === 1955 ? .012 : .008) });
    }
    const front = fore || y === 2026 && c.den !== "dollar" || c.den === "cent" || (c.den === "nickel" && y >= 1968) || (c.den === "dime" && y >= 1968) || (c.den === "quarter" && y >= 1968) || (c.den === "half" && y >= 1968) || (c.den === "dollar" && y < 2009);
    if (s.mm && c.m && front && c.d !== "indian") out.push({ g: c.m, ...s.mm });
    const pm = privyOf(c); if (pm) out.push({ g: pm, ...PRIVY[pm] });
  } else {
    const rear = (c.den === "nickel" && y < 1965) || (c.den === "dime" && y < 1965) || (c.den === "quarter" && y < 1965) || (c.den === "half" && y < 1965) || c.d === "indian";
    const mm = c.d === "war" ? REV_MM.n_war : REV_MM[id]; if (rear && !fore && c.m && mm) out.push({ g: c.m, ...mm });
  }
  return out;
}
function place(text, s, out, atlas) {
  const gl = ch => ch === "." ? "dot" : (s.style === "mI" ? (ch === "1" ? "mI" : "m" + ch) : s.style + ch), n = text.length;
  if (s.R) { for (let i = 0; i < n; i++) { const a = s.out ? s.at + (i - (n - 1) / 2) * s.step : s.at - (i - (n - 1) / 2) * s.step; if (text[i] === ".") continue; out.push({ g: gl(text[i]), ...polar(s.R, a), h: s.h, rot: s.out ? a + 90 : a - 90 }); } return; }
  const w = [...text].map(ch => atlas.map[gl(ch)][2] * s.h), tot = w.reduce((a, b) => a + b, 0) + s.gap * (n - 1); let u = -tot / 2; const c = Math.cos(s.tilt * D), q = Math.sin(s.tilt * D);
  for (let i = 0; i < n; i++) { const k = gl(text[i]), off = u + w[i] / 2 - atlas.map[k][3] * s.h; out.push({ g: k, x: s.cx + off * c, y: s.cy + off * q, h: s.h, rot: s.tilt }); u += w[i] + s.gap; }
}

// ---------------------------------------------------------------- physical make-up
export const METALS = ["copper", "zinc", "steel", "nickel", "war", "clad", "silver", "silver40", "brass", "gold", "token", "plate"];
export function metalOf(c) {
  if (c.plated) return "gold";
  if (c.den === "cent") return c.d === "steel" ? "steel" : c.y > 1982 || c.metal === "zinc" ? "zinc" : "copper";
  if (c.den === "nickel") return c.d === "war" ? "war" : "nickel";
  if (c.den === "dollar") return c.y >= 2000 ? "brass" : "clad";
  if (c.d === "kennedy_40") return "silver40";
  return c.y < 1965 ? "silver" : "clad";
}
export const REEDS = { cent: 0, nickel: 0, dime: 118, quarter: 119, half: 150, dollar: 0 };
export const reedsOf = c => c.den === "dollar" ? (c.d === "sba" ? 133 : c.d.startsWith("ike") ? 198 : 0) : REEDS[c.den];

// ---------------------------------------------------------------- words
const STATE = s => s.split("-").map(w => w === "of" || w === "in" || w === "the" ? w : w[0].toUpperCase() + w.slice(1)).join(" ");
const PARK = { "hot-springs-arkansas": "Hot Springs, Arkansas", "yellowstone-wyoming": "Yellowstone, Wyoming", "yosemite-california": "Yosemite, California", "grand-canyon-arizona": "Grand Canyon, Arizona", "mount-hood-oregon": "Mount Hood, Oregon", "gettysburg-pennsylvania": "Gettysburg, Pennsylvania", "glacier-wyoming": "Glacier, Montana", "olympic-washington": "Olympic, Washington", "vicksburg-mississippi": "Vicksburg, Mississippi", "chickasaw-oklahoma": "Chickasaw, Oklahoma", "el-yunque-puerto-rico": "El Yunque, Puerto Rico", "chaco-culture-new-mexico": "Chaco Culture, New Mexico", "acadia-maine": "Acadia, Maine", "hawaii-volcanoes-hawaii": "Hawaiʻi Volcanoes", "denali-alaska": "Denali, Alaska", "white-mountain-new-hampshire": "White Mountain, New Hampshire", "perrys-victory-ohio": "Perry’s Victory, Ohio", "great-basin-nevada": "Great Basin, Nevada", "fort-mchenry-maryland": "Fort McHenry, Maryland", "mount-rushmore-south-dakota": "Mount Rushmore, South Dakota", "great-smoky-mountains-tennessee": "Great Smoky Mountains", "shenandoah-virginia": "Shenandoah, Virginia", "arches-utah": "Arches, Utah", "great-sand-dunes-colorado": "Great Sand Dunes, Colorado", "everglades-florida": "Everglades, Florida", "homestead-nebraska": "Homestead, Nebraska", "kisatchie-louisiana": "Kisatchie, Louisiana", "blue-ridge-parkway-north-carolina": "Blue Ridge Parkway", "bombay-hook-delaware": "Bombay Hook, Delaware", "saratoga-new-york": "Saratoga, New York", "shawnee-illinois": "Shawnee, Illinois", "cumberland-gap-kentucky": "Cumberland Gap, Kentucky", "harpers-ferry-west-virginia": "Harpers Ferry, West Virginia", "theodore-roosevelt-north-dakota": "Theodore Roosevelt, N. Dakota", "fort-moultrie-south-carolina": "Fort Moultrie, South Carolina", "effigy-mounds-iowa": "Effigy Mounds, Iowa", "frederick-douglass-district-of-columbia": "Frederick Douglass, D.C.", "ozark-riverways-missouri": "Ozark Riverways, Missouri", "ellis-island-new-jersey": "Ellis Island, New Jersey", "george-rogers-clark-indiana": "George Rogers Clark, Indiana", "pictured-rocks-michigan": "Pictured Rocks, Michigan", "apostle-islands-wisconsin": "Apostle Islands, Wisconsin", "voyageurs-minnesota": "Voyageurs, Minnesota", "cumberland-island-georgia": "Cumberland Island, Georgia", "block-island-rhode-island": "Block Island, Rhode Island", "lowell-massachusetts": "Lowell, Massachusetts", "american-memorial-park-northern-mariana-islands": "American Memorial Park", "war-in-the-pacific-guam": "War in the Pacific, Guam", "san-antonio-missions-texas": "San Antonio Missions, Texas", "river-of-no-return-wilderness-idaho": "River of No Return, Idaho", "national-park-of-american-samoa": "National Park of American Samoa", "weir-farm-connecticut": "Weir Farm, Connecticut", "salt-river-bay-us-virgin-islands": "Salt River Bay, U.S.V.I.", "marsh-billings-rockefeller-vermont": "Marsh-Billings-Rockefeller, Vermont", "tallgrass-prairie-kansas": "Tallgrass Prairie, Kansas", "tuskegee-airmen-alabama": "Tuskegee Airmen, Alabama", "united-states-virgin-islands": "U.S. Virgin Islands", "patsy-takemoto-mink": "Patsy Takemoto Mink", "nina-otero-warren": "Nina Otero-Warren", "ida-wells": "Ida B. Wells", "zitkala-sa": "Zitkala-Ša", "stacey-park-milbern": "Stacey Park Milbern", "mary-edwards-walker": "Dr. Mary Edwards Walker", "edith-kanakaole": "Edith Kanakaʻole", "george-hw-bush": "George H.W. Bush", "james-knox-polk": "James K. Polk", "franklin-d-roosevelt": "Franklin D. Roosevelt", "harry-s-truman": "Harry S. Truman", "dwight-d-eisenhower": "Dwight D. Eisenhower", "john-f-kennedy": "John F. Kennedy", "lyndon-b-johnson": "Lyndon B. Johnson", "rutherford-b-hayes": "Rutherford B. Hayes", "ulysses-s-grant": "Ulysses S. Grant", "james-garfield": "James A. Garfield", "chester-arthur": "Chester A. Arthur", "grover-cleveland-first-term": "Grover Cleveland (1st term)", "grover-cleveland-second-term": "Grover Cleveland (2nd term)", "warren-g-harding": "Warren G. Harding", "william-henry-harrison": "William Henry Harrison" };
const FIX = { indian: "Indian Head cent", wheat: "Lincoln wheat cent", steel: "Steel wheat cent", memorial: "Lincoln Memorial cent", shield: "Lincoln shield cent", "2009_birth": "Log Cabin cent", "2009_youth": "Formative Years cent", "2009_professional": "Professional Life cent", "2009_presidency": "Presidency cent", vnick: "Liberty “V” nickel", buffalo: "Buffalo nickel", jefferson: "Jefferson nickel", war: "Jefferson war nickel", "2004_louisiana": "Peace Medal nickel", "2004_keelboat": "Keelboat nickel", "2005_american": "American Bison nickel", "2005_ocean": "Ocean in View nickel", monticello: "Jefferson nickel", "2026_nickel": "250th anniversary nickel", mercury: "Mercury dime", roosevelt_silver: "Roosevelt dime", roosevelt: "Roosevelt dime", "2026_emerging": "Emerging Liberty dime", slq: "Standing Liberty quarter", washington_silver: "Washington quarter", washington: "Washington quarter", bicentennial: "Bicentennial quarter", "2021_crossing": "Washington Crossing the Delaware quarter", walker: "Walking Liberty half", franklin: "Franklin half", kennedy_90: "Kennedy half", kennedy_40: "Kennedy half", kennedy: "Kennedy half", kennedy_bicentennial: "Bicentennial Kennedy half", "2026_enduring": "Enduring Liberty half", ike: "Eisenhower dollar", ike_bicentennial: "Bicentennial Eisenhower dollar", sba: "Susan B. Anthony dollar", sacagawea: "Sacagawea dollar", "2026_trump": "Trump dollar", "2026_mayflower": "Mayflower Compact quarter", "2026_revwar": "Revolutionary War quarter", "2026_declaration": "Declaration of Independence quarter", "2026_constitution": "U.S. Constitution quarter", "2026_gettysburg": "Gettysburg Address quarter" };
export function nameOf(c) {
  if (FIX[c.d]) return FIX[c.d]; if (c.d === "barber") return "Barber " + (c.den === "half" ? "half" : c.den);
  if (c.d.startsWith("native")) return "Native American dollar"; if (c.d.startsWith("pres")) { const s = c.d.slice(10); return (PARK[s] || STATE(s)) + " dollar"; }
  const s = c.d.slice(5); return (PARK[s] || STATE(s)) + " quarter";
}
export const dateText = c => c.nodate ? "No date" : c.d === "bicentennial" || c.d.endsWith("_bicentennial") ? "1776–1976" + (c.m ? "-" + c.m : "") : c.y === 2026 ? "1776–2026" + (c.m ? "-" + c.m : "") : c.y + (c.m ? "-" + c.m : "");
