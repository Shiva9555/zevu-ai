# Zevu AI — Publish checklist (Step 10)

## Before stores
- [ ] Backend deployed (Render) with `GEMINI_API_KEY` set in Environment
- [ ] Privacy policy URL live (`privacy.html`)
- [x] Store listing copy + 8 screenshot captions ready (`publish/store-listing.md`)
- [x] Data safety / privacy labels draft (`publish/data-safety.md`)
- [x] 8 screenshot assets + feature graphic (`publish/assets/`, regenerate: `node scripts/make-publish-assets.js`)
- [ ] Real support email mailbox (placeholder vaddu)
- [ ] Test login, chat, voice, image, approval, payment on a real phone

## Google Play Store
1. Play Console account — **$25 one-time** (Siva must pay; not done yet)
2. Create app "Zevu AI", package id e.g. `com.kuruvasiva.zevu`
3. Build signed AAB: `flutter build appbundle` (needs Android SDK + keystore)
4. Upload AAB → closed testing (12 testers, 14 days for new personal accounts)
5. Store listing: icon, feature graphic, screenshots, short/full description
6. Data safety form, content rating, target audience, ads declaration
7. In-app products: ₹199 / ₹499 / ₹899 / ₹1,499 subscriptions
8. Submit for review

## Apple App Store
1. Apple Developer Program — **$99/year** (Siva must pay; not done yet)
2. App Store Connect: create app, bundle id e.g. `com.kuruvasiva.zevu`
3. Build with Xcode on a Mac (or Codemagic CI): `flutter build ipa`
4. Upload via Xcode/TestFlight, test with TestFlight
5. Listing: screenshots, description, keywords, privacy labels, support URL
6. In-app purchases matching the plans above
7. Submit for App Review

## Blocked until Siva acts
- Play Console $25, Apple Developer $99/year, Razorpay account/keys,
  OAuth apps for Gmail/Drive/Instagram/WhatsApp.
