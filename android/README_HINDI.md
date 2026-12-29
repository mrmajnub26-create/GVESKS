# GVESKS Official — Android App Guide (Simple Hindi)

## App Details
- **App Name:** GVESKS Official
- **Package Name:** `in.gvesks.official`
- **Live Website:** `https://gvesks-official-bundu.netlify.app`
- **Logo:** `public/images/emblem-logo.jpg` (bina badle icon aur splash screen ke liye use hua hai)

---

## Zaroori Security Baat (Keystore Backup)

Android **Signed Release APK** banane ke liye ek **keystore file (`gvesks-release.jks`)** aur uska **password** hota hai.
Yeh app ki **asli chabi (master key)** hai — future mein app update karne ke liye **yahi same keystore** chahiye hoti hai!

1. Keystore file aur passwords ko **kabhi bhi GitHub ya WhatsApp group mein mat dalna**.
2. Iska **2 jagah backup** rakhein:
   - Ek copy apne **private Google Drive** folder mein
   - Ek copy **Pendrive / alag computer** mein
3. Keystore password aur key alias ko password manager ya safe diary mein likh kar rakhein.

---

## Signed Release APK Kaise Banayein (2 Free Tarike)

### Tarika 1: Free GitHub Actions (Sabse Aasaan — PC par Android Studio nahi chahiye)
1. Jab updated code GitHub par push ho jaye:
   - GitHub repo kholiye → **Actions** tab → **Build Website Check & Android APK** → **Run workflow**.
2. Signed APK ke liye ek baar GitHub repo mein **Settings → Secrets and variables → Actions → New repository secret** mein yeh 4 secrets daaliye:
   - `ANDROID_KEYSTORE_BASE64` (apni `.jks` file ka base64 text)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Workflow poora hone par **Artifacts** section se **`GVESKS-Official-signed-release-apk`** download kijiye.
   - *(Agar abhi secrets nahi daale hain, to workflow testing ke liye `GVESKS-Official-test-debug-apk` banata hai.)*

### Tarika 2: Apne PC par Android Studio (Free) se
1. Free **Android Studio** install kijiye (https://developer.android.com/studio).
2. Android Studio mein **Open** → yeh `android` folder chuniye.
3. Keystore banaiye aur APK banaiye:
   - Menu: **Build → Generate Signed Bundle / APK → APK → Next**
   - **Create new...** click karke `gvesks-release.jks` file apne computer par safe jagah (jaise `D:\GVESKS-Keystore\gvesks-release.jks`) save kijiye.
   - Strong password aur alias (jaise `gvesks`) dijiye → **Next → release → Create**.
4. Ban gayi signed APK yahan milegi:
   `android\app\build\outputs\apk\release\app-release.apk`

---

## Phone Par Sync Test Kaise Karein
1. Phone mein APK copy karke install kijiye (agar "Unknown apps" ka popup aaye to Allow kijiye).
2. **Website → App test:** Computer browser mein website ke **Admin** mein jaakar ek notice ya team member add/edit kijiye → Phone app mein neeche swipe (Pull to refresh) kijiye → Woh turant app mein dikhna chahiye.
3. **App → Website test:** Phone app ke **Admin > Team** mein **"Choose photo"** se photo upload karke ek member save kijiye → Computer website refresh kijiye → Woh member aur photo website par bhi dikhna chahiye.
4. **Baaki checks:** Login band karke dubara kholna (stays logged in), PDF download (Notice / Result / Fee Receipt), WhatsApp/Phone/Maps link, Camera & Gallery upload, Back button, aur Airplane mode mein **No Internet + Retry** screen.
