# Ateş ve Su · Orman Tapınağı

[Oyunu aç](https://atesvesu.ozankaya.net) · İki kişinin ayrı tarayıcılardan oynadığı, 32 özgün bölümden oluşan bir platform oyunu.

## Birlikte oynamak

- **Arkadaşını Davet Et** ile Ateş veya Su’yu ve başlangıç bölümünü seç. **Davet Linki Oluştur** ile tek kullanımlık bağlantıyı al. Arkadaşın katıldığında oyun başlar. Bağlantıyı alan ilk kişi diğer karakteri alır.
- **Rastgele Eşleş** yalnızca sırada bekleyen diğer oyuncularla eşleştirir. İki oyuncunun da erişebildiği ilk bitmemiş bölümden başlanır.
- **Ayarlar** içinden WASD veya yön tuşlarını seç. W, yukarı ok veya boşlukla zıpla. Sarı ok seni gösterir. Telefonda ekrandaki tuşları kullan. Esc oyunu ikiniz için duraklatır.
- Ateş lavda, Su suda yürür. Yeşil zehir iki karakteri de düşürür. Kolu etkinleştirmek için yanından geç. Basınç düğmelerinde birinizin veya bir sandığın ağırlığı gerekir.
- İkiniz aynı anda kendi kapınızda durun. Elmas biçimli bölümlerde beyaz elmas zorunludur. En iyi derece için taşların tamamını hedef süre içinde toplayın.
- Dördüncü taşı geçince beş yol açılır. Bölüm bitince iki tarayıcı da oda haritasındaki ilerlemeyi kendi kayıtlarıyla birleştirir. Yeni davet oda sahibinin kayıtlarını kullanır. En iyi süre ve derece ayrı ayrı saklanır.

## Oturum ve veri

Hesap veya sohbet yoktur. Ses, tuş tercihi ve dereceler tarayıcıda tutulur. Site verilerini silmek bu cihazdaki ilerlemeyi siler. Davet kodu bağlantının # bölümünde taşınır. Yeniden bağlanma anahtarı her sekme için ayrıdır. Bağlantı kesilirse oyun 90 saniye bekler. Sunucunun yeniden başlaması etkin odaları sonlandırır. Tarayıcı kayıtları rekabetçi bir puan tablosu için doğrulanmış veri sayılmaz.

## Geliştirme

Node.js 24 ve npm kullanılır.

```sh
npm ci
npm test
npx playwright install chromium
npm run smoke
npm start
```

Yerel adres http://127.0.0.1:3100. Başka bir alan adı kullanıyorsan ORIGIN değerini tam adres olarak tanımla. Sunucu her saniye 60 fizik adımı işler ve 20 durum güncellemesi yollar. Testlerde her bölüm baştan sona yalnızca hareket komutlarıyla oynanır. Tarayıcı testi iki ayrı bağlamda daveti, tuşları, bağlantı yenilemeyi, duraklatmayı, düşmeyi ve eşleşmeyi dener.

## Yayın

Ana daldaki testler başarılı olduğunda GitHub Actions sürüm kimliğini sınırlı SSH komutuna iletir. Sunucu yalnızca deponun güncel ana dalını okur. Yeni imajın testleri ve geçici konteynerin sağlık kontrolü geçtikten sonra çalışan sürüm değiştirilir. Yeni süreç sağlıksızsa dağıtım komutu önceki imajı yeniden başlatır.

Elle geri almak için sunucuda /opt/atesvesu dizininde çalışan yönetici önce previous dosyasındaki sürümü doğrular, sonra şu komutu kullanır.

```sh
env -u SSH_CONNECTION SSH_ORIGINAL_COMMAND="$(cat previous)" ./deploy rollback
```

Dosyalar için ops/deploy ve ops/nginx.conf örnekleri bulunur. Bunlar sunucuya ilk kurulumda ayrı yüklenir. Yazı tipleri ve simgelerle ilgili lisanslar THIRD_PARTY.txt içindedir. Harita düzeni sağlanan referanstan uyarlanmıştır.
