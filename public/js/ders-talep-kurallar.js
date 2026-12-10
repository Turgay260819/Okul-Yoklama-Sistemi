// ── DERS PROGRAMI TALEP MODÜLÜ v2: KURALLAR (saf fonksiyonlar; DOM/Firestore yok) ──
// Kurallarin kaynagi: ders-programi-talep-modulu.md. Ogretmen formu
// (ders-talep.html), admin ekrani (ders-talep-admin.html) ve testler ayni
// fonksiyonlari kullanir. Firestore kurallari (firestore.rules -> talepGecerli)
// ayni sinirlari ayrica uygular; burada degisen bir sinir orada da degismeli.

import { bransAnahtar, bransGruplari } from "./portal-utils.js";

// ── Temel tanımlar ──
export const GUNLER = ["Pa", "Sa", "Ca", "Pe", "Cu"];
export const GUN_ADLARI = { Pa: "Pazartesi", Sa: "Salı", Ca: "Çarşamba", Pe: "Perşembe", Cu: "Cuma" };
export const BLOKLAR = ["5-6", "7-8"];        // kapatilabilen tek bloklar
export const OGLEDEN_SONRA = "5-8";           // o gunun 5, 6, 7, 8. saatleri
export const VARSAYILAN_LIMIT = 12;
export const CUMA_NAMAZI_GUNLERI = ["Sa", "Ca", "Pe"];

// ── Pazartesi + Cuma payı (geçmiş programlarda boş günlerin Pzt/Cuma'ya düşen yüzdesi) ──
// < %45 oncelikli (istatistigi olmayan da), %45-%69 onceliksiz, >= %70 yasak.
// yasakSiniri firestore.rules -> pztCumaYasak() ile ayni olmali.
export const PZT_CUMA = { oncelikSiniri: 45, yasakSiniri: 70 };
export const PZT_CUMA_GUNLERI = ["Pa", "Cu"];
export function pztCumaGrubu(pay) {
  if (pay == null || pay === "" || !Number.isFinite(Number(pay))) return "oncelikli";
  const p = Number(pay);
  return p >= PZT_CUMA.yasakSiniri ? "yasak" : p >= PZT_CUMA.oncelikSiniri ? "onceliksiz" : "oncelikli";
}
export const grupAl = (o) => pztCumaGrubu(o?.pztCumaPay);
// Oncelikli grup Pazartesi/Cuma mazeretli gunde aciklama yazmak zorunda degil.
// grup bilinmiyorsa (null) zorunlu. firestore.rules -> talepler ile ayni.
export const mazeretZorunlu = (gun, grup) => !(grup === "oncelikli" && PZT_CUMA_GUNLERI.includes(gun));
export const PZT_CUMA_GRUP_AD = { oncelikli: "Öncelikli", onceliksiz: "Önceliksiz", yasak: "Pzt/Cuma kapalı" };
export const PZT_CUMA_YASAK_HATA = "Pazartesi ve Cuma'yı mazeretli gün olarak seçemezsiniz.";
export const PZT_CUMA_UYARI = {
  oncelikli: "Pazartesi ve Cuma talebinde önceliklisiniz.",
  onceliksiz: "Pazartesi veya Cuma isteyebilirsiniz; öncelikli değilsiniz. Yer kalmazsa başka bir gün verilir.",
  yasak: "Okul içi adalet için bu dönem Pazartesi ve Cuma'yı isteyemezsiniz. Anlayışınız için teşekkür ederiz.",
};

export const TURLER = {
  bosGunIstiyorum:   { ad: "Mazeretsiz – Boş gün istiyorum", renk: "#f0f4f8", etiket: "#5f6368", etiketBg: "#e8eaed" },
  bosGunIstemiyorum: { ad: "Boş gün istemiyorum",            renk: "#f0f4f8", etiket: "#5f6368", etiketBg: "#f1f3f4" },
  mazeretliGun:      { ad: "Mazeretli gün",                  renk: "#dbe9ff", etiket: "#0d47a1", etiketBg: "#c6dafc" },
  cocukOkul:         { ad: "Çocuğu okuldan alma",            renk: "#fff6c8", etiket: "#795500", etiketBg: "#fde68a" },
  bebekBakimi:       { ad: "Bebek bakımı",                   renk: "#ffe4ee", etiket: "#ad1457", etiketBg: "#fbcfe0" },
  agirHasta:         { ad: "Ağır hasta bakımı",              renk: "#ffd9d6", etiket: "#b71c1c", etiketBg: "#f8b4ae" },
  cumaNamazi:        { ad: "Cuma namazı",                    renk: "#dcf3e0", etiket: "#1b5e20", etiketBg: "#b7e1c0" },
};
export const TUR_KODLARI = Object.keys(TURLER);

// Agir hasta bakimi icin iki hazir duzen
export const AGIR_HASTA_DUZEN = {
  A: [
    { gun: "Pa", blok: OGLEDEN_SONRA }, { gun: "Sa", blok: OGLEDEN_SONRA },
    { gun: "Ca", blok: OGLEDEN_SONRA }, { gun: "Pe", blok: OGLEDEN_SONRA },
  ],
  B: [
    { gun: "Sa", blok: OGLEDEN_SONRA }, { gun: "Ca", blok: OGLEDEN_SONRA },
    { gun: "Pe", blok: OGLEDEN_SONRA }, { gun: "Cu", blok: OGLEDEN_SONRA },
  ],
};
export const AGIR_HASTA_ACIKLAMA = {
  A: "Pazartesi, Salı, Çarşamba, Perşembe öğleden sonra (5–8)",
  B: "Salı, Çarşamba, Perşembe, Cuma öğleden sonra (5–8)",
};

const GUN_SIRA = (g) => GUNLER.indexOf(g);
const kapatmaSirala = (k) => k.slice().sort((a, b) => GUN_SIRA(a.gun) - GUN_SIRA(b.gun));
const kopyala = (k) => k.map((x) => ({ gun: x.gun, blok: x.blok }));

// Bebek bakimi: secilen gunun ogleden sonrasi; Cuma'da ogretmen 5-6 (varsayilan) veya 5-8 secer.
export const bebekBloklari = (gun) => (gun === "Cu" ? ["5-6", OGLEDEN_SONRA] : [OGLEDEN_SONRA]);
export const bebekBlok = (gun, secim) => (gun === "Cu" ? (secim === OGLEDEN_SONRA ? OGLEDEN_SONRA : "5-6") : OGLEDEN_SONRA);

// Tur sabit kapatma uretiyorsa (agirHasta, cumaNamazi) onu dondurur.
export function sabitKapatmalar(tur, duzen) {
  if (tur === "cumaNamazi") return [{ gun: "Cu", blok: "5-6" }];
  if (tur === "agirHasta" && AGIR_HASTA_DUZEN[duzen]) return kopyala(AGIR_HASTA_DUZEN[duzen]);
  return [];
}

// ── Form verisini kaydedilecek talebe çevirir ──
// form: { tur, gun, gunler: [..], bloklar: { gun: "5-6"|"7-8" }, duzen, aciklama }
// Sonuc HER ZAMAN ayni alan setine sahip tam bir nesnedir; ture ait olmayan
// alanlar null/[] olur. Boylece guncelleme eski talepten alan birakmaz.
export function talepNormalize(form = {}) {
  const tur = form.tur;
  const t = { tur: TUR_KODLARI.includes(tur) ? tur : null, gun: null, kapatmalar: [], duzen: null, aciklama: null, durum: "beklemede" };
  const gunler = [...new Set((form.gunler || []).filter((g) => GUNLER.includes(g)))];
  if (tur === "mazeretliGun") {
    t.gun = GUNLER.includes(form.gun) ? form.gun : null;
    const a = String(form.aciklama ?? "").trim();
    t.aciklama = a || null;
  } else if (tur === "cocukOkul") {
    t.kapatmalar = kapatmaSirala(gunler.map((g) => ({ gun: g, blok: form.bloklar?.[g] ?? null })));
  } else if (tur === "bebekBakimi") {
    t.kapatmalar = kapatmaSirala(gunler.map((g) => ({ gun: g, blok: bebekBlok(g, form.bloklar?.[g]) })));
  } else if (tur === "agirHasta") {
    t.duzen = AGIR_HASTA_DUZEN[form.duzen] ? form.duzen : null;
    t.kapatmalar = sabitKapatmalar(tur, t.duzen);
  } else if (tur === "cumaNamazi") {
    t.kapatmalar = sabitKapatmalar(tur);
  }
  return t;
}

// Kayitli talebi forma geri cevirir (ekrana yuklemek icin).
export function talepFormu(talep) {
  if (!talep) return { tur: null, gun: null, gunler: [], bloklar: {}, duzen: null, aciklama: "" };
  const k = talep.kapatmalar || [];
  return {
    tur: talep.tur || null,
    gun: talep.gun || null,
    gunler: talep.tur === "cocukOkul" || talep.tur === "bebekBakimi" ? k.map((x) => x.gun) : [],
    bloklar: talep.tur === "cocukOkul" || talep.tur === "bebekBakimi" ? Object.fromEntries(k.map((x) => [x.gun, x.blok])) : {},
    duzen: talep.duzen || null,
    aciklama: talep.aciklama || "",
  };
}

// ── Form: seçilebilir günler ──
// Pazartesi secildiyse Cuma, Cuma secildiyse Pazartesi listede hic gorunmez.
// Istenen gun sayisina ulasildiysa secili olmayan gunler de gizlenir.
export const GUN_SAYISI = { cocukOkul: 4, bebekBakimi: 3 };
export function secilebilirGunler(tur, secili = [], grup = null) {
  if (tur === "mazeretliGun") return grup === "yasak" ? GUNLER.filter((g) => !PZT_CUMA_GUNLERI.includes(g)) : GUNLER.slice();
  if (!GUN_SAYISI[tur]) return [];
  const s = new Set(secili);
  return GUNLER.filter((g) => {
    if (s.has(g)) return true;
    if (g === "Cu" && s.has("Pa")) return false;
    if (g === "Pa" && s.has("Cu")) return false;
    return s.size < GUN_SAYISI[tur];
  });
}
// Bir gun icin secilebilir bloklar (cocukOkul): Cuma dahil 5-6 veya 7-8.
export const secilebilirBloklar = (tur) => (tur === "cocukOkul" ? BLOKLAR.slice() : []);

// ── Talep süresi ──
const tarih = (v) => (v == null ? null : typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : new Date(v));
export function talepSuresiAcik(ayar, simdi = new Date()) {
  const b = tarih(ayar?.baslangic), s = tarih(ayar?.bitis);
  if (!b || !s) return false;
  return simdi >= b && simdi <= s;
}

// ── DOĞRULAMA ──
// talep: kayitli bicim (talepNormalize ciktisi). secenekler.ayar verilirse
// talep suresi de denetlenir. Donus: { gecerli, hatalar: [metin] }
export function talepDogrula(talep, { ayar = null, simdi = new Date(), sureyiDenetle = !!ayar, grup = null } = {}) {
  const h = [];
  if (!talep || !TUR_KODLARI.includes(talep.tur)) {
    h.push("Bir talep türü seçmelisiniz.");
    return { gecerli: false, hatalar: h };
  }
  const tur = talep.tur;
  const k = Array.isArray(talep.kapatmalar) ? talep.kapatmalar : [];
  const kGunler = k.map((x) => x.gun);
  const tumGunler = new Set([...kGunler, ...(talep.gun ? [talep.gun] : [])]);

  // Ture ait olmayan alanlar bos olmali (tam olarak bir tur)
  if (tur !== "mazeretliGun" && talep.gun != null) h.push("Bu talep türünde gün seçilmez.");
  if (tur !== "mazeretliGun" && talep.aciklama != null) h.push("Bu talep türünde açıklama yazılmaz.");
  if (tur !== "agirHasta" && talep.duzen != null) h.push("Bu talep türünde düzen seçilmez.");
  if (["bosGunIstiyorum", "bosGunIstemiyorum", "mazeretliGun"].includes(tur) && k.length) h.push("Bu talep türünde saat kapatılmaz.");
  if (!["beklemede", "kuraKaybetti"].includes(talep.durum ?? "beklemede")) h.push("Geçersiz durum.");

  // Kapatmalarin bicimi
  k.forEach((x) => {
    if (!x || !GUNLER.includes(x.gun)) h.push("Geçersiz gün.");
    else if (![...BLOKLAR, OGLEDEN_SONRA].includes(x.blok)) h.push(`${GUN_ADLARI[x.gun]}: saat bloğu seçilmedi.`);
  });
  if (new Set(kGunler).size !== kGunler.length) h.push("Aynı gün iki kez seçilemez.");

  // Pazartesi–Cuma kurali
  if (tumGunler.has("Pa") && tumGunler.has("Cu")) h.push("Bir talep hem Pazartesi'yi hem Cuma'yı içeremez.");

  // Cuma kurali: kapatmalarda Cuma yalnizca 5-6 (istisnalar: cocukOkul 5-6 veya
  // 7-8; agirHasta Duzen B 5-8, duzen eslesmesi asagida denetlenir; bebekBakimi
  // 5-6 veya 5-8, asagida denetlenir)
  k.filter((x) => x?.gun === "Cu").forEach((x) => {
    if (tur === "agirHasta" || tur === "bebekBakimi") return;
    if (tur === "cocukOkul") { if (!BLOKLAR.includes(x.blok)) h.push("Cuma için 5-6 veya 7-8 seçilmeli."); }
    else if (x.blok !== "5-6") h.push("Cuma günü yalnızca 5-6 kapatılabilir.");
  });

  if (tur === "mazeretliGun") {
    if (!GUNLER.includes(talep.gun)) h.push("Mazeretli gün için bir gün seçmelisiniz.");
    if (!String(talep.aciklama ?? "").trim() && mazeretZorunlu(talep.gun, grup)) h.push("Mazeret açıklaması zorunludur.");
    if (grup === "yasak" && PZT_CUMA_GUNLERI.includes(talep.gun)) h.push(PZT_CUMA_YASAK_HATA);
  } else if (tur === "cocukOkul") {
    if (k.length !== 4 || new Set(kGunler).size !== 4) h.push("Çocuğu okuldan alma için tam 4 farklı gün seçmelisiniz.");
    k.forEach((x) => { if (x && GUNLER.includes(x.gun) && x.blok != null && !BLOKLAR.includes(x.blok)) h.push(`${GUN_ADLARI[x.gun]}: 5-6 veya 7-8 seçilmeli.`); });
  } else if (tur === "bebekBakimi") {
    if (k.length !== 3 || new Set(kGunler).size !== 3) h.push("Bebek bakımı için tam 3 farklı gün seçmelisiniz.");
    k.forEach((x) => { if (x && GUNLER.includes(x.gun) && !bebekBloklari(x.gun).includes(x.blok)) h.push(`${GUN_ADLARI[x.gun]}: ${bebekBloklari(x.gun).join(" veya ")} kapanmalı.`); });
  } else if (tur === "agirHasta") {
    if (!AGIR_HASTA_DUZEN[talep.duzen]) h.push("Ağır hasta bakımı için Düzen A veya Düzen B seçmelisiniz.");
    else if (JSON.stringify(kapatmaSirala(k)) !== JSON.stringify(AGIR_HASTA_DUZEN[talep.duzen])) h.push("Kapatmalar seçilen düzenle uyuşmuyor.");
  } else if (tur === "cumaNamazi") {
    if (JSON.stringify(k) !== JSON.stringify(sabitKapatmalar("cumaNamazi"))) h.push("Cuma namazında yalnızca Cuma 5-6 kapanır.");
  }

  if (sureyiDenetle && !talepSuresiAcik(ayar, simdi)) h.push("Talep süresi kapalı.");
  return { gecerli: h.length === 0, hatalar: [...new Set(h)] };
}

// ── Branş sınırı ──
export const bransLimiti = (n) => Math.ceil(n / 5);
export const bransKey = (o) => bransAnahtar(o?.brans) || "diger";

// Talebe dahil ogretmenler (idareciler haric)
export const dahilOgretmenler = (ogretmenler, haricler = []) => {
  const h = new Set(haricler);
  return ogretmenler.filter((o) => !h.has(o.id));
};

// { anahtar: { ad, sayi, limit } }
export function bransBilgisi(ogretmenler) {
  const g = bransGruplari(ogretmenler);
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { ad: v.ad, sayi: v.ogretmenler.length, limit: bransLimiti(v.ogretmenler.length) }]));
}

const limitAl = (ayar) => Number(ayar?.gunlukLimit) > 0 ? Number(ayar.gunlukLimit) : VARSAYILAN_LIMIT;

// ── Uyarılar (kura gerektiren durumlar) ──
// talepler: { ogretmenId: talep }. Yalnizca dahil ogretmenlerin mazeretli
// gun talepleri sayilir. Donus: [{ tip: "gun"|"brans"|"yasak", engel, gun, mesaj, ogretmenler }]
// engel: true -> dagitim baslatilamaz (admin kura/cevirme ile cozer). Pazartesi ve
// Cuma asimlari engel degildir: dagitim Pzt+Cuma payina gore oncelikle yerlestirir.
export function uyarilariHesapla(talepler, ogretmenler, ayar = {}) {
  const dahil = dahilOgretmenler(ogretmenler, ayar.haricler);
  const limit = limitAl(ayar);
  const bb = bransBilgisi(dahil);
  const uyarilar = [];
  GUNLER.forEach((gun) => {
    const pc = PZT_CUMA_GUNLERI.includes(gun);
    const hepsi = dahil.filter((x) => talepler[x.id]?.tur === "mazeretliGun" && talepler[x.id]?.gun === gun);
    // Pzt+Cuma payi %70 ve ustu olanin Pzt/Cuma mazeretli talebi gecersiz (eski kayit)
    const yasakli = pc ? hepsi.filter((x) => grupAl(x) === "yasak") : [];
    if (yasakli.length) {
      uyarilar.push({ tip: "yasak", engel: true, gun, sayi: yasakli.length, ogretmenler: yasakli.map((x) => x.id),
        mesaj: `${GUN_ADLARI[gun]}: Pazartesi+Cuma payı %${PZT_CUMA.yasakSiniri} ve üstü ${yasakli.length} öğretmen bu günü mazeretli istemiş. Mazeretsize çevirin.` });
    }
    const o = hepsi.filter((x) => !yasakli.includes(x));
    const ek = pc ? " Kura gerekmez: öncelikli gruptan başlayarak Pazartesi+Cuma payı düşük olan önce yerleşir; sığmayanlara sistem başka bir boş gün verir." : "";
    if (o.length > limit) {
      uyarilar.push({ tip: "gun", engel: !pc, gun, sayi: o.length, limit, ogretmenler: o.map((x) => x.id),
        mesaj: `${GUN_ADLARI[gun]}: ${o.length} mazeretli talep, sınır ${limit}.${pc ? ek : " Kura gerekli."}` });
    }
    const gruplar = {};
    o.forEach((x) => (gruplar[bransKey(x)] ||= []).push(x));
    Object.entries(gruplar).forEach(([b, liste]) => {
      if (liste.length > bb[b].limit) {
        uyarilar.push({ tip: "brans", engel: !pc, gun, brans: b, sayi: liste.length, limit: bb[b].limit, ogretmenler: liste.map((x) => x.id),
          mesaj: `${GUN_ADLARI[gun]}: ${liste.length} ${bb[b].ad} öğretmeni, branş sınırı ${bb[b].limit}.${ek}` });
      }
    });
  });
  return uyarilar;
}
export const engelUyarilari = (u) => u.filter((x) => x.engel);

// ── Tohumlu rastgele (kelebek-dagit.js ile ayni mulberry32) ──
export function rastgele(tohum) {
  let a = (Number(tohum) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function karistir(dizi, rnd) {
  const d = dizi.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
export const yeniTohum = () => (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;

// ── Sayaçlar ──
function sayaclar(dahil, atamalar) {
  const gun = Object.fromEntries(GUNLER.map((g) => [g, 0]));
  const brans = {};
  dahil.forEach((o) => {
    const a = atamalar[o.id];
    if (!a?.bosGun) return;
    gun[a.bosGun]++;
    const b = bransKey(o);
    (brans[b] ||= Object.fromEntries(GUNLER.map((g) => [g, 0])))[a.bosGun]++;
  });
  return { gun, brans, bransGun: (b, g) => brans[b]?.[g] || 0 };
}

// ── DAĞITIM ──
// ogretmenler: [{ id, ad, brans }], talepler: { id: talep }, ayar: { gunlukLimit, haricler }
// Donus: { atamalar: { id: { tur, bosGun, kapaliSaatler, atamaTuru, durum } } }
export function dagit(ogretmenler, talepler, ayar = {}, tohum = 1) {
  const rnd = rastgele(tohum);
  const limit = limitAl(ayar);
  const dahil = dahilOgretmenler(ogretmenler, ayar.haricler).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const bb = bransBilgisi(dahil);
  const atamalar = {};
  const gunSay = Object.fromEntries(GUNLER.map((g) => [g, 0]));
  const bransSay = {};
  const bransGun = (b, g) => bransSay[b]?.[g] || 0;
  const yerlestir = (o, gun) => {
    gunSay[gun]++;
    const b = bransKey(o);
    (bransSay[b] ||= Object.fromEntries(GUNLER.map((x) => [x, 0])))[gun]++;
  };
  const uygun = (o, gun) => gunSay[gun] < limit && bransGun(bransKey(o), gun) < bb[bransKey(o)].limit;
  const ata = (o, alanlar) => {
    const t = talepler[o.id];
    atamalar[o.id] = { tur: t?.tur || "bosGunIstemiyorum", talepYok: !t, bosGun: null, kapaliSaatler: [], atamaTuru: "yok", durum: "yerlesti", ...alanlar };
  };
  // En kucuk degerli adaylar arasindan rastgele secim (adaylar sabit sirada)
  const enAzlar = (adaylar, deger) => {
    const min = Math.min(...adaylar.map(deger));
    return adaylar.filter((g) => deger(g) === min);
  };
  const sec = (adaylar) => adaylar[Math.floor(rnd() * adaylar.length)];

  // 1) Talep girmeyenler -> bosGunIstemiyorum; boş gün yok
  // 6) Kapatmalar -> dogrudan sonuca (gun sinirini etkilemez)
  dahil.forEach((o) => {
    const t = talepler[o.id];
    // agirHasta: duzenin guncel kapatmalari (eski kayitlardaki Duzen B Cuma 5-6 -> 5-8)
    const kapali = t?.tur === "agirHasta" && AGIR_HASTA_DUZEN[t.duzen] ? sabitKapatmalar(t.tur, t.duzen)
      : ["cocukOkul", "bebekBakimi", "agirHasta", "cumaNamazi"].includes(t?.tur) ? kopyala(t.kapatmalar || []) : [];
    ata(o, { kapaliSaatler: kapali });
  });

  // Pzt+Cuma payi %70 ve ustu olana Pazartesi/Cuma bos gun verilmez
  const gunAcik = (o, g) => !(PZT_CUMA_GUNLERI.includes(g) && grupAl(o) === "yasak");

  // 2a) Sali-Persembe mazeretli gunler (kura sonrasi gun siniri asilmis olamaz)
  const mazeretli = dahil.filter((o) => talepler[o.id]?.tur === "mazeretliGun");
  mazeretli.filter((o) => !PZT_CUMA_GUNLERI.includes(talepler[o.id].gun)).forEach((o) => {
    const gun = talepler[o.id].gun;
    yerlestir(o, gun);
    Object.assign(atamalar[o.id], { bosGun: gun, atamaTuru: "mazeretli" });
  });

  // 2b) Pazartesi/Cuma mazeretli gunler: once oncelikli grup, sonra onceliksiz;
  // grup icinde Pzt+Cuma payi dusuk olan once, esitlikte tohumlu rastgele.
  // Sigmayan (ya da yasak gruptan olan) mazeretsiz adimina gecer.
  const GRUP_SIRA = { oncelikli: 0, onceliksiz: 1, yasak: 2 };
  const pay = (o) => (Number.isFinite(Number(o.pztCumaPay)) && o.pztCumaPay !== null && o.pztCumaPay !== "" ? Number(o.pztCumaPay) : 0);
  const tasan = [];
  karistir(mazeretli.filter((o) => PZT_CUMA_GUNLERI.includes(talepler[o.id].gun)), rnd)
    .sort((a, b) => GRUP_SIRA[grupAl(a)] - GRUP_SIRA[grupAl(b)] || pay(a) - pay(b))
    .forEach((o) => {
      const gun = talepler[o.id].gun;
      if (gunAcik(o, gun) && uygun(o, gun)) {
        yerlestir(o, gun);
        Object.assign(atamalar[o.id], { bosGun: gun, atamaTuru: "mazeretli" });
      } else {
        atamalar[o.id].pztCumaTasti = true;
        tasan.push(o);
      }
    });

  // 3) Cuma namazi: Sa/Ca/Pe; once kendi bransindan en az, sonra okul geneli en az
  karistir(dahil.filter((o) => talepler[o.id]?.tur === "cumaNamazi"), rnd).forEach((o) => {
    const b = bransKey(o);
    let adaylar = CUMA_NAMAZI_GUNLERI.filter((g) => uygun(o, g));
    if (!adaylar.length) { atamalar[o.id].durum = "yerlesemedi"; return; }
    adaylar = enAzlar(adaylar, (g) => bransGun(b, g));
    adaylar = enAzlar(adaylar, (g) => gunSay[g]);
    const gun = sec(adaylar);
    yerlestir(o, gun);
    Object.assign(atamalar[o.id], { bosGun: gun, atamaTuru: "sistem" });
  });

  // 4) Mazeretsiz bos gunler (Pzt/Cuma'ya sigmayan mazeretliler dahil): rastgele
  // sirayla; okul geneli en az, esitlikte rastgele
  karistir([...dahil.filter((o) => talepler[o.id]?.tur === "bosGunIstiyorum"), ...tasan], rnd).forEach((o) => {
    let adaylar = GUNLER.filter((g) => gunAcik(o, g) && uygun(o, g));
    // 5) Yerlesemeyen: dagitim durmaz, admin'e gosterilir
    if (!adaylar.length) { atamalar[o.id].durum = "yerlesemedi"; return; }
    adaylar = enAzlar(adaylar, (g) => gunSay[g]);
    const gun = sec(adaylar);
    yerlestir(o, gun);
    Object.assign(atamalar[o.id], { bosGun: gun, atamaTuru: "sistem" });
  });

  return { atamalar };
}

// ── Sonuç denetimi: gün ve branş sınırları, tek boş gün ──
export function sonucDogrula(atamalar, ogretmenler, ayar = {}) {
  const dahil = dahilOgretmenler(ogretmenler, ayar.haricler);
  const limit = limitAl(ayar);
  const bb = bransBilgisi(dahil);
  const s = sayaclar(dahil, atamalar);
  const h = [];
  GUNLER.forEach((g) => {
    if (s.gun[g] > limit) h.push(`${GUN_ADLARI[g]}: ${s.gun[g]} boş, sınır ${limit}.`);
    Object.keys(bb).forEach((b) => {
      if (s.bransGun(b, g) > bb[b].limit) h.push(`${GUN_ADLARI[g]}: ${s.bransGun(b, g)} ${bb[b].ad} öğretmeni boş, branş sınırı ${bb[b].limit}.`);
    });
  });
  dahil.forEach((o) => {
    const g = atamalar[o.id]?.bosGun;
    if (PZT_CUMA_GUNLERI.includes(g) && grupAl(o) === "yasak") h.push(`${o.ad}: Pazartesi+Cuma payı %${PZT_CUMA.yasakSiniri} ve üstü; ${GUN_ADLARI[g]} boş gün verilemez.`);
  });
  return { gecerli: h.length === 0, hatalar: h, sayac: s, bransBilgisi: bb };
}

// ── Elle değişiklik: aynı sınırlarla doğrulanır ──
// yeniGun: "Pa".."Cu" ya da null (bos gun kaldir)
export function atamaDogrula(atamalar, ogretmenId, yeniGun, { ogretmenler, talepler = {}, ayar = {} }) {
  const h = [];
  const o = ogretmenler.find((x) => x.id === ogretmenId);
  if (!o) return { gecerli: false, hatalar: ["Öğretmen bulunamadı."] };
  if ((ayar.haricler || []).includes(ogretmenId)) return { gecerli: false, hatalar: ["Bu öğretmen talebe dahil değil."] };
  if (yeniGun == null) return { gecerli: true, hatalar: [] };
  if (!GUNLER.includes(yeniGun)) return { gecerli: false, hatalar: ["Geçersiz gün."] };
  const diger = { ...atamalar, [ogretmenId]: { ...(atamalar[ogretmenId] || {}), bosGun: null } };
  const dahil = dahilOgretmenler(ogretmenler, ayar.haricler);
  const s = sayaclar(dahil, diger);
  const limit = limitAl(ayar);
  const b = bransKey(o);
  const bb = bransBilgisi(dahil);
  if (s.gun[yeniGun] >= limit) h.push(`${GUN_ADLARI[yeniGun]} dolu: ${s.gun[yeniGun]} / ${limit}.`);
  if (s.bransGun(b, yeniGun) >= bb[b].limit) h.push(`${GUN_ADLARI[yeniGun]}: ${bb[b].ad} branş sınırı (${bb[b].limit}) dolu.`);
  if (talepler[ogretmenId]?.tur === "cumaNamazi" && !CUMA_NAMAZI_GUNLERI.includes(yeniGun)) h.push("Cuma namazı öğretmenine yalnızca Salı, Çarşamba veya Perşembe verilebilir.");
  if (PZT_CUMA_GUNLERI.includes(yeniGun) && grupAl(o) === "yasak") h.push(`Pazartesi+Cuma payı %${PZT_CUMA.yasakSiniri} ve üstü olan öğretmene ${GUN_ADLARI[yeniGun]} boş gün verilemez.`);
  return { gecerli: h.length === 0, hatalar: h };
}

// Elle degisikligi uygular (dogrulama ayrica yapilir)
export function atamaUygula(atamalar, ogretmenId, yeniGun, talep = null) {
  const eski = atamalar[ogretmenId] || { tur: talep?.tur || null, kapaliSaatler: [] };
  return { ...atamalar, [ogretmenId]: { ...eski, bosGun: yeniGun ?? null, atamaTuru: "elle", durum: "yerlesti" } };
}

// ── Geçmiş programlarda boş gün istatistiği ──
// gecmis: [{ program, tarih, hafta, haftalik_ders, gunler: { Pa..Cu: ders saati }, bos_gunler, pencere, kaynak }]
// "hafta" programin yaklasik yururlukte kaldigi hafta sayisidir; degerler ona gore agirliklidir.
const yuvarla1 = (x) => Math.round(x * 10) / 10;
export function bosGunOzeti(gecmis = []) {
  const p = (gecmis || []).filter((x) => x && x.gunler);
  const gunHafta = Object.fromEntries(GUNLER.map((g) => [g, 0]));
  let sure = 0, pencere = 0, ders = 0, bosgunsuz = 0, ikiBosgunlu = 0;
  p.forEach((x) => {
    const h = Number(x.hafta) || 0;
    const bos = GUNLER.filter((g) => Number(x.gunler[g]) === 0);
    bos.forEach((g) => (gunHafta[g] += h));
    if (!bos.length) bosgunsuz++;
    if (bos.length >= 2) ikiBosgunlu++;
    sure += h;
    pencere += h * (Number(x.pencere) || 0);
    ders += h * (Number(x.haftalik_ders) || 0);
  });
  GUNLER.forEach((g) => (gunHafta[g] = yuvarla1(gunHafta[g])));
  const toplam = yuvarla1(GUNLER.reduce((a, g) => a + gunHafta[g], 0));
  return {
    programSayisi: p.length,
    toplamSure: yuvarla1(sure),
    gunHafta,
    toplamHafta: toplam,
    pztCumaPay: toplam ? Math.round(((gunHafta.Pa + gunHafta.Cu) / toplam) * 100) : null,
    bosgunsuzProgram: bosgunsuz,
    ikiBosgunluProgram: ikiBosgunlu,
    haftalikPencere: sure ? yuvarla1(pencere / sure) : 0,
    ortalamaDers: sure ? yuvarla1(ders / sure) : 0,
  };
}

// ── Rapordaki adları sistemdeki öğretmenlerle eşleştirme ──
// Turkce karakter ve buyuk/kucuk harf duyarsiz. Donus: { raporAdi: { id, guven: "tam"|"benzer"|"yok", skor } }
export const adAnahtar = (s) => String(s ?? "").toLocaleLowerCase("tr")
  .replace(/i̇/g, "i").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ç/g, "c")
  .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u")
  .replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
function mesafe(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let onceki = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, onceki + (a[i - 1] === b[j - 1] ? 0 : 1));
      onceki = t;
    }
  }
  return d[b.length];
}
export function adBenzerligi(a, b) {
  const x = adAnahtar(a), y = adAnahtar(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const harf = 1 - mesafe(x, y) / Math.max(x.length, y.length);
  // Bir adin butun kelimeleri digerinde varsa (ikinci ad / soyad eklenmis) guclu aday
  const kx = x.split(" "), ky = y.split(" ");
  const [kisa, uzun] = kx.length <= ky.length ? [kx, ky] : [ky, kx];
  const kelime = kisa.length >= 2 && kisa.every((k) => uzun.includes(k)) ? 0.9 : 0;
  return Math.max(harf, kelime);
}
export const AD_ESIK = 0.75;
export function isimEslestir(raporAdlari, ogretmenler) {
  const sonuc = {};
  const kullanilan = new Set();
  const adaylar = [];
  raporAdlari.forEach((r) => ogretmenler.forEach((o) => {
    const skor = adBenzerligi(r, o.ad);
    if (skor >= AD_ESIK) adaylar.push({ r, id: o.id, skor });
  }));
  // En yuksek skordan baslayarak; bir ogretmen tek rapor adina verilir
  adaylar.sort((a, b) => b.skor - a.skor || (a.r < b.r ? -1 : 1));
  adaylar.forEach(({ r, id, skor }) => {
    if (sonuc[r] || kullanilan.has(id)) return;
    sonuc[r] = { id, guven: skor === 1 ? "tam" : "benzer", skor: Math.round(skor * 100) / 100 };
    kullanilan.add(id);
  });
  raporAdlari.forEach((r) => { if (!sonuc[r]) sonuc[r] = { id: null, guven: "yok", skor: 0 }; });
  return sonuc;
}

// ── Dönem adından belge kimliği ──
export const donemId = (donem) => String(donem || "donem").trim().replace(/[\/\s]+/g, "-") || "donem";

// ── aSc dışa aktarımı (CSV, Excel uyumlu ; ayraçlı, BOM'lu) ──
export const kapaliMetin = (k = []) => kapatmaSirala(k).map((x) => `${GUN_ADLARI[x.gun]} ${x.blok}`).join(", ");
export const blokSaatleri = (blok) => ({ "5-6": [5, 6], "7-8": [7, 8], "5-8": [5, 6, 7, 8] })[blok] || [];
export const saatKapali = (kapatmalar = [], gun, saat) => kapatmalar.some((k) => k.gun === gun && blokSaatleri(k.blok).includes(saat));

// Talebin tek satirlik ozeti (listeler icin)
export function talepOzet(t) {
  if (!t?.tur) return "";
  if (t.tur === "mazeretliGun") return `${GUN_ADLARI[t.gun] || "?"} (tüm gün)`;
  if (t.tur === "agirHasta") return `Düzen ${t.duzen || "?"}: ${kapaliMetin(t.kapatmalar)}`;
  if (t.tur === "cumaNamazi") return "Cuma 5-6; boş gün Salı/Çarşamba/Perşembe";
  if (t.kapatmalar?.length) return kapaliMetin(t.kapatmalar);
  return t.tur === "bosGunIstiyorum" ? "Boş günü sistem verir" : "Boş gün yok";
}

export function ascCsv(atamalar, ogretmenler, ayar = {}) {
  const dahil = dahilOgretmenler(ogretmenler, ayar.haricler).slice().sort((a, b) => String(a.ad).localeCompare(String(b.ad), "tr"));
  const hucre = (v) => {
    const s = String(v ?? "");
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const satirlar = [["Öğretmen", "Branş", "Talep Türü", "Boş Gün", "Kapalı Saatler", "Durum"]];
  dahil.forEach((o) => {
    const a = atamalar[o.id] || {};
    satirlar.push([
      o.ad, o.brans || "", a.talepYok ? "Talep girmedi (boş gün istemiyor)" : TURLER[a.tur]?.ad || "",
      a.bosGun ? GUN_ADLARI[a.bosGun] : "", kapaliMetin(a.kapaliSaatler || []),
      [a.durum === "yerlesemedi" ? "Yerleşemedi" : "", a.pztCumaTasti ? "Pzt/Cuma'ya sığmadı" : ""].filter(Boolean).join("; "),
    ]);
  });
  return "﻿" + satirlar.map((r) => r.map(hucre).join(";")).join("\r\n");
}
