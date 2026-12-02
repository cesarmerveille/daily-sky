/* Daily Sky: Chinese zodiac year forecast, Four Pillars explained, compatibility.
   Calculation + interpretation for the Chinese calendar. Global ZODIAC. Needs SkyEngine and Astronomy. */
const ZODIAC = (function () {
  const E = SkyEngine, A = typeof Astronomy !== "undefined" ? Astronomy : null;
  const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  const BR_ZH = "子丑寅卯辰巳午未申酉戌亥", STEMS_ZH = "甲乙丙丁戊己庚辛壬癸";
  const ELS = ["Wood", "Fire", "Earth", "Metal", "Water"];
  const STEM_EL = ["Wood", "Wood", "Fire", "Fire", "Earth", "Earth", "Metal", "Metal", "Water", "Water"];
  const BR_EL = ["Water", "Earth", "Wood", "Wood", "Earth", "Fire", "Fire", "Earth", "Metal", "Metal", "Earth", "Water"];
  const PRODUCES = { Wood: "Fire", Fire: "Earth", Earth: "Metal", Metal: "Water", Water: "Wood" };
  const CONTROLS = { Wood: "Earth", Earth: "Water", Water: "Fire", Fire: "Metal", Metal: "Wood" };
  const PRODUCED_BY = Object.fromEntries(Object.entries(PRODUCES).map(([a, b]) => [b, a]));
  const CONTROLLED_BY = Object.fromEntries(Object.entries(CONTROLS).map(([a, b]) => [b, a]));

  // ---------- branch relations ----------
  const has = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const SIX = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  const CLASH = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  const HARM = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
  const PUNISH = [[0, 3], [2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7]];
  const SELF_PUNISH = [4, 6, 9, 11];
  const DESTROY = [[0, 9], [6, 3], [2, 11], [8, 5], [4, 1], [10, 7]];
  const TRINES = [[[8, 0, 4], "Water"], [[11, 3, 7], "Wood"], [[2, 6, 10], "Fire"], [[5, 9, 1], "Metal"]];
  const trineOf = b => TRINES.find(([g]) => g.includes(b));
  // the single strongest relation between two branches, in traditional priority
  function rel(a, b) {
    if (a === b) return SELF_PUNISH.includes(a) ? "selfpunish" : "same";
    if (has(CLASH, a, b)) return "clash";
    if (has(SIX, a, b)) return "six";
    if (trineOf(a) === trineOf(b)) return "trine";
    if (has(HARM, a, b)) return "harm";
    if (has(PUNISH, a, b)) return "punish";
    if (has(DESTROY, a, b)) return "destroy";
    return "neutral";
  }
  const REL_TECH = { same: "Same branch (Fu Yin)", selfpunish: "Same branch, self-punishment (Zi Xing)", clash: "Clash (Chong 冲)", six: "Six Harmony (Liu He 六合)", trine: "Three Harmony (San He 三合)", harm: "Harm (Hai 害)", punish: "Punishment (Xing 刑)", destroy: "Destruction (Po 破)", neutral: "No classical relation" };
  const REL_TONE = { same: "brass", selfpunish: "brass", clash: "warn", six: "ok", trine: "ok", harm: "warn", punish: "warn", destroy: "warn", neutral: "mute" };
  const STEM_COMBINE = [[0, 5, "Earth"], [1, 6, "Metal"], [2, 7, "Water"], [3, 8, "Wood"], [4, 9, "Fire"]];
  const stemCombine = (a, b) => STEM_COMBINE.find(([x, y]) => (x === a && y === b) || (x === b && y === a));

  // ---------- calendar ----------
  // year pillar index (0..59) of the solar year that begins at Li Chun of Gregorian year y
  const yearIdx = y => (((y - 1984) % 60) + 60) % 60;
  function liChun(y) { // Sun at 315°, early February
    if (!A) return new Date(Date.UTC(y, 1, 4));
    return A.SearchSunLongitude(315, A.MakeTime(new Date(Date.UTC(y, 0, 25))), 20).date;
  }
  function lunarNewYear(y) { // first new moon on or after 21 Jan, China time (good for 1900-2100 except rare leap-month years)
    if (!A) return null;
    const t = A.SearchMoonPhase(0, A.MakeTime(new Date(Date.UTC(y, 0, 20, 16))), 40).date;
    const cn = new Date(t.getTime() + 8 * 3600e3);
    return new Date(Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate()));
  }
  // birth chart for a person known only by date (used for friends). Noon UTC; fine except on a solar-term day.
  function chartFromDate(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return E.baziFull(new Date(Date.UTC(y, m - 1, d, 12)), y, m, d);
  }
  // popular zodiac (Lunar New Year) vs BaZi (Li Chun) boundary note
  function animalBoundary(dateStr, bz) {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (m > 2) return null;
    const lny = lunarNewYear(y); if (!lny) return null;
    const birth = Date.UTC(y, m - 1, d);
    const popularYearIdx = yearIdx(birth >= lny.getTime() ? y : y - 1);
    if (popularYearIdx % 12 === bz.year.branch) return null;
    return { popular: ANIMALS[popularYearIdx % 12], popularStem: popularYearIdx % 10, lny };
  }

  // ---------- element balance ----------
  function balance(bz) {
    const c = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 };
    const ks = ["year", "month", "day", "hour"].filter(k => bz[k]);
    ks.forEach(k => { c[STEM_EL[bz[k].stem]]++; c[BR_EL[bz[k].branch]]++; });
    const dm = STEM_EL[bz.day.stem];
    // strength: support (same + resource) vs the rest; month branch counts double (the season)
    const w = { ...c }; w[BR_EL[bz.month.branch]]++;
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    const support = w[dm] + w[PRODUCED_BY[dm]];
    const strong = support / total >= 0.5;
    const fav = strong ? [PRODUCES[dm], CONTROLS[dm], CONTROLLED_BY[dm]] : [PRODUCED_BY[dm], dm];
    const missing = ELS.filter(e => !c[e]);
    const most = ELS.slice().sort((a, b) => c[b] - c[a])[0];
    return { counts: c, n: ks.length * 2, dm, strong, ratio: support / total, fav, missing, most };
  }

  // ---------- lore ----------
  const L = {
    animals: {
      Rat: "quick-witted, resourceful and sociable, with a nose for opportunity. Can be restless.",
      Ox: "patient, dependable and hard-working. Slow to start, impossible to stop. Can be stubborn.",
      Tiger: "brave, independent and protective. Loves a challenge. Can be impulsive.",
      Rabbit: "gentle, tactful and with refined taste. Keeps the peace. Can avoid hard conversations.",
      Dragon: "confident, ambitious and magnetic. Thinks big. Can be proud.",
      Snake: "wise, intuitive and discreet. Sees what others miss. Can keep too much to itself.",
      Horse: "free-spirited, energetic and warm. Needs room to run. Can be impatient.",
      Goat: "creative, kind and artistic. Brings softness and beauty. Can worry a lot.",
      Monkey: "clever, playful and inventive. Solves anything. Can get bored quickly.",
      Rooster: "precise, honest and hard-working, proud of doing things properly. Can be critical of self and others.",
      Dog: "loyal, fair and protective. A true friend. Can be anxious.",
      Pig: "generous, sincere and pleasure-loving. Big heart. Can be too trusting."
    },
    elements: {
      Wood: { short: "growth", essence: "growth, planning, kindness and vision", season: "spring", colour: "green", dir: "east", organ: "liver", add: "plants and walks outdoors, long-term plans, learning something new" },
      Fire: { short: "warmth", essence: "warmth, joy, visibility and passion", season: "summer", colour: "red", dir: "south", organ: "heart", add: "sunlight, showing your work, celebrations, exercise that makes you warm" },
      Earth: { short: "stability", essence: "stability, care, trust and patience", season: "the turn of each season", colour: "yellow and ochre", dir: "the centre", organ: "stomach", add: "regular meals and routines, a calm home base, time with family" },
      Metal: { short: "clarity", essence: "clarity, standards, structure and letting go", season: "autumn", colour: "white and gold", dir: "west", organ: "lungs", add: "decluttering, clear rules and boundaries, breathing exercises" },
      Water: { short: "depth", essence: "wisdom, flow, rest and intuition", season: "winter", colour: "black and deep blue", dir: "north", organ: "kidneys", add: "rest and sleep, reflection, swimming, listening more than talking" }
    },
    pillars: {
      year: { title: "Year pillar", plain: "your roots", what: "Family background, ancestors and how the wider world first sees you. It colours childhood, roughly up to 16.", area: "your social circle and family" },
      month: { title: "Month pillar", plain: "your work and home base", what: "Your parents, your career setting and the season you were born in. The season is the strongest single influence in the chart. It colours youth, roughly 17 to 32.", area: "work and your home base" },
      day: { title: "Day pillar", plain: "you and your partner", what: "The top character is you: your Day Master, the core of the whole reading. The animal below it is the 'partner palace', your closest relationship and private self. It colours adulthood, roughly 33 to 48.", area: "your closest relationship and private life" },
      hour: { title: "Hour pillar", plain: "your inner wishes and legacy", what: "Children, creative projects, later life and hopes you keep to yourself. It colours life from about 49.", area: "your plans, projects and children" }
    },
    dayMasters: [
      { img: "the tall tree", zh: "Jia", nature: "upright, principled and growth-minded. You protect others and keep reaching up.", gift: "Steady growth and integrity.", watch: "Rigidity: a tree that won't bend can snap.", needs: "Room to grow, sunlight (Fire) and water." },
      { img: "the flower and the vine", zh: "Yi", nature: "flexible, diplomatic and resourceful. You find a way around every wall.", gift: "Adaptability and charm.", watch: "Leaning too much on others, or not deciding.", needs: "A support to climb, sun and water." },
      { img: "the sun", zh: "Bing", nature: "warm, generous and visible. You light up a room and lift people.", gift: "Optimism and generosity.", watch: "Burning too hot: impatience, overpromising.", needs: "Water to give you shape, and an audience that matters." },
      { img: "the candle flame", zh: "Ding", nature: "focused warmth, insight and devotion. You guide others in the dark.", gift: "Insight and quiet dedication.", watch: "Flickering with moods; burning yourself out for others.", needs: "Wood as fuel: people and ideas that feed you." },
      { img: "the mountain", zh: "Wu", nature: "stable, reliable and protective. People lean on you.", gift: "Trustworthiness and calm.", watch: "Stubbornness, slowness to change.", needs: "Fire for warmth and Wood for life on the slopes." },
      { img: "the garden soil", zh: "Ji", nature: "nurturing, practical and versatile. Things grow around you.", gift: "Care and practical intelligence.", watch: "Worry and over-giving.", needs: "Sun (Fire) and a little Water to stay fertile." },
      { img: "the sword and the raw ore", zh: "Geng", nature: "direct, decisive and loyal, with a strong sense of justice.", gift: "Courage and decisiveness.", watch: "Bluntness that cuts people.", needs: "Fire to forge you into a useful tool." },
      { img: "the jewel", zh: "Xin", nature: "refined, precise and sensitive to beauty and fairness. Quietly proud of quality.", gift: "Discernment: you see what is excellent and what is off.", watch: "Perfectionism, and taking criticism too much to heart.", needs: "Clear Water to wash you and show your shine; too much Earth buries the jewel." },
      { img: "the ocean and the great river", zh: "Ren", nature: "big-thinking, adventurous and adaptable. You carry a lot.", gift: "Vision and resourcefulness.", watch: "Restlessness; being hard to contain.", needs: "Earth as banks to give your flow direction." },
      { img: "rain, mist and dew", zh: "Gui", nature: "intuitive, imaginative and gently persistent. You influence quietly.", gift: "Intuition and subtlety.", watch: "Moodiness and hiding what you feel.", needs: "Metal as a source, and something to nourish." }
    ],
    // what the year's top character means for a Day Master (ten god of the year stem)
    yearGod: {
      "Friend": { plain: "a year of peers", txt: "The year carries the same element as you. Good for teaming up with equals, sport and standing your ground.", tips: ["Join forces with people at your level", "Keep shared money clear and written down", "Let healthy competition push you, not wind you up"] },
      "Rob Wealth": { plain: "a year of rivals and allies", txt: "Others want a share of your time and resources. Partnerships can grow, but money leaks out easily.", tips: ["Don't lend large sums", "Put partnerships on paper", "Avoid impulse spending"] },
      "Eating God": { plain: "a year of talent and enjoyment", txt: "Creativity flows. Good for making things, teaching, cooking, writing and simply enjoying life.", tips: ["Start the creative project", "Share what you know", "Enjoy, but keep a rhythm"] },
      "Hurting Officer": { plain: "a year of speaking out", txt: "Bold ideas and sharp words. Brilliant for innovation and self-expression; risky around bosses and rules.", tips: ["Pitch the new idea", "Count to ten before replying to authority", "Channel rebellion into creation"] },
      "Direct Wealth": { plain: "a year of steady earning", txt: "Practical money comes through effort: salary, savings and careful management.", tips: ["Build savings and routines", "Ask for fair pay for work done", "Don't let work eat all your time"] },
      "Indirect Wealth": { plain: "a year of opportunities", txt: "Deals, side projects, travel and lucky breaks, with some risk attached.", tips: ["Say yes to the right opportunity", "Size every risk before you take it", "Don't spread yourself too thin"] },
      "Direct Officer": { plain: "a year of responsibility and recognition", txt: "Status, titles, structure and commitment. People expect you to step up, and reward you for it.", tips: ["Take on the role or responsibility offered", "Play by the rules; reputation counts", "Build structure, but leave room to breathe"] },
      "Seven Killings": { plain: "a year of pressure and courage", txt: "Challenges, demanding people and tests of nerve. Pressure that can transform you if you meet it.", tips: ["Face the hard thing directly", "Guard your health and sleep", "Don't pick fights you don't need"] },
      "Direct Resource": { plain: "a year of support and learning", txt: "Mentors, study, home, care and qualifications. Help arrives.", tips: ["Study or get the qualification", "Accept help and say thank you", "Don't wait for others to move first"] },
      "Indirect Resource": { plain: "a year of unusual learning", txt: "Intuition, research, spirituality and solitude. Deep insight, sometimes at the cost of feeling alone.", tips: ["Go deep into a subject", "Trust your intuition, then check it", "Stay in touch with people"] }
    },
    // the year's animal against your own animal (Tai Sui relation)
    yearRel: {
      same: { head: "your own year", txt: "Your animal's year comes back every 12 years. Tradition treats it as a checkpoint year with more ups and downs than usual. Use it to close old chapters and choose what comes next.", tips: ["Look after your health", "Avoid big unplanned gambles", "Tradition says wear a little red"] },
      selfpunish: { head: "your own year", txt: "Your animal's year comes back every 12 years. Tradition treats it as a checkpoint year, and for your sign it can turn into self-criticism. Be kind to yourself.", tips: ["Look after your health", "Don't be your own harshest judge", "Tradition says wear a little red"] },
      clash: { head: "a year opposite your sign", txt: "The year's animal sits opposite yours on the zodiac wheel. Expect movement: changes of job, home, habits or people. It's the most restless relation, and also the one that unblocks things.", tips: ["Choose your changes rather than let them happen", "Take extra care when travelling", "Don't burn bridges in a hurry"] },
      six: { head: "a year with a secret ally", txt: "Your animal and the year's animal are a classic pair. Help tends to appear, often through one person. Good for partnerships and love.", tips: ["Ask for help; it's there", "Strengthen one key partnership", "Say yes to introductions"] },
      trine: { head: "a year on your team", txt: "Your animal belongs to the same group of three as the year's. Momentum and social support: projects grow.", tips: ["Push projects forward", "Network and collaborate", "Think a size bigger"] },
      harm: { head: "a year of small frictions", txt: "Misunderstandings, gossip and people letting you down. Nothing dramatic, but it adds up.", tips: ["Put agreements in writing", "Clear up misunderstandings quickly", "Choose your confidants"] },
      punish: { head: "a year that tests your patience", txt: "Paperwork, rules, delays and your own stubbornness can trip you up.", tips: ["Read contracts carefully", "Stay on the right side of rules", "Don't fight every battle"] },
      destroy: { head: "a year that cracks old structures", txt: "Plans that rested on weak foundations may fall through. Good for repairs and rebuilding.", tips: ["Fix what's shaky before it breaks", "Keep a plan B", "Let go of what's finished"] },
      neutral: { head: "a neutral year", txt: "No strong pull either way. Results follow your effort and the year's general mood.", tips: ["Set your own course", "Steady work pays"] }
    },
    areaRel: { clash: "shakes up", six: "supports", trine: "supports", harm: "brings friction to", punish: "tests", destroy: "loosens", same: "doubles the focus on", selfpunish: "doubles the focus on" },
    // compatibility
    pairRel: {
      six: ["Secret friends", "Your animals are a classic pair. You tend to get each other without many words and cover each other's blind spots."],
      trine: ["Same team", "Your animals belong to the same group of three. You share a rhythm, and goals line up easily."],
      same: ["Mirror", "Same animal: you understand each other fast, and you also share the same blind spots."],
      selfpunish: ["Mirror", "Same animal: you understand each other fast, but can also feed each other's self-doubt."],
      clash: ["Opposites", "Your animals sit opposite each other on the wheel. Strong attraction and strong friction: you push each other to grow, and need clear agreements and some space."],
      harm: ["Sensitive spot", "Small things can hurt more than intended. Say what you mean, plainly and kindly."],
      punish: ["Testing", "You can bring out each other's stubborn side. Pick your battles."],
      destroy: ["Rough edges", "Plans can fall apart when one of you pushes alone. Decide together."],
      neutral: ["Easy-going", "No strong pull either way. The bond becomes what you both put into it."]
    },
    verdict: [[3, "Natural ease"], [1, "Good fit"], [0, "Balanced: it depends on you"], [-99, "Spark and friction"]],
    evidence: "The Chinese zodiac and the Four Pillars are a traditional calendar language. Studies have found no link between birth year and personality or relationship success, so read this as a mirror for conversation, not a verdict."
  };

  // ---------- assembly ----------
  const animalOf = b => ANIMALS[b];
  const yy = p => `${p.stem % 2 ? "Yin" : "Yang"} ${STEM_EL[p.stem]}`;
  const plainName = p => `${STEM_EL[p.stem]} ${ANIMALS[p.branch]}`;

  function yearFor(natalBZ, yearPillar) {
    const god = E.tenGod(natalBZ.day.stem, yearPillar.stem);
    const groundGod = E.tenGod(natalBZ.day.stem, [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8][yearPillar.branch]); // branch main qi stem
    const tai = rel(natalBZ.year.branch, yearPillar.branch);
    const areas = ["month", "day", "hour"].filter(k => natalBZ[k]).map(k => ({ k, r: rel(natalBZ[k].branch, yearPillar.branch) })).filter(x => x.r !== "neutral");
    const bal = balance(natalBZ);
    const yEl = STEM_EL[yearPillar.stem], gEl = BR_EL[yearPillar.branch];
    return { god, groundGod, tai, areas, bal, yEl, gEl, helps: bal.fav.includes(yEl), fillsGap: bal.missing.includes(yEl) || bal.missing.includes(gEl) };
  }

  function compat(a, b) { // a, b: {name, bz}
    const ra = rel(a.bz.year.branch, b.bz.year.branch);
    const rd = rel(a.bz.day.branch, b.bz.day.branch);
    const ea = STEM_EL[a.bz.day.stem], eb = STEM_EL[b.bz.day.stem];
    const comb = stemCombine(a.bz.day.stem, b.bz.day.stem);
    let dm;
    if (comb) dm = "combine"; else if (ea === eb) dm = "same"; else if (PRODUCES[ea] === eb) dm = "aFeedsB"; else if (PRODUCES[eb] === ea) dm = "bFeedsA"; else if (CONTROLS[ea] === eb) dm = "aShapesB"; else dm = "bShapesA";
    const ba = balance(a.bz), bb = balance(b.bz);
    const aGets = ba.missing.filter(e => bb.counts[e] >= 2), bGets = bb.missing.filter(e => ba.counts[e] >= 2);
    const S = { six: 2, trine: 2, same: 1, selfpunish: 0, neutral: 0, harm: -1, punish: -1, destroy: -1, clash: -2 };
    const score = S[ra] + ({ combine: 2, same: 1, aFeedsB: 1, bFeedsA: 1, aShapesB: -1, bShapesA: -1 })[dm] + (["six", "trine"].includes(rd) ? 1 : rd === "clash" ? -1 : 0) + (aGets.length ? 1 : 0) + (bGets.length ? 1 : 0);
    const verdict = L.verdict.find(([t]) => score >= t)[1];
    return { ra, rd, dm, comb, ea, eb, aGets, bGets, score, verdict, godAB: E.tenGod(a.bz.day.stem, b.bz.day.stem), godBA: E.tenGod(b.bz.day.stem, a.bz.day.stem) };
  }

  function dmLine(c, A, B, plain) {
    const a = esc(A.name), b = esc(B.name);
    switch (c.dm) {
      case "combine": return plain ? `<b>A natural pull.</b> Your core elements (${c.ea} and ${c.eb}) form one of the five classic pairs that "combine". Tradition reads it as strong attraction and an easy bond.` : `Day Masters ${STEMS_ZH[A.bz.day.stem]}–${STEMS_ZH[B.bz.day.stem]} form a stem combination (He 合, transforms to ${c.comb[2]}).`;
      case "same": return plain ? `<b>Same core element (${c.ea}).</b> You recognise yourselves in each other. Good companions; you can also compete.` : `Same element Day Masters: ${c.godAB} from ${a}'s side.`;
      case "aFeedsB": return plain ? `<b>${a} nourishes ${b}.</b> ${c.ea} feeds ${c.eb}: ${a} tends to give support and energy, ${b} to receive it. Lovely, as long as the giving goes both ways.` : `${c.ea} produces ${c.eb}: ${b} is ${a}'s ${c.godAB}; ${a} is ${b}'s ${c.godBA}.`;
      case "bFeedsA": return plain ? `<b>${b} nourishes ${a}.</b> ${c.eb} feeds ${c.ea}: ${b} tends to give support and energy, ${a} to receive it. Lovely, as long as the giving goes both ways.` : `${c.eb} produces ${c.ea}: ${b} is ${a}'s ${c.godAB}; ${a} is ${b}'s ${c.godBA}.`;
      case "aShapesB": return plain ? `<b>${a} shapes ${b}.</b> ${c.ea} controls ${c.eb}: ${a} tends to challenge, direct or steady ${b}. It can feel grounding or like pressure, so ${a} should ask more than tell.` : `${c.ea} controls ${c.eb}: ${b} is ${a}'s ${c.godAB}; ${a} is ${b}'s ${c.godBA}.`;
      default: return plain ? `<b>${b} shapes ${a}.</b> ${c.eb} controls ${c.ea}: ${b} tends to challenge, direct or steady ${a}. It can feel grounding or like pressure, so ${b} should ask more than tell.` : `${c.eb} controls ${c.ea}: ${b} is ${a}'s ${c.godAB}; ${a} is ${b}'s ${c.godBA}.`;
    }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const andList = xs => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs.at(-1);
  const fmtD = (d, o) => new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }, o)).format(d);

  // ---------- people (birth date only, kept on this phone) ----------
  const PKEY = "dailysky.people.v1";
  const people = { load() { try { return JSON.parse(localStorage.getItem(PKEY)) || []; } catch (e) { return []; } }, save(list) { try { localStorage.setItem(PKEY, JSON.stringify(list)); } catch (e) { } } };

  // ---------- HTML ----------
  function bars(bal) {
    return `<div class="bars">${ELS.map(e => `<div class="r"><span>${e}${bal.dm === e ? " <span class='note'>· you</span>" : ""}</span><div class="track"><i style="width:${Math.round(bal.counts[e] / bal.n * 100)}%;${bal.counts[e] ? "" : "display:none"}"></i></div><span class="note">${bal.counts[e]}</span></div>`).join("")}</div>`;
  }
  function balanceSentence(bal) {
    const lots = ELS.filter(e => bal.counts[e] >= 3), some = ELS.filter(e => bal.counts[e] === 2), little = ELS.filter(e => bal.counts[e] === 1);
    const parts = [];
    if (lots.length) parts.push(`lots of ${andList(lots)}`); if (some.length) parts.push(`some ${andList(some)}`); if (little.length) parts.push(`a little ${andList(little)}`);
    if (bal.missing.length) parts.push(`no ${bal.missing.join(" or ")}`);
    return `Your chart has ${andList(parts)}.`;
  }

  function yearHTML(ctx, plain) {
    const { natalBZ, M } = ctx;
    const yp = M.bz.year, Y = yearFor(natalBZ, yp), me = natalBZ.year;
    const nextY = (M.noon >= liChun(M.y) ? M.y : M.y - 1) + 1;
    const lcNext = liChun(nextY), np = E.pillar(yearIdx(nextY)), NY = yearFor(natalBZ, np);
    const lny = lunarNewYear(nextY);
    const yg = L.yearGod[Y.god], yr = L.yearRel[Y.tai], nyr = L.yearRel[NY.tai];
    const quietHead = Y.tai === "neutral" && Y.areas.length > 0;
    const tips = [...yr.tips.slice(0, 2), ...yg.tips.slice(0, 2)];
    const areaLines = Y.areas.filter(a => L.areaRel[a.r]).map(a => `${L.pillars[a.k].area}`);
    const fireLine = Y.helps ? `${Y.yEl} is one of the elements that balances your chart${Y.fillsGap ? ", and one you are missing" : ""}, so the year works <b>for</b> you more than against you.` : `${Y.yEl} is not one of the elements your chart craves, so the year asks for more care and pacing.`;
    if (plain) {
      return `<section class="panel"><div class="head"><h2>Your year ahead</h2><span class="eyebrow">Chinese calendar</span></div>
  <div class="zyear"><div class="zg"><span class="han">${BR_ZH[yp.branch]}</span><small>${plainName(yp)}</small></div><div>
    <h3>${quietHead ? `The ${plainName(yp)} leaves your sign alone, but ${L.areaRel[Y.areas[0].r]} ${L.pillars[Y.areas[0].k].area}.` : `The ${plainName(yp)} year is ${esc(yr.head)} for you.`}</h3>
    <p class="note">You are a <b>${plainName(me)}</b>: ${esc(L.animals[ANIMALS[me.branch]])}</p></div></div>
  ${quietHead ? (Y.areas[0].r === "clash" ? `<p>Your own animal has no quarrel with the ${ANIMALS[yp.branch]}, so there's no big personal storm. But the ${ANIMALS[yp.branch]} sits opposite the animal of your ${L.pillars[Y.areas[0].k].title.toLowerCase()}, the part of your chart about ${L.pillars[Y.areas[0].k].area}. Expect movement there: a new role, a move, a change in how you work. Choose it rather than wait for it.</p>` : `<p>Your own animal has no strong pull with the year, so results follow your effort. The year does touch ${L.pillars[Y.areas[0].k].area}.</p>`) : `<p>${esc(yr.txt)}</p>`}
  <p><b>What the year brings you: ${esc(yg.plain)}.</b> ${esc(yg.txt)} ${fireLine}</p>
  ${Y.areas.length > (quietHead ? 1 : 0) ? `<p>${Y.areas.slice(quietHead ? 1 : 0).map(a => `This year ${L.areaRel[a.r]} <b>${L.pillars[a.k].area}</b>`).join(". ")}.${Y.areas.some(a => a.r === "clash") ? " Expect change there, and steer it." : ""}</p>` : ""}
  <ul class="list lean">${tips.map(t => `<li><span>${esc(t)}.</span></li>`).join("")}</ul>
  <p class="note"><b>Next: ${plainName(np)}</b> from ${fmtD(lcNext, { day: "numeric", month: "long", timeZone: ctx.tz })}${lny ? ` (Chinese New Year is ${fmtD(lny, { day: "numeric", month: "long", year: undefined })})` : ""}: ${NY.tai === "neutral" && NY.areas.length ? `no clash with your sign, but it ${L.areaRel[NY.areas[0].r]} ${L.pillars[NY.areas[0].k].area}` : esc(nyr.head)}; and ${esc(L.yearGod[NY.god].plain)}.</p>
</section>`;
    }
    const br = ["year", "month", "day", "hour"].filter(k => natalBZ[k]).map(k => { const r = rel(natalBZ[k].branch, yp.branch); return `<li><span class="t">${k} ${BR_ZH[natalBZ[k].branch]}</span><span><span class="chip ${REL_TONE[r]}">${REL_TECH[r]}</span> ${r !== "neutral" ? `${L.pillars[k].area}` : ""}</span></li>`; }).join("");
    return `<section class="panel" data-deep="chinese"><div class="head"><h2>The year pillar &amp; Tai Sui</h2><span class="eyebrow">${yp.zh} ${yp.name} · ${yp.desc}</span></div>
  <p>Year stem ${STEMS_ZH[yp.stem]} is your <b>${Y.god}</b> (${esc(yg.plain)}); the branch's main qi is your <b>${Y.groundGod}</b>. Year element ${Y.yEl} over ${Y.gEl}. ${Y.helps ? `${Y.yEl} is a useful element for a ${Y.bal.strong ? "strong" : "weak"} ${Y.bal.dm} Day Master.` : `${Y.yEl} is not favourable for a ${Y.bal.strong ? "strong" : "weak"} ${Y.bal.dm} Day Master.`}</p>
  <p class="note">Natal year branch ${BR_ZH[me.branch]} (${ANIMALS[me.branch]}) against Tai Sui ${BR_ZH[yp.branch]}: <b>${REL_TECH[Y.tai]}</b>.</p>
  <ul class="rows">${br}</ul>
  <p class="note">Next year pillar ${np.zh} ${np.name} (${np.desc}) from Li Chun, ${fmtD(lcNext, { hour: "2-digit", minute: "2-digit", timeZone: ctx.tz })}: stem = ${NY.god}, Tai Sui relation ${REL_TECH[NY.tai]}${NY.areas.length ? `; ${NY.areas.map(a => `${REL_TECH[a.r].split(" (")[0].toLowerCase()} with natal ${a.k}`).join(", ")}` : ""}. Years switch at Li Chun (Sun 315°) in BaZi; the popular zodiac switches at Chinese New Year${lny ? ` (${fmtD(lny)})` : ""}.</p>
</section>`;
  }

  function pillarsHTML(ctx, plain) {
    const { natalBZ, profile } = ctx;
    const bal = balance(natalBZ), dmI = natalBZ.day.stem, D = L.dayMasters[dmI], dmEl = STEM_EL[dmI];
    const keys = ["year", "month", "day", "hour"].filter(k => natalBZ[k]);
    const bnote = animalBoundary(profile.date, natalBZ);
    const favTxt = bal.fav.map(e => `<b>${e}</b> (${L.elements[e].short})`);
    if (plain) {
      return `<section class="panel"><div class="head"><h2>Your Four Pillars, explained</h2><span class="eyebrow">and the five elements</span></div>
  <p class="note">In the Chinese calendar your birth moment is written as four pillars: year, month, day and hour. Each pillar has two characters: an element on top and an animal below. Eight characters in all, which is why it's also called "the eight characters".</p>
  <div class="pillars xl">${keys.map(k => `<div class="pill${k === "day" ? " me" : ""}"><span class="k">${L.pillars[k].plain}</span><span class="han">${natalBZ[k].zh}</span><small>${plainName(natalBZ[k])}</small></div>`).join("")}</div>
  <ul class="rows">${keys.map(k => `<li><span class="t">${L.pillars[k].title.split(" ")[0]}</span><span><b>${cap(L.pillars[k].plain)}.</b> ${esc(L.pillars[k].what)}${k === "day" ? "" : ` Yours: ${plainName(natalBZ[k])}.`}</span></li>`).join("")}</ul>
  <div class="dmbox"><div class="han big">${STEMS_ZH[dmI]}</div><div>
    <h3>You are ${D.img}</h3>
    <p>Your Day Master is ${yy(natalBZ.day).toLowerCase()}: ${esc(D.nature)}</p>
    <p><b>Your gift:</b> ${esc(D.gift)} <b>Watch:</b> ${esc(D.watch)} <b>What helps you:</b> ${esc(D.needs)}</p></div></div>
  <h3>Your five elements</h3>
  ${bars(bal)}
  <p>${balanceSentence(bal)} ${bal.strong ? `Your ${dmEl} is strong, so you do best when life helps you <i>use</i> that strength: ${andList(favTxt)} bring balance.` : `Your ${dmEl} is on the gentle side, so you do best with support: ${andList(favTxt)} bring balance.`}${bal.missing.length ? ` To bring in what's missing: ${bal.missing.map(e => `for ${e}, ${L.elements[e].add}`).join("; ")}.` : ""}</p>
  <details class="more"><summary>What are the five elements?</summary>
    <ul class="rows">${ELS.map(e => `<li><span class="t">${e}</span><span>${cap(L.elements[e].essence)}. <span class="note">${cap(L.elements[e].season)}, ${L.elements[e].colour}, ${L.elements[e].dir}.</span></span></li>`).join("")}</ul>
    <p class="note">They are phases rather than substances, and they move in two cycles. <b>Feeding:</b> Wood feeds Fire, Fire makes Earth (ash), Earth bears Metal, Metal gathers Water, Water grows Wood. <b>Controlling:</b> Wood parts Earth, Earth dams Water, Water puts out Fire, Fire melts Metal, Metal cuts Wood. Balance matters more than any single element.</p>
  </details>
  ${bnote ? `<p class="note">Born before the solar new year: in the popular zodiac (which switches at Chinese New Year) you may see yourself listed as a ${bnote.popular}. The pillars use the solar year, which makes you a ${ANIMALS[natalBZ.year.branch]}.</p>` : ""}
</section>`;
    }
    const rows = keys.map(k => { const p = natalBZ[k]; return `<tr><td>${p.zh}</td><td>${L.pillars[k].title} · ${p.name}<br><span class="note">${STEMS_ZH[p.stem]} ${yy(p)} · ${BR_ZH[p.branch]} ${BR_EL[p.branch]} ${ANIMALS[p.branch]}${k === "day" ? " · Day Master" : ` · stem is your ${E.tenGod(dmI, p.stem)}`}</span></td><td><span class="chip mute">${L.pillars[k].plain}</span></td></tr>`; }).join("");
    const inter = []; for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const r = rel(natalBZ[keys[i]].branch, natalBZ[keys[j]].branch); if (r !== "neutral" && r !== "same") inter.push(`${keys[i]}–${keys[j]}: ${REL_TECH[r]}`); const sc = stemCombine(natalBZ[keys[i]].stem, natalBZ[keys[j]].stem); if (sc) inter.push(`${keys[i]}–${keys[j]} stems combine (→ ${sc[2]})`); }
    return `<section class="panel" data-deep="chinese"><div class="head"><h2>Eight characters</h2><span class="eyebrow">Day Master ${STEMS_ZH[dmI]} ${E.STEMS[dmI]} · ${yy(natalBZ.day)}</span></div>
  <table class="matrix"><tbody>${rows}</tbody></table>
  ${bars(bal)}
  <p>Strength estimate: support (${dmEl} + ${PRODUCED_BY[dmEl]}) = <b>${Math.round(bal.ratio * 100)}%</b> with the month branch weighted double → <b>${bal.strong ? "strong" : "weak"}</b> Day Master. Useful elements: ${andList(favTxt)}. ${bal.missing.length ? `Missing: ${andList(bal.missing)}.` : "All five present."}</p>
  ${inter.length ? `<p class="note">Natal interactions: ${inter.join("; ")}.</p>` : ""}
  <p class="note">Simplified: counts each stem and each branch's main element; a full reading also weighs hidden stems, seasonal strength and the ten-year luck pillars.${bnote ? ` Born between Li Chun and Chinese New Year (or the reverse): the popular zodiac says ${bnote.popular}, the pillars say ${ANIMALS[natalBZ.year.branch]}.` : ""}</p>
</section>`;
  }

  const cap = x => x ? x[0].toUpperCase() + x.slice(1) : "";

  function peopleHTML(ctx, plain) {
    const { natalBZ, profile, M } = ctx;
    const me = { name: profile.name, bz: natalBZ };
    const list = people.load();
    const cards = list.map((p, i) => {
      let bz; try { bz = chartFromDate(p.date); } catch (e) { return ""; }
      const B = { name: p.name, bz }, c = compat(me, B);
      const pr = L.pairRel[c.ra], yrP = yearFor(bz, M.bz.year);
      const gifts = [...c.aGets.map(e => `${esc(B.name)} brings the ${e} you're missing (${L.elements[e].short})`), ...c.bGets.map(e => `you bring the ${e} ${esc(B.name)} is missing (${L.elements[e].short})`)];
      const body = plain ? `
      <p><b>${pr[0]}.</b> ${esc(pr[1])} <span class="note">${esc(profile.name)} is a ${plainName(natalBZ.year)}, ${esc(B.name)} a ${plainName(bz.year)}.</span></p>
      <p>${dmLine(c, me, B, true)}</p>
      ${["six", "trine"].includes(c.rd) ? `<p><b>Day to day</b> flows easily: your private rhythms fit.</p>` : c.rd === "clash" ? `<p><b>Day to day</b> your rhythms differ. Plan time apart as well as together; it keeps the spark.</p>` : ""}
      ${gifts.length ? `<p>${cap(gifts.join("; "))}.</p>` : ""}
      <p class="note">${esc(B.name)}'s year: the ${plainName(M.bz.year)} is ${esc(L.yearRel[yrP.tai].head)}, and ${esc(L.yearGod[yrP.god].plain)}.</p>` : `
      <ul class="rows">
        <li><span class="t">Years</span><span>${BR_ZH[natalBZ.year.branch]}–${BR_ZH[bz.year.branch]} <span class="chip ${REL_TONE[c.ra]}">${REL_TECH[c.ra]}</span></span></li>
        <li><span class="t">Day branches</span><span>${BR_ZH[natalBZ.day.branch]}–${BR_ZH[bz.day.branch]} <span class="chip ${REL_TONE[c.rd]}">${REL_TECH[c.rd]}</span> <span class="note">partner palace</span></span></li>
        <li><span class="t">Day Masters</span><span>${STEMS_ZH[natalBZ.day.stem]} ${E.STEMS[natalBZ.day.stem]} · ${STEMS_ZH[bz.day.stem]} ${E.STEMS[bz.day.stem]}. ${dmLine(c, me, B, false)}</span></li>
        <li><span class="t">Elements</span><span>${gifts.length ? cap(gifts.join("; ")) : "No missing element filled either way"}. <span class="note">Score ${c.score > 0 ? "+" : ""}${c.score}.</span></span></li>
        <li><span class="t">Chart</span><span class="note">${bz.year.zh} ${bz.month.zh} ${bz.day.zh} · ${esc(B.name)}'s Tai Sui ${REL_TECH[yrP.tai]}, year stem ${yrP.god}. Month pillar from date only.</span></li>
      </ul>`;
      return `<details class="person"><summary><span class="han">${BR_ZH[bz.year.branch]}</span><span class="pn"><b>${esc(p.name)}</b><small>${plainName(bz.year)}${(bn => bn ? ` (popular zodiac: ${bn.popular})` : "")(animalBoundary(p.date, bz))} · ${STEM_EL[bz.day.stem]} Day Master</small></span><span class="chip ${c.score >= 1 ? "ok" : c.score < 0 ? "warn" : "brass"}">${c.verdict}</span></summary>${body}
      <div class="pact"><button class="ghost sm" data-del="${i}">Remove</button></div></details>`;
    }).join("");
    return `<section class="panel"${plain ? "" : ' data-deep="chinese"'}><div class="head"><h2>You and others</h2><span class="eyebrow">compatibility</span></div>
  ${plain ? `<p class="note">Compare your chart with a partner, friend or family member. Only a name and birth date are needed, and they stay on this phone.</p>` : `<p class="note">Year-branch and day-branch relations, Day Master interaction (stem combination or element cycle, with ten gods both ways) and element complement. Friends' charts use birth date only (no hour pillar).</p>`}
  ${cards || `<p class="note">Nobody added yet.</p>`}
  <form class="addp" id="addPerson"><input id="p-name" placeholder="Name" required autocomplete="off"><input id="p-date" type="date" required aria-label="Birth date"><button class="gold sm" type="submit">Add</button></form>
  <div class="pact"><button class="ghost sm" id="shareMe" type="button">Send my card to someone</button><span class="note" id="shareMsg"></span></div>
  ${plain ? `<p class="note">${esc(L.evidence)}</p>` : ""}
</section>`;
  }

  function bind(ctx, rerender) {
    const f = document.getElementById("addPerson");
    if (f) f.onsubmit = e => { e.preventDefault(); const n = document.getElementById("p-name").value.trim(), d = document.getElementById("p-date").value; if (!n || !d) return; const l = people.load(); l.push({ name: n, date: d }); people.save(l); rerender("people"); };
    document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const l = people.load(); l.splice(+b.dataset.del, 1); people.save(l); rerender("people"); });
    const s = document.getElementById("shareMe");
    if (s) s.onclick = async () => {
      // only name + birth date, in the link fragment (never sent to the server)
      const url = location.origin + location.pathname + "#friend=" + btoa(encodeURIComponent(JSON.stringify({ name: ctx.profile.name, date: ctx.profile.date })));
      const msg = document.getElementById("shareMsg");
      try { if (navigator.share) { await navigator.share({ title: "My Daily Sky card", text: "Open this to add me to your Daily Sky compatibility list:", url }); return; } await navigator.clipboard.writeText(url); msg.textContent = "Link copied."; } catch (e) { msg.textContent = url; }
    };
  }
  // #friend=... link: add the person to the list
  function importFromHash() {
    const m = location.hash.match(/friend=([^&]+)/); if (!m) return null;
    try { const p = JSON.parse(decodeURIComponent(atob(m[1]))); if (p.name && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) { const l = people.load(); if (!l.some(x => x.name === p.name && x.date === p.date)) { l.push({ name: String(p.name).slice(0, 40), date: p.date }); people.save(l); } history.replaceState(null, "", location.pathname); return p.name; } } catch (e) { }
    return null;
  }

  return { rel, compat, balance, yearFor, liChun, lunarNewYear, chartFromDate, animalBoundary, yearHTML, pillarsHTML, peopleHTML, bind, importFromHash, people, ANIMALS, L };
})();
if (typeof module === "object" && module.exports) module.exports = ZODIAC;
