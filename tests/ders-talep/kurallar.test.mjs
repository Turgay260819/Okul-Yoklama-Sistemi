// Calistir: node --test tests/ders-talep/
// ders-programi-talep-modulu.md §8 kabul testleri (6. test kurallar tarafi:
// burada saf fonksiyon, Firestore kurallari icin tests/ders-talep/kurallar-firestore.test.mjs).
import "./kurulum.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GUNLER, talepNormalize, talepDogrula, secilebilirGunler, uyarilariHesapla, dagit,
  sonucDogrula, atamaDogrula, bransLimiti, CUMA_NAMAZI_GUNLERI, ascCsv, talepFormu,
  bosGunOzeti, isimEslestir, adBenzerligi, pztCumaGrubu, engelUyarilari,
} from "../../public/js/ders-talep-kurallar.js";

const AYAR_ACIK = { baslangic: new Date("2026-01-01"), bitis: new Date("2030-01-01"), gunlukLimit: 12 };
const AYAR_KAPALI = { baslangic: new Date("2020-01-01"), bitis: new Date("2020-02-01"), gunlukLimit: 12 };

// Ornek okul: n ogretmen, branslar dongusel
function okul(n, branslar = ["Türkçe", "Matematik", "İngilizce", "Fen Bilimleri", "Sosyal Bilgiler", "Beden Eğitimi", "Müzik"]) {
  return Array.from({ length: n }, (_, i) => ({ id: "t" + String(i).padStart(3, "0"), ad: "Öğretmen " + i, brans: branslar[i % branslar.length] }));
}

test("1. cocukOkul: Pazartesi seçiliyken Cuma seçilemez (listede yok) ve kaydedilemez", () => {
  assert.ok(!secilebilirGunler("cocukOkul", ["Pa"]).includes("Cu"));
  assert.ok(!secilebilirGunler("cocukOkul", ["Cu"]).includes("Pa"));
  assert.ok(!secilebilirGunler("bebekBakimi", ["Pa"]).includes("Cu"));
  const t = talepNormalize({ tur: "cocukOkul", gunler: ["Pa", "Sa", "Ca", "Cu"], bloklar: { Pa: "5-6", Sa: "5-6", Ca: "7-8", Cu: "5-6" } });
  const s = talepDogrula(t);
  assert.equal(s.gecerli, false);
  assert.ok(s.hatalar.some((h) => h.includes("Pazartesi")));
});

test("2. bebekBakimi: Cuma varsayılan 5-6, istenirse 5-8", () => {
  const t = talepNormalize({ tur: "bebekBakimi", gunler: ["Sa", "Ca", "Cu"] });
  assert.deepEqual(t.kapatmalar, [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-6" }]);
  assert.equal(talepDogrula(t).gecerli, true);
  const t8 = talepNormalize({ tur: "bebekBakimi", gunler: ["Sa", "Ca", "Cu"], bloklar: { Cu: "5-8", Sa: "5-6" } });
  assert.deepEqual(t8.kapatmalar, [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-8" }]);
  assert.equal(talepDogrula(t8).gecerli, true);
  assert.equal(talepFormu(t8).bloklar.Cu, "5-8");
  assert.deepEqual(talepNormalize(talepFormu(t8)), t8);
  const elle = { ...t, kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "7-8" }] };
  assert.equal(talepDogrula(elle).gecerli, false);
  const elle2 = { ...t, kapatmalar: [{ gun: "Sa", blok: "5-6" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-6" }] };
  assert.equal(talepDogrula(elle2).gecerli, false);
});

test("3. cocukOkul: Cuma için 7-8 kaydedilebilir", () => {
  const t = talepNormalize({ tur: "cocukOkul", gunler: ["Sa", "Ca", "Pe", "Cu"], bloklar: { Sa: "5-6", Ca: "5-6", Pe: "7-8", Cu: "7-8" } });
  assert.deepEqual(talepDogrula(t), { gecerli: true, hatalar: [] });
  assert.deepEqual(t.kapatmalar.at(-1), { gun: "Cu", blok: "7-8" });
});

test("4. cocukOkul: 3 veya 5 gün seçilirse reddedilir", () => {
  const b = { Pa: "5-6", Sa: "5-6", Ca: "5-6", Pe: "5-6", Cu: "5-6" };
  assert.equal(talepDogrula(talepNormalize({ tur: "cocukOkul", gunler: ["Sa", "Ca", "Pe"], bloklar: b })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "cocukOkul", gunler: GUNLER, bloklar: b })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "cocukOkul", gunler: ["Pa", "Sa", "Ca", "Pe"], bloklar: b })).gecerli, true);
  // blok secilmemis gun de reddedilir
  assert.equal(talepDogrula(talepNormalize({ tur: "cocukOkul", gunler: ["Pa", "Sa", "Ca", "Pe"], bloklar: { Pa: "5-6" } })).gecerli, false);
});

test("5. mazeretliGun açıklamasız kaydedilemez", () => {
  assert.equal(talepDogrula(talepNormalize({ tur: "mazeretliGun", gun: "Sa", aciklama: "   " })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "mazeretliGun", gun: "Sa" })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "mazeretliGun", aciklama: "Doktor" })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "mazeretliGun", gun: "Sa", aciklama: "Doktor" })).gecerli, true);
});

test("6. Talep süresi dışında kayıt reddedilir (istemci tarafı)", () => {
  const t = talepNormalize({ tur: "bosGunIstiyorum" });
  assert.equal(talepDogrula(t, { ayar: AYAR_ACIK }).gecerli, true);
  assert.equal(talepDogrula(t, { ayar: AYAR_KAPALI }).gecerli, false);
  assert.equal(talepDogrula(t, { ayar: {} }).gecerli, false);
});

test("Diğer doğrulamalar: tür yok, ağır hasta düzenleri, cuma namazı", () => {
  assert.equal(talepDogrula(talepNormalize({})).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "agirHasta" })).gecerli, false);
  assert.equal(talepDogrula(talepNormalize({ tur: "agirHasta", duzen: "A" })).gecerli, true);
  const b = talepNormalize({ tur: "agirHasta", duzen: "B" });
  assert.deepEqual(b.kapatmalar, [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Pe", blok: "5-8" }, { gun: "Cu", blok: "5-8" }]);
  assert.equal(talepDogrula(b).gecerli, true);
  // Eski Duzen B (Cuma 5-6) artik gecersiz; dagitimda guncel duzen (Cuma 5-8) uygulanir
  const eskiB = { ...b, kapatmalar: [...b.kapatmalar.slice(0, 3), { gun: "Cu", blok: "5-6" }] };
  assert.equal(talepDogrula(eskiB).gecerli, false);
  const { atamalar } = dagit([{ id: "t1", ad: "X", brans: "A" }], { t1: eskiB }, {}, 1);
  assert.deepEqual(atamalar.t1.kapaliSaatler, b.kapatmalar);
  assert.equal(talepDogrula(talepNormalize({ tur: "agirHasta", duzen: "C" })).gecerli, false);
  const c = talepNormalize({ tur: "cumaNamazi", gun: "Pa", gunler: ["Sa"] });
  assert.deepEqual(c.kapatmalar, [{ gun: "Cu", blok: "5-6" }]);
  assert.equal(c.gun, null);
  assert.equal(talepDogrula(c).gecerli, true);
  // Mazeretli gün Cuma ve Pazartesi seçilebilir
  assert.equal(talepDogrula(talepNormalize({ tur: "mazeretliGun", gun: "Cu", aciklama: "x" })).gecerli, true);
});

// 13 ogretmen Sali mazeretli (farkli branslar ki brans uyarisi karismasin).
// Pazartesi/Cuma asimlari kura istemez (oncelik sirasiyla yerlesir), Sali-Persembe ister.
function kuraSenaryosu(gun = "Sa") {
  const ogretmenler = okul(70, Array.from({ length: 14 }, (_, i) => "Branş " + i));
  const talepler = {};
  ogretmenler.slice(0, 13).forEach((o) => (talepler[o.id] = talepNormalize({ tur: "mazeretliGun", gun, aciklama: "Mazeret" })));
  return { ogretmenler, talepler };
}

test("7. 13 öğretmen Salı mazeretli seçerse kura uyarısı çıkar", () => {
  const { ogretmenler, talepler } = kuraSenaryosu();
  const u = uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 });
  assert.equal(u.length, 1);
  assert.equal(u[0].mesaj, "Salı: 13 mazeretli talep, sınır 12. Kura gerekli.");
  assert.equal(u[0].engel, true); // Dağıtım başlatılamaz: admin ekranı engel uyarı varken düğmeyi kapatır
});

test("7b. Branş sınırı uyarısı", () => {
  const ogretmenler = okul(10, ["Türkçe"]); // 10 Türkçe -> sınır 2
  const talepler = {};
  ogretmenler.slice(0, 4).forEach((o) => (talepler[o.id] = talepNormalize({ tur: "mazeretliGun", gun: "Sa", aciklama: "x" })));
  const u = uyarilariHesapla(talepler, ogretmenler, {});
  assert.deepEqual(u.map((x) => [x.mesaj, x.engel]), [["Salı: 4 Türkçe öğretmeni, branş sınırı 2.", true]]);
});

test("7c. Pazartesi aşımı kura istemez: bilgi uyarısı, engel değil", () => {
  const { ogretmenler, talepler } = kuraSenaryosu("Pa");
  const u = uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 });
  assert.equal(u.length, 1);
  assert.equal(u[0].engel, false);
  assert.ok(u[0].mesaj.startsWith("Pazartesi: 13 mazeretli talep, sınır 12. Kura gerekmez"));
});

test("8. Kaybeden mazeretsize çevrilince uyarı kalkar", () => {
  const { ogretmenler, talepler } = kuraSenaryosu();
  const kaybeden = ogretmenler[0].id;
  talepler[kaybeden] = { ...talepNormalize({ tur: "bosGunIstiyorum" }), durum: "kuraKaybetti" };
  assert.equal(talepDogrula(talepler[kaybeden]).gecerli, true);
  assert.deepEqual(uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 }), []);
});

// Rastgele okul + rastgele talepler (uyari kalmayacak sekilde)
function rastgeleSenaryo(tohum, n = 60) {
  let a = tohum;
  const r = () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ogretmenler = okul(n, ["Türkçe", "Matematik", "İngilizce", "Fen Bilimleri", "Sosyal", "Beden", "Müzik", "Görsel", "Din Kültürü", "Teknoloji", "Bilişim"]);
  const talepler = {};
  const turler = ["bosGunIstiyorum", "bosGunIstiyorum", "bosGunIstiyorum", "bosGunIstemiyorum", "mazeretliGun", "cocukOkul", "bebekBakimi", "agirHasta", "cumaNamazi", null];
  ogretmenler.forEach((o) => {
    const tur = turler[Math.floor(r() * turler.length)];
    if (!tur) return;
    const gun = GUNLER[Math.floor(r() * 5)];
    talepler[o.id] = talepNormalize({
      tur, gun, aciklama: "x", duzen: r() < 0.5 ? "A" : "B",
      gunler: tur === "cocukOkul" ? ["Sa", "Ca", "Pe", "Pa"] : ["Sa", "Ca", "Cu"],
      bloklar: { Pa: "5-6", Sa: "7-8", Ca: "5-6", Pe: "7-8" },
    });
  });
  // Rastgele Pzt+Cuma payi (bir kismi istatistiksiz)
  ogretmenler.forEach((o) => { if (r() < 0.8) o.pztCumaPay = Math.floor(r() * 101); });
  // Engel uyarilari kura gibi coz: asan mazeretlileri mazeretsize cevir
  let u;
  while ((u = engelUyarilari(uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 }))).length) {
    const id = u[0].ogretmenler.at(-1);
    talepler[id] = { ...talepNormalize({ tur: "bosGunIstiyorum" }), durum: "kuraKaybetti" };
  }
  return { ogretmenler, talepler };
}

test("9. Dağıtım sonunda hiçbir gün 12'yi, hiçbir branş kendi sınırını aşmaz", () => {
  for (let tohum = 1; tohum <= 200; tohum++) {
    const { ogretmenler, talepler } = rastgeleSenaryo(tohum, 40 + (tohum % 50));
    const { atamalar } = dagit(ogretmenler, talepler, { gunlukLimit: 12 }, tohum);
    const d = sonucDogrula(atamalar, ogretmenler, { gunlukLimit: 12 });
    assert.equal(d.gecerli, true, `tohum ${tohum}: ${d.hatalar.join(" | ")}`);
    Object.values(d.sayac.gun).forEach((s) => assert.ok(s <= 12));
    // hiçbir öğretmene iki boş gün yok: bosGun tek değer
    Object.values(atamalar).forEach((a) => assert.ok(a.bosGun === null || GUNLER.includes(a.bosGun)));
  }
});

test("9b. Yer kalmazsa öğretmen 'yerlesemedi' olur, dağıtım durmaz", () => {
  const ogretmenler = okul(70, ["Tek"]); // limit 14/gün brans; gun limiti 12 -> 60 yer
  const talepler = Object.fromEntries(ogretmenler.map((o) => [o.id, talepNormalize({ tur: "bosGunIstiyorum" })]));
  const { atamalar } = dagit(ogretmenler, talepler, { gunlukLimit: 12 }, 7);
  const yer = Object.values(atamalar).filter((a) => a.durum === "yerlesemedi");
  assert.equal(yer.length, 10);
  assert.equal(sonucDogrula(atamalar, ogretmenler, { gunlukLimit: 12 }).gecerli, true);
});

test("10. Cuma namazı öğretmenlerinin boş günü yalnızca Sa/Ca/Pe", () => {
  for (let tohum = 1; tohum <= 100; tohum++) {
    const { ogretmenler, talepler } = rastgeleSenaryo(tohum);
    const { atamalar } = dagit(ogretmenler, talepler, {}, tohum);
    Object.entries(atamalar).filter(([id]) => talepler[id]?.tur === "cumaNamazi").forEach(([, a]) => {
      if (a.bosGun) assert.ok(CUMA_NAMAZI_GUNLERI.includes(a.bosGun));
      assert.deepEqual(a.kapaliSaatler, [{ gun: "Cu", blok: "5-6" }]);
    });
  }
});

test("10b. Cuma namazı: önce kendi branşından en az boş olan gün", () => {
  const ogretmenler = okul(15, ["Din"]); // limit 3
  const talepler = {
    t000: talepNormalize({ tur: "mazeretliGun", gun: "Sa", aciklama: "x" }),
    t001: talepNormalize({ tur: "mazeretliGun", gun: "Ca", aciklama: "x" }),
    t002: talepNormalize({ tur: "cumaNamazi" }),
  };
  const { atamalar } = dagit(ogretmenler, talepler, {}, 3);
  assert.equal(atamalar.t002.bosGun, "Pe");
});

test("11. bosGunIstemiyorum seçen ve talep girmeyen öğretmene boş gün verilmez", () => {
  for (let tohum = 1; tohum <= 50; tohum++) {
    const { ogretmenler, talepler } = rastgeleSenaryo(tohum);
    const { atamalar } = dagit(ogretmenler, talepler, {}, tohum);
    ogretmenler.forEach((o) => {
      const tur = talepler[o.id]?.tur;
      if (!tur || ["bosGunIstemiyorum", "cocukOkul", "bebekBakimi", "agirHasta"].includes(tur)) assert.equal(atamalar[o.id].bosGun, null);
      if (!tur) assert.equal(atamalar[o.id].talepYok, true);
    });
  }
});

test("12. Aynı tohumla dağıtım iki kez çalışınca aynı sonuç", () => {
  const { ogretmenler, talepler } = rastgeleSenaryo(42);
  const a = dagit(ogretmenler, talepler, {}, 123456);
  const b = dagit(ogretmenler.slice().reverse(), talepler, {}, 123456);
  assert.deepEqual(a, b);
  const c = dagit(ogretmenler, talepler, {}, 654321);
  assert.notDeepEqual(a, c);
});

test("13. Talep güncellenince eski talepten alan kalmaz", () => {
  const eski = talepNormalize({ tur: "mazeretliGun", gun: "Pa", aciklama: "Doktor" });
  const formdan = { ...talepFormu(eski), tur: "cumaNamazi" }; // formda eski degerler hala duruyor
  const yeni = talepNormalize(formdan);
  assert.deepEqual(yeni, { tur: "cumaNamazi", gun: null, kapatmalar: [{ gun: "Cu", blok: "5-6" }], duzen: null, aciklama: null, durum: "beklemede" });
  assert.deepEqual(Object.keys(yeni).sort(), Object.keys(eski).sort());
});

test("Elle değişiklik aynı sınırlarla doğrulanır", () => {
  const ogretmenler = okul(20, ["A"]); // brans limiti 4
  const talepler = Object.fromEntries(ogretmenler.map((o) => [o.id, talepNormalize({ tur: "bosGunIstiyorum" })]));
  talepler.t019 = talepNormalize({ tur: "cumaNamazi" });
  const { atamalar } = dagit(ogretmenler, talepler, {}, 5);
  const pa = Object.entries(atamalar).find(([, a]) => a.bosGun === "Pa")[0];
  const baska = Object.entries(atamalar).find(([, a]) => a.bosGun === "Sa")[0];
  assert.equal(atamaDogrula(atamalar, baska, "Pa", { ogretmenler, talepler }).gecerli, false); // Pa brans 4/4 dolu
  assert.equal(atamaDogrula(atamalar, pa, "Pa", { ogretmenler, talepler }).gecerli, true);
  assert.equal(atamaDogrula(atamalar, "t019", "Cu", { ogretmenler, talepler }).gecerli, false);
  assert.equal(atamaDogrula(atamalar, baska, null, { ogretmenler, talepler }).gecerli, true);
});

test("İdareciler hariç tutulur; branş sınırı ceil(n/5)", () => {
  assert.equal(bransLimiti(1), 1);
  assert.equal(bransLimiti(5), 1);
  assert.equal(bransLimiti(6), 2);
  assert.equal(bransLimiti(11), 3);
  const ogretmenler = okul(10, ["X"]);
  const talepler = Object.fromEntries(ogretmenler.map((o) => [o.id, talepNormalize({ tur: "bosGunIstiyorum" })]));
  const { atamalar } = dagit(ogretmenler, talepler, { haricler: ["t000", "t001"] }, 1);
  assert.equal(atamalar.t000, undefined);
  assert.equal(Object.keys(atamalar).length, 8);
  const csv = ascCsv(atamalar, ogretmenler, { haricler: ["t000", "t001"] });
  assert.equal(csv.split("\r\n").length, 9);
});

// ── Geçmiş programlarda boş gün istatistiği ──
// Rapordaki Berk Garipolan satiri: Sal 4, Car 39.2, Cuma 2, toplam 45.2, Pzt+Cuma %4,
// bos gunsuz program 0, iki bos gunlu program 2, pencere 0.
const p = (program, hafta, ders, [Pa, Sa, Ca, Pe, Cu], pencere = 0) => ({ program, tarih: program, hafta, haftalik_ders: ders, gunler: { Pa, Sa, Ca, Pe, Cu }, pencere });
const BERK = [
  p("12.09.2025", 4.0, 14, [2, 0, 0, 4, 8]), p("10.10.2025", 16.0, 16, [6, 4, 0, 2, 4]),
  p("13.02.2026", 5.2, 20, [8, 4, 0, 2, 6]), p("23.03.2026", 3.6, 20, [6, 8, 0, 2, 4]),
  p("16.04.2026", 2.0, 20, [8, 8, 0, 4, 0]), p("30.04.2026", 8.4, 20, [8, 4, 0, 2, 6]),
];

test("Boş gün özeti rapordaki değerleri verir", () => {
  const z = bosGunOzeti(BERK);
  assert.deepEqual(z.gunHafta, { Pa: 0, Sa: 4, Ca: 39.2, Pe: 0, Cu: 2 });
  assert.equal(z.toplamHafta, 45.2);
  assert.equal(z.pztCumaPay, 4);
  assert.equal(z.bosgunsuzProgram, 0);
  assert.equal(z.ikiBosgunluProgram, 2);
  assert.equal(z.haftalikPencere, 0);
  assert.equal(z.programSayisi, 6);
  // Hafta agirlikli pencere: (1*1 + 10.2*1 + 25.2*1 + 3.6*4) / 77.4 = 0.66 -> 0.7
  const ahmet = [p("a", 1, 30, [8, 8, 6, 4, 4], 1), p("b", 10.2, 30, [8, 8, 6, 4, 4], 1), p("c", 25.2, 28, [6, 8, 6, 6, 2], 1),
    p("d", 3.6, 21, [8, 4, 5, 4, 0], 4), p("e", 37.4, 21, [8, 6, 2, 5, 4], 0)];
  assert.equal(bosGunOzeti(ahmet).haftalikPencere, 0.7);
  const hic = bosGunOzeti([p("a", 5, 20, [4, 4, 4, 4, 4])]);
  assert.equal(hic.toplamHafta, 0);
  assert.equal(hic.pztCumaPay, null);
  assert.equal(bosGunOzeti([]).programSayisi, 0);
});

test("Rapordaki adlar sistemdeki öğretmenlerle eşleşir", () => {
  const ogretmenler = [
    { id: "a", ad: "BERK GARİPOLAN" }, { id: "b", ad: "Aybüke Ergeç Çakır" }, { id: "c", ad: "Özlem Salkım Yergök" },
    { id: "d", ad: "Ahmet Çetin" }, { id: "e", ad: "Aslı Çetin" }, { id: "f", ad: "Yeni Öğretmen" },
  ];
  const e = isimEslestir(["Berk Garipolan", "Aybüke Özge Ergeç Çakır", "Oşan Salkım Yergök", "Ahmet Çetin", "Aslı Çetin", "Ebru Sakarya"], ogretmenler);
  assert.deepEqual([e["Berk Garipolan"].id, e["Berk Garipolan"].guven], ["a", "tam"]);       // büyük harf / İ
  assert.deepEqual([e["Aybüke Özge Ergeç Çakır"].id, e["Aybüke Özge Ergeç Çakır"].guven], ["b", "benzer"]); // ikinci ad eksik
  assert.deepEqual([e["Oşan Salkım Yergök"].id, e["Oşan Salkım Yergök"].guven], ["c", "benzer"]); // yazım hatası
  assert.equal(e["Ahmet Çetin"].id, "d");
  assert.equal(e["Aslı Çetin"].id, "e");
  assert.deepEqual([e["Ebru Sakarya"].id, e["Ebru Sakarya"].guven], [null, "yok"]);
  // Bir ogretmen iki rapor adina verilmez
  const iki = isimEslestir(["Ahmet Çetin", "Ahmet Cetin"], [{ id: "d", ad: "Ahmet Çetin" }]);
  assert.equal([iki["Ahmet Çetin"].id, iki["Ahmet Cetin"].id].filter(Boolean).length, 1);
  assert.ok(adBenzerligi("Ali Veli", "Mehmet Kaya") < 0.75);
});

// ── Pazartesi + Cuma payına göre öncelik / yasak ──
const mz = (gun) => talepNormalize({ tur: "mazeretliGun", gun, aciklama: "x" });

test("Pzt+Cuma grupları: <45 öncelikli, 45-69 önceliksiz, >=70 yasak, verisiz öncelikli", () => {
  assert.equal(pztCumaGrubu(null), "oncelikli");
  assert.equal(pztCumaGrubu(undefined), "oncelikli");
  assert.equal(pztCumaGrubu(0), "oncelikli");
  assert.equal(pztCumaGrubu(44), "oncelikli");
  assert.equal(pztCumaGrubu(45), "onceliksiz");
  assert.equal(pztCumaGrubu(69), "onceliksiz");
  assert.equal(pztCumaGrubu(70), "yasak");
  assert.equal(pztCumaGrubu(100), "yasak");
});

test("Yasak grup Pazartesi/Cuma'yı mazeretli seçemez", () => {
  assert.deepEqual(secilebilirGunler("mazeretliGun", [], "yasak"), ["Sa", "Ca", "Pe"]);
  assert.deepEqual(secilebilirGunler("mazeretliGun", [], "onceliksiz"), GUNLER);
  assert.equal(talepDogrula(mz("Pa"), { grup: "yasak" }).gecerli, false);
  assert.equal(talepDogrula(mz("Cu"), { grup: "yasak" }).gecerli, false);
  assert.equal(talepDogrula(mz("Sa"), { grup: "yasak" }).gecerli, true);
  assert.equal(talepDogrula(mz("Pa"), { grup: "onceliksiz" }).gecerli, true);
  // Eski kayit: yasak gruptan Pa talebi engel uyarisi verir
  const ogretmenler = okul(10);
  ogretmenler[0].pztCumaPay = 80;
  const u = uyarilariHesapla({ t000: mz("Pa") }, ogretmenler, {});
  assert.deepEqual(u.map((x) => [x.tip, x.engel, x.ogretmenler]), [["yasak", true, ["t000"]]]);
});

test("Pazartesi: önce öncelikli grup, grup içinde düşük pay; sığmayan başka güne", () => {
  // 14 farkli brans (brans siniri 1 her biri tek kisi) -> yalnizca gun siniri (3) devrede
  const ogretmenler = okul(14, Array.from({ length: 14 }, (_, i) => "B" + i));
  const paylar = [60, 10, 50, 40, null, 65];      // t000..t005 Pazartesi istiyor
  const talepler = {};
  paylar.forEach((p, i) => { ogretmenler[i].pztCumaPay = p; talepler[ogretmenler[i].id] = mz("Pa"); });
  for (let tohum = 1; tohum <= 30; tohum++) {
    const { atamalar } = dagit(ogretmenler, talepler, { gunlukLimit: 3 }, tohum);
    const pa = Object.entries(atamalar).filter(([, a]) => a.bosGun === "Pa").map(([id]) => id).sort();
    // oncelikli: t004 (verisiz=0), t001 (10), t003 (40) -> Pazartesi dolar
    assert.deepEqual(pa, ["t001", "t003", "t004"], `tohum ${tohum}`);
    ["t000", "t002", "t005"].forEach((id) => {
      assert.equal(atamalar[id].pztCumaTasti, true);
      assert.notEqual(atamalar[id].bosGun, "Pa");
      assert.equal(atamalar[id].atamaTuru, atamalar[id].bosGun ? "sistem" : "yok");
    });
    assert.equal(sonucDogrula(atamalar, ogretmenler, { gunlukLimit: 3 }).gecerli, true);
  }
  // Yer varsa onceliksiz de yerlesir
  const { atamalar } = dagit(ogretmenler, talepler, { gunlukLimit: 12 }, 1);
  assert.equal(Object.values(atamalar).filter((a) => a.bosGun === "Pa").length, 6);
});

test("Yasak gruba sistem Pazartesi/Cuma vermez; elle de verilemez", () => {
  for (let tohum = 1; tohum <= 100; tohum++) {
    const { ogretmenler, talepler } = rastgeleSenaryo(tohum);
    const { atamalar } = dagit(ogretmenler, talepler, { gunlukLimit: 12 }, tohum);
    ogretmenler.filter((o) => o.pztCumaPay >= 70).forEach((o) => assert.ok(!["Pa", "Cu"].includes(atamalar[o.id].bosGun), `tohum ${tohum} ${o.id}`));
    assert.equal(sonucDogrula(atamalar, ogretmenler, { gunlukLimit: 12 }).gecerli, true);
  }
  const ogretmenler = okul(20, ["A", "B", "C", "D"]);
  ogretmenler[0].pztCumaPay = 90;
  const talepler = Object.fromEntries(ogretmenler.map((o) => [o.id, talepNormalize({ tur: "bosGunIstiyorum" })]));
  const { atamalar } = dagit(ogretmenler, talepler, {}, 2);
  const yasakMi = (g) => atamaDogrula(atamalar, "t000", g, { ogretmenler, talepler }).hatalar.some((h) => h.includes("Pazartesi+Cuma payı"));
  assert.equal(atamaDogrula(atamalar, "t000", "Cu", { ogretmenler, talepler }).gecerli, false);
  assert.equal(yasakMi("Cu"), true);
  assert.equal(yasakMi("Pa"), true);
  assert.equal(yasakMi("Ca"), false);
  const elle = { ...atamalar, t000: { ...atamalar.t000, bosGun: "Pa" } };
  assert.equal(sonucDogrula(elle, ogretmenler, {}).gecerli, false);
});

test("Öncelikli grup Pazartesi/Cuma mazeretli günde açıklama yazmak zorunda değil", () => {
  const bos = (gun) => talepNormalize({ tur: "mazeretliGun", gun, aciklama: "  " });
  assert.equal(bos("Pa").aciklama, null);
  assert.equal(talepDogrula(bos("Pa"), { grup: "oncelikli" }).gecerli, true);
  assert.equal(talepDogrula(bos("Cu"), { grup: "oncelikli" }).gecerli, true);
  assert.equal(talepDogrula(bos("Sa"), { grup: "oncelikli" }).gecerli, false);
  assert.equal(talepDogrula(bos("Cu"), { grup: "onceliksiz" }).gecerli, false);
  assert.equal(talepDogrula(bos("Pa")).gecerli, false); // grup bilinmiyorsa zorunlu
});
