# GÖREV: Ders Programı Talep Modülünü Yeni Kurallara Göre Yeniden Kur

Bu belge, Okul Yönetim Portalı'ndaki (Firebase: `okul-yoklama-sistemi-8081f`) öğretmen ders programı talep modülünün yeni kurallarını tanımlar. Kurallar kesinleşmiştir; yorum yapma, belirsizlik görürsen bana sor.

## 0. Çalışma şekli

1. Başlamadan önce yeni bir git branch aç (`ders-talep-v2`).
2. Mevcut projede ders programı talep modülünü bul (muhtemelen `portal.html` içinde). Nasıl çalıştığını ve hangi Firestore koleksiyonlarını kullandığını bana kısaca özetle. Ardından aşağıdaki plana geç.
3. `portal.html` zaten çok büyük. Yeni modülü ayrı dosyalarda kur: `ders-talep.html` (öğretmen), `ders-talep-admin.html` (admin), ortak mantık için `js/ders-talep-kurallar.js` (native ES module, framework yok). Portal menüsüne sadece bu sayfalara giden bağlantılar eklensin.
4. Mevcut `teachers` koleksiyonunu ve öğretmenin branş alanını kullan. Alan adını koddan tespit et, tahmin etme.
5. Kural doğrulamasını tek bir saf fonksiyonda topla (`talepDogrula(talep)`). Hem form hem admin ekranı bu fonksiyonu kullansın. Firestore güvenlik kuralları da aynı sınırları uygulasın.
6. Her aşamadan sonra bana neyi değiştirdiğini söyle. Deploy etmeden önce onay iste.

---

## 1. Temel tanımlar

- **Günler:** Pazartesi, Salı, Çarşamba, Perşembe, Cuma (`Pa`, `Sa`, `Ca`, `Pe`, `Cu`).
- **Saatler:** Öğleden önce 1–4. saatler, öğleden sonra 5–8. saatler. Kademe farkı gözetilmez.
- **Kapatma blokları:** Yalnızca `5-6` ve `7-8`. Başka blok yoktur (6–7, 2–3 vb. yok). Sabah saatleri hiçbir seçenekte kapatılamaz.
- **Öğleden sonra kapatma:** O günün 5, 6, 7, 8. saatleri.
- **Günlük boş gün sınırı:** 12 öğretmen. Ayarlardan değiştirilebilir. Mazeretli ve sistemce verilen bütün boş günler bu sınıra dahildir.
- **Branş sınırı:** Bir branştan aynı güne en fazla `ceil(branştaki öğretmen sayısı / 5)` kişi boş olabilir.
- Hiçbir öğretmene iki boş gün verilmez.
- İdareciler (müdür, müdür yardımcıları) bu sisteme dahil değildir.

## 2. Talep türleri

Öğretmen yalnızca **bir** talep türü seçer. Biri seçilince diğerleri kapanır ve sayfanın arka plan rengi değişir.

| Kod | Ad | Sayfa rengi | Öğretmenin yapacağı | Sonuç |
|---|---|---|---|---|
| `bosGunIstiyorum` | Mazeretsiz – Boş gün istiyorum | Varsayılan | Hiçbir seçim yapmaz | Boş günü sistem verir |
| `bosGunIstemiyorum` | Boş gün istemiyorum | Varsayılan | Seçince uyarı görür: **"Size boş gün verilmeyecektir."** | Boş gün verilmez |
| `mazeretliGun` | Mazeretli gün | Mavi | Açılır menüden 1 gün seçer, mazeret açıklamasını yazar (zorunlu) | Seçilen günün tamamı kapanır |
| `cocukOkul` | Çocuğu okuldan alma | Sarı | 4 farklı gün seçer, her gün için `5-6` veya `7-8` seçer | Toplam 8 saat kapanır, boş gün yok |
| `bebekBakimi` | Bebek bakımı | Açık pembe | 3 farklı gün seçer | O günlerin öğleden sonrası kapanır; Cuma seçilirse öğretmen `5-6` veya `5-8` seçer (varsayılan `5-6`). Boş gün yok |
| `agirHasta` | Ağır hasta bakımı | Kırmızı | İki hazır düzenden birini seçer (aşağıda) | Boş gün yok |
| `cumaNamazi` | Cuma namazı | Yeşil | Sadece işaretler, başka işlem yok | Cuma `5-6` otomatik kapanır. Boş günü sistem Salı, Çarşamba veya Perşembe'den verir |

**Ağır hasta bakımı düzenleri:**
- Düzen A: Pazartesi, Salı, Çarşamba, Perşembe öğleden sonra (5–8).
- Düzen B: Salı, Çarşamba, Perşembe, Cuma öğleden sonra (5–8).

## 3. Doğrulama kuralları (`talepDogrula`)

1. Tam olarak bir talep türü seçilmiş olmalı.
2. **Pazartesi–Cuma kuralı:** Hiçbir talep hem Pazartesi'yi hem Cuma'yı içeremez. Formda Pazartesi seçilince Cuma, Cuma seçilince Pazartesi seçeneklerden kalkar.
3. **Cuma kuralı:** Mazeretli kapatmalarda Cuma günü yalnızca `5-6` kapatılabilir. İstisnalar: `cocukOkul` türünde Cuma için `5-6` veya `7-8` seçilebilir; `bebekBakimi` Cuma için `5-6` veya `5-8`; `agirHasta` Düzen B'de Cuma `5-8` (tüm öğleden sonra) kapanır.
4. `cocukOkul`: tam 4 farklı gün, her gün tek blok (`5-6` veya `7-8`).
5. `bebekBakimi`: tam 3 farklı gün.
6. `agirHasta`: yalnızca Düzen A veya Düzen B.
7. `mazeretliGun`: tek gün ve boş olmayan açıklama.
8. Talep yalnızca admin'in belirlediği başlangıç ve bitiş tarihleri arasında kaydedilebilir.

## 4. Öğretmen ekranı (`ders-talep.html`)

- Giriş yapan öğretmen kendi talebini görür. Talep yoksa boş form açılır.
- Form, talep türü seçimine göre sadece ilgili alanları gösterir. Yanlış seçimi en baştan engeller (seçilemeyecek günler listede hiç görünmez).
- **Kaydet:** Talep `talepler/{ogretmenId}` belgesine yazılır. Tekrar kaydedilirse eski talebin üzerine yazılır; yalnızca son talep geçerlidir.
- Talep süresi dışında form salt okunurdur ve "Talep süresi kapalı" yazar.
- Dağıtım yayımlandıktan sonra öğretmen kendi sonucunu görür: boş günü ve kapalı saatleri.

## 5. Admin ekranı (`ders-talep-admin.html`)

1. **Ayarlar:** Talep başlangıç ve bitiş tarihi, günlük sınır (varsayılan 12), dönem adı.
2. **Talep listesi:** Bütün öğretmenler, talep türü (renkli etiketle), seçilen günler ve bloklar, mazeret açıklaması. Talep girmeyen öğretmenler ayrıca listelenir.
3. **Uyarı paneli:**
   - Salı–Perşembe mazeretli gün talebi 12'yi aşarsa kırmızı uyarı: *"Salı: 15 mazeretli talep, sınır 12. Kura gerekli."*
   - Salı–Perşembe mazeretli gün talepleri branş sınırını aşarsa uyarı: *"Salı: 4 Türkçe öğretmeni, branş sınırı 2."*
   - Pazartesi/Cuma aşımları dağıtımı engellemez; mavi bilgi kutusunda öğretmenler Pazartesi+Cuma payına göre sıralı gösterilir (bkz. §6a).
   - Pazartesi+Cuma payı %70 ve üstü öğretmenin Pazartesi/Cuma mazeretli talebi (eski kayıt) engel uyarısıdır; admin mazeretsize çevirir.
4. **Kura (yalnız Salı–Perşembe):** Sistem kura çekmez. Admin kurayı kendi imkanlarıyla çeker, sonra kaybeden öğretmenleri listeden seçip **"Mazeretsize çevir"** butonuyla `bosGunIstiyorum` türüne çevirir. Bu öğretmenlerin `durum` alanı `kuraKaybetti` olur.
5. **Dağıtımı başlat:** Ancak engel uyarıları giderildiyse çalışır (Salı–Perşembe gün/branş aşımı ve yasak Pzt/Cuma talepleri).
6. **Sonuç tablosu:** Öğretmen × gün tablosu. Her günün toplam boş sayısı ve branş dağılımı görünür. Admin herhangi bir atamayı elle değiştirebilir; değişiklik de aynı sınırlarla doğrulanır.
7. **Yayımla:** Sonuçlar öğretmenlere görünür hale gelir.
8. **Dışa aktar:** aSc'ye girilecek liste (öğretmen, boş gün, kapalı saatler) CSV olarak indirilir.

## 6. Dağıtım algoritması

Talep süresi kapandıktan sonra admin başlatır. Sıra:

1. **Talep girmeyenler:** Talebi olmayan öğretmenler `bosGunIstemiyorum` sayılır.
2. **Mazeretli günler:** Salı–Perşembe `mazeretliGun` talepleri seçilen güne yerleşir (gün sınırı kurayla çözülmüştür). Pazartesi/Cuma talepleri §6a'daki sırayla yerleşir; sığmayan `pztCumaTasti` işaretiyle 4. adıma (mazeretsiz) geçer.
3. **Cuma namazı boş günleri:** Her `cumaNamazi` öğretmenine Salı, Çarşamba veya Perşembe'den, o anda kendi branşından en az kişinin boş olduğu gün verilir. Eşitlikte okul genelinde en az kişinin boş olduğu gün seçilir. Gün sınırı ve branş sınırı aşılmaz. Atamalar tek tek yapılır ve her atamadan sonra sayılar güncellenir.
4. **Mazeretsiz boş günler:** `bosGunIstiyorum` öğretmenleri (ve Pazartesi/Cuma'ya sığmayan mazeretliler) rastgele sırayla tek tek yerleştirilir. Her öğretmen için uygun günler şunlardır: gün sınırı dolmamış ve branş sınırı dolmamış günler. Bunlar arasından okul genelinde en az kişinin boş olduğu gün seçilir; eşitlikte rastgele. Pazartesi ve Cuma'da mazeretli taleplerden sonra yer kalırsa bu adımda dolar.
5. **Yerleşemeyen öğretmen:** Hiçbir güne sığmayan öğretmen varsa dağıtım durmaz. Öğretmen `yerlesemedi` olarak işaretlenir ve admin'e gösterilir; admin elle karar verir.
6. **Kapatmalar:** `cocukOkul`, `bebekBakimi`, `agirHasta` ve `cumaNamazi` kapatmaları doğrudan sonuca yazılır (gün sınırını etkilemez).
7. Rastgelelik için kullanılan tohum (seed) dağıtım belgesine kaydedilir; aynı tohumla aynı sonuç tekrar üretilebilmelidir.

## 6a. Pazartesi + Cuma payı (geçmiş programlar)

`bos_gun_istatistik/{ogretmenId}.pzt_cuma_pay`: geçmiş programlarda boş günlerin Pazartesi veya Cuma'ya düşen yüzdesi (haftaya göre ağırlıklı).

| Grup | Pay | Pazartesi/Cuma mazeretli | Sistemin Pzt/Cuma vermesi |
|---|---|---|---|
| Öncelikli | < %45 (istatistiği olmayan da) | Seçebilir, önce yerleşir; mazeret açıklaması isteğe bağlı | Evet |
| Önceliksiz | %45 – %69 | Seçebilir (açıklama zorunlu), öncelikliler yerleştikten sonra | Evet |
| Yasak | ≥ %70 | Seçemez (form + Firestore kuralı) | Hayır |

- Pazartesi/Cuma mazeretli talepleri: önce öncelikli grup, sonra önceliksiz; grup içinde pay düşük olan önce, eşitlikte tohumlu rastgele. Gün ya da branş sınırına sığmayan otomatik mazeretsize geçer, başka güne yerleşir; admin sonuç tablosunda "Pzt/Cuma'ya sığmadı" notunu görür.
- Öğretmen Program talebi sayfasını açınca önce istatistik kartını görür (büyük kırmızı Pazartesi+Cuma payı, gruba göre uyarı) ve "Okudum" der; onay `bos_gun_onay/{ogretmenId}` belgesine bir kez yazılır. Sonra talep formu açılır.
- Sınırlar `PZT_CUMA` (ders-talep-kurallar.js) ve `pztCumaYasak()` (firestore.rules) içinde aynı tutulur.

## 7. Firestore yapısı (öneri, mevcut yapıya uyarla)

```
talepAyarlari/aktif
  donem: "2026-2027 2. Dönem"
  baslangic: Timestamp
  bitis: Timestamp
  gunlukLimit: 12
  yayimlandi: false

talepler/{ogretmenId}
  tur: "bosGunIstiyorum" | "bosGunIstemiyorum" | "mazeretliGun" | "cocukOkul" | "bebekBakimi" | "agirHasta" | "cumaNamazi"
  gun: "Pa" | ... | null                     // mazeretliGun
  kapatmalar: [{ gun: "Sa", blok: "5-6" | "7-8" | "5-8" }]
  duzen: "A" | "B" | null                    // agirHasta
  aciklama: string | null
  durum: "beklemede" | "kuraKaybetti"
  guncellenme: Timestamp

dagitim/{donem}
  seed: number
  olusturma: Timestamp
  atamalar: { [ogretmenId]: { bosGun: "Sa" | null, kapaliSaatler: [{ gun, blok }], atamaTuru: "mazeretli" | "sistem" | "elle" | "yok", durum: "yerlesti" | "yerlesemedi" } }
```

**Güvenlik kuralları:**
- Öğretmen sadece kendi `talepler/{uid}` belgesini, talep süresi içindeyken yazabilir.
- `durum`, `dagitim` ve `talepAyarlari` yalnızca admin tarafından yazılabilir.
- Öğretmen `dagitim` belgesini yalnızca `yayimlandi == true` olduğunda ve sadece kendi atamasını okuyabilir.

## 8. Kabul testleri

Her biri için otomatik veya elle test yaz ve sonucunu bana raporla:

1. `cocukOkul` talebinde Pazartesi seçiliyken Cuma seçilemez.
2. `bebekBakimi` talebinde Cuma seçilirse yalnızca `5-6` kaydedilir.
3. `cocukOkul` talebinde Cuma için `7-8` kaydedilebilir.
4. `cocukOkul` talebinde 3 veya 5 gün seçilirse kayıt reddedilir.
5. `mazeretliGun` açıklamasız kaydedilemez.
6. Talep süresi dışında kayıt reddedilir (Firestore kuralları dahil).
7. 13 öğretmen Salı'yı mazeretli seçerse admin panelinde kura uyarısı çıkar ve dağıtım başlatılamaz. (Pazartesi/Cuma'da aşım kura istemez: §6a.)
8. Admin kaybedeni mazeretsize çevirince uyarı kalkar.
9. Dağıtım sonunda hiçbir gün 12'yi, hiçbir branş kendi sınırını aşmaz.
10. Cuma namazı öğretmenlerinin boş günü yalnızca Salı, Çarşamba veya Perşembe olur.
11. `bosGunIstemiyorum` seçen ve talep girmeyen öğretmene boş gün verilmez.
12. Aynı tohumla dağıtım iki kez çalıştırılınca aynı sonuç çıkar.
13. Öğretmen talebini güncelleyince eski talep tamamen silinir; yeni talepte eski talepten kalan alan olmaz.
