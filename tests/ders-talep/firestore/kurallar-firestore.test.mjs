// Firestore kurallari: ders talep v2. Calistir (bu klasorde): npm install && npm test
// Kabul testi 6 (sure disinda kayit reddi) ve alan/sahiplik denetimleri.
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, Timestamp } from "firebase/firestore";

let env;
const gun = 24 * 3600 * 1000;
const ayarAcik = () => ({ donem: "Test", baslangic: Timestamp.fromMillis(Date.now() - gun), bitis: Timestamp.fromMillis(Date.now() + gun), gunlukLimit: 12, yayimlandi: false, haricler: ["tH"] });
const ayarKapali = () => ({ ...ayarAcik(), bitis: Timestamp.fromMillis(Date.now() - 1000) });
const bos = { gun: null, kapatmalar: [], duzen: null, aciklama: null, durum: "beklemede" };
const talep = (x) => ({ ...bos, ...x, guncellenme: serverTimestamp() });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-ders-talep",
    firestore: { rules: readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8") },
  });
});
after(() => env?.cleanup());

async function hazirla(ayar = ayarAcik()) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, "users/u1"), { rol: "ogretmen" });
    await setDoc(doc(db, "users/u2"), { rol: "ogretmen" });
    await setDoc(doc(db, "users/uH"), { rol: "ogretmen" });
    await setDoc(doc(db, "users/adm"), { rol: "admin" });
    await setDoc(doc(db, "teachers/t1"), { uid: "u1", ad: "Bir", brans: "Türkçe" });
    await setDoc(doc(db, "teachers/t2"), { uid: "u2", ad: "İki", brans: "Türkçe" });
    await setDoc(doc(db, "teachers/tH"), { uid: "uH", ad: "Müdür", brans: "Türkçe" });
    await setDoc(doc(db, "talepAyarlari/aktif"), ayar);
    await setDoc(doc(db, "dagitim/Test/sonuclar/t1"), { bosGun: "Sa" });
    await setDoc(doc(db, "dagitim/Test/sonuclar/t2"), { bosGun: "Ca" });
    await setDoc(doc(db, "bos_gun_istatistik/t1"), { rapor_adi: "Bir", gecmis: [] });
    await setDoc(doc(db, "bos_gun_istatistik/t2"), { rapor_adi: "İki", gecmis: [], pzt_cuma_pay: 80 });
  });
}
const ogretmen = (uid = "u1") => env.authenticatedContext(uid).firestore();
const admin = () => env.authenticatedContext("adm").firestore();

beforeEach(() => hazirla());

test("Öğretmen süre içinde kendi geçerli talebini yazar", async () => {
  const db = ogretmen();
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "bosGunIstiyorum" })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: "Doktor" })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "cocukOkul", kapatmalar: [{ gun: "Sa", blok: "5-6" }, { gun: "Ca", blok: "7-8" }, { gun: "Pe", blok: "5-6" }, { gun: "Cu", blok: "7-8" }] })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "bebekBakimi", kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-6" }] })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "bebekBakimi", kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "5-8" }] })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "agirHasta", duzen: "B", kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Pe", blok: "5-8" }, { gun: "Cu", blok: "5-8" }] })));
  await assertSucceeds(setDoc(doc(db, "talepler/t1"), talep({ tur: "cumaNamazi", kapatmalar: [{ gun: "Cu", blok: "5-6" }] })));
  await assertSucceeds(getDoc(doc(db, "talepler/t1")));
});

test("6. Talep süresi dışında kayıt reddedilir", async () => {
  await hazirla(ayarKapali());
  await assertFails(setDoc(doc(ogretmen(), "talepler/t1"), talep({ tur: "bosGunIstiyorum" })));
});

test("Başkasının talebi yazılamaz/okunamaz; dahil olmayan yazamaz", async () => {
  await assertFails(setDoc(doc(ogretmen("u2"), "talepler/t1"), talep({ tur: "bosGunIstiyorum" })));
  await assertFails(getDoc(doc(ogretmen("u2"), "talepler/t1")));
  await assertFails(setDoc(doc(ogretmen("uH"), "talepler/tH"), talep({ tur: "bosGunIstiyorum" })));
});

test("Kurala aykırı talepler reddedilir", async () => {
  const db = ogretmen();
  const ret = (x) => assertFails(setDoc(doc(db, "talepler/t1"), talep(x)));
  await ret({ tur: "yok" });
  await ret({ tur: "mazeretliGun", gun: "Sa", aciklama: "  " });                  // 5. açıklamasız
  await ret({ tur: "mazeretliGun", gun: "Sa", aciklama: null });
  await ret({ tur: "cocukOkul", kapatmalar: [{ gun: "Sa", blok: "5-6" }, { gun: "Ca", blok: "5-6" }, { gun: "Pe", blok: "5-6" }] }); // 4. üç gün
  await ret({ tur: "cocukOkul", kapatmalar: [{ gun: "Pa", blok: "5-6" }, { gun: "Sa", blok: "5-6" }, { gun: "Ca", blok: "5-6" }, { gun: "Cu", blok: "5-6" }] }); // 1. Pa+Cu
  await ret({ tur: "cocukOkul", kapatmalar: [{ gun: "Sa", blok: "5-6" }, { gun: "Sa", blok: "7-8" }, { gun: "Ca", blok: "5-6" }, { gun: "Pe", blok: "5-6" }] }); // aynı gün
  await ret({ tur: "bebekBakimi", kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Cu", blok: "7-8" }] }); // 2. Cuma 7-8
  await ret({ tur: "agirHasta", duzen: "A", kapatmalar: [] });
  await ret({ tur: "agirHasta", duzen: "B", kapatmalar: [{ gun: "Sa", blok: "5-8" }, { gun: "Ca", blok: "5-8" }, { gun: "Pe", blok: "5-8" }, { gun: "Cu", blok: "5-6" }] }); // eski B
  await ret({ tur: "cumaNamazi", kapatmalar: [{ gun: "Cu", blok: "7-8" }] });
  await ret({ tur: "bosGunIstiyorum", aciklama: "eski alan" });                    // 13. artık alan
  await ret({ tur: "bosGunIstiyorum", durum: "kuraKaybetti" });                     // durum yalnız admin
  await assertFails(setDoc(doc(db, "talepler/t1"), { ...talep({ tur: "bosGunIstiyorum" }), fazla: 1 }));
  await assertFails(setDoc(doc(db, "talepler/t1"), { tur: "bosGunIstiyorum", guncellenme: serverTimestamp() }));
});

test("Ayarlar ve dağıtım yalnızca yönetim tarafından yazılır", async () => {
  await assertFails(setDoc(doc(ogretmen(), "talepAyarlari/aktif"), ayarAcik()));
  await assertFails(setDoc(doc(ogretmen(), "dagitim/Test"), { atamalar: {} }));
  await assertFails(getDoc(doc(ogretmen(), "dagitim/Test")));
  await assertSucceeds(setDoc(doc(admin(), "talepAyarlari/aktif"), ayarKapali()));
  await assertSucceeds(setDoc(doc(admin(), "dagitim/Test"), { atamalar: {} }));
  await assertSucceeds(setDoc(doc(admin(), "talepler/t1"), { ...bos, tur: "bosGunIstiyorum", durum: "kuraKaybetti", guncellenme: serverTimestamp() }));
});

test("Sonuç: yalnızca yayımdan sonra ve yalnızca kendi belgesi", async () => {
  await assertFails(getDoc(doc(ogretmen(), "dagitim/Test/sonuclar/t1")));
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "talepAyarlari/aktif"), { yayimlandi: true }));
  await assertSucceeds(getDoc(doc(ogretmen(), "dagitim/Test/sonuclar/t1")));
  await assertFails(getDoc(doc(ogretmen(), "dagitim/Test/sonuclar/t2")));
});

test("Boş gün istatistiği: öğretmen yalnızca kendininkini okur, yazamaz; yönetim yazar", async () => {
  await assertSucceeds(getDoc(doc(ogretmen("u1"), "bos_gun_istatistik/t1")));
  await assertFails(getDoc(doc(ogretmen("u1"), "bos_gun_istatistik/t2")));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "bos_gun_istatistik/t1")));
  await assertFails(setDoc(doc(ogretmen("u1"), "bos_gun_istatistik/t1"), { rapor_adi: "Bir", gecmis: [] }));
  await assertSucceeds(getDoc(doc(admin(), "bos_gun_istatistik/t2")));
  await assertSucceeds(setDoc(doc(admin(), "bos_gun_istatistik/t2"), { rapor_adi: "İki", gecmis: [] }));
});

test("Pzt+Cuma payı %70 ve üstü öğretmen Pazartesi/Cuma mazeretli kaydedemez", async () => {
  const yasak = ogretmen("u2"); // t2: pzt_cuma_pay 80
  await assertFails(setDoc(doc(yasak, "talepler/t2"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: "x" })));
  await assertFails(setDoc(doc(yasak, "talepler/t2"), talep({ tur: "mazeretliGun", gun: "Cu", aciklama: "x" })));
  await assertSucceeds(setDoc(doc(yasak, "talepler/t2"), talep({ tur: "mazeretliGun", gun: "Sa", aciklama: "x" })));
  // t1: pay alani yok -> engel yok
  await assertSucceeds(setDoc(doc(ogretmen("u1"), "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: "x" })));
});

test("İstatistik onayı: öğretmen yalnızca kendi onayını yazar", async () => {
  await assertSucceeds(setDoc(doc(ogretmen("u1"), "bos_gun_onay/t1"), { zaman: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(ogretmen("u1"), "bos_gun_onay/t1")));
  await assertFails(setDoc(doc(ogretmen("u1"), "bos_gun_onay/t2"), { zaman: serverTimestamp() }));
  await assertFails(setDoc(doc(ogretmen("u1"), "bos_gun_onay/t1"), { zaman: serverTimestamp(), fazla: 1 }));
  await assertFails(getDoc(doc(ogretmen("u2"), "bos_gun_onay/t1")));
  await assertSucceeds(getDoc(doc(admin(), "bos_gun_onay/t1")));
});

test("Öncelikli öğretmen Pazartesi/Cuma'yı açıklamasız kaydedebilir; diğerleri yazmak zorunda", async () => {
  const t1 = ogretmen("u1"); // t1: pay alani yok -> oncelikli
  await assertSucceeds(setDoc(doc(t1, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: null })));
  await assertSucceeds(setDoc(doc(t1, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Cu", aciklama: null })));
  await assertFails(setDoc(doc(t1, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Sa", aciklama: null })));
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), "bos_gun_istatistik/t1"), { rapor_adi: "Bir", gecmis: [], pzt_cuma_pay: 50 });
  });
  await assertFails(setDoc(doc(t1, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: null })));
  await assertSucceeds(setDoc(doc(t1, "talepler/t1"), talep({ tur: "mazeretliGun", gun: "Pa", aciklama: "Doktor" })));
});
