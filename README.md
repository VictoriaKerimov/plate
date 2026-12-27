# Yum! - Calorie Tracker
Yum! - Calorie Tracker (called Plate until December 2026, which is why the repository and the saved data still use that name) runs as a home-screen web app. Your data stays on your phone. It shares its colours with the [Yum! meal planner](https://github.com/VictoriaKerimov/meal-planner).

It opens without internet after the first visit (`sw.js` keeps a copy). AI logging, new barcodes and new menus still need a connection.

## What leaves the phone
- **AI requests** (Describe, Scan food) go to the AI service you set up, with your own key. If the meal planner is connected, the names of the foods in your pantry go with them, so the AI can say which one you ate.
- **Barcode lookups** send only the barcode number to [Open Food Facts](https://world.openfoodfacts.org). Nothing about you is sent.
- **Syncing with the Yum! meal planner** (off unless you connect it) sends your goals, diet, allergies, disliked foods and which planned meals you logged, and the meal planner's planned meals and pantry nutrition, to the owner's sync server. They are encrypted on your phone first, and the server never gets the key. See `server/README.md`.
- **Syncing with the [workout app](https://github.com/VictoriaKerimov/workouts)** (off unless you connect it) works the same way and brings in the workouts you finish there.

The barcode reader in `vendor/zxing.min.js` is [ZXing for JS](https://github.com/zxing-js/library) (Apache 2.0, see `vendor/ZXING-LICENSE`). Barcode nutrition data comes from Open Food Facts under the Open Database Licence.

Food pictures come from Wikipedia and Wikimedia Commons. Each one keeps its own free licence, and the photographers are listed in the app under Settings > Nutrition advice sources and in `data/food-images.json`. To add or change one, edit `scripts/food_pictures.txt` and run `python3 scripts/build_food_pictures.py`.

## Tests
```bash
node --test tests/*.test.js
```
