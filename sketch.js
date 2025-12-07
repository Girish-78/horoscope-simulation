/* Cosmic Rashi Simulator — Final Refined (DOM init fixed)
   - All DOM created inside setup()
   - No calls to createDiv() / createInput() etc. before setup runs
   - Full simulation: Birth Chart & Live Sky
   - 1:2:1 layout, large wheel, bottom explanation box
   - Geocentric sidereal (Lahiri) approximation in pure JS
*/

// ---------- Globals ----------
let ui = {};
let coordsDB = {};
let planets = [];
let simDate = new Date();
let playing = false;
let playSpeed = 7 * 24 * 60 * 60 * 1000; // days per real second
let ayanamshaDeg = 23.856; // Lahiri-ish default
let view = 'birth'; // 'birth' or 'live'
let headerHeight = 110; // increased header height to give space

// Visual config
const orbitalData = [
  {name:'Sun', period:365.256, symbol:'☉', color:'#FFD740'},
  {name:'Moon', period:27.321661, symbol:'☾', color:'#4FC3F7'},
  {name:'Mercury', period:87.969, symbol:'☿', color:'#B0BEC5'},
  {name:'Venus', period:224.701, symbol:'♀', color:'#FF8A65'},
  {name:'Mars', period:686.98, symbol:'♂', color:'#FF5252'},
  {name:'Jupiter', period:4332.59, symbol:'♃', color:'#FFD180'},
  {name:'Saturn', period:10759.22, symbol:'♄', color:'#BCAAA4'}
];
const zodiacNames = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const zodiacSymbols = ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
const zodiacColorsBright = ['#FFE8E6','#FFF8E1','#E8F7FF','#E6F7EA','#FFF4E0','#F6E7FF','#FFF1F7','#FFF0D9','#ECF8F1','#EAF6FF','#E8F2FF','#F9EEF0'];
const rashiInfo = [
  {element:'Fire', mode:'Cardinal', behavior:'Bold, initiating, energetic', phal:'Initiation, leadership'},
  {element:'Earth', mode:'Fixed', behavior:'Stable, practical, sensual', phal:'Material stability, sustenance'},
  {element:'Air', mode:'Mutable', behavior:'Curious, communicative, flexible', phal:'Trade, communication'},
  {element:'Water', mode:'Cardinal', behavior:'Emotional, nurturing, sensitive', phal:'Home, healing'},
  {element:'Fire', mode:'Fixed', behavior:'Proud, expressive, creative', phal:'Recognition, creativity'},
  {element:'Earth', mode:'Mutable', behavior:'Analytical, service-minded', phal:'Skill, precision'},
  {element:'Air', mode:'Cardinal', behavior:'Balanced, social, diplomatic', phal:'Partnerships, art'},
  {element:'Water', mode:'Fixed', behavior:'Intense, deep, transforming', phal:'Power, transformation'},
  {element:'Fire', mode:'Mutable', behavior:'Adventurous, optimistic', phal:'Learning, travel'},
  {element:'Earth', mode:'Cardinal', behavior:'Disciplined, pragmatic, reserved', phal:'Career, structure'},
  {element:'Air', mode:'Fixed', behavior:'Inventive, humanitarian', phal:'Innovation, networks'},
  {element:'Water', mode:'Mutable', behavior:'Introspective, spiritual', phal:'Compassion, inner growth'}
];

// ---------- Utilities ----------
const jd2000 = 2451545.0;
function dateToJD_UTC(d){
  const Y = d.getUTCFullYear();
  let M = d.getUTCMonth() + 1;
  const D = d.getUTCDate() + d.getUTCHours()/24 + d.getUTCMinutes()/1440 + d.getUTCSeconds()/86400;
  let y = Y, m = M;
  if(m <= 2){ y -= 1; m += 12; }
  const A = Math.floor(y/100);
  const B = 2 - A + Math.floor(A/4);
  const JD = Math.floor(365.25*(y+4716)) + Math.floor(30.6001*(m+1)) + D + B - 1524.5;
  return JD;
}
function meanLongitudeApprox(name, jd){
  const days = jd - jd2000;
  let base=0, rate=0;
  switch(name){
    case 'Sun': base=280.46061837; rate=360.0/365.256; break;
    case 'Moon': base=218.31664563; rate=360.0/27.321661; break;
    case 'Mercury': base=252.25032350; rate=360.0/87.969; break;
    case 'Venus': base=181.97970850; rate=360.0/224.701; break;
    case 'Mars': base=293.73733400; rate=360.0/686.98; break;
    case 'Jupiter': base=34.39644051; rate=360.0/4332.59; break;
    case 'Saturn': base=49.95424423; rate=360.0/10759.22; break;
    default: base=0; rate=0;
  }
  let lon = (base + rate * days) % 360;
  if(lon < 0) lon += 360;
  if(name === 'Moon'){
    lon += 6.2886 * Math.sin((134.963 + 13.064993 * days) * Math.PI/180);
  }
  return (lon + 360) % 360;
}
function approxLSTdeg(jd, lon){
  const T = (jd - 2451545.0) / 36525.0;
  let GMST = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T*T - (T*T*T)/38710000.0;
  GMST = (GMST % 360 + 360) % 360;
  let LST = (GMST + lon) % 360;
  if(LST < 0) LST += 360;
  return LST;
}
function approximateAscendant(jd, lat, lon){
  const e = 23.4392911111 * Math.PI/180.0;
  const LSTdeg = approxLSTdeg(jd, lon);
  const H = LSTdeg * Math.PI/180.0;
  const phi = lat * Math.PI/180.0;
  const num = Math.sin(H)*Math.cos(e) - Math.tan(phi)*Math.sin(e);
  const den = Math.cos(H);
  let lam = Math.atan2(num, den) * 180/Math.PI;
  lam = (lam + 360) % 360;
  return lam;
}
function lonToAngle(lonDeg){ return (lonDeg * Math.PI/180.0) - Math.PI/2; }

// ---------- UP districts DB ----------
function buildCoordsDB(){
  coordsDB = {
    "Agra":[27.1667,78.0833],"Aligarh":[27.5000,79.6667],"Ambedkar Nagar":[26.6667,82.8000],
    "Amethi":[26.1333,81.8333],"Amroha":[28.9000,78.5167],"Auraiya":[26.4833,79.7500],
    "Ayodhya":[26.8000,82.2333],"Azamgarh":[26.0500,83.2167],"Baghpat":[28.9833,77.2000],
    "Bahraich":[27.5667,81.6333],"Ballia":[25.7333,84.1833],"Banda":[25.3333,80.3667],
    "Barabanki":[26.9333,81.2167],"Bareilly":[28.3667,79.4500],"Basti":[26.8000,82.7667],
    "Bijnor":[29.3833,79.1833],"Budaun":[28.0333,79.1667],"Bulandshahr":[28.4000,77.9000],
    "Chandauli":[25.3833,83.3500],"Chitrakoot":[25.2000,80.8833],"Deoria":[26.3833,83.7000],
    "Etah":[27.5833,78.6667],"Etawah":[26.7833,79.0333],"Farrukhabad":[27.4000,79.6167],
    "Fatehpur":[25.9167,80.8667],"Firozabad":[27.1500,78.4000],"Ghaziabad":[28.6667,77.4667],
    "Ghazipur":[25.5667,83.5833],"Gonda":[27.4667,82.0167],"Gorakhpur":[26.7500,83.4000],
    "Hamirpur":[25.9667,80.2000],"Hardoi":[27.3833,80.1667],"Hathras":[27.6000,78.1000],
    "Jaunpur":[25.7667,82.7333],"Jhansi":[25.4500,78.6167],"Kannauj":[27.0500,79.9667],
    "Kanpur Nagar":[26.4667,80.4000],"Kanpur Dehat":[26.5500,79.9667],"Kasganj":[27.7500,78.6500],
    "Kaushambi":[25.4500,81.4000],"Kushinagar":[26.7500,83.8667],"Lakhimpur Kheri":[27.9000,81.0000],
    "Lalitpur":[24.3667,78.4667],"Lucknow":[26.9167,80.9833],"Maharajganj":[27.4000,83.8167],
    "Mahoba":[25.3000,79.9167],"Mainpuri":[27.2333,79.0500],"Mathura":[27.4667,77.6833],
    "Mau":[25.9500,83.6000],"Meerut":[29.0167,77.7500],"Mirzapur":[25.1667,82.6167],
    "Moradabad":[28.8333,78.7667],"Muzaffarnagar":[29.4667,77.7333],"Pilibhit":[28.6333,79.8500],
    "Pratapgarh":[25.5667,81.9833],"Prayagraj":[25.4667,81.9000],"Rae Bareli":[26.2333,81.2667],
    "Rampur":[28.8000,79.0833],"Saharanpur":[29.9667,77.3833],"Sambhal":[28.5833,78.6167],
    "Sant Kabir Nagar":[26.7833,83.0000],"Shahjahanpur":[27.9000,79.9500],"Shamli":[29.1667,77.5333],
    "Shravasti":[27.8000,81.6333],"Siddharthnagar":[27.4500,83.0500],"Sitapur":[27.5833,80.6500],
    "Sonbhadra":[24.8000,83.6000],"Sultanpur":[26.2500,82.0000],"Unnao":[26.5500,80.4667],
    "Varanasi":[25.3333,83.0000],"Lucknow City":[26.8467,80.9462],"Kanpur City":[26.4499,80.3319],
    "Varanasi City":[25.3176,82.9739]
  };
}

// ---------- Planets ----------
function buildPlanets(){
  planets = orbitalData.map(o => ({ name:o.name, symbol:o.symbol, color:o.color, period:o.period, lon:0 }));
}

// ---------- Compute positions ----------
function computePlanetPositions(date){
  if(!date) date = simDate;
  const jd = dateToJD_UTC(date);
  if(ui && ui.ayanSlider && typeof ui.ayanSlider.value === 'function'){
    ayanamshaDeg = Number(ui.ayanSlider.value());
  }
  planets.forEach(p=>{
    const trop = meanLongitudeApprox(p.name, jd);
    let sid = (trop - ayanamshaDeg) % 360;
    if(sid < 0) sid += 360;
    p.lon = sid;
  });
}

// ---------- Chart info ----------
function computeChartInfo(date){
  if(!date) date = simDate;
  const jd = dateToJD_UTC(date);
  let lat = 26.8467, lon = 80.9462;
  if(ui && ui.latBox && typeof ui.latBox.value === 'function') lat = parseFloat(ui.latBox.value()) || lat;
  if(ui && ui.lonBox && typeof ui.lonBox.value === 'function') lon = parseFloat(ui.lonBox.value()) || lon;
  computePlanetPositions(date);
  const sun = planets.find(p=>p.name==='Sun'), moon = planets.find(p=>p.name==='Moon');
  const sunLon = sun ? sun.lon : 0, moonLon = moon ? moon.lon : 0;
  const sunIndex = Math.floor(sunLon/30), moonIndex = Math.floor(moonLon/30);
  const ascTrop = approximateAscendant(jd, lat, lon);
  let ascSid = (ascTrop - ayanamshaDeg) % 360; if(ascSid < 0) ascSid += 360;
  const ascIndex = Math.floor(ascSid/30);
  const placements = {}; planets.forEach(p=>placements[p.name] = Math.floor(p.lon/30));
  const preds = [
    `Sun in ${zodiacNames[sunIndex]} — core identity & vitality.`,
    `Moon in ${zodiacNames[moonIndex]} — emotional tendencies.`,
    `Ascendant: ${zodiacNames[ascIndex]} — outward persona and approach.`
  ];
  return { sunLon, moonLon, sunIndex, moonIndex, ascSid, ascIndex, placements, preds, lat, lon };
}

// ---------- UI (DOM creation only inside setup) ----------
function setupUI(){
  // create container
  ui.container = createDiv().style('position','absolute').style('left','12px').style('top', headerHeight + 12 + 'px');

  // Left panel width 25% (min 260)
  const leftWidth = Math.max(260, Math.floor(windowWidth * 0.25));
  ui.leftBox = createDiv().parent(ui.container).style('width', leftWidth + 'px').style('padding','12px')
    .style('background','#04243A').style('color','#fff').style('border-radius','10px').style('box-shadow','0 8px 24px rgba(0,0,0,0.5)');
  ui.leftBox.child(createElement('h3','Individual Data').style('color','#FFD54F').style('margin','4px 0'));

  ui.name = createInput('').attribute('placeholder','Full Name'); ui.name.style('width',(leftWidth-20)+'px'); ui.leftBox.child(ui.name);
  ui.leftBox.child(createP('DOB (DD MM YYYY)').style('color','#B3E5FC'));
  ui.dd = createInput('01'); ui.mm = createInput('01'); ui.yyyy = createInput('2000');
  ui.dd.size(54); ui.mm.size(54); ui.yyyy.size(leftWidth-160);
  ui.leftBox.child(ui.dd); ui.leftBox.child(ui.mm); ui.leftBox.child(ui.yyyy);

  ui.leftBox.child(createP('Time (HH MM) AM/PM').style('color','#B3E5FC'));
  ui.hh = createInput('06'); ui.min = createInput('30'); ui.ampm = createSelect();
  ui.hh.size(54); ui.min.size(54); ui.ampm.option('AM'); ui.ampm.option('PM'); ui.ampm.selected('AM');
  ui.leftBox.child(ui.hh); ui.leftBox.child(ui.min); ui.leftBox.child(ui.ampm);

  ui.leftBox.child(createP('Place (select district)').style('color','#B3E5FC'));
  ui.city = createSelect(); ui.city.style('width',(leftWidth-20)+'px');
  ui.city.option('Select District / City'); Object.keys(coordsDB).sort().forEach(k=>ui.city.option(k));
  ui.leftBox.child(ui.city);

  ui.leftBox.child(createP('Lat / Lon (auto)').style('color','#B3E5FC'));
  ui.latBox = createInput('26.8467'); ui.lonBox = createInput('80.9462');
  ui.latBox.style('width',(leftWidth/2 - 10)+'px'); ui.lonBox.style('width',(leftWidth/2 - 10)+'px');
  ui.leftBox.child(ui.latBox); ui.leftBox.child(ui.lonBox);

  ui.birthBtn = createButton('Birth Chart').mousePressed(()=> openView('birth'))
    .style('background','#FF7043').style('color','#fff').style('padding','8px 10px').style('margin','6px');
  ui.leftBox.child(ui.birthBtn);
  ui.liveBtn = createButton('Live Sky').mousePressed(()=> openView('live'))
    .style('background','#42A5F5').style('color','#fff').style('padding','8px 10px').style('margin','6px');
  ui.leftBox.child(ui.liveBtn);

  ui.leftBox.child(createP('Live Controls').style('color','#FFE082'));
  ui.playBtn = createButton('Play').mousePressed(()=> { playing = true; }).style('background','#66BB6A').style('color','#fff').style('margin','6px');
  ui.pauseBtn = createButton('Pause').mousePressed(()=> { playing = false; }).style('background','#EF5350').style('color','#fff').style('margin','6px');
  ui.refreshBtn = createButton('Refresh').mousePressed(()=> { syncToNow(); }).style('background','#AB47BC').style('color','#fff').style('margin','6px');
  ui.leftBox.child(ui.playBtn); ui.leftBox.child(ui.pauseBtn); ui.leftBox.child(ui.refreshBtn);

  ui.leftBox.child(createP('Speed (Live)').style('color','#B3E5FC'));
  ui.speedSlider = createSlider(1,30,7,1).style('width',(leftWidth-24)+'px');
  ui.leftBox.child(ui.speedSlider);

  ui.leftBox.child(createP('Sidereal offset (Lahiri) °').style('color','#B3E5FC'));
  ui.ayanSlider = createSlider(22.5,24.5,ayanamshaDeg,0.001).style('width',(leftWidth-24)+'px');
  ui.leftBox.child(ui.ayanSlider);

  ui.dateBox = createP('Date: -').style('color','#ffffff'); ui.leftBox.child(ui.dateBox);

  ui.city.changed(()=> {
    const c = ui.city.value();
    if(coordsDB[c]) { ui.latBox.value(coordsDB[c][0]); ui.lonBox.value(coordsDB[c][1]); }
  });

  positionDOM();
}
function positionDOM(){ if(ui && ui.container) ui.container.position(12, headerHeight + 12); }

// ---------- Layout (1:2:1) with max wheel (shifted down) ----------
function getLayoutDimensions(){
  const margin = 20;
  const usableHeight = height - headerHeight - 40;
  const leftW = Math.max(260, Math.floor(width * 0.25));
  const rightW = leftW;
  const centerW = width - leftW - rightW - margin*4;
  const centerX = leftW + margin + centerW/2;
  const centerY = headerHeight + 40 + usableHeight/2 + 10; // shifted down
  const centerR = Math.min(centerW * 0.44, usableHeight * 0.44);
  return { leftW, rightW, centerW, centerX, centerY, centerR, margin };
}

// ---------- Views ----------
function openView(v){
  view = v;
  if(v === 'birth'){ playing = false; computeFromInput(); }
  else { syncToNow(); playing = true; }
}

// ---------- Inputs -> simDate ----------
function computeFromInput(){
  if(!ui) return;
  const dd = parseInt(ui.dd.value()) || 1;
  const mm = parseInt(ui.mm.value()) || 1;
  const yyyy = parseInt(ui.yyyy.value()) || 2000;
  let hh = parseInt(ui.hh.value()) || 0;
  const mn = parseInt(ui.min.value()) || 0;
  const ampm = ui.ampm.value ? ui.ampm.value() : 'AM';
  if(ampm === 'PM' && hh < 12) hh += 12;
  if(ampm === 'AM' && hh === 12) hh = 0;
  const dLocal = new Date(yyyy, mm-1, dd, hh, mn, 0);
  simDate = new Date(dLocal.getTime());
  computePlanetPositions(simDate);
  if(ui && ui.dateBox) ui.dateBox.html('Date: ' + simDate.toString());
}
function syncToNow(){ simDate = new Date(); computePlanetPositions(simDate); if(ui && ui.dateBox) ui.dateBox.html('Date: ' + simDate.toString()); }

// ---------- p5 setup/draw ----------
function setup(){
  createCanvas(windowWidth, windowHeight);
  textFont('Georgia');
  // build data and UI after p5 DOM is ready
  buildCoordsDB();
  buildPlanets();
  computePlanetPositions(simDate);
  setupUI(); // <-- DOM creation happens here (inside setup)
  openView('birth');
  frameRate(60);
}
function windowResized(){ resizeCanvas(windowWidth, windowHeight); positionDOM(); }
function draw(){
  background('#04102A');
  drawHeader();

  if(ui && ui.speedSlider && typeof ui.speedSlider.value === 'function'){
    const s = Number(ui.speedSlider.value()); playSpeed = s * 24 * 60 * 60 * 1000;
  }
  if(ui && ui.ayanSlider && typeof ui.ayanSlider.value === 'function'){
    ayanamshaDeg = Number(ui.ayanSlider.value());
  }

  if(view === 'birth') drawBirthChartPage();
  else drawLiveSkyPage();

  if(playing && view === 'live'){
    const dt = deltaTime || (1000/60);
    simDate = new Date(simDate.getTime() + (playSpeed * dt / 1000.0));
    computePlanetPositions(simDate);
    if(ui && ui.dateBox) ui.dateBox.html('Date: ' + simDate.toString());
  }
}

// ---------- Header ----------
function drawHeader(){
  push();
  textAlign(CENTER);
  fill('#FFD54F'); textStyle(BOLD); textSize(36); text('Cosmic Rashi Simulator', width/2, 40);
  textSize(14); fill('#ffffffcc'); textStyle(NORMAL);
  text('Interactive Vedic Astrology & Astronomy Correlation (Sidereal Zodiac)', width/2, 68);
  pop();
}

// ---------- Birth Chart ----------
function drawBirthChartPage(){
  computePlanetPositions(simDate);
  const L = getLayoutDimensions();

  push(); translate(L.centerX, L.centerY);
  for(let i=0;i<12;i++){
    const start = radians(i*30 - 90), end = radians((i+1)*30 - 90);
    fill(zodiacColorsBright[i]); stroke('#ffffff10'); strokeWeight(1);
    arc(0,0, L.centerR*2.6, L.centerR*2.6, start, end, PIE);

    const mid = radians(i*30 + 15 - 90);
    const nx = (L.centerR * 0.92) * cos(mid), ny = (L.centerR * 0.92) * sin(mid);
    noStroke(); fill('#032'); textSize(14); textAlign(CENTER,CENTER); text(zodiacNames[i], nx, ny);

    const sx = (L.centerR * 1.46) * cos(mid), sy = (L.centerR * 1.46) * sin(mid);
    textSize(28); fill('#062A3A'); text(zodiacSymbols[i], sx, sy);
  }

  const orbitBase = L.centerR * 0.95;
  const orbitStep = (orbitBase - (L.centerR * 0.25)) / planets.length;
  planets.forEach((p, idx) => {
    stroke('#ffffff11'); noFill(); strokeWeight(1.2);
    const r = orbitBase - idx * orbitStep;
    ellipse(0,0, r*2, r*2);
  });

  noStroke(); fill('#FFD740'); ellipse(0,0,44,44); fill('#021a40'); textAlign(CENTER,CENTER); textSize(14); text('Sun',0,0);

  const info = computeChartInfo(simDate);
  planets.forEach((p, idx) => {
    const r = orbitBase - idx * orbitStep;
    const ang = lonToAngle(p.lon);
    const x = r * cos(ang), y = r * sin(ang);
    const inSun = Math.floor(p.lon/30) === info.sunIndex;
    const inMoon = Math.floor(p.lon/30) === info.moonIndex;
    const inAsc = Math.floor(p.lon/30) === info.ascIndex;
    if(inAsc){ noStroke(); fill('#FFD54FAA'); ellipse(x,y,62,62); }
    else if(inSun){ noStroke(); fill('#FFAB4088'); ellipse(x,y,48,48); }
    else if(inMoon){ noStroke(); fill('#4FC3F788'); ellipse(x,y,44,44); }
    noStroke(); fill(p.color); ellipse(x,y,32,32);
    fill('#021a40'); textSize(16); textAlign(CENTER,CENTER); text(p.symbol, x, y-1);
    fill('#ffffff'); textSize(11); textAlign(CENTER); text(p.name, x, y+26);
  });

  [info.sunIndex, info.moonIndex, info.ascIndex].forEach((idx, i)=>{
    if(typeof idx === 'number'){
      push();
      const start = radians(idx*30 - 90), end = radians((idx+1)*30 - 90);
      noFill(); stroke(i===2? '#FFD54F' : (i===0? '#FF7043' : '#4FC3F7')); strokeWeight(4);
      arc(0,0, L.centerR*2.72, L.centerR*2.72, start, end, OPEN);
      pop();
    }
  });
  pop();

  const infoBoxX = width - L.rightW - L.margin;
  const infoBoxY = headerHeight + 12;
  const infoBoxW = L.rightW;
  const infoBoxH = height - headerHeight - 40 - 150;
  drawInfoBox(infoBoxX, infoBoxY, infoBoxW, infoBoxH, info, 'Birth Chart');
  drawExplanationBox(L);
}

// ---------- Live Sky ----------
function drawLiveSkyPage(){
  computePlanetPositions(simDate);
  const L = getLayoutDimensions();

  push(); translate(L.centerX, L.centerY);
  for(let i=0;i<12;i++){
    const start = radians(i*30 - 90), end = radians((i+1)*30 - 90);
    noStroke(); fill(zodiacColorsBright[i]); arc(0,0, L.centerR*2.6, L.centerR*2.6, start, end, PIE);
    const mid = radians(i*30 + 15 - 90);
    const sx = (L.centerR * 1.46) * cos(mid), sy = (L.centerR * 1.46) * sin(mid);
    fill('#062A3A'); textSize(26); textAlign(CENTER,CENTER); text(zodiacSymbols[i], sx, sy);
    const nameX = (L.centerR * 1.18) * cos(mid), nameY = (L.centerR * 1.18) * sin(mid);
    fill('#072F44'); textSize(12); textAlign(CENTER,CENTER); text(zodiacNames[i], nameX, nameY);
  }
  pop();

  const orbitBase = L.centerR * 0.95;
  const orbitStep = (orbitBase - (L.centerR * 0.25)) / planets.length;
  push(); translate(L.centerX, L.centerY);
  planets.forEach((p, idx) => {
    stroke('#ffffff11'); noFill();
    const r = orbitBase - idx * orbitStep;
    strokeWeight(1.2); ellipse(0,0, r*2, r*2);
    const ang = lonToAngle(p.lon);
    const x = r * cos(ang), y = r * sin(ang);
    const info = computeChartInfo(simDate);
    const inSun = Math.floor(p.lon/30) === info.sunIndex;
    const inMoon = Math.floor(p.lon/30) === info.moonIndex;
    const inAsc = Math.floor(p.lon/30) === info.ascIndex;
    if(inAsc){ noStroke(); fill('#FFD54FAA'); ellipse(x,y,62,62); }
    else if(inSun){ noStroke(); fill('#FFAB4088'); ellipse(x,y,48,48); }
    else if(inMoon){ noStroke(); fill('#4FC3F788'); ellipse(x,y,44,44); }
    noStroke(); fill(p.color); ellipse(x,y,32,32);
    fill('#021a40'); textAlign(CENTER,CENTER); textSize(16); text(p.symbol, x, y-1);
    fill('#ffffff'); textSize(11); textAlign(CENTER); text(p.name, x, y+26);
  });
  pop();

  const info = computeChartInfo(simDate);
  const infoBoxX = width - L.rightW - L.margin;
  const infoBoxY = headerHeight + 12;
  const infoBoxW = L.rightW;
  const infoBoxH = height - headerHeight - 40 - 150;
  drawInfoBox(infoBoxX, infoBoxY, infoBoxW, infoBoxH, info, 'Live Sky');
  drawExplanationBox(L);
}

// ---------- Info Box (right) ----------
function drawInfoBox(x,y,w,h, info, title){
  push();
  fill('#061a2b'); stroke('#ffffff11'); rect(x,y,w,h,12);
  fill('#FFCC80'); textSize(16); textStyle(BOLD); textAlign(LEFT);
  text(title || 'Horoscope Details', x+16, y+28);

  fill('#fff'); textSize(13); textStyle(NORMAL);
  const left = x+18; let ty = y+58; const gap = 24;
  const nameVal = (ui && ui.name && typeof ui.name.value === 'function') ? ui.name.value() || '(Name)' : '(Name)';
  const placeVal = (ui && ui.city && typeof ui.city.value === 'function') ? ui.city.value() : '';
  const latVal = (ui && ui.latBox && typeof ui.latBox.value === 'function') ? parseFloat(ui.latBox.value()).toFixed(4) : '26.8467';
  const lonVal = (ui && ui.lonBox && typeof ui.lonBox.value === 'function') ? parseFloat(ui.lonBox.value()).toFixed(4) : '80.9462';

  const bullets = [
    `Name: ${nameVal}`,
    `Date/Time: ${simDate.toLocaleString()}`,
    `Place: ${placeVal}`,
    `Coords: ${latVal}°, ${lonVal}°`,
    `Sun Rashi: ${zodiacNames[info.sunIndex]} (${zodiacSymbols[info.sunIndex]})`,
    `Moon Rashi: ${zodiacNames[info.moonIndex]} (${zodiacSymbols[info.moonIndex]})`,
    `Ascendant (Lagna): ${zodiacNames[info.ascIndex]} (${zodiacSymbols[info.ascIndex]})`,
    `Ayanamsha (Lahiri): ${ayanamshaDeg.toFixed(4)}°`
  ];
  bullets.forEach((b,i)=>{ fill('#81D4FA'); text('•', left, ty + i*gap); fill('#ffffff'); text(b, left+16, ty + i*gap); });

  let extraY = ty + bullets.length*gap + 16;
  fill('#FFECB3'); textSize(14); textStyle(BOLD); text('Rashi Info & Phaladesh:', left, extraY);
  fill('#fff9c4'); textSize(13); textStyle(NORMAL);
  let lineY = extraY + 22;
  const show = [
    {role:'Sun', idx: info.sunIndex},
    {role:'Moon', idx: info.moonIndex},
    {role:'Asc', idx: info.ascIndex}
  ];
  show.forEach(s=>{
    if(typeof s.idx === 'number'){
      const m = rashiInfo[s.idx];
      text(`${s.role}: ${zodiacNames[s.idx]} — Element: ${m.element}; Mode: ${m.mode}`, left, lineY, w-36); lineY += 18;
      text(`Behavior: ${m.behavior}. Phaladesh: ${m.phal}.`, left, lineY, w-36); lineY += 22;
    }
  });

  fill('#FFCC80'); textStyle(BOLD); text('Quick Predictions:', left, lineY + 6);
  fill('#fff'); textStyle(NORMAL); let pY = lineY + 26;
  (info.preds || []).forEach((p, idx)=>{ text((idx+1)+'. ' + p, left, pY + idx*20, w-36); });

  pop();
}

// ---------- Bottom explanation rectangle (Deep Blue + Gold text) ----------
function drawExplanationBox(L){
  const margin = L.margin;
  const x = L.centerX - (L.centerW/2) + L.centerW*0.12;
  const w = L.centerW * 0.88 + L.rightW - L.margin;
  const h = 140;
  const y = height - h - 18;
  push();
  fill('#001e3c'); stroke('#ffd36b33'); strokeWeight(1);
  rect(x, y, w, h, 12);
  fill('#ffd36b'); textSize(14); textStyle(BOLD); textAlign(LEFT);
  text('Quick Technical Terms (simple):', x + 16, y + 24);
  textSize(12); textStyle(NORMAL);
  const left = x + 16;
  let ty = y + 46;
  const gap = 20;
  const lines = [
    {term:'Lahiri (Ayanamsha)', desc:'A fixed angle used in Indian sidereal zodiac to convert tropical positions to sidereal (used here).'},
    {term:'Sun Rashi', desc:'The zodiac sign where the Sun is placed — shows core identity, life direction and vitality.'},
    {term:'Moon Rashi', desc:'The zodiac sign where the Moon is placed — shows emotions, instincts and mind.'},
    {term:'Ascendant (Lagna)', desc:'The sign rising at birth time — represents your outward personality and first impressions.'}
  ];
  lines.forEach((ln, i) => {
    fill('#ffd36b'); textStyle(BOLD); text(ln.term + ':', left, ty); ty += 14;
    fill('#fff1d6'); textStyle(NORMAL); text(ln.desc, left, ty, w - 40); ty += gap;
  });
  pop();
}

// ---------- Init helpers ----------
function mousePressed(){ /* reserved */ }
function keyPressed(){ if(key === ' ') playing = !playing; }
