import { state } from "./portal-state.js";
import { dun } from "./portal-config.js";

const GUNLER = ["Pazar", "Pazartesi", "Sali", "Carsamba", "Persembe", "Cuma", "Cumartesi"];

export function tarihBilgisiniGoster() {
  const el = document.getElementById("tarihBilgi");
  if (!el) return;
  el.textContent =
    GUNLER[new Date().getDay()] +
    ", " +
    new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export function baslangicDegerleriniAyarla(bugun) {
  ["yoklamaTarih", "dykAdminTarih", "manuelTarih", "gorevSonTarih", "kilitTarih"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = bugun;
  });
  const manuelTarihEl = document.getElementById("manuelTarih");
  if (manuelTarihEl) { manuelTarihEl.min = dun; manuelTarihEl.max = bugun; }
}

// ── MENÜ ──
const adminMenu = [
  { separator: "Yoklama" },
  { id: "anasayfa",       ikon: "📊", ad: "Genel Durum" },
  { id: "yoklama-admin",  ikon: "📋", ad: "Gunluk Yoklamalar" },
  { id: "yoklama-gir",    ikon: "✏️", ad: "Yoklama Gir", sadeceAdmin: true },
  { id: "dyk-admin",      ikon: "📚", ad: "DYK Yoklamalari" },
  { id: "yoklama-fisi",   ikon: "🖨",  ad: "Yoklama Fisleri" },
  { id: "dyk-fisi",       ikon: "🖨",  ad: "DYK Fisleri" },
  { separator: "Nobet" },
  { id: "nobet2",         ikon: "📅", ad: "Gun Degisme Nobeti" },
  { id: "kura",           ikon: "🎲", ad: "Kura Cekilisi" },
  { separator: "Yonetim" },
  { id: "disiplin",       ikon: "📝", ad: "Disiplin" },
  { id: "izin",           ikon: "📄", ad: "Izin Yonetimi" },
  { id: "vekil-atama",    ikon: "🔄", ad: "Vekil Atama" },
  { id: "vekil-dersler",  ikon: "💰", ad: "Vekil Ders Kayitlari" },
  { id: "kelebek",        ikon: "🦋", ad: "Kelebek Sınav" },
  { id: "bildirim-gonder", ikon: "📢", ad: "Bildirim Gonder" },
  { id: "para-toplama",   ikon: "💵", ad: "Para Toplama" },
  { id: "aksaklik",       ikon: "🛠️", ad: "Aksaklik Bildirimleri" },
  { id: "gorev",          ikon: "👥", ad: "Gorev Dagilimi" },
  { id: "kazanimlar",     ikon: "📖", ad: "Kazanim Yonetimi" },
  { id: "raporlar",       ikon: "📅", ad: "Raporlar" },
  { separator: "Araclar" },
  { id: "ders-talep-admin", ikon: "🗓️", ad: "Ders Talep" },
  { id: "program-talebi", ikon: "📐", ad: "Program Talebi" },
  { id: "anket",          ikon: "📋", ad: "Anket & Formlar" },
  { id: "ogrenci-profil", ikon: "👤", ad: "Ogrenci Profilleri" },
  { id: "geziler",        ikon: "🚌", ad: "Geziler" },
  { id: "kulupler",       ikon: "🎭", ad: "Kulüpler" },
  { separator: "Sistem" },
  { id: "veri-import",    ikon: "📥", ad: "Veri Import" },
  { id: "ayarlar",        ikon: "⚙️", ad: "Ayarlar" },
];

// Liste sirasi = ekrandaki sira (iki sutun, soldan saga). gizli: true olanlar
// menude gorunmez ama sayfalari ve yonlendirmeleri yerinde kalir.
const ogretmenKareler = [
  { sayfa: 1, id: "derslerim",       ikon: "📋", ad: "Derslerim",          renk: "#e8f0fe", metinRenk: "#1a73e8" },
  { sayfa: 1, id: "yoklamalarim",    ikon: "✅", ad: "Yoklamalarım",       renk: "#e6f4ea", metinRenk: "#2e7d32" },
  { sayfa: 1, id: "disiplin",        ikon: "📝", ad: "Disiplin Kaydı",     renk: "#fff8e1", metinRenk: "#e65100" },
  { sayfa: 1, id: "nobet2",          ikon: "📅", ad: "Nöbet Programım",    renk: "#f5f5f5", metinRenk: "#424242" },
  { sayfa: 1, id: "vekil-derslerim", ikon: "🔄", ad: "Vekil Derslerim",    renk: "#e3f2fd", metinRenk: "#1565c0" },
  { sayfa: 1, id: "manuel",          ikon: "✏️", ad: "Manuel Giriş",        renk: "#f5f5f5", metinRenk: "#424242" },
  { sayfa: 1, id: "izin-talebim",    ikon: "🏥", ad: "İzin Talebim",       renk: "#fce4ec", metinRenk: "#ad1457" },
  { sayfa: 1, id: "izin",            ikon: "📄", ad: "Öğrenci İzni",       renk: "#e3f2fd", metinRenk: "#1565c0" },
  { sayfa: 2, id: "aksaklik",        ikon: "🛠️", ad: "Aksaklık Bildir",    renk: "#efebe9", metinRenk: "#5d4037" },
  { sayfa: 2, id: "ders-talep",      ikon: "🗓️", ad: "Program Talebi",     renk: "#e8f0fe", metinRenk: "#1557b0" },
  { sayfa: 2, id: "anket",           ikon: "📋", ad: "Anket & Formlar",    renk: "#f5f5f5", metinRenk: "#424242" },
  { sayfa: 2, id: "ogrenci-profil",  ikon: "👤", ad: "Öğrenci Profilleri", renk: "#f5f5f5", metinRenk: "#424242" },
  { sayfa: 2, id: "gorevlerim",      ikon: "👥", ad: "Görevlerim",         renk: "#f3e8fd", metinRenk: "#6a1b9a" },
  { sayfa: 2, id: "kura",            ikon: "🎲", ad: "Kura Sonuçları",     renk: "#fff3e0", metinRenk: "#e65100" },
  { sayfa: 2, id: "kelebek-ogr",     ikon: "🦋", ad: "Kelebek Sınav",      renk: "#e8f5e9", metinRenk: "#1b5e20" },
  { sayfa: 2, id: "kulupler",        ikon: "🎭", ad: "Kulüpler",           renk: "#ede7f6", metinRenk: "#4527a0" },
  // Simdilik gizli
  { sayfa: 2, id: "dyk",             ikon: "📚", ad: "DYK Yoklama",        renk: "#fce8e6", metinRenk: "#c62828", gizli: true },
  { sayfa: 2, id: "kazanimlarim",    ikon: "📖", ad: "Kazanımlarım",       renk: "#e8f5e9", metinRenk: "#1b5e20", gizli: true },
  { sayfa: 2, id: "gezi-kayit",      ikon: "🚌", ad: "Gezi Kaydı",         renk: "#f5f5f5", metinRenk: "#424242", gizli: true },
];

let _ogrAktifSayfa = 0;

export function menuOlustur(rol) {
  if (rol !== "admin" && rol !== "mudur_yardimcisi" && rol !== "idareci_izleyici") {
    document.body.classList.add("mod-ogretmen");
    ogretmenAnasayfaOlustur();
    return;
  }
  const container = document.getElementById("sidebarMenu");
  container.innerHTML = "";
  adminMenu.forEach((item) => {
    if (item.sadeceAdmin && rol !== "admin") return;
    if (item.separator) {
      container.innerHTML += `<div class="menu-ayrac">${item.separator}</div>`;
    } else {
      container.innerHTML += `<button class="menu-item" id="menu-${item.id}" onclick="sayfaGoster('${item.id}','${item.ad}',this)"><span class="menu-ikon">${item.ikon}</span>${item.ad}<span class="menu-rozet" id="rozet-${item.id}" style="display:none;">0</span></button>`;
    }
  });
}

// Admin öğretmen yoklamasını kapattığında gizlenen kutucuklar
const YOKLAMA_KARELERI = ["yoklamalarim", "manuel", "dyk"];

function ogretmenAnasayfaOlustur() {
  ogretmenKareleriCiz();
  // Touch swipe support
  const slider = document.getElementById("ogrSayfalar");
  if (!slider) return;
  let tx = 0;
  slider.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  slider.addEventListener("touchend", (e) => {
    const diff = tx - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) window.ogretmenSayfaDegistir(diff > 0 ? 1 : 0);
  }, { passive: true });
}

export function ogretmenKareleriCiz() {
  const s1 = document.getElementById("ogrSayfa1");
  const s2 = document.getElementById("ogrSayfa2");
  if (!s1 || !s2) return;
  s1.innerHTML = "";
  s2.innerHTML = "";
  const gorunur = ogretmenKareler.filter(
    (k) => !k.gizli && !(state.ogretmenYoklamaKapali && YOKLAMA_KARELERI.includes(k.id)),
  );
  // Iki sayfada da ayni satir sayisi: kutucuklar her yerde ayni boyda.
  const satir = Math.ceil(Math.max(...[1, 2].map((n) => gorunur.filter((k) => k.sayfa === n).length)) / 2);
  [s1, s2].forEach((s) => s.style.setProperty("--ogr-satir", satir));
  gorunur.forEach((k) => {
    const hedef = k.sayfa === 1 ? s1 : s2;
    const onclick = k.dis
      ? `window.open('${k.dis}','_blank')`
      : `ogretmenKareTikla('${k.id}','${k.ad}')`;
    hedef.innerHTML +=
      `<div class="ogr-kare" style="background:${k.renk};" onclick="${onclick}">` +
      `<div class="ogr-kare-ikon">${k.ikon}</div>` +
      `<div class="ogr-kare-ad" style="color:${k.metinRenk};">${k.ad}</div>` +
      `</div>`;
  });
}

window.ogretmenSayfaDegistir = (idx) => {
  _ogrAktifSayfa = idx;
  const slider = document.getElementById("ogrSayfalar");
  if (slider) slider.style.transform = `translateX(${-idx * 50}%)`;
  document.querySelectorAll(".ogr-dot").forEach((d, i) => d.classList.toggle("aktif", i === idx));
};

window.ogretmenKareTikla = (sayfaId, ad) => {
  document.querySelectorAll(".sayfa").forEach((s) => s.classList.remove("aktif"));
  const sayfa = document.getElementById("sayfa-" + sayfaId);
  if (sayfa) sayfa.classList.add("aktif");
  document.getElementById("topbarBaslik").textContent = ad;
  document.getElementById("geriBtn").style.display = "flex";
  window.sayfaYukle(sayfaId);
};

window.ogretmenGeri = () => {
  document.querySelectorAll(".sayfa").forEach((s) => s.classList.remove("aktif"));
  document.getElementById("sayfa-ogretmen-anasayfa").classList.add("aktif");
  document.getElementById("topbarBaslik").textContent = state.kullanici?.ad || "Ana Menü";
  document.getElementById("geriBtn").style.display = "none";
};

const _iframeSayfaIdsler = ["disiplin","nobet2","yoklama-fisi","dyk-fisi","program-talebi","ders-talep","ders-talep-admin","anket","ogrenci-profil","veri-import","geziler","gezi-kayit","kura","aksaklik","kulupler"];

window.sayfaGoster = (sayfaId, baslik, el) => {
  document.querySelectorAll(".sayfa").forEach((s) => s.classList.remove("aktif"));
  document.querySelectorAll(".menu-item").forEach((m) => m.classList.remove("aktif"));
  const sayfa = document.getElementById("sayfa-" + sayfaId);
  if (sayfa) sayfa.classList.add("aktif");
  if (el) el.classList.add("aktif");
  document.getElementById("topbarBaslik").textContent = baslik;
  const yenileBtn = document.getElementById("iframeYenileBtn");
  if (yenileBtn) yenileBtn.style.display = _iframeSayfaIdsler.includes(sayfaId) ? "inline-flex" : "none";
  window.sidebarKapat();
  window.sayfaYukle(sayfaId);
};

window.iframeYenile = () => {
  const aktif = document.querySelector(".sayfa.aktif");
  if (!aktif) return;
  const iframe = aktif.querySelector("iframe");
  if (iframe) iframe.src = iframe.src;
};

window.sidebarAc = () => {
  document.getElementById("sidebar").classList.add("acik");
  document.getElementById("sidebarOverlay").classList.add("aktif");
};
window.sidebarKapat = () => {
  document.getElementById("sidebar").classList.remove("acik");
  document.getElementById("sidebarOverlay").classList.remove("aktif");
};

window.akordiyonToggle = (id) => {
  const el = document.getElementById(id);
  const ok = document.getElementById("ok-" + id);
  if (!el) return;
  const acik = el.style.display !== "none";
  el.style.display = acik ? "none" : "block";
  if (ok) ok.textContent = acik ? "▶" : "▼";
};
