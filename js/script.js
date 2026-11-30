/* ===== ข้อมูลบทกวี: [ต้นวรรค, คำท้ายวรรค] ===== */
const POEM = [
  [["พร้อมเบญจางคประดิษฐ์สฤษฏิ","สดุดี"],["กายจิตวจีไตร","ทวาร"]],
  [["ไหว้คุณองค์พระสุคตอนาวรณ","ญาณ"],["ยอดศาสดาจารย์","มุนี"]],
  [["อีกคุณสุนทรธรรมคัมภิร","วิธี"],["พุทธพจน์ประชุมตรี","ปิฎก"]],
  [["ทั้งคุณสงฆพิสุทธศาสน","ดิลก"],["สัมพุทธสาวก","นิกร"]],
  [["ขอน้อมคุณพระคเณศวิเศษ","ศิลปธร"],["เวทางคบวร","กวี"]],
  [["เป็นเจ้าแห่งวิทยาวราภรณ","ศรี"],["สุนทรสุวาที","วิธาน"]],
  [["สรวมชีพหัตถประณาม ณ เบื้องพระ","บทมาลย์"],["หมายโพธิสมภาร","พระองค์"]],
  [["สมเด็จอัครมหาจุฑาธิปพระ","มง"],["กุฎเกล้าพิสิฐพงศ์","กษัตริย์"]],
  [["บานบำเทิงพระเถลิงถวัลย","อธิปัตย์"],["ที่หกดิลกรัฐ","ประชา"]]
];
const WORDS = POEM.flat().map(l => l[1]);          // คำตัวเลือกทั้งหมดมาจากบทกวี
const ALL_Q = POEM.flatMap((s, i) => [{s: i, l: 0}, {s: i, l: 1}]);

/* ===== ค่าตั้งต้น (ปรับได้) ===== */
const ROUNDS = 12;        // จำนวนข้อ
const TIME = 20;          // วินาทีต่อข้อ
const STREAK_ITEM = 3;    // ตอบถูกติดกันกี่ข้อถึงได้ไอเทม
const ICONS = ["▲", "◆", "●", "■"];

const $ = id => document.getElementById(id);
let correctCount = 0, bestStreak = 0, queue, idx, score, streak, items, wrong, total, cur, locked, tStart, raf, startedMusic = false;

/* ===== เสียง & เพลง (WebAudio ไม่ต้องใช้ไฟล์) ===== */
let ac, master, muted = false, step = 0, musicTimer, mode = "game";
function initAudio() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
}
function tone(f, t, d, type = "square", v = .08) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d);
}
const N = n => 440 * Math.pow(2, (n - 9) / 12); // 0 = C4
const LEAD = [12,16,19,16, 14,17,21,17, 12,16,19,24, 21,19,16,14];
const BASS = [0,0,7,7, 5,5,7,7];
const WIN = [12,16,19,24, 19,24,28,24, 17,21,24,29, 28,24,21,19];
function music() {
  if (!ac || muted) return;
  const t = ac.currentTime + .05, s = step % 16;
  if (mode === "win") {                       // เพลงฉลองชัยชนะ
    tone(N(WIN[s]), t, .18, "square", .05);
    tone(N(WIN[s] + 12), t, .1, "triangle", .04);
    if (s % 4 === 0) { tone(N(WIN[s] - 12), t, .5, "triangle", .13); tone(80, t, .12, "sine", .3); }
    if (s % 2 === 1) tone(6000, t, .03, "square", .015);
    step++; return;
  }
  tone(N(LEAD[s]), t, .16, "square", .035);
  if (s % 2 === 0) tone(N(BASS[(s / 2) | 0] - 12), t, .3, "triangle", .12);
  if (s % 4 === 0) tone(90, t, .1, "sine", .25);
  step++;
}
function startMusic() { initAudio(); ac.resume(); if (!musicTimer) musicTimer = setInterval(music, 150); }
function sfx(kind) {
  if (!ac || muted) return; const t = ac.currentTime;
  if (kind === "ok") [0,4,7,12].forEach((n, i) => tone(N(n + 12), t + i * .07, .2, "square", .09));
  if (kind === "no") { tone(180, t, .25, "sawtooth", .1); tone(120, t + .15, .3, "sawtooth", .1); }
  if (kind === "item") [0,5,9,12,17].forEach((n, i) => tone(N(n + 12), t + i * .06, .25, "triangle", .14));
  if (kind === "win") {                       // แฟนแฟร์ตอนชนะ
    [[0,0],[4,.12],[7,.24],[12,.36],[7,.52],[12,.62],[16,.78]].forEach(([n, d]) =>
      { tone(N(n + 12), t + d, .35, "square", .1); tone(N(n), t + d, .35, "triangle", .1); });
    [12,16,19,24].forEach(n => tone(N(n + 12), t + .95, 1.1, "square", .07));
  }
  if (kind === "tick") tone(900, t, .05, "square", .05);
}
$("muteBtn").onclick = () => { muted = !muted; $("muteBtn").textContent = muted ? "🔇" : "🔊"; };

/* ===== ตัวช่วย ===== */
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.remove("active")); $(id).classList.add("active"); }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1800); }
function confetti(n = 40) {
  const box = $("confetti"), cols = ["#ffc83d","#ff5d73","#3ddc97","#4cc9f0","#9b7bff"];
  for (let i = 0; i < n; i++) {
    const e = document.createElement("i");
    e.style.cssText = `left:${Math.random()*100}%;background:${cols[i%5]};--dx:${(Math.random()-.5)*300}px;--r:${Math.random()*900}deg;animation-duration:${1.4+Math.random()*1.4}s`;
    box.appendChild(e); setTimeout(() => e.remove(), 3000);
  }
}
function hud() {
  $("score").textContent = score; $("streak").textContent = streak; $("itemCount").textContent = items;
  $("qNo").textContent = Math.min(idx + 1, total); $("qTotal").textContent = total;
  updateItemBtn();
}
function updateItemBtn() {
  const can = items > 0 && wrong.length > 0 && !locked;
  $("itemBtn").disabled = !can; $("itemBtn").classList.toggle("ready", can);
}

function wrongFx() {
  const r = document.documentElement, f = $("flash");
  r.classList.remove("screen-shake"); f.classList.remove("on"); void f.offsetWidth;
  r.classList.add("screen-shake"); f.classList.add("on");
  if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  setTimeout(() => { r.classList.remove("screen-shake"); f.classList.remove("on"); }, 900);
}

/* ===== เริ่มเกม ===== */
function playerName() {
  let n = $("nameInput").value.trim().slice(0, 16);
  if (!n) n = "นักเรียน" + (100 + Math.random() * 900 | 0);
  $("nameInput").value = n; try { localStorage.setItem("poemName", n); } catch (e) {}
  return n;
}
try { $("nameInput").value = localStorage.getItem("poemName") || ""; } catch (e) {}

function renderBoard(ol, netEl, res, mineT) {
  ol.innerHTML = ""; netEl.textContent = res.online ? "🌐 ออนไลน์" : "💾 เฉพาะเครื่องนี้";
  if (!res.list.length) { ol.innerHTML = '<li class="empty">ยังไม่มีใครเล่น มาเป็นคนแรกกัน!</li>'; return; }
  res.list.forEach((e, i) => {
    const li = document.createElement("li"); if (e.t === mineT) li.classList.add("me");
    li.style.animationDelay = i * .06 + "s";
    const r = document.createElement("span"); r.textContent = ["🥇", "🥈", "🥉"][i] || (i + 1);
    const n = document.createElement("span"); n.className = "nm"; n.textContent = e.name;   // textContent กัน XSS
    const s = document.createElement("span"); s.className = "sc"; s.textContent = e.score;
    li.append(r, n, s); ol.appendChild(li);
  });
}
async function openBoard() {
  show("boardScreen"); $("boardList").innerHTML = '<li class="empty">กำลังโหลด…</li>';
  renderBoard($("boardList"), $("boardNet"), await LB.top(10));
}

function startGame() {
  playerName();
  startMusic(); mode = "game"; step = 0;
  queue = shuffle(ALL_Q).slice(0, ROUNDS).map(q => ({...q, retry: false}));
  total = queue.length; correctCount = 0; bestStreak = 0; idx = 0; score = 0; streak = 0; items = 0; wrong = []; locked = true;
  $("hud").hidden = false; show("gameScreen"); loadQ();
}

function loadQ() {
  cancelAnimationFrame(raf);
  cur = queue[idx]; locked = false;
  const st = POEM[cur.s];
  const card = $("poemCard"); card.className = "poem-card"; void card.offsetWidth;
  $("qTag").textContent = cur.retry ? "⏪ ย้อนเวลา! แก้ตัวอีกที" : "เติมคำท้ายวรรค";
  $("qTag").classList.toggle("retry", cur.retry);
  [0, 1].forEach(l => {
    const [head, tail] = st[l];
    $("line" + (l + 1)).innerHTML = l === cur.l
      ? `${head}<span class="blank" id="blank">${"?".repeat(3)}</span>` : head + tail;
  });
  const ans = st[cur.l][1];
  const opts = shuffle([ans, ...shuffle(WORDS.filter(w => w !== ans)).slice(0, 3)]);
  const box = $("choices"); box.innerHTML = "";
  opts.forEach((w, i) => {
    const b = document.createElement("button");
    b.className = "choice"; b.dataset.w = w;
    b.innerHTML = `<span class="k">${ICONS[i]}</span><span>${w}</span>`;
    b.onclick = () => answer(w, b);
    box.appendChild(b);
  });
  hud(); startTimer();
}

function startTimer() {
  tStart = performance.now(); let lastSec = TIME + 1;
  const bar = $("timerBar"); bar.className = "timer-bar";
  const loop = now => {
    const left = Math.max(0, TIME - (now - tStart) / 1000);
    bar.style.transform = `scaleX(${left / TIME})`;
    const sec = Math.ceil(left); $("timerNum").textContent = sec;
    bar.classList.toggle("warn", left <= TIME * .6 && left > 3); bar.classList.toggle("danger", left <= 3);
    if (sec !== lastSec && sec <= 3 && sec > 0) sfx("tick"); lastSec = sec;
    if (left <= 0) return answer(null);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

/* ===== ตอบคำถาม ===== */
function answer(w, btn) {
  if (locked) return; locked = true; cancelAnimationFrame(raf);
  const ans = POEM[cur.s][cur.l][1], ok = w === ans, blank = $("blank");
  document.querySelectorAll(".choice").forEach(b => {
    b.disabled = true;
    if (b.dataset.w === ans) b.classList.add("correct"); else if (b === btn) b.classList.add("wrong"); else b.classList.add("dim");
  });
  blank.textContent = ans; blank.className = "blank " + (ok ? "ok" : "no");
  if (ok) {
    const left = Math.max(0, TIME - (performance.now() - tStart) / 1000);
    const gain = (cur.retry ? 150 : 100) + Math.round(left / TIME * 100) + streak * 10;
    score += gain; streak++; correctCount++; bestStreak = Math.max(bestStreak, streak);
    $("poemCard").classList.add("good"); sfx("ok"); confetti(25);
    toast(`ถูกต้อง! +${gain}`);
    if (streak % STREAK_ITEM === 0) { items++; setTimeout(() => { sfx("item"); confetti(60); toast("🎁 ได้ไอเทม ⏪ ย้อนเวลา!"); }, 900); }
  } else {
    streak = 0; sfx("no"); $("poemCard").classList.add("shake"); wrongFx();
    toast(w === null ? "หมดเวลา! ⏰" : "ยังไม่ใช่นะ ลองใหม่ข้อหน้า");
    if (!cur.retry) wrong.push({...cur, retry: true});
  }
  hud();
  setTimeout(next, ok && streak % STREAK_ITEM === 0 ? 2200 : 1600);
}

function next() {
  idx++;
  if (idx >= queue.length) {
    if (items > 0 && wrong.length) { toast("ใช้ไอเทมย้อนเวลาให้อัตโนมัติ!"); return useItem(true); }
    return finish();
  }
  loadQ();
}

/* ===== ไอเทมย้อนเวลา: เอาข้อที่พลาดกลับมาทำใหม่ ===== */
function useItem(auto = false) {
  if (items < 1 || !wrong.length || (locked && !auto)) return;
  cancelAnimationFrame(raf); items--;
  const q = wrong.pop(); total++;
  queue.splice(auto ? idx : idx, 0, q);   // แทรกข้อเก่าไว้ข้างหน้า ข้อปัจจุบันไม่หาย
  sfx("item"); loadQ();
}
$("itemBtn").onclick = () => useItem();

/* ===== สรุปผล ===== */
function finish() {
  cancelAnimationFrame(raf); $("hud").hidden = true; show("endScreen");
  const max = total * 200, pct = score / max;
  const n = pct > .6 ? 3 : pct > .35 ? 2 : 1;
  $("finalScore").textContent = score;
  $("endTitle").textContent = n === 3 ? "สุดยอดกวีเอก!" : n === 2 ? "เก่งมาก!" : "ฝึกอีกนิดนะ!";
  $("trophy").textContent = n === 3 ? "🏆" : n === 2 ? "🥈" : "🥉";
  $("endDetail").textContent = `ผู้เล่น: ${$("nameInput").value}`;
  $("stats").innerHTML = `<span>ถูก <b>${correctCount}</b>/${total}</span><span>แม่นยำ <b>${Math.round(correctCount / total * 100)}%</b></span><span>ต่อเนื่องสูงสุด <b>${bestStreak}</b></span>`;
  $("endBoard").innerHTML = '<li class="empty">กำลังบันทึกคะแนน…</li>';
  const entry = { name: $("nameInput").value, score, correct: correctCount, total };
  LB.submit(entry).then(() => LB.top(10)).then(res => renderBoard($("endBoard"), $("endNet"), res, entry.t));
  $("stars").innerHTML = [1,2,3].map(i => `<span style="animation-delay:${i*.25}s">${i <= n ? "⭐" : "☆"}</span>`).join("");
  mode = "win"; step = 0; sfx("win"); confetti(120); setTimeout(() => confetti(80), 900);
}

$("startBtn").onclick = startGame;
$("boardBtn").onclick = openBoard;
$("backBtn").onclick = () => show("startScreen");
$("homeBtn").onclick = () => { $("confetti").innerHTML = ""; mode = "game"; show("startScreen"); };
$("againBtn").onclick = () => { $("confetti").innerHTML = ""; startGame(); };
document.addEventListener("keydown", e => {
  const n = +e.key; if (n >= 1 && n <= 4 && !locked && $("gameScreen").classList.contains("active")) {
    const b = $("choices").children[n - 1]; if (b) b.click();
  }
});