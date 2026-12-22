# Yum! - Calorie Tracker
Yum! - Calorie Tracker (called Plate until December 2026, which is why the repository and the saved data still use that name) runs as a home-screen web app. Your data stays on your phone. It shares its colours with the [Yum! meal planner](https://github.com/VictoriaKerimov/meal-planner).

## What leaves the phone
- **AI requests** (Describe, Scan food) go to the AI service you set up, with your own key.
- **Barcode lookups** send only the barcode number to [Open Food Facts](https://world.openfoodfacts.org). Nothing about you is sent.

The barcode reader in `vendor/zxing.min.js` is [ZXing for JS](https://github.com/zxing-js/library) (Apache 2.0, see `vendor/ZXING-LICENSE`). Barcode nutrition data comes from Open Food Facts under the Open Database Licence.
