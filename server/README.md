# Sync server

The small server that lets the calorie tracker (Yum! - Calorie Tracker, this repo) and the meal planner (Yum!,
repo `meal-planner`) share data. It runs on Cloudflare's free plan and stores one encrypted
document per app. It can't read them: the key is made from the sync code, which stays on your phones.

## Set it up (about 5 minutes, no typing commands)

1. Make a free account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) and confirm your email.
2. Click this button:

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VictoriaKerimov/plate/tree/main/server)

3. Connect your GitHub account when it asks. Cloudflare puts its own copy of this folder in a new repository.
4. Leave every setting as it is and click **Create and deploy**. It also makes the database.
5. Copy the address it shows, which looks like `https://yum-sync.your-name.workers.dev`. Opening it should show
   `{"ok":true,"service":"yum-sync"}`.
6. Put that address in `SYNC_URL` in this repo's `js/config.js` and in the meal planner repo's `src/plate.ts`.

Then open **Settings > Connect meal planner** in the calorie tracker, make a sync code, and enter it in the meal
planner under **Settings > Connect Calorie Tracker**.

The address isn't a secret. The sync code is.

## Adding another app

Pick a short name for it (like `workout`), copy `js/sync.js`, and have it `push` its own document and `pull` the others.
The server takes up to 8 apps per code and needs no change.

## Run it on a computer

```bash
npm install
npm run dev
```
