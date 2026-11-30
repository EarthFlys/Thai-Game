const LB_CONFIG = { firebaseUrl: "https://thaigame-11411-default-rtdb.asia-southeast1.firebasedatabase.app/" };   // เช่น "https://ชื่อโปรเจกต์-default-rtdb.asia-southeast1.firebasedatabase.app"

const LB = {
  base: () => LB_CONFIG.firebaseUrl.replace(/\/+$/, ""),
  online: () => !!LB_CONFIG.firebaseUrl,
  readLocal() { try { return JSON.parse(localStorage.getItem("poemScores") || "[]"); } catch (e) { return []; } },
  saveLocal(e) { try { const a = LB.readLocal(); a.push(e); localStorage.setItem("poemScores", JSON.stringify(a.sort((x, y) => y.score - x.score).slice(0, 100))); } catch (e) {} },

  async submit(entry) {
    entry.t = Date.now();
    if (LB.online()) {
      try {
        const r = await fetch(LB.base() + "/scores.json", { method: "POST", body: JSON.stringify(entry) });
        if (r.ok) return true;
      } catch (e) {}
    }
    LB.saveLocal(entry);
    return false;                               // false = บันทึกในเครื่องเท่านั้น
  },

  async top(n = 10) {
    if (LB.online()) {
      try {
        let r = await fetch(`${LB.base()}/scores.json?orderBy=%22score%22&limitToLast=${n}`);
        if (!r.ok) r = await fetch(LB.base() + "/scores.json");   // ยังไม่ได้ตั้ง index ก็ดึงทั้งหมดมาเรียงเอง
        if (r.ok) {
          const d = (await r.json()) || {};
          return { online: true, list: Object.values(d).sort((a, b) => b.score - a.score).slice(0, n) };
        }
      } catch (e) {}
    }
    return { online: false, list: LB.readLocal().sort((a, b) => b.score - a.score).slice(0, n) };
  }
};