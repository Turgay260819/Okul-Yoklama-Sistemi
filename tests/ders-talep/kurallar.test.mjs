// Calistir: node --test tests/ders-talep/
// ders-programi-talep-modulu.md §8 kabul testleri (6. test kurallar tarafi:
// burada saf fonksiyon, Firestore kurallari icin tests/ders-talep/kurallar-firestore.test.mjs).
import "./kurulum.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GUNLER, talepNormalize, talepDogrula, secilebilirGunler, uyarilariHesapla, dagit,
  sonucDogrula, atamaDogrula, bransLimiti, CUMA_NAMAZI_GUNLERI, ascCsv, talepFormu,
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

test("2. bebekBakimi: Cuma seçilirse yalnızca 5-6 kaydedilir", () => {
  const t = talepNormalize({ tur: "bebekBakimi", gunler: ["Sa", "Ca", "Cu"] });
  assert.deepEqual(t.kapatmalar, [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-6" }]);
  assert.equal(talepDogrula(t).gecerli, true);
  const elle = { ...t, kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-8" }] };
  assert.equal(talepDogrula(elle).gecerli, false);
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

// 13 ogretmen Pazartesi mazeretli (farkli branslar ki brans uyarisi karismasin)
function kuraSenaryosu() {
  const ogretmenler = okul(70, Array.from({ length: 14 }, (_, i) => "Branş " + i));
  const talepler = {};
  ogretmenler.slice(0, 13).forEach((o) => (talepler[o.id] = talepNormalize({ tur: "mazeretliGun", gun: "Pa", aciklama: "Mazeret" })));
  return { ogretmenler, talepler };
}

test("7. 13 öğretmen Pazartesi mazeretli seçerse kura uyarısı çıkar", () => {
  const { ogretmenler, talepler } = kuraSenaryosu();
  const u = uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 });
  assert.equal(u.length, 1);
  assert.equal(u[0].mesaj, "Pazartesi: 13 mazeretli talep, sınır 12. Kura gerekli.");
  // Dağıtım başlatılamaz: admin ekranı uyarı varken düğmeyi kapatır (u.length > 0)
});

test("7b. Branş sınırı uyarısı", () => {
  const ogretmenler = okul(10, ["Türkçe"]); // 10 Türkçe -> sınır 2
  const talepler = {};
  ogretmenler.slice(0, 4).forEach((o) => (talepler[o.id] = talepNormalize({ tur: "mazeretliGun", gun: "Pa", aciklama: "x" })));
  const u = uyarilariHesapla(talepler, ogretmenler, {});
  assert.deepEqual(u.map((x) => x.mesaj), ["Pazartesi: 4 Türkçe öğretmeni, branş sınırı 2."]);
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
  // Uyarilari kura gibi coz: asan mazeretlileri mazeretsize cevir
  let u;
  while ((u = uyarilariHesapla(talepler, ogretmenler, { gunlukLimit: 12 })).length) {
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
