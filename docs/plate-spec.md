# Plate spec (single source of truth)

This file is kept up to date automatically from the design chat. Read it at the start of every session. When the app and this spec disagree, make the app match the spec for the phases that are unlocked. Do not start a later phase until the owner asks for it. Where this file says "follow-up", it means a change that is already folded into the sections below.

# Plate redesign: full build prompt

Paste this whole file into Claude Code (or any coding assistant) as the starting brief. Build one phase at a time. After each phase the app must still run, and I will review it before you start the next one.

---

## 0. How to work

- Plate is an existing, working web app (see section 1). Extend it. Do not rewrite it from scratch, and do not remove an existing feature unless this brief says to.
- Work in the six phases in section 12, in order. At the end of each phase, stop, summarize what changed, and list anything you were unsure about.
- Keep it a static, phone-installable web app with no backend until phase 6. Store user data on the device (localStorage or IndexedDB). Wrap storage reads and writes in try/catch. The one exception is the anonymous active-user counter in section 15, which sends no personal or food data.
- Mobile first. The app is used as a home-screen web app on a phone, mostly one-handed.
- Prefer plain HTML, CSS and JavaScript. Do not add a heavy dependency without telling me why.
- If a request here conflicts with how the current code works, say so and propose the smallest change that fits. Do not silently drop either one.
- Never build anything that shames the user about food, weight or missed days (see section 2).

## 1. What already exists (keep it)

Plate is an AI calorie, macro and hydration tracker that I host on GitHub and install on my phone. Friends can use it too, and each person sets their own goals. Existing features:

- Log food by describing it or taking a photo. The AI estimates calories and macros.
- Main screen with nested colour-coded rings (calories outside; protein, carbs and fat inside), a calories-left label, a daily food quality score (1 to 100, green to red, resets daily), water tracking with a recommended amount, and a streak next to the name that opens a calendar of everything eaten.
- Daily calories can be typed in or estimated from height and weight, with a separate switch for adding workout calories to the goal. Workouts are logged on the main screen. Apple Health import works through a Shortcuts-app route.
- Macro goals can be set in grams or as a percentage of calories. Fibre and sugar show as progress rows.
- Tap a logged food to edit portion and ingredients. The edit sheet opens on the ingredients view first. Most dining hall dishes are not split into ingredients, but a self-built salad is, and so is a composed dish like the caprese sandwich (see section 8). Favourites are saved for quick add.
- Dining hall support: a daily GitHub Action fetches UMD menus (`scripts/fetch_menu.py`, `.github/workflows/menu.yml`). Halls are The Y (locationNum 19), South Campus (16) and 251 North (51). The app matches dining hall foods to menu items itself. If the AI estimate and the menu numbers differ a lot, it alerts on the main page and asks which version to log. A default "where did you eat" location is in settings, and location can be auto-selected from the phone (opt-in) but must never block logging.
- ~~AI coach chat~~ **Delete it completely** (see the removal note below this list). It no longer exists in the app.
- Themes: dark and lavender by default, a blue theme, and a light mode. Dark mode uses a very dark neutral grey background with the theme colour only on accents.
- AI provider: Google Gemini free tier is the default, and Anthropic is an option. A "Request a change" link (Google Form) sits at the very bottom of the app.

**Remove the AI coach entirely.** Delete the coach button next to settings, the chat screen, the strictness and detail sliders, the daily reminder dot, the free-limit warning and its reset time, the editable coach name, every setting for it, and any coach code, prompts, saved chat history and stored coach data on the device. Do not replace it with anything. The pet is the app's only companion. Keep the API key setting, because camera and describe logging still use it, and make sure nothing else breaks when the coach is gone (search the code for leftover references, imports and styles).

**Remove UConn entirely.** Delete its menu feed, halls and settings. Only UMD dining remains.

## 2. Tone and safety rules

- Plain food is a feature, not a flaw. Some users, including me, find simple meals less mentally taxing. Never nudge people toward more variety, more flavours or more complicated food unless they ask.
- No guilt, no streak-shaming, no red warning styling for going over a calorie target. Missed days and over-target days get a gentle message (see the copy bank).
- Weight-loss targets need a safe pace and a conservative calorie floor, and the app should refuse to set a plan below it and say why in a neutral way. Do not show plans that push an aggressive deficit.
- Leaderboards (phase 6) must never rank calories, weight or macros.
- AI estimates are estimates. Label food-safety estimates as rough.

## 2b. Look and feel (applies everywhere)

The goal is one cohesive, bold, easy-to-read style, closer to bitePal. Do not copy bitePal's art, logo, name or text. Only the layout ideas and feel.

- **Bigger type.** One bold sans-serif (system font stack is fine) used everywhere. Big numbers 44 to 56px bold. Card labels 15px in muted grey. Body text 17px minimum, row titles 18px semibold. Nothing the user has to read is under 13px. Tap targets 44px or more.
- **One card component.** Every card on every screen is the same white card: about 28px radius, 20px padding, 12px gap between cards, soft shadow or none. A small muted label top-left, an optional round "+" button top-right (**much bigger than before: about 64px across**, a light lavender circle with a bold plus about 30px wide and 4px thick, rounded ends, drawn in the **same dark purple as the page ground colour behind the cards** so it contrasts strongly with the circle; not the cartoon outline plus, and no thin grey outline), a "..." button bottom-right that opens **Settings at that card's section** (no popup menu; see section 11b). Sheets, popups and the camera screen use the same radii and the same buttons.
- **Matching icon sizes.** Icons that sit next to each other (the bottom bar tabs, the scene bottom row, the "+" and "..." buttons on cards, the icons in rows) must all look the same size. Define one icon size per place (for example 28px in the bottom bar, 40px in the scene row, 24px on cards), draw every icon inside that box with the same padding, and never use emoji for UI icons. Use the cartoon set in section 2c everywhere.
- **Ruler input (one component for every number the person sets).** It is the same **amount card** as on the item sheet (section 8, "My meal" > item sheet): a round **minus** button at the left, a round **plus** button at the right, the value in big bold type in the middle with its unit in lighter type, and under it a **horizontal ruler** of tick marks the user drags sideways (the middle tick is the current value and stays centred, longer ticks at whole units, easing to a stop, a light tick haptic per step when Haptics is on). Each use sets its own range and step. Where a value is a word (a scale), the word shows in place of the unit under the number. Use it in setup and in Settings **instead of typed number boxes, steppers and small sliders** wherever a number is set (the full list is in section 11b). Typing is still available: tapping the big number opens the keypad for that value.
- **Colour.** Keep the app's dark lavender theme. Cards are white on the scene background. One accent colour for primary actions and progress. No red for over-target or warnings anywhere (END buttons use the accent).
- **Motion.** Sheets slide up, cards tap-press slightly, progress rings and bars animate. Keep it quick (under 250ms).
- **Swipe.** Anything with options that sit side by side can be swiped as well as tapped: the four main tabs and the setup pages.

## 2c. Icon set (use everywhere)

All UI icons come from one cartoon set, saved in `docs/assets/icons/`: `sprite.svg` (every icon as a `<symbol id="i-NAME" viewBox="0 0 48 48">`, use with `<svg><use href="icons/sprite.svg#i-NAME"/></svg>`) and one standalone `NAME.svg` per icon. Copy them into the app's images folder. Do not redraw them, recolour them or swap in emoji or other icon libraries. Style: thick dark-purple outline (#2b2240, 3px in the 48px box), rounded corners, flat bright fills. Draw each in the box size for its place (28px bottom bar, 40px scene row, 24px on cards and rows), all with the same padding. **Every icon is centred in its 48px box** (the middle of its drawing, measured by its bounding box, sits at 24,24), so it sits dead centre in any circle or button. When an icon is placed in a circle (Settings rows, page titles, the pet card buttons), the circle is `display: grid; place-items: center`, the svg is `display: block` at a fixed square size, with no margin, padding, `vertical-align` or `line-height` offset, and no `transform` nudges; a title next to it is vertically centred on the circle with `align-items: center`. Check every circle at 3x zoom on the phone.

| Icon | Name | Used for |
|---|---|---|
| Fork and knife | `meals` | Meals tab |
| Dumbbell | `workout` | Workouts tab, Workout row in the quick menu |
| House | `home` | Home tab |
| Bars | `data` | Data tab |
| Plus | `plus` | quarter-circle "+" button in the bottom bar (card "+" buttons use the bold purple plus in section 2b instead) |
| Cogwheel | `gear` | Settings button on Home |
| Calendar | `calendar` | Today button in the scene row |
| Flame | `fire` | streak (scene row, streak animation drawn large) |
| Shopping cart | `shop` | shop button in the scene row |
| Scale | `weight` | Weight row in the quick menu, Weight card |
| Water drop | `water` | Water card and Water row |
| Stopwatch (simple clock face) | `fasting` | Fasting card and Fasting row |
| Camera | `camera` | Scan food |
| Location pin | `pin` | the location button on Describe and Scan food |
| Barcode | `barcode` | barcode button in the Scan food camera bar |
| Speech bubble | `describe` | Describe |
| Cloche | `dining` | Dining hall |
| Star | `star` | favourites, the Favorites buttons |
| Pencil | `pencil` | edit buttons (Started and Goal in Fasting, the pet card in Settings), and the Request a change row |
| Up and down arrows | `swap` | Calories eaten / left flip **and** the Change order button (the very same icon in both places) |
| Trash can | `trash` | delete buttons (item, meal), Settings: Delete all my data and Delete current fast |
| Person | `person` | Settings: Personal details |
| Four colour squares | `widgets` | Settings: Home layout |
| Name tag | `name` | Settings: Your name, and the pet's Name |
| Birthday cake | `age` | Settings: Age |
| Male and female sign | `sex` | Settings: Sex |
| Ruler | `height` | Settings: Height |
| Three bars | `macros` | Settings: Macros |
| Speedometer | `pace` | Settings: Pace (inside the Smart plan page) |
| Light bulb | `smart` | Settings: Smart plan |
| Leaf | `diet` | Settings: Diet style |
| Warning triangle | `allergy` | Settings: Allergies |
| Cupcake | `snack` | Settings: Snacks and dessert |
| Thumbs down | `dislike` | Settings: Disliked foods |
| Pizza slice | `cheat` | Settings: Cheat day |
| Chef hat | `chef` | Settings: Complexity and simplicity row, and the Complexity part of that sheet |
| Lightning bolt | `quick` | Settings: the Simplicity part of the Complexity and simplicity sheet |
| Two overlapping squares | `shortcut` | Settings: Location shortcut |
| Crescent moon | `moon` | Settings: Eating window |
| Double arrow | `skip` | Settings: Skip tonight (in Eating window) |
| Water bottle | `bottle` | Settings: Main container (in Water) |
| Cup | `cup` | Settings: Secondary containers (in Water) |
| Flag | `flag` | Settings: Daily goal (in Water) |
| Smiley | `smile` | Settings: Personality (in the pet sheet) |
| Heart | `heart` | Food quality widget |
| Eye | `eye` | Settings: reserved (Show on Home now uses each card's own icon) |
| Sparkles | `sparkle` | Settings: AI and API key |
| Key | `key` | the API key field inside AI and API key |
| Arrow out of tray | `export` | Settings: Export |
| Arrow into tray | `import` | Settings: Import |
| Circular arrow | `reset` | Settings: Recalculate now (inside the Smart plan page) |
| Target | `target` | Settings: Calories row |
| Paw | `paw` | Settings: Animal row in the pet sheet |
| Speaker with waves | `sound` | Settings: Sound effects |
| Phone with vibration lines | `haptics` | Settings: Haptics |
| Sun | `sun` | Settings: Theme |
| Pulse line on a purple square | `activity` | Settings: Activity level |
| Clipboard with checks | `training` | Settings: Training plan |
| Thermometer | `thermo` | Settings: Warm-up and cool-down |
| Ticket | `ticket` | Settings: Dining hall plan |
| Open book | `book` | Settings: My recipes, Nutrition advice sources |
| Bookmark | `bookmark` | Settings: Saved versions |
| Info circle | `info` | Settings: App version |
| Diagonal ruler | `ruler` | Settings: Measurement system |
| Paint palette | `color` | pet card dress-up button: Color |
| Top hat | `hat` | pet card dress-up button: Hat |
| T-shirt | `costume` | pet card dress-up button: Costume |
| Picture of a hill and sun | `background` | pet card dress-up button: Background |
| Three dots | `more` | the "..." button on cards |
| Green check | `check` | completed fasting, done states |
| Cross | `close` | close buttons on pages and sheets |
| Left chevron | `back` | back buttons |

Rules: the selected tab keeps the same icon on a filled circle (no recolouring needed). Icons that sit side by side must look the same size. If a screen needs an icon that is not in this set, ask the owner instead of inventing one.

## 3. Navigation

- The bottom bar has **five equal-width slots**, left to right: **Meals**, **Workouts**, **Home**, **Data**, and a **quarter-circle "+" button** in the bottom-right corner. Home is the middle slot, so it sits exactly at the horizontal center of the screen. **The quarter-circle "+" must contrast strongly in daytime** (it is too faint on the light day background now): in the day theme fill it with the **dark night-purple** (the same dark purple as the night theme's ground colour) with a white plus about 30px wide and 4px thick, rounded ends, and a soft shadow so it stands out; at night keep it as it is now if it already contrasts well.
- The "+" is one slot wide (about 68px), shaped as a quarter circle anchored in the bottom-right corner (curved edge facing up and left), rising slightly above the bar. Tapping it opens the **quick menu** (section 8) from anywhere. Restyle the four tab slots (Meals, Workouts, Home, Data) as one floating rounded pill with a **faint grey outline**, ending just before the "+" slot so there is a clear gap between the pill and the quarter circle. The slot positions do **not** change: the four tabs stay exactly where the five-slot layout puts them (Home still exactly centred) and the pill is drawn around them, not resized to move them. The tabs are **icon-only, with no text labels** (give each an accessible name for screen readers). The selected tab gets a filled circle behind its icon, icons are large, and the same style is used on every screen. **Icons must never be clipped:** draw each icon in a 28px box with at least 2px of padding inside its viewBox, never set overflow hidden on the pill, a slot or the selected circle, and make sure the pill is tall enough for the selected circle plus its padding. Check every icon (Meals, Workouts, Home, Data) in both selected and unselected states on a real phone width, and fix any edge that is cut off.

**Tab icons.** The four tabs use the cartoon icons from section 2c: `meals` (plain fork and knife), `workout`, `home`, `data`. Use them as drawn, not the old outline icons.
- **Swipe between tabs:** swiping sideways on the screen moves between the four tabs in order (Meals, Workouts, Home, Data), with the page sliding and the pill's selected circle following. Tapping an icon does the same slide. A swipe only counts when it starts outside controls that already use sideways gestures (drag-to-reorder, sliders, horizontally scrolling rows) and is clearly more sideways than vertical, so normal vertical scrolling never triggers it. The first and last tabs do not wrap around.
- **Bottom blur reaches the screen edge.** The blur or fade behind the bottom bar and the page dots must run all the way to the physical bottom of the screen, with no clear strip under it. Make it one fixed layer pinned to `bottom: 0` whose height is the bar plus the dots plus `env(safe-area-inset-bottom)`, so it covers the home-indicator area too. Do not offset it with a margin or by placing it above the inset. Set `viewport-fit=cover` in the viewport meta tag, give the page background a colour that extends under the inset, and let the scrolling content continue underneath the layer with enough bottom padding that the last card is never hidden. Check it as a home-screen web app on an iPhone, because the inset behaves differently from Safari.
- **Page dots:** four small dots (about 6px, 8px apart) sit just above the bottom bar, centred on the screen, one per tab in the same order. The current tab's dot is filled in the accent colour and the others are muted grey. The dots follow the swipe as the page slides, and tapping a dot jumps to that tab. They stay clear of the quarter-circle "+" and the safe-area inset, and they do not appear over the camera, sheets or the quick menu.
- **Hold the dots to scrub:** pressing and holding the dots (about a quarter of a second) enters scrub mode, like holding the progress bar on TikTok. While the finger is down, the whole screen locks so it can only move sideways: vertical scrolling and the normal swipe gesture are off, and the dots grow slightly and show a soft highlight. Dragging left or right then moves through the tabs very fast over a **short range**: the whole run from the first tab to the last takes only about 100px of finger movement (about 33px per tab), measured from where the finger is when scrub mode starts, so from any tab the last (or first) tab is one short flick away. The pages follow the finger immediately with no easing or lag, can show a position between two tabs while dragging, the dots track along, and the movement is clamped at both ends. On release the app snaps to the nearest tab and everything unlocks. A quick tap on a dot still just jumps to that tab, and a touch cancel (a call, a notification) must also unlock everything. Scrolling must never stay locked.
- Leave room at the bottom for the iPhone home indicator (safe-area inset) so the bar and the "+" never sit under it.
- Meal prep features (planner, pantry, dislikes, expiry tracking, dining hall suggestions) live **only** in the Meals tab, never on Home.

## 4. Home screen

Home is a **scrolling stack of cards** under the pet scene.

- **Pet scene (top):** the **"Hi, name" line and the settings gear sit higher**: move that top row up about 16px so it starts just below the status bar (`env(safe-area-inset-top)` plus about 6px) instead of floating lower on the scene, and make the gear about 30% bigger (about 36px icon with a 48px tap target). the pet sitting in a simple flat scene you draw yourself (sky, rolling hills, a small house or similar, in the app's colours). The sky switches between day and night with the time of day. Over the scene: the name, with a small moon icon and the word "Fasting" under it **only while a fast is running** (otherwise nothing under the name), a settings (gear) icon top-right, and a bottom row described in **Scene bottom row** below.
- **No calendar on Home.** There is no week strip and no month picker anywhere on Home. Home always shows today, and past days are viewed in the Data tab through the streak calendar. The one calendar control left on Home is the small Today button in the scene bottom row below.
- **Scene bottom row.** One row along the bottom of the scene, with **no ovals, pills or backgrounds** behind anything in it (just the icons and text, made readable on the scene with a soft shadow):
  - **Left:** the `calendar` icon (section 2c, no date on it) with the word **Today** to its right. Tapping it switches to the Data tab and scrolls to the **Food log** section, the widget that shows what was eaten that day. The old `docs/assets/calendar.png` is no longer used; do not use the 📅 or 🗓 emoji.
  - **Right:** the `fire` icon (dimmed when the streak is 0) with the **streak number** right beside it in bold at about 28px. Next to it, the `shop` icon (a shopping cart), which will open the shop for accessories and backgrounds later. Until the shop exists in phase 3, tapping it shows a small "Shop coming soon" message and nothing else.
  - **All three icons must look the same size.** Draw the `calendar`, `fire` and `shop` icons in the same **40px by 40px** box, same vertical centre line, same gap between each. The streak number is vertically centred on the fire. No emoji anywhere in this row.
  - Tapping the streak (fire and number) still opens the streak calendar in Data. Every tap target is at least 44px even though the emoji have no outline. Keep the spacing even and keep the row clear of the bottom of the scene on small phones.
- **Full-page animations (streak and ending a fast).** Two celebrations pop up and cover the whole screen (above everything, including the bottom bar), with a softly dimmed backdrop, stay for about 3 seconds, then fade away **by themselves**. Tapping anywhere dismisses them early. Each plays once per trigger, never blocks anything after it ends, and with the system "reduce motion" setting on it shows a still version for about 1.5 seconds instead of moving. They are positive only: nothing plays for a broken streak or a missed goal.
  - **Streak:** plays (a) when the streak number goes up, and (b) the first time the app is opened each day when the streak is 1 or more (at most once per day in total). A huge cartoon fire pops up with a bounce and flicker, a few embers float up, the user's pet cheers beside it, and the streak number counts up from the old value to the new one with the words "N day streak!". Use the cartoon fire icon art, drawn large.
  - **End fast:** plays right after END is tapped (there is **no** confirmation step before ending). If the goal was reached: confetti, a big green check, "Fast complete!" and the fast's length (for example "16h 28m"), the pet celebrating. If it was ended early: a calm version with no confetti, the pet looking gentle, and a line such as "Nice work, 11h 5m". Never use words like failed, only or missed.
  - **Eating ends the fast.** When a logged meal totals **more than 25 kcal** (after the meal's x multiplier) and its time falls **inside the running fast** (after the fast started and not in the future), the logged summary screen (section 8d) shows an **"End your fast?"** card instead of the usual Done button, with the time fasted up to that meal and two buttons: **End fast** (accent) and **Keep fasting** (grey). **End fast** ends the fast **at the meal's logged time, not at the moment of the tap**, then plays the normal end-fast screen above (confetti and "Fast complete!" if the goal had been reached by then, the calm version otherwise). **Keep fasting** closes the summary and the fast keeps running. Foods totalling 25 kcal or less (black coffee, tea, a mint) never prompt, water never prompts, and a meal logged with a time before the fast started never prompts. Only one prompt per summary even if a fast could end more than once.
- **Full-screen scene background.** Extend the existing scene's background so it fills the **whole Home screen**, edge to edge, including under the status bar and the bottom bar, with no visible box edge or empty margins. Do **not** redraw or restyle the scene. Keep the sky colours, hills, house and everything already drawn exactly as they are, at the same size and position around the pet, and simply continue them outward: the sky carries on upward and to the sides, and the ground colour below the hills carries on downward behind the cards. Use one full-screen background layer behind the content, and let the cards scroll over it. The day and night switching applies to the whole background.
- **Scroll behaviour (parallax).** The whole scene stays **fixed in place** while the user scrolls: the background art, the pet, its speech bubble, the name, and the settings and streak buttons do not move. The cards scroll **up over** the scene and cover it. The first card starts just below the scene (leave a spacer the height of the scene minus a small overlap). Because the cards are opaque and sit above the scene, taps on the covered pet do nothing.
- **Gradual background change.** The area behind the cards is the scene's **ground colour** (the deep purple of the lowest hill), not white and not a light page colour. It runs **unbroken from the hills down to the very bottom of the page**, with no light band, fade-to-white or gradient between the scene and the cards, so the cards sit on the purple and the whole Home screen looks like one piece. As the user scrolls down, the sky above fades **gradually and continuously** into that same ground colour, so the strip above a pinned card header is purple too and nothing looks like a box. Tie the fade directly to the scroll position (not a timer): the original scene at the top (scroll 0), fully the ground colour once the user has scrolled about 280px (roughly the scene height), and a smooth blend in between that reverses when scrolling back up. Do it with an overlay layer whose opacity follows the scroll position, updated from a passive scroll listener inside `requestAnimationFrame`, animating only opacity and transform. Pulling past the top shows the scene's sky, and pulling past the bottom shows the ground colour. The ground, sky and house colours all follow day and night.
- **No mood text.** Never show text such as "Foxy is excited" or "Foxy is sleepy" under the name or anywhere else on Home. The pet's mood shows only through its face, its animation and its speech bubble. Remove that text and its code.
- **No white at the top or bottom.** When the user scrolls or pulls the page past the very top or very bottom (including the iPhone rubber-band bounce), only the scene's colours may show: the **sky colour above** the top edge and, below the bottom edge, the **ground colour** (the purple behind the cards, see the gradual background change above), never white, grey or the default page colour. Do it with the page background, not only with the Home content: make the page background a two-colour split (sky colour at the top half, ground colour at the bottom half), or use fixed full-screen layers that extend beyond the screen by at least 100vh above and below. Keep it correct when the day and night colours change. The same rule applies to every other tab with its own background colour: no white or mismatched strip at the top or bottom on any tab. Check it on an iPhone as a home-screen web app, scrolling all the way up and all the way down, and also with a short page.
- **Same purple on every tab.** The Meals, Workouts and Data tabs use the same ground-colour background behind their cards (also following day and night), so switching tabs never flashes a different colour and the whole app looks cohesive. Cards stay white on it, and the bottom blur layer uses the same colour.
- **Request a change** is a small centred link at the **very bottom of Home**, below the last card, linking to the existing Google Form (`https://forms.gle/vaHTfkvrnx9tD7Kx8`, opens in a new tab). It appears **only on Home**, not on the other tabs. Leave enough bottom padding so it sits clear of the bottom blur, the dots and the bar.
- **Cards, default order:**
  1. **Calories:** label "Calories eaten" with a small swap icon that flips it to "Calories left". Big number, round "+" top-right (opens the **Log food page** described under section 8, not the quick menu), three thin mini bars for Carbs, Fats and Proteins under it, and "Goal: 2,004 kcal" with a "..." menu. Full macro detail, rings, fibre and sugar stay in the Data tab.
  2. **Water:** label "Water", big total ("0 oz"), round "+" top-right, and the **water scale** (see section 7): a row or grid of the user's main container, tap to fill or empty. The footer under the icons shows **only the goal**, "Goal: 85 oz" (no container name or size), with the "..." button on the right.
  3. **Fasting card** (only if fasting is on, spec below).
  4. **Food quality:** the daily score with a ring and "No score yet" until something is logged. No award slots and no "Unlock awards" link (awards arrive in phase 3 and live in Data). Once there is a score, the card also lists the **3 things lowering the score most**, using the app's existing score factors ranked by how many points each one costs today. Each is one short plain line with a gentle fix, for example "Fibre is low: oats or fruit would help". Fixes must respect the person's allergies, diet style and food simplicity scale (never suggest complex foods at low simplicity), and use no guilt wording. If fewer than 3 factors cost anything, show only those, and if none do, show nothing. Tapping the list opens the Food quality section in Data.
  5. **Weight:** optional, **off by default**. When the user turns it on it shows the latest weight with a "+" to log. Only neutral wording such as "At goal" or nothing, never "X to go" or a coloured warning.
  6. Fibre is **not** a Home card. Fibre and sugar stay in the Data tab only.
  7. Later cards (hidden until their phase exists): **Calories left to burn** (phase 4, from the smart plan and workouts), **Meal plan** (phase 5, today's planned meals).
- **Pinned card headers (every card).** As the user scrolls, each card's header sticks to the top of the screen while that card is the one at the top, then fades away when the next card takes over, and fades back in when the user scrolls up. This applies to **every Home card**, and to the **Data tab's sections** too since they use the same card component. **Every Data section gets a title** in its card header, shown the same way as the Home card labels and pinned the same way: Today, Food log, Food quality, Streak calendar, Trends, Awards, and History and favourites (the Awards and Trends titles can show before those sections are built). Exact behaviour:
  1. **Pin.** When a card's top edge scrolls up to the pin line (just under the status bar: `env(safe-area-inset-top)` plus about 12px), its **header** stays there: just the card's label and the small icon beside it (for example "Calories eaten" and the swap icon). The card's "+" button and other controls scroll away normally and are not part of the pinned strip. The pinned strip has the card's white background and is about 56px tall. **Its top corners (and bottom corners) are always rounded**, about 28px, never cut flat, while the body is still sliding under it, while it is pinned, and while it fades out. A card that is partly scrolled past the top edge also keeps its rounded top corners.
  2. **Body tucks away.** The rest of the card keeps scrolling up and slides **under** the pinned header until it is gone, so the card visibly shrinks until only the header strip is left.
  3. **Next card replaces it.** The next card scrolls up normally and slides **over** the pinned strip, then stops when its own header reaches the pin line and pins in turn. While the next card's top edge travels from just below the strip up to the pin line, the old strip **fades out** (opacity from 1 to 0), so by the time the next card pins, the old strip is gone. Never show two pinned strips at the same time.
  4. **Scrolling back up reverses it exactly:** the old strip fades back in as the next card moves down away from the pin line, and when the card's top returns below the pin line the header settles back into its normal place with the full card. The fade follows the scroll position directly (not a timer), so it feels attached to the finger.
  5. The area above the pinned strip shows the page background, never white. Where the scene is still visible behind it, the strip floats over the scene.
  6. **Build notes.** Use `position: sticky` on each card's header with the card as its container, and do not put `overflow: hidden` (or `overflow: auto`) on any ancestor of the cards, because that breaks sticky on iPhone. Drive the fade from a passive scroll listener inside `requestAnimationFrame` or an IntersectionObserver, and animate only opacity and transform. Check it as a home-screen web app on an iPhone, scrolling slowly and fast, up and down, with cards of different heights (Fasting, Water and Meal plan are all different).
  7. **Seamless handover (fix for the glitch seen when Fasting slides over Water).** Right now, mid-handover, the old card shows as a taller, see-through grey shape with its footer ("Goal: 72 oz" and the "..." dots) poking out **above** a white pill, and a grey halo peeks out around the incoming card. It must look like one clean card instead. Rules, all of them required:
     - **One layer per card.** The pinned strip is the card's own header (sticky), not a separate copy or clone drawn somewhere else. Fade the **whole old card as a single element** with one opacity value. Never give the strip and the body different opacities or different positions, and never leave a faded body beside a solid strip.
     - **Nothing above the pin line.** The part of a card that has scrolled past the pin line is hidden completely (clip it at the pin line with `clip-path`, or let the body slide under the header so it is covered). No footer text, "..." dots, grey shapes or white edges may ever show above the strip or in the status-bar area, which stays plain page background.
     - **The strip is exactly 56px tall** with 28px rounded corners on all four corners. Once the body has fully tucked away, nothing of the old card is visible below it either: the old card's visible shape is then exactly the 56px strip.
     - **The fade starts only after the body has fully tucked away.** Do not start lowering opacity while the old card is still taller than the strip. First it shrinks to the strip at full opacity, then, as the next card's top travels from just below the strip to the pin line, the strip fades from 1 to 0. This also removes the grey halo, because there is no leftover body behind the incoming card to show.
     - **The faded strip is never visible through or around the incoming card.** The incoming card is fully opaque white, sits above the strip in stacking order (`z-index`), and its rounded top corners show only the plain page background beside them.
     - **No jumps.** Heights, positions and opacity change smoothly with scroll position in both directions, with no flash or pop at the moment the strip appears, shrinks or disappears. Test slowly and with a fast flick, up and down, at every card boundary (Calories to Water, Water to Fasting, Fasting to Food quality, and the Data sections), and on a real iPhone as a home-screen web app. Take a screenshot at the exact moment the next card's top is halfway to the pin line and confirm there is only one white strip and no grey shape.
     - If this cannot be made seamless with `position: sticky`, switch to a fixed overlay strip driven from the scroll position (one strip element whose text, opacity and clip are updated each frame), which is easier to keep clean.
  8. **Smooth scrolling (it is choppy right now).** Home scrolling must hold 60fps (120 on ProMotion phones). The most likely cause is **Low Power Mode**, which this user often has on: in it, iOS Safari runs `requestAnimationFrame` and animations at about 30fps, so anything positioned from JavaScript each frame looks choppy. So: do as much as possible in pure CSS (sticky headers, transforms, opacity), and use CSS scroll-driven animations (`animation-timeline: scroll()`) for the fades and the scene background tint where supported, with a passive scroll listener only as the fallback. Whatever JavaScript remains must do **no layout reads during scroll**: measure each card's top and height once (and again on resize, orientation change and when a card's content changes), store them, and use only the stored numbers plus `scrollY` each frame. Animate only `transform` and `opacity`, never `top`, `height`, `box-shadow`, `filter` or `background` colours or gradients. Put the pet scene and the ground-colour backdrop on their own composited layers (`position: fixed; transform: translateZ(0); will-change: transform`) and fade the background tint by cross-fading two stacked layers instead of animating a gradient. The blurred layer behind the bottom bar (`backdrop-filter`) is expensive over scrolling content: keep it as small as the bar and dots need, and drop it to a plain translucent gradient in Low Power Mode or if frames are dropping. Remove any `console.log`, image decoding or heavy SVG filter from the scroll path. Check it with Safari's Web Inspector timeline on a real iPhone, in and out of Low Power Mode, and fix anything over 16ms per frame.
  9. **Fast-scroll glitches (seen in a 60fps screen recording, flicking quickly at the top).** Stepping through the frames, three things go wrong for one or two frames at a time: (a) the card at the top has a **flat top edge with no rounded corners**, and its first line of body text ("Proteins", "0/50g") is **cut in half** at that edge; (b) the header label ("Calories eaten") is drawn **on top of body text** because the strip has no solid background for that frame; (c) the "+" button and white slivers of a card fade in or hang around by themselves. The cause is that the corners, the strip's background, the clip and the fade are updated by JavaScript one or more frames **behind** the native scroll, so for a frame the screen shows the card at its new position with the old strip state. Fixes, all required:
     - **The strip and its corners are one thing that scrolls natively.** The card's header strip is `position: sticky` with its **own opaque white background and its own 28px border-radius on all four corners**, painted in the same frame as the scroll. Corners are never produced by a clip, mask or overlay that JavaScript moves. Nothing about the strip's look (background, corners, text, "+" button) may depend on a value computed in a scroll handler.
     - **The body can never show above or through the strip.** Body content that has scrolled past the pin line is hidden by one fixed top mask: a layer from the top of the screen down to the pin line, in the page's ground colour, above the cards and below the strip, whose opacity is tied to scroll with a CSS scroll-driven animation (or a `clip-path` driven by the same). The strip itself sits above the body in stacking order (`z-index`) so body text can never draw over the header text.
     - **Fade only whole cards, only with CSS.** The old card's fade (item 3) and the "+" button's fade use CSS scroll-driven animations (`animation-timeline: view()` or `scroll()`), which run on the compositor in step with the finger, not a JavaScript opacity written each frame. Do not fade the "+" button separately from the card.
     - **No half-states.** The card in front is always either the full card (rounded on all four corners, nothing cut mid-line at the top) or just the 56px strip. Never a flat-topped card with a cut-off line of text at its top edge.
     - **Fallback that is better than glitching.** If a version of these rules cannot be made clean on iPhone, **turn pinning off** rather than ship flicker: cards then scroll normally, each card always paints its own rounded corners, and nothing pins or fades. Tell the owner you did this and why.
     - **How to test.** Screen-record at 60fps on a real iPhone as a home-screen web app, flick up and down very fast at the top, in the middle, at every card boundary and in the Data tab, then step through the video frame by frame. **No frame may show** a flat top edge, a half-cut line of text at a card's top, header text over body text, a stray white sliver, or a faded "+" with no card.
- **Layout:** a **Change order** button sits at the very bottom of Home, directly above the Request a change link: a normal button in the standard white button style with the **`swap` icon, exactly the same icon (same shape, size and colour) as the Calories eaten / left flip**, not a drag handle or a different pair of arrows. Tapping it opens **Settings > Home layout > Change order** on the "Home cards" list, where the cards are dragged into order (see below). It appears only on Home. There is still no reorder control on the cards themselves.
- The logged-food list no longer appears on Home. It lives in the Data tab, grouped by meal.
- **Fasting card (only if intermittent fasting is on):** one of the Home cards (default position: third, after Calories and Water), never directly under the pet. There is **no clock or dial**. The card contains: the label "Fasting"; a big elapsed timer counting up (HH:MM:SS, updating every second while Home is open); a **Started** time (day and time, with a pencil to edit it); a **Goal** time (start plus goal length); "Goal: 12h" with a "..." button that opens Settings at the Goals card (Fasting); and a round **END** button inside a ring (exact look in **Fasting card look** below). With no fast running, the card shows the **Ready to start?** layout from that same section. The user starts and ends their own fasts, so there are no daily windows and nothing crosses midnight. Past the goal the timer keeps counting and the ring stays full, with one quiet line ("Goal reached"), no celebration and no warning. END works at any time with no judgement. Logging food during a fast is always allowed and shows one quiet line ("Logged during your fast"), with no streak, score or warning. Every finished fast is saved on the device (start, end, goal) for Trends. **Daily night window (optional, on top of the manual timer):** the user can also set a repeating nightly fast with a custom **start time** and **end time** (for example 9:00 PM to 7:00 AM, no presets), which can cross midnight. The manual timer above keeps working exactly as described. When the window is on, a fast is started automatically at the window's start time every day and ends at its end time. Work it out from timestamps, so if the app was closed the card still shows the right start, elapsed time and goal when it is opened. It appears on the same Fasting card with the same timer, Started and Goal rows, and END. With no fast running and the night window on, the "Should start in" row (see below) shows the time left until it starts. Rules: (1) END ends tonight's fast early and tomorrow's still starts as usual. (2) If a manual fast is already running when the window starts, keep it going and do not create a second one. (3) Settings holds these: the **Eating window** row (Eating preferences card) has the daily night window switch with its start and end time and **Skip tonight**, and the **Fasting** row (Goals card) has the default fast length and **Delete current fast**. (4) Eating is never blocked or flagged: logging food during the window is always allowed and shows only the one quiet line ("Logged during your fast"), with no warning, score or streak. (5) Scheduled fasts are saved like any other (start, end, goal) and tagged "daily". Hidden entirely if fasting is off. Use the app's own theme colours and neutral/accent only, never red (the one extra colour allowed is green for the completed-fasting ring).
- **Fasting card look.** A white card in the standard card style, with these two states.
  - **Running:** the small grey label "Fasting" at the top-left. Under it a huge bold timer, HH:MM:SS (about 56px, heavy weight, near-black, tabular digits). At the top-right a round **END** control about 86px wide (80% of the previous 108px; scale the ring thickness, progress dot and the END text down with it): a thick light-grey ring track, the progress toward the goal drawn on it in the accent colour, and a small accent dot marking the current progress point (it starts at 12 o'clock), with the word **END** in bold condensed capitals in the accent colour in the middle. Tapping it ends the fast. Below, two columns: **Started** (grey label) with the value in bold, for example "Sat, 2:31 PM", followed by a light-grey pencil icon that edits it, and **Goal** with its value in bold, for example "Sun, 6:31 AM", **also followed by a light-grey pencil icon** that edits the end time. Editing the end time changes the goal for this fast only (the goal length in the footer updates to match) and it must be after the start time. **Edit sheet (both pencils, Started and Goal):** the sheet has the question as a label, then **two separate boxes stacked or side by side: a Date box and a Time box**, each with its own small grey label ("Date", "Time"), instead of one combined date-and-time field. Use `<input type="date">` and `<input type="time">`, each styled as the same lavender rounded box, with `width: 100%`, `min-width: 0`, `max-width: 100%`, `box-sizing: border-box`, `-webkit-appearance: none` and `appearance: none`, and the text centred. **Nothing may stick out past the sheet's padding.** The native iOS date and time inputs ignore width unless set like this, and the current single box runs off the right edge of the screen. Check it on a real iPhone width. Then the Save button. Save combines the two into one moment.
    The default length in Settings does not change. The footer has "Goal: 16h" in grey on the left and the "..." button on the right.
  - **Not running:** the same label, then "**Ready to start?**" in the same huge size but in very light grey. At the top-right a round **START** button, the same size as the END control, a filled very light grey circle with **START** in bold dark capitals. If the night window is on, a **Should start in** row (grey label) with the time left in bold below it, for example "6h 58m", and nothing there if the window is off. Footer: "Goal: 16h" on the left and the "..." button on the right. Under the footer a thin divider, then a **Completed fasting** row: the grey label with the length of the most recent finished fast in bold ("16h 28m") and, on the right, **nothing, except a green check mark** (a green circle with a white check, about 48px wide) when that fast reached its goal. There is no ring, no partial ring and no empty circle at all when the goal was not reached, and no message either way. Hide the whole Completed row until a fast has finished.
  - The goal length is changed in Settings > Goals > Fasting (the "..." button, with the 12h, 16h, 18h and Custom chips), not on the card. Starting a fast uses the default length from setup unless it was changed there.
- On opening the app with an active streak, play a full-page fire animation (phase 3). It must be skippable with a tap and auto-dismiss after a couple of seconds.

## 4b. Data tab

All macros live here. The Data tab is a scrolling page of **sections** that the user can rearrange. Default order:

1. **Today:** the nested colour-coded rings (calories outside; protein, carbs and fat inside), calories left, and macro progress rows for fibre and sugar (neutral grey dots, no extra rings), with the existing "eaten/goal" labels.
2. **Food log:** everything logged for the day, in four collapsible dropdowns: **Breakfast, Lunch, Dinner, Snack** (snack includes dessert). Each dropdown header shows the meal name, how many items it holds, and its total calories. Tapping a food opens the existing edit sheet. Empty meals stay visible but show a quiet "nothing logged" line. The logged-food list no longer appears on Home.
3. **Food quality:** today's score on the 1 to 100 line.
4. **Streak calendar:** the existing calendar of everything eaten, with each day's food quality as a small colour circle and number. Tapping a day shows that day's food log, in the same four dropdowns.
5. **Trends:** calories, macros, water and workouts over a week or a month, plus weight if the user logs it. If fasting is on, include a neutral row such as "3 of 4 fasts reached your goal" (and, if the night window is on, "5 of 7 nights"), never a score or streak.
6. **Awards:** the local achievements list, showing earned and locked.
7. **History and favourites:** a searchable list of everything logged, and the favourites list.

**Meal type:** every logged food has one meal type (breakfast, lunch, dinner or snack). The logging flow (section 8) suggests one from the time of day, and the user can change it when logging or later from the edit sheet. Foods already logged before this change get a meal type from the time they were logged. A snack logged during a fasting window is allowed and never flagged.

**Rearranging:** there is **no "Edit layout" button in the Data tab**. It moves to **Settings > Home layout > Change order**, one screen with two lists, "Home cards" and "Data sections". In each list the user can drag items to reorder them (touch), use up and down arrows, and hide or show each one, with a "Reset to default" for each list. The layout is saved on the device and applies immediately. Dragging must work by touch on a phone. The Data tab itself has no page title and no edit controls: it opens straight onto its sections.

## 5. Setup flow (phase 1)

Shown on first launch. Everything can be changed later in settings.

**Welcome page:** a random one of the six pets waves and says hi.

**Progress bar:** fills slowly after each section and has small tick marks showing where each section starts. Between sections a random pet pops up with a short line, like "okay, now about your goal".

**Rules:** only *About you* is mandatory. Every other section has a "Skip" option. Anything left blank defaults to the middle case (for example, maintenance goal and moderate activity).

**Sections:**

1. **About you (mandatory):** name, age, sex used in the calorie formula, height, weight, then pick a pet, name it, and pick its personality (cheerful, chill or sassy). This section also asks for an **AI API key**:
   - A clear guided card sequence, each step led by a different pet: sign in, click "Create API key", copy it, paste it here. The first step links to Google AI Studio (aistudio.google.com/apikey). Include a "Paste" button and a check that confirms the key works before moving on.
   - A **"Skip for now"** option. With no key, camera and describe logging are switched off with a friendly message, and dining hall search and build-your-own still work using menu numbers. Settings has a place to add the key later.
   - State plainly that the key stays on this phone and must not be shared.
2. **Goal:** lose, maintain or gain. Target weight and pace, with the safe-pace limit from section 2. Blank means maintain.
3. **Activity:** daily activity outside workouts, and workouts per week. Blank means moderate.
4. **Training:** type of gains (strength, muscle, endurance, general fitness, fat loss), typical workout length, days available, equipment (gym, dumbbells, bodyweight only), experience level, and whether to add automatic rest days and adjust the plan when a day is missed (default no).
5. **Food:**
   - Campus dining (UMD or none) and default hall.
   - If they eat at a dining hall: how many times per week they can go. If unlimited, ask diet style and then skip straight to the next section.
   - Diet style and allergies.
   - Intermittent fasting option, so people don't snack at night. If turned on, the user picks a **default fast length** chosen from four chips, **12h, 16h, 18h and Custom** (Custom takes a number of hours, blank defaults to 12h). Turning it on shows the Fasting card on Home (section 4). A second, optional **Daily night window** switch with a custom start time and end time (no presets, crossing midnight allowed) makes a fast start automatically every night; leave it off by default, and the user starts each fast from the Fasting card.
   - Meals per day, and whether they snack or have dessert and how often. This feeds the food predictor and the meal planner.
   - **Meal complexity** scale (1 to 5, how much work a meal is to make; shown on the ruler input with words: 1 Minimal, 2 Easy, 3 Some effort, 4 Involved, 5 Elaborate).
   - **Food simplicity** scale (1 to 4, how many flavour profiles a dish has; shown on the ruler input with words): **1 One flavour profile** (plain rice, plain chicken), **2 A couple** (rice and chicken with simple seasoning, mac and cheese), **3 Several** (a dish with a few flavours), **4 Many** (multi-flavour dishes with sauces and layers). Respect this firmly. (This replaces the old five-level scale; convert saved values 1 to 1, 2 to 2, 3 to 2, 4 to 3, 5 to 4.)
   - There is **no food-dislikes question** in setup (see the dislikes database in section 10).

**Finish screen:** "Here's your plan" with calories, macros, water goal and a workout outline, with a note that all of it can be changed anytime. The **smart plan** is on by default (one short line in setup, see section 11b for how it works).

## 6. Pets

Six animals: **fox, bunny, cat, dog, penguin, terrapin.** The user picks one and names it. Speech bubbles only, no voice. No accessories in phase 1 (see phase 3).

**The pet area is a fixed size; the bubble itself is not.** The speech bubble can grow and shrink to fit its text (one line or two). But the box that holds the pet and the bubble stays the same height at all times, with room reserved for a two-line bubble, so the pet, the scene and everything below never move when the message changes. A one-line bubble simply leaves empty space above it inside that reserved area. Keep every line in the copy bank short enough for two lines, and if a message is ever longer, cut it off with an ellipsis instead of pushing the layout. The pet's position stays the same for every message and mood, including the petting reactions.

**Art style:** hand-drawn look in flat SVG: dark outlines (about 3px), soft rounded shapes, fluffy cheek tufts on the fox, bunny, cat and dog, a white muzzle, whiskers on the fox, bunny and cat, and a bushy or distinct tail per animal. All animals share the same face system, so each mood works on every animal. The **fox is finished and must not be redrawn.** If a reference implementation is attached, port its drawing code. Otherwise use these notes:

- **Fox:** orange, white cheeks and muzzle, white-tipped bushy tail, dark socks.
- **Bunny:** cream, long ears with pink insides, round white tail.
- **Cat:** grey-lavender, pink inner ears, forehead stripes, long curved tail.
- **Dog:** golden, floppy brown ears, bigger dark nose.
- **Penguin:** dark body, white belly and heart-shaped white face patch, **wide flat two-part orange beak**, flippers, orange feet.
- **Terrapin:** an original character. Brown skin, **yellow belly**, red shell with gold plate lines, black outlines, and a small **Maryland state flag** on the belly. Do **not** add any university logo or mascot likeness, and do not name or style it as an existing mascot. The user can name it anything in setup.

**Eyes:** sleepy-lid eyes (half-closed, calm) are the default. Tall oval eyes are used for excited and hungry. A happy squint is used for proud and when petted. Closed eyes are for sleeping.

**Moods and triggers:**

| Mood | When | Look |
|---|---|---|
| Happy (default) | normal state | lid eyes, smile |
| Excited | a daily goal was hit, or it is a cheat day (the default mood all day instead of Happy) | big tall eyes, open mouth, stars |
| Sleepy | night time **and** a fast is running | closed eyes, "zzz" |
| Hungry | a meal is overdue, or a fast is within about 30 minutes of its goal | tall eyes, small "o" mouth |
| Proud | an award or streak milestone | happy squint, stars |
| Gentle | missed a day, or went over calories (never on a cheat day) | low lid eyes, flat mouth, one small tear |

**Petting:** tapping the pet plays one of four reactions at random (never the same one twice in a row). Each has its own face and animation, and the pet returns to its mood afterward.

1. "You're lookmaxing." Smug face, sparkles, head tilt.
2. "Sigma [species] grindset: log your calories, workout, touch grass." Determined face and brows, a small double jump. ([species] is the animal's species name.)
3. "You are giving main character energy, no cap." Happy squint, open mouth, a flip, hearts floating up.
4. "huss huss huss". Closed happy eyes, fast side-to-side shake, sound lines.

**Personality** (chosen in setup): cheerful, chill or sassy changes the wording of mood lines only, not the art. The petting lines and gentle messages are the same for all of them.

## 7. Water (phase 1)

Water is a **scale made of the user's main container**.

- **Main container:** in setup (About you or the Goal page, optional) and in Settings the user picks one main container: a type (bottle, cup, mug or glass, each with its own icon), a name and a size in oz. If they skip it, default to a 16 oz bottle. This is what the Home water card is drawn with.
- **The scale:** the card shows one icon per main container needed to reach the daily goal, which is the goal divided by the container size, rounded up. A 12 oz cup against a 72 oz goal shows 6 cups, an 8 oz cup shows 9, and a 32 oz bottle against a 64 oz goal shows only 2 bottles. **One row for 5 or fewer, then a second row on the left.** Each row holds at most **5** icons. With 5 or fewer, the icons are all in one row, sized so the row fills the full width of the card edge to edge with an even small gap, so 2 bottles are very large and 5 cups are smaller. With more than 5, the first row has 5 icons and the extra icons go in a second row (and a third and so on if needed), every icon the same size as in a full row of 5, and each extra row is **aligned to the left edge**, never centred. For example 9 cups are 5 on the first row and 4 on the second, starting at the left. Cap each icon's height at about 120px. To keep it readable, the largest number of icons allowed is **15** (three rows): in setup and Settings, if the chosen container size would need more than 15 icons for the goal, do not accept it and show one short line such as "Pick a container of at least 6 oz". Recalculate when the container size, the goal or the screen width changes.
- **Tap to fill or empty:** tapping an **empty** icon fills it (the liquid rises with a quick animation) and adds one container of water. Tapping a **non-empty** icon empties it and removes what was in it. Each icon keeps its own level, and the day's total is the sum of all levels, shown as the big number. Going over the goal never shows a warning or a colour change, and no extra icons are added.
- **Partial amounts:** a typed amount or a secondary container (below) fills the first icon that is not yet full and spills into the next one, so an icon can be part full. A part-full icon counts as non-empty, so tapping it empties it.
- **Lowering and resetting are always possible.** The Water intake sheet has **Undo last**, **Reset today to 0** (one confirming tap) and **Set total** (type the true amount to replace today's total). Tapping a filled icon empties it. Water past the last icon (over the goal) shows as a small "+N oz extra" chip under the scale, and tapping the chip clears that extra. Anything that can be added can be removed, and the total can always be brought back to 0 without leaving Home and Settings.
- **New day starts at 0.** Water is stored per local calendar day and a new day always starts at 0 with nothing carried over. The date must be re-checked whenever the app returns to the foreground (visibilitychange, pageshow and focus) and by a timer set for the next local midnight while it is open, and on each check **everything on Home re-renders for the new day** (water, calories, fasting, streak), not only when a past day is selected. A home-screen web app can stay alive in the background for days, so test this by leaving it open past midnight.
- **Secondary containers:** optional extra containers (for example a 12 oz cup or a 20 oz mug), each with a name and a size. They can be created, edited and deleted **only in setup or Settings**. There is no way to add, edit or delete a container anywhere else, including the Water intake sheet and the Home card. If the user never adds any, secondary containers simply do not exist and no chips are shown. When some exist, they appear **only** in the "Water intake" sheet opened by the card's "+" (section 8), as tappable chips shown as "Name: size". Tapping a chip adds that amount. The sheet also keeps the typed amount field and keypad. The main container is not repeated there because it is the scale itself.
- **No half, x1 or x2 buttons.** Remove them everywhere.
- **Information layout:** container details are always shown horizontally on one line as "Name: size", for example "Cup: 12 oz", never stacked or split over two lines. This applies to the container list in Settings (the card footer shows only the goal), the container list in setup and Settings, and the chips in the sheet. Each row in the Settings list has the name and size on the left and edit and delete on the right.
- The existing recommended daily amount stays, shown next to the goal.
- **Remove hydration from food completely.** Delete the water-from-food estimate, the "from food" portion of the daily total, the "count drinks only" toggle, the AI's water-content estimate when it logs a meal, and any stored food-water values. The daily water total is drinks only. Make sure nothing else breaks when it is gone (search the code for leftovers).

## 8. Logging (phase 2)

**The "+" quick menu.** Tapping the "+" opens a dark rounded popup above the button (over a dimmed screen, tap outside to close). It has two parts:

- A list of rows, each with a title, a small grey subtitle and a round icon button on the right: **Workout** (`workout` icon; **built now as a placeholder**: its grey subtitle says "Coming later" and tapping it shows a small friendly message "Workout logging is coming later" in the same style as the shop's, nothing else; the real "401 kcal left" row and workout logging come in phase 4), **Weight** (latest weight), **Water** (today's amount), **Fasting** (goal time, with an accent **END** button while a fast is running or a **Start** button when not).
- Under the rows, a row of three icon buttons labelled **Favorites** (star icon), **Describe** and **Dining hall**, then one large row, **Scan food** ("2,004 kcal left"), with a white camera button.

Rows and buttons for features that do not exist yet are hidden, not greyed out. Water opens a small sheet titled "Water intake" with the **secondary container chips** from section 7 (shown as "Name: size"), a big "0 oz" field and a numeric keypad, and a "Log water" button. Weight opens a similar sheet.

**Favorites** opens the same Favorites list as the star in the Dining hall (every favourited food with its hall, tap one to log it in one step, the star removes it). **Enter kcal and Enter calories are removed entirely**: no button, no screen and no link anywhere in the app, in the quick menu or on the Log food page. Logging is by Scan food, Describe, Dining hall or Favorites. **Describe stays exactly as it is** (no number-only shortcut). Logged foods can still be edited in the existing edit sheet.

**Log food page (from the Calories card's "+").** Tapping the "+" on the Home Calories card opens its own full page, **not** the quick menu. At the top is a close button, then a large picture of **the user's pet** (their own animal in its happy mood, the same art as the Home pet) sitting in the scene colours, then **three big option buttons** stacked or side by side with a cartoon icon and a short label each: **Scan food**, **Describe** and **Dining hall**. Below them a **fourth button, "Favorites"**, exactly the same size, shape and style as the other three (white rounded row, cartoon `star` icon, bold label). It opens the Favorites list (tap a favourite to log it in one step; its close button returns to this page). There is no Enter calories button or link. The four buttons are one evenly spaced stack. The first three open exactly the same screens as the quick menu's Scan food, Describe and Dining hall.

  **The pet gets petted once when the page opens.** Each time the page opens, the pet plays **one** of the four petting reactions from section 6 (random, never the same one twice in a row), with that reaction's own face and animation, **and its speech bubble line**, as if the user had just petted it. The pet is in its **happy mood** on this page even during a night fast (no sleepy face), and the reaction starts about 300ms after the page appears. It plays **one time only**: after the reaction finishes (about 2 to 3 seconds) the bubble fades out and the pet settles into a calm happy pose and stays still. It does not loop, and it does not play again until the page is opened again. Returning from Scan food, Describe, Dining hall or Favorites with the close button does **not** replay it. Tapping the pet here does nothing. The bubble sits above the pet in the reserved space so the buttons never move. **The motion must actually play** (the flip or spin and the jump currently do not show on this page): animate a transform on the pet's own element (not on an ancestor that is clipped by `overflow: hidden`), with `transform-origin` at its centre, give the pet room around it so a spin is never cut off, and start the animation only after the page has finished sliding in and has painted (two `requestAnimationFrame` calls after it is shown), so a page that has just been mounted does not skip it. Do not turn the reaction off for the reduced-motion setting on this page without showing the bubble line, and test it with the phone in Low Power Mode, where timers and frame rates are throttled.

  **Close goes back one step, to where the user came from.** Pressing the close button (X) on Scan food (camera), Describe, Dining hall or Favorites, when it was opened from this Log food page, returns to **this Log food page** with its list of logging options, not to Home. The same rule holds everywhere: the close button always returns to the screen that opened it, so from the quick menu it returns to Home as it does now, and from the Log food page it returns to the Log food page. Inside Dining hall, the back arrow on a hall page goes up to the hall picker, and the close button on the hall picker goes back to the Log food page. The Log food page's own close button goes to Home. Stop the camera stream when leaving the camera screen. After a food is successfully logged, finish on Home as today. The page uses the standard card and button styles and the ground-colour background, and the bottom "+" quick menu is unchanged.

**Scan food** opens an **in-app camera view** (live camera with the rear camera, full screen, works as a home-screen web app) styled like the iPhone camera:

- A close button top-left. A **plate guide** sits over the live picture: the area outside a large centred circle is slightly dimmed and the circle has a thin white rim, with the hint "Fit your plate in the circle".
- Bottom bar, three controls in one row: a **gallery** button on the left (opens the photo picker), the big white round **shutter** in the middle, and a **barcode** button on the right (same size and style as the gallery button, the `barcode` icon from section 2c) which **for now is only a placeholder**: build and show it now, and when it is tapped show a small friendly message "Barcode scanning is coming later" (the same style as the shop's "coming soon" message) and nothing else; the camera stays on the plate view. It opens the real barcode scanning (below) only once that feature is built. There are no other modes and no swiping between modes. This is a plain single-purpose screen, not a mode switcher.
- After the shutter, show the photo with "Retake" and "Use photo", then the **meal summary** below (the same screens as Describe).
- If camera permission is denied, show "Allow access to your camera to log and analyze meals" with an "Open settings" button, and keep the gallery button working.
- With no API key, show "Add an API key to use this" with a link to the key guide. Dining hall logging still works.

**Describe** is a plain **white page with a blinking cursor** and the keyboard already up (open it from the tap so the keyboard appears on iPhone). Just a close button top-left, one large text area with a quiet hint, and a round send button above the keyboard. Nothing else on the page. **The page must never scroll when the keyboard opens**: today it scrolls down so the "What did you eat?" hint disappears above the screen. Make the page `position: fixed` filling the visual viewport, set `overflow: hidden` on the page and on `body` while it is open, give the text area a font size of at least 16px (smaller makes iOS zoom and scroll), focus it with `focus({ preventScroll: true })`, keep the "What did you eat?" hint and the text area at the top of the screen, and size the page to `window.visualViewport.height` (updating on its `resize` event) so only the send button rides above the keyboard. Nothing may scroll out of view. Sending the text shows the **meal summary** below. With no API key, show the same "Add an API key" message.

**Dining hall** is a database page, in two levels:

1. **Hall picker:** three big boxes, **The Y**, **South Campus** and **251 North**. Top right of the header: only a **star** button (opens Favorites). **There is no Add food button on the hall picker** (Add food lives on each hall page). In the empty space at the bottom of this page, above the bottom bar, show a **small decorative copy of the user's pet** (their chosen animal, happy mood) with a speech bubble that says "Hi!". It is only decoration: it does not need petting reactions, must not cover the hall boxes, and keeps the same fixed-size rule as the Home pet area so the page never jumps.
2. **Hall page** (after tapping a hall): back arrow, the hall's name, and the same star and Add food buttons top-right. Under them a **search box** to find a specific food. Below the search box a "Build your own" section with that hall's stations (salad bar, yogurt bowl, and so on), then that day's menu grouped by Breakfast, Lunch and Dinner. Typing in the search box filters everything. Each food row shows its name and calories, a small star to favourite it, and tapping the row opens a serving and meal type sheet to log it. Tapping a station opens its ingredient checklist (below).

**Favorites** (the star): a list of favourited foods, each showing its hall, that you can tap to log in one step, with the star to remove it. It also includes the app's existing favourites.

**Location button (on Describe and on the Scan food camera).** Both screens have a **location pill** in the top row, opposite the close button (close at the left, pill at the right): a rounded pill about 48px tall with the `pin` icon and a short label. It says where the person is eating and decides whether dining hall food is used.
- **It fills itself in.** When Describe or Scan food opens, find the phone's location (only if the user allowed it; ask the first time with the normal iPhone prompt, never at app start). The label shows **"Finding you..."** for up to about 4 seconds, then:
  - **within about 200 m of a dining hall** (the hall coordinates already in the app's config): the **hall's name**, for example "The Y", "South Campus" or "251 North";
  - **anywhere else**: **"Not at a dining hall"**;
  - **location off, denied, no fix, or a very rough fix (worse than about 500 m)**: **"Pick where you are"**, which counts as not at a dining hall until the user picks.
  The phone's coordinates stay on the phone (compare them locally; keep nothing). The existing Settings switch "Guess dining hall from location" stays and defaults to **on**; when it is off the pill starts at "Pick where you are".
- **Tap to change.** Tapping the pill opens a small bottom sheet titled **"Where are you?"** with one row each for **The Y**, **South Campus**, **251 North** and **Not at a dining hall**, a check on the current one, and a last row **"Use my location"** that runs the detection again. Picking one by hand wins over detection for the rest of that logging session (until the screens are closed or the meal is logged); the next time Describe or Scan opens it detects again.
- **What it controls.** When a hall is selected, the AI is given that hall's menu for the meal and prefers matching menu items (these rows get the hall label, see My meal). When it is **"Not at a dining hall"**, the AI is **not** given any menu, the app never swaps in dining hall menu items, and foods come from the bundled food database or the AI (section 8c). The selected hall (or none) is saved with each food in the log as today. The same selection is used when the plus button on My meal returns to Describe.
- **The pill hugs its text.** Right now there is a big empty gap between the end of the location text and the end of the button. The pill must be only as wide as its icon and label plus padding: `display: inline-flex; flex: 0 0 auto; width: fit-content; align-items: center; gap: 8px; padding: 0 16px 0 12px;`, never stretched to fill the row, no fixed or minimum width, and no extra space after the text. It sits at the right end of the top row. Only if the label is too long for the space next to the close button does it shorten with "..." (`max-width: calc(100% - 72px)`, `text-overflow: ellipsis`). The same applies to the pill on the camera. Check it with each label ("Finding you...", "The Y", "South Campus", "251 North", "Not at a dining hall", "Pick where you are").
- **Location often fails in an iPhone home-screen web app, so make failure clear and recoverable.** The browser location call can hang with no prompt and never time out, and the Settings switch for guessing is the first thing to check. So: (1) wrap the call so it **gives up after 5 seconds** itself (do not rely on the browser's own timeout), (2) when it fails, say why in the "Where are you?" sheet under the rows: "Location is blocked for Plate. On your iPhone open Settings > Privacy & Security > Location Services > Safari Websites and choose While Using the App, with Precise Location on." (or "Couldn't get your location right now" for a timeout), (3) run the location request from the person's tap (opening Describe or Scan, or tapping "Use my location") so iOS is willing to show its prompt, and (4) never fail silently.
- **Backup: run an iPhone Shortcut.** In Settings > UMD dining add a row **"Location shortcut"**: one text field for the name of a Shortcut the user made (empty = off) and a **"How to make it"** row that opens a short numbered guide: 1) open the Shortcuts app, tap +, name it (for example "Plate location"); 2) add **Get Current Location**; 3) add **Text** and put **Latitude** then a comma then **Longitude** of the Current Location in it (tap the Current Location variable and pick each property), so the text looks like `38.9869,-76.9426`; 4) add **Copy to Clipboard** with that Text, and finish (the text is also the shortcut's result); 5) type the same name in Plate. When a name is set:
  - A **"Use my shortcut"** row (with the `pin` icon) is added to the "Where are you?" sheet, and when the browser location fails the pill says **"Tap to locate"** instead of "Pick where you are". The shortcut is never started automatically, because it switches to the Shortcuts app; only on that tap.
  - **Running it:** save what the person was doing (Describe text, which screen, which flow) so nothing is lost, then open `shortcuts://x-callback-url/run-shortcut?name=<url-encoded name>` with `x-success`, `x-cancel` and `x-error` set to Plate's own address (the page's current URL without any query) plus `?loc=ok`, `?loc=cancel` or `?loc=error`. Do not send any input or any app data to the shortcut.
  - **Coming back:** when Plate loads or becomes visible again with a `result` parameter (Shortcuts adds the shortcut's text output as `result`), read it, remove the parameters from the address with `history.replaceState`, and continue. If there is no `result` but the person was just sent to the shortcut (within the last 2 minutes), show a small banner **"Tap to paste your location"**; tapping it reads the clipboard (iOS asks for the paste confirmation) and uses it. Accept only text that is exactly two numbers separated by a comma, latitude between -90 and 90 and longitude between -180 and 180; ignore anything else.
  - **Use:** compare the coordinates with the halls the same way as the phone location (200 m), set the pill to that hall or "Not at a dining hall", reopen the Describe or Scan screen the person was on with their text still there, and forget the coordinates (keep nothing).
  - **Test on a real iPhone before relying on it:** check whether the x-success link opens Plate as the home-screen app or in a separate Safari tab (a Safari tab has none of the app's saved data). If it opens Safari, show "Open Plate from your home screen to finish" and rely on the clipboard path; tell the owner what happened.
- **It never blocks logging.** If the user taps send while it still says "Finding you...", wait up to 2 seconds for it, then continue with what it says at that moment (not at a dining hall if nothing was found). On the camera the pill is a translucent dark pill with white text so it reads over the live picture.

**Meal summary (the AI result screens, used by Describe and Scan food).** After the user sends a description (or uses a scanned photo), three screens follow. Build them once and share them. The Describe page stays open dimmed behind the sheets, with the user's text still in it, so closing the sheet by dragging it down or tapping the dim area goes back to Describe with nothing lost. Use the app's own look (white sheets, 28px corners, the accent colour for the main buttons), not black buttons.

1. **"My meal" sheet** (pops up right after sending; while the AI works it opens at once with shimmering placeholder rows, then fills in):
   - A drag handle, then the title **My meal** in big bold type with a small pill **x1** beside it (the whole-meal multiplier: tap it to step 0.5, 1, 1.5 and so on, up to 10; the totals and the Log button change with it), and a round **trash** button top-right that deletes the whole meal (first tap turns it into "Tap again to delete", second tap deletes and returns to Describe).
   - Under the title a grey line **"Today at 12:48 PM"** with a small down chevron (the `back` icon turned down). Tapping it opens a small sheet with **two separate boxes, Date and Time** (same rules as the fasting edit sheet), and the **meal type chips** (Breakfast, Lunch, Dinner, Snack), preselected from the time and changing along with the time until the user picks one.
   - One row per food the AI found: a round 56px picture, the **food name** in bold, and a grey line with the **amount and calories**, such as "1 breast (4.9 oz) · 211 kcal". Plate has no food photo library, so for now the picture is a pale lavender circle with the `dining` icon; no photos and no "verified" badges. At the right of each row a round grey **`pencil` button**. Tapping the **row** opens the item sheet (2). Tapping the **pencil button** opens the Adjust item page (3).
   - At the bottom a round **`plus` button** at the left that adds another food: it returns to the Describe text area (empty, keyboard up) and what the user sends next is added to this same meal. A wide accent-colour **"Log 406 kcal"** button at the right shows the total for the whole meal (items added together, times the x number). Logging saves the meal in the food log under the chosen meal type and time, closes the sheets and Describe and returns to where the user started.
   - If the AI finds nothing that looks like food, show a short friendly message in the sheet ("I couldn't find a food in that. Try describing it a different way.") with a Close button. With no API key or a failed request, use the existing messages.

2. **Item sheet** (tap a food row; a taller sheet that slides up over My meal):
   - Top row: a round **`star`** button at the left (favourite this food; the same favourites as everywhere), a round **`trash`** button at the right with a light coral background (removes this food from the meal and returns to My meal; if it was the last food, close everything). In the middle a 104px round picture (same placeholder as above).
   - The **food name** big, bold and centred (wraps to two lines). Under it one centred line: a small `pencil` icon and **"211 kcal"**, then three small macro chips, each a coloured dot with a letter and grams: **C** carbs (yellow), **F** fat (blue), **P** protein (green), for example "C 0 g  F 4.4 g  P 42.8 g". Tapping the pencil or any number turns calories and the three macros into editable number fields for this food (these edits count as the user's own numbers and are kept).
   - A **segmented control** of the units this food can be measured in, for example **Breasts | Ounces**: the food's natural unit (breasts, cups, slices, pieces, tablespoons) and a weight unit (ounces or grams, following the unit setting). The natural unit is selected first.
   - An **amount card**: a round **minus** button at the left, a round **plus** button at the right, and in the middle the amount in big type with the unit in lighter type ("1 breast"). Below it a **horizontal ruler** of tick marks the user drags sideways to change the amount (the middle tick is the current value and stays centred, longer ticks at whole numbers, easing to a stop). Steps are 0.25 for natural units and 0.5 oz or 5 g for weights. Under the ruler a grey equivalent in the other unit, such as "= 4.9 oz". The calories and macros at the top update live as the amount changes. Minus never goes below the smallest step.
   - Two buttons: a wide grey **"Adjust with AI"** button with the `pencil` icon (opens page 3), then a wide accent-colour **"Done"** button with the `check` icon that saves the changes and returns to My meal with the row and the total updated.

3. **Adjust item page** (a full page that slides in from the right; opened from the pencil button on a row or "Adjust with AI" on the item sheet):
   - A round `back` button top-left (returns to where the user came from, keeping anything changed), the title **Adjust item** centred with the food's name in small grey type under it.
   - A **search box** pre-filled with the food's name and a small grey clear (x) button at its right. Under it a list of **other foods this could be**, each row a round picture, the name (long names cut off with "..."), a grey line like "1 serving (3 oz) · 128 kcal" and a round **check button** at the right. The row for the food currently chosen is first and its check is filled with the accent colour. **Tapping any row (or its check)** swaps this food for that one, keeping the same amount where it makes sense (otherwise 1 serving), and returns to the item sheet with the new numbers.
   - Where the rows come from: the **bundled food database** (section 8c) first, so the list is full and instant even offline: when the page opens, search the database for the food's name and show the closest matches (with the AI's own other guesses from the same Describe answer mixed in after them, marked "estimated"). When the user edits the search box, search the database as they type (no waiting, no AI call). Only when the database has nothing close, offer a "Search with AI" row at the bottom of the list, which asks the AI and shows shimmering rows while it loads. Also include in results, ahead of the generic foods, the dining hall foods, the foods the user added and the favourites that match. No API key is needed for any of this except the "Search with AI" row.
   - **Deconstruct the meal (required).** The AI must split what the user described into its **separate component foods**, one row each, never one combined row. "Chicken and rice" becomes two rows, **Chicken breast, cooked** and **Rice, cooked**, each with its own amount and calories (right now it comes back as a single "Chicken and rice" row, which is wrong). "2 boiled eggs and avocado toast" becomes eggs, bread (toast) and avocado. A burrito bowl becomes its parts (rice, beans, chicken, salsa, cheese, and so on). A prepared dish the person names as one thing ("pad thai", "lasagna") is split into its main parts too, with typical portions. Rules for the AI prompt: name each part as a plain generic food ("Rice, cooked", "Chicken breast, cooked"), give each part its own natural unit and amount, and make the parts add up to the total a normal serving of what was described (if the user gave a total weight, split it by typical proportions). Do **not** split a food that is already one ingredient (an apple, a banana, a glass of milk) or a packaged or branded item the user names as one product unless they list its parts. Include oils, sauces, butter and cheese as their own rows only when the user mentions them or the dish clearly has them. At most about 8 rows. Because every part is its own row, the user can remove, resize or swap each part separately with the row's trash, item sheet and Adjust item page. The Scan food result is deconstructed the same way.
   - **Fix: the meal must never be added twice.** Tapping send while a meal is already being estimated (a double tap) currently runs the estimate twice and puts every food in the sheet twice (Cilantro Saffron Chicken and Brown Rice each appeared twice and the total doubled to 560 kcal). The send button must be disabled and ignore taps from the moment it is pressed until the sheet has filled in, and the estimate function must also ignore a second call for the same text while one is running (a request id: only the latest call may add rows, and a repeated call for the same text adds nothing). Adding more food with the plus button is the only way to add rows to an open meal.
   - **Fix: amounts read once.** A row's grey line must read "4 oz · 146 kcal", never "4 oz (4 oz) · 146 kcal". Show a bracket only when the second weight is different from the first ("1 breast (4.9 oz)", "1 cup (5.3 oz)"). Where a dining hall food only gives one serving size, show that once.
   - **Dining hall foods are labelled.** When a row is matched to a dining hall menu item (the app knows the user is at or chose a hall, so the AI is given that hall's menu for the meal and prefers it), the row's grey line also shows the hall's short name, for example "4 oz · 146 kcal · The Y", so it is clear where the food came from. Database foods show nothing extra on the row (the item sheet shows the "USDA" tag) and AI-only foods show "est.".
   - **Fix: no leftover outlines and odd borders.** The "x1" pill must not show a purple outline ring (a focus ring is stuck on it after tapping), and the divider between rows must be a plain thin straight line, not a rounded outline whose curved ends show at the edges. Remove focus rings on all sheet buttons with `:focus { outline: none }` and keep a visible ring only for keyboard focus (`:focus-visible`).
   - Also: rows in this sheet must not show a coloured outline or vertical bar on their left and right edges (a purple focus or selection line is showing there now). Rows are plain, with no outline unless the row is being pressed.
   - For each food the AI answer includes: a plain **name**, a couple of short **search terms** for the database (for example "chicken breast cooked"), the **amount in grams** it thinks the portion is plus the natural unit and count ("1 breast"), and its **own estimate** of calories, carbs, fat and protein for that portion as a fallback. **The app then looks each food up in the bundled food database (section 8c) and uses the database's numbers** for that amount whenever it finds a confident match. Only when there is no confident match does the row use the AI's own estimate and get marked "estimated" in the item sheet and the food log. Round calories to whole numbers and macros to one decimal.

**Add food** (the button): lets someone add their own food to the local dining hall database. A sheet with three ways to add:

- **Nutrition info:** name, serving description, calories, protein, carbs, fat (fibre and sugar optional).
- **Photo:** take or pick a photo of the food or of its nutrition label, and the AI proposes a name and numbers.
- **Describe:** type a description such as "4 chicken tenders with honey mustard" and the AI estimates the numbers.

For the two AI ways, always show the numbers in editable fields so the person checks and corrects them before saving, and mark the saved food "estimated". With no API key only Nutrition info works, and the other two show the "Add an API key" message. **Where it goes:** at the top of the sheet, before the three ways to add, the person picks **Meal** (Breakfast, Lunch or Dinner), a **Station or section** (the hall's stations such as Grill, Pizza, Salad bar, Deli, plus "Other"), and **How often**: **Every day** or **Just today**. The saved food appears under that meal and station in all three halls' menu lists and in search, tagged "Added by you". **Every day** foods stay permanently until the person edits or deletes them. **Just today** foods show only for today and are removed from the menu lists at midnight (a logged meal that used one is not affected, and a favourited one stays in Favorites). The saved food is per-person, stored on the device and does not sync.

**Rules for all logging methods:**

- Every flow ends with a **meal type** (Breakfast, Lunch, Dinner, Snack), preselected from the time of day and changeable with one tap (for the AI flows it sits in the time sheet of the meal summary). The food is saved under that meal in the Data tab's food log.
- The old "where did you eat" dropdown is replaced, for Describe and Scan food, by the location button (below); the favourites list and edit sheet continue to work. Location never blocks logging.
- Dining hall items are matched from the menu data by the app. The AI does **not** copy menu numbers itself.
- **AI sanity check:** when a food comes from the dining hall dataset, the AI checks once per logged meal (not per search result) whether the calories or macros look off for that dish and portion. If they differ a lot, show the existing alert on the main page and ask which version to log. A big calorie gap switches the whole meal. A macro-only gap switches just that macro. With no API key, skip the check and show a small "not checked" note.
- Foods the user adds to the dining hall database (the Add food button) are saved on the device, appear in all three halls, and stay permanently. They can edit or delete them. They are per-person and do not sync. The AI sanity check does not run on foods the user added themselves.

**Build-your-own stations:** a "Build your own" section sits above the regular dishes. Each station opens an ingredient checklist with editable amounts, and it totals calories and macros live, like the existing ingredient editor. The ingredient list is specific to each station. Starting stations:

| Hall | Stations |
|---|---|
| The Y | Salad bar, yogurt bowl, stir fry, Mexican |
| South Campus | Salad bar, yogurt bowl |
| 251 North | Salad bar, yogurt bowl |

**Ingredients stay inside their station.** Anything that belongs to a build-your-own station (salad bar toppings, yogurt bowl toppings, stir fry and Mexican ingredients, and so on) must **not** appear in the hall's general food list or in search results. It only appears inside its station's checklist. Remove those items from the general list by matching the feed's station or category and the app's own ingredient list for that hall. If an item cannot be classified, leave it in the general list. Do this for every hall.

**My recipes (build your own from dining hall food).** The "Build your own" section has a **My recipes** row at the top in every hall. A recipe is something the person makes themselves from dining hall food, for example a bowl built from rice from one station, chicken from the grill and a sauce. "New recipe" opens a builder: a name, then pick any foods from that hall (menu dishes and station ingredients, searchable) with editable amounts and live calorie and macro totals, then Save. Saved recipes list under My recipes with their calories, tap one to log it (it opens as an editable ingredient list like a composed dish), and each can be edited, renamed, starred as a favourite or deleted. Any station checklist or composed dish also has a **Save as recipe** button after the person has changed it. Recipes are stored on the device, per hall by default, with a switch "Show in all halls". They are not run through the AI sanity check.

**Composed dishes (dishes made of separate ingredients).** Some dining hall dishes are a group of distinct ingredients that the hall serves together, for example the **caprese sandwich** at Joe's Grill (bread, tomato, mozzarella), and the person often adds to them. The caprese sandwich is only an example. **This applies to any dish that is served as distinct ingredients grouped together**, such as other sandwiches and wraps, burgers, bowls, tacos, pizzas, pasta with toppings, breakfast plates and omelets, and anything else at any hall. Do not special-case sandwiches. These are **not** a "Sandwiches" station. They are normal dishes in the menu list and in search, shown as **one row** with the dish name and its total calories, and they behave like this:

- **Tap the row** and the log sheet shows the dish **split into its ingredients**, each on its own line with its amount, calories and a checkbox (all ticked to start), with the dish total at the top updating live. This is the same ingredient editor used for logged foods and stations.
- The person can **untick or remove** an ingredient (a pizza with the pepperoni taken off drops those calories right away), **change its amount**, and **add more** ingredients with an "Add ingredient" row. Added ingredients can be picked from that hall's other items (cheese, bacon, sauces, toppings and so on) or searched, or added by the Add food flow. Extras are part of this one logged dish.
- Logging saves the dish as **one food with its ingredient list**, so later the food log's edit sheet opens on those same ingredients. If the person changed it, offer a small **"Save my version"** toggle so next time that dish opens with their edits (stored on the device, per person, per hall).
- **Where the grouping comes from:** use the menu feed's recipe, station or component data for each dish where it exists. Where the feed only gives the finished dish with no parts, keep it as a single item (the person can still add ingredients to it with "Add ingredient"). Use any dish and ingredient names the feed provides. Do not invent ingredient amounts: where the feed has none, use one standard serving and let the person edit.
- The ingredients of a composed dish follow the **ingredients stay inside their dish** rule: they do not also appear as separate loose rows in the general list or in search, only as options inside the "Add ingredient" picker. Do not delete anything from the feed to do this, only hide the parts from the general list. If an item cannot be classified, leave it in the general list.
- The AI sanity check treats the whole composed dish as one dish at its edited total.

The old "Sandwiches" station is removed. Any dish built from separate items, at Joe's Grill or anywhere else, is just a composed dish. Users can add or edit stations, dishes and ingredients themselves (saved on the device). More stations (for example a Mongolian grill) can be added later.

## 8d. Logged summary screen

After the user logs a **meal** (the Log button of the meal summary from Describe or Scan food, logging from a dining hall, or tapping a favourite), do not drop straight back to Home. Show a full-page **Logged summary** that slides up over everything and looks celebratory but calm, with colour. It is not shown when editing an old entry, for water, weight or workouts, or when a meal is deleted.

Top to bottom, on the app's purple ground colour (the same soft gradient as Home), with white cards (28px corners) laid over it:
1. **The pet**, happy, plays **one** of its petting or happy reactions once with a short speech bubble line (for example "Yum!" or "Good choice!"; no guilt words, never about weight). It then stays still.
2. **Headline:** a big bold number (about 56px, white on the purple) such as **406 kcal**, with "logged" beside or under it in lighter type, and a small chip with the meal type and time ("Lunch · 1:55 PM").
3. **Today card** (white): a ring in the accent colour showing calories eaten today against the goal, the big number **"1,240 left"** in the middle (or "over by 120" in a calm neutral colour if past the goal, never red), and a small grey "of 2,000 kcal".
4. **Macros card** (white): three horizontal bars, **Carbs in yellow, Fat in blue, Protein in green** (the same colours as the C, F and P chips in section 8), each showing the grams in this meal in bold and today's total against the goal in grey ("42 g · 96 of 150 g today").
5. **Logged card** (white): the foods in the meal, one row each with the round picture, name, amount and calories.
6. **Fasting prompt card** only when section 7's rule applies: "End your fast?" with the time fasted so far and the buttons **End fast** and **Keep fasting**. When this card is shown, those two buttons take the place of the Done button.
7. A sticky wide accent **Done** button at the bottom (above the safe area) that closes the screen back to where the user started (Home normally). Dragging the screen down also closes it. It never closes by itself, so the user can read it.

Motion (calm, about 1 second in total): the cards slide up one after another about 60ms apart, the headline number counts up from 0, the ring fills and the bars grow to their length. With reduced motion on, show everything at once. Use only colours from the app (the accent and the three macro colours), no red.

## 8c. Food database (USDA, bundled in the app)

The AI and the Adjust item page need a real database behind them, because AI-only numbers and a short dining-hall-only list are not enough. Use the **USDA FoodData Central** data. It is public domain (CC0), so it can be copied into the app, and it needs **no API key**, which matters because the app is static and USDA deactivates keys it finds in a code repository. **Do not call the USDA API from the app and never put a USDA key in the repo.**

- **Build step (done once, then again when refreshing):** add `scripts/build_food_db.py`, run by the developer, never by the app. It downloads the USDA FoodData Central CSV downloads for **Foundation Foods, SR Legacy and Survey (FNDDS)** foods (generic foods and common prepared dishes, about 20,000 items; **leave out the 2 million branded products**), and writes one trimmed file, `data/foods.json`. Per food keep only: a short id, a **friendly name** (tidy the USDA wording: "Chicken, broilers or fryers, breast, meat only, cooked, roasted" becomes "Chicken breast, cooked"; keep the original as a hidden search alias), a **category** (for example poultry, rice and grains, dairy, fruit, vegetables, bread, sweets, drinks, mixed dishes), **calories, carbs, fat, protein and fibre per 100 g**, and the **portion list** USDA gives (for example "1 breast = 172 g", "1 cup = 158 g", "1 slice = 28 g"). Drop duplicates and near-duplicates, raw entries nobody logs, lab-only and baby-food entries, and everything else. Aim for **under 4 MB**, and gzip it. If it comes out bigger, split it into alphabetical shards that load on demand.
- **Loading and search:** load the file the first time any logging screen opens (never at app start), keep it in the browser cache (service worker or IndexedDB) so it works offline afterwards, and build a simple in-memory search: lowercase tokens, prefix matches, whole-word matches ranked first, shorter names ranked above longer ones, common foods ahead of rare ones. A search must feel instant (under 50ms for 20,000 foods) and must not block the screen while the file is loading (show the dining hall and favourites results at once, then add database results when ready).
- **How it is used:**
  - **Describe and Scan food:** the AI splits the meal into component foods and says what each one weighs. The app matches each component to a database food and computes the numbers from the database (per 100 g times grams). See the AI answer description in section 8.
  - **Adjust item page:** the list and the search box are powered by the database (section 8).
  - **Units:** the unit toggle in the item sheet comes from the food's USDA portion list (for example Breasts, Cups, Slices) plus ounces or grams. Switching units keeps the same weight.
  - **The Data tab and the food log** show database foods the same as any other food.
- **Labels:** database foods show a small grey "USDA" tag in the item sheet. AI-only foods show "Estimated". Dining hall foods show the hall's name. The Settings page footer carries the plain line "Nutrition data: USDA FoodData Central" (section 11b).
- **Pictures:** foods will get **real photos, added later** (no cartoon drawings). Build the picture slot now so photos can be dropped in without code changes: each food has an optional picture looked up first by its own id in `img/foods/<id>.jpg`, then by its category in `img/foods/category-<category>.jpg`, then the neutral lavender placeholder circle with the `dining` icon. Photos are square, 256 by 256px or smaller, JPEG or WebP, shown as 56px circles in lists and 104px circles in the item sheet, always cropped to a circle with `object-fit: cover`. Use only photos the owner supplies or that are properly licensed. Never hotlink an image from another site and never use Open Food Facts photos for generic foods. Missing pictures must never cause a broken-image icon: check that the file exists (list the available picture ids in `data/food-images.json`) before showing it.
- **Barcode scanning (later, not in the current phase; the button itself is built now and shows "coming later" until this feature exists).** It lives inside Scan food: the **barcode button on the right of the camera's bottom bar**, opposite the gallery button, with the shutter between them. Tapping it swaps the plate circle for a wide **barcode frame** (rounded rectangle) with the hint "Point at a barcode"; the shutter is replaced by nothing (barcodes are read automatically when they are in frame) and the barcode button turns into a **plate** button that goes back to the plate view. When a barcode is read, look the product up in the free **Open Food Facts** API and open the same **My meal sheet** (section 8) with that one product (its name, serving size, and calories and macros per serving), editable like any other food. Make one lookup per real scan (their rule), never bulk requests, show "Nutrition data: Open Food Facts" with the product, and if the product is not found say "We could not find this product" with buttons **Try again** and **Describe it** (opens Describe). Open Food Facts photos may be shown for the scanned product only, credited under their share-alike license. Reading barcodes may need a small scanning library on iPhone as a home-screen web app, so test it on a real phone first. Camera permission handling is the same as for photos.

## 9. Workouts tab (phase 4)

**Logging:** log every kind of workout. Lifting records exercise, sets, reps and weight. Cardio records type, duration, distance and effort. Other activities (a sport, a class, a walk) record duration and effort. Show past weights per exercise so progress is visible. Burned calories feed the smart plan as they do today.

**Goals:** strength, muscle, endurance, general fitness, fat loss. Fat loss leans toward a mix of lifting and cardio and never adds extra training to make up for eating less.

**Planner:** picks a split from days per week, goal, session length and equipment, shows which split it chose and why, and lets the user switch to another that fits. Starting point:

- 2 days: full body twice. 3 days: full body, or push/pull/legs. 4 days: upper/lower. 5 to 6 days: push/pull/legs or a body-part split. Fat loss and endurance add cardio days.

**Custom workouts:** the user can build their own from the library (or their own exercises), set sets and reps, save a template, and put it on any day. Planner suggestions and custom workouts can sit side by side.

**Rest and recovery:** automatic rest days and plan adjustment after a missed day only if the user said yes in setup.

**Exercise library:** every exercise shows a short how-to, the **equipment needed**, the **muscle groups targeted** (primary and secondary), and a fixed **easy / medium / hard** tag that is the same for everyone. Suggestions respect the user's experience level. The user can filter by tag and add their own exercises (which also get a tag).

**Warm-up and cool-down:** a toggle. When on, each session starts and ends with a short routine matched to that day's muscles. Can be turned off in settings or for a single workout.

## 10. Meals tab (phase 5)

All meal prep lives here only.

- **Planner:** builds a week of meals from calorie and macro goals, the diet style and allergies, the default fast length, snacks and dessert preferences (it reserves room for them), meal complexity, and food simplicity.
- **Food simplicity is firm.** At low simplicity levels the planner suggests plain meals and never tries to talk the user into variety. Foods the user logs often are treated as safe foods to build around.
- **Dining hall plans:** if the user has a dining hall plan with limited visits per week, the planner schedules those visits against the real upcoming menus (so the menu feed must fetch several days ahead, not just today). If the plan is unlimited, ask in the Meals tab whether they still want to cook for themselves. If yes, the planner runs normally. If no, then every morning, as soon as that day's menu is available, show suggestions from the menu ranked by the foods the user logs most (their favourites) and kept on the healthier side. Show them when the app is opened; a web app cannot reliably push notifications.
- **Dislikes database (local):** built as the user plans. When the planner shows something the user dislikes, they mark it, and it is excluded from every other meal. Each entry can have exceptions, for example "avocado: no, except mashed on toast or guacamole". The exception is typed into a textbox, an AI reads it and turns it into a list of **disallowed preparations**, and the app shows the parsed result ("Not allowed: sliced, raw chunks, in salads") for the user to confirm before it saves.
- **Shopping horizon:** the user chooses how many days ahead they buy food for (for example 3, 5, 7 or 14).
- **Pantry and expiry tracking:** record what was bought, when it was opened, and when it should be used or thrown out. The planner groups recipes that share perishables into the same window so less food is wasted (for example, tofu bought for several days is used in two or three meals close together). Use conservative shelf-life estimates, strictest for raw meat, fish and leftovers, let the user override them, and show a note that this is guidance and not a food-safety guarantee.

## 11. Awards, streak fire, and customization (phase 3)

- **Streak fire:** built now (see the full-page animations rule in section 4), skippable and auto-dismissing.
- **Local awards:** shown only in the Data tab's Awards section (not on Home) as **hexagon badges** (locked ones greyed with a small lock). Based on data already on the phone (first workout, streak lengths, hitting water seven days in a row, trying every logging method, and so on). Stored on the device. Keep a list in one file so it is easy to extend.
- **Challenges:** replaces nothing, and sits in the Data tab next to Awards. A "Challenges" section with a coin balance (a coin icon and number) top-right. Two groups, **Daily** (resets each day, shows "1h left") and **Weekly** (shows "2d left"). Each row has a hexagon icon, a title, a short line, a thin progress bar with "0 / 3", and its coin reward. Examples: "Start fresh, log your first meal", "Hydration hero, hit your water goal 5 days", "Fasting flow, reach your fasting goal 3 times" (only for users with fasting on), "Try something new, log a dish you haven't before", "Move a little, log a workout". Rules: never challenges about weight, calorie deficits, skipping meals or eating less, never penalties, and an unfinished challenge just resets quietly with no message. Coins are only spent on customization (below). Keep the challenge list in one file so it is easy to extend. The streak row on Home may show a small chest icon with a dot when a reward is ready to claim.
- **Customization:** backgrounds and pet accessories (hats, glasses, scarves, small held items). Awards and coins unlock them. Accessories are **not** part of phase 1. Decide the counts with me before building this phase.

## 11b. Settings (change to phase 1)

Settings is **one scrolling page of cards**, not a list of buttons that open other pages. It replaces the earlier section-button and Widgets design completely (remove the Widgets pages, the per-section pages and the profile card). Rows that need more than a switch open a small bottom sheet or, for longer ones, a page that slides in from the right.

**Always light.** Settings (and every screen) stays in **light mode**. There is no dark mode to build. The Home scene's day and night art keeps following the time of day exactly as it does now; the Theme row below is a separate thing and does not touch it.

**The page.**
- A round **back arrow** at the top left and a round **X** (`close` icon) at the top right, both about 44px, white circles on the grey page. Both do the same thing: return to wherever Settings was opened from (usually Home, at the same scroll position). The title **Settings** is centred between them. Swiping from the left edge also goes back. The page background is a very light grey-lavender (about `#eeedf5`), the title bar is on it, and the cards are white. Pages and sheets that open from a row have only their own back arrow (or drag handle), no X.
- Below the title, in order, these cards: **Pet**, **Goals**, **Activity**, **Eating preferences**, **UMD dining**, **Application**, **About you**, **Support**, **Other**. Cards are the standard white card from section 2b (28px radius, 12px gap between cards). Each card has a small grey label at the top left (the card's name, except the Pet card, which has none), then its rows.
- **Every row** is about 64px tall: a round 40px lavender circle with the row's icon from section 2c at the left, the label in bold (17px), then at the right either its current value in lighter grey, a switch, or nothing, and a small grey right chevron (the `back` icon turned to point right) when the row opens something. Rows are separated by a thin straight hairline that starts at the label (not under the icon) and runs to the right padding, with **no hairline after the last row** and no curved or rounded ends on it. Tap feedback is a brief light highlight only; no focus ring may stay behind after a tap. Values never wrap onto two lines unless they are two real values (for example the eating window).
- Changes save at once (no Save button) and the value shown on the row updates. No row has a subtitle or helper paragraph. The only helper text allowed is where a mistake would be costly (Delete all my data, the API key link).
- **Footer:** a small centred grey line at the very bottom, "Nutrition data: USDA FoodData Central", with room above the bottom of the screen.
- Switches use the app's accent colour when on.

**1. Pet card (the first card, no label).**
- A card about 260px tall showing the **user's own pet in its excited mood** (same art and animation as Home, section 6) big, in front of the **full Home scene background**: the same sky, hills and ground art Home uses, following day and night exactly as Home does, filling the whole card edge to edge (clipped to the card's rounded corners, nothing white showing). The scene shown is the one the person has chosen, so when backgrounds become selectable in phase 3 (the Background button below), changing it changes **both Home and this card**. The pet is **not** tapped or petted here.
- The **pet's name sits in the very top-left corner** of the card as **plain bold text, no pill and no background** (about 22px, white with a soft dark shadow so it reads on both the day and night scene), slightly bigger than before. In the **top-right corner** a small round **pencil** button (`pencil` icon, about 36px, with a 44px tap area). Tapping the pencil opens a bottom sheet titled with the pet's name, with three rows: **Animal** (`paw`, value is the species, opens the six animals to pick from with each one's picture), **Name** (`name`, a text field) and **Personality** (`smile`, cheerful, chill or sassy). The sheet saves at once and the card behind it updates (the pet and name change straight away).
- Along the **bottom edge inside the card**, a row of **four round icon buttons with no words**: **Color** (`color`), **Hat** (`hat`), **Costume** (`costume`) and **Background** (`background`), each about 48px with a white circle behind the icon, evenly spaced and centred. Give each an accessible name for screen readers. They do nothing yet: tapping one shows the small friendly "Coming later" message in the same style as the shop's. (They are built properly in phase 3, section 11.)

**2. Goals card.**

| Row | Icon | Value at right | Opens |
|---|---|---|---|
| Calories | `target` | "2,004 kcal" | the Calorie goal screen from setup (typed or estimated from height and weight) |
| Macros | `macros` | the grams, for example "331/45/70 g" | the macro goals screen from setup |
| Fasting | `fasting` | "16h", or "Off" | a sheet: an **Intermittent fasting** switch (turning it on shows the Fasting card on Home), the fast length as four chips **12h, 16h, 18h and Custom** (Custom takes a number of hours), and **Delete current fast** (`trash`, asks a second tap) when a fast is running |
| Water | `water` | the daily goal, "85 oz" | a page: main container (`bottle`), secondary containers (`cup`) and daily goal (`flag`), the same screens the setup flow uses |
| Weight | `weight` | the latest weight | the weight entry sheet with a ruler input (typing a new number logs today's weight) |
| Smart plan | `smart` | for example "Lose 1 lb/wk", "Maintain", "Gain 0.5 lb/wk", or "Off" | the **Smart plan page** (below) |

**Ruler input in Settings.** Use the ruler input (section 2b) for every number, in Settings and in the setup screens they share: **Calorie goal** (800 to 6,000 kcal, step 50), each **Macro** (grams, step 5), **Water daily goal** (step 5 oz or 100 ml) and **container sizes** (step 1 oz or 10 ml), **Weight** and **Target weight** (step 0.5 lb or 0.2 kg), **Pace** (step 0.25 lb or 0.1 kg per week), **Age** (step 1), **Height** (step 0.5 in or 1 cm), **Meals per day** (1 to 6), **Dining hall plan visits per week** (1 to 21), **Custom fast length** (1 to 48 hours), **Snacks and dessert** amounts and counts, **Cheat day extra calories** and the **Complexity** and **Simplicity** scales. Choices that are words (sex, goal, diet, personality, animal) stay as chips or lists.

**3. Activity card.**

| Row | Icon | Value | Opens |
|---|---|---|---|
| Activity level | `activity` | for example "Moderately active" | the daily-activity screen from setup |
| Training plan | `training` | the training type, for example "Strength" | the **Training** screen from setup (section 5, item 4: type of gains, workouts per week, workout length, days available, equipment, experience level and the rest-day options), the same code as setup |
| Warm-up and cool-down | `thermo` | the grey words "Coming later" until phase 4, then a switch | nothing until phase 4 (section 9) |

**4. Eating preferences card.**

| Row | Icon | Value | Opens |
|---|---|---|---|
| Diet | `diet` | for example "Balanced" | the diet style picker from setup |
| Allergies | `allergy` | the number, or "None" | the allergies list from setup (same list) |
| Disliked foods | `dislike` | the number, or "None" | the list of foods the person never wants suggested, with a search box, an **Add** field (type a food, it joins the list) and a delete on each row. It is the same list as the dislikes database in section 10, so foods added there show here and the reverse. Exceptions (for example "avocado, except mashed on toast") are added in the Meals tab as section 10 describes |
| Meals per day | `meals` | for example "3" | a small stepper sheet |
| Snacks and dessert | `snack` | "Off", "Snacks", "Dessert" or "Both" | a sheet (below) |
| Cheat day | `cheat` | "Off", or the day, for example "Saturday" | a sheet (below) |
| Eating window | `moon` | the two times on two lines, for example "9:30 PM" over "10:00 AM", or "Off" | a sheet: the **Daily night window** switch, its start and end times (crossing midnight allowed), and **Skip tonight** (`skip`). This is the same night window as section 5, so a fast starts by itself every night while it is on |
| Complexity and simplicity | `chef` | both numbers, for example "3 and 2" | one sheet holding both (below) |

Diet, Allergies and the complexity and simplicity scales are the settings the Food quality card uses; they live here, not on a separate widget page. Rows in this card that are also setup questions are the same screens as setup.

**Snacks and dessert sheet.** Two cards in one sheet, **Snacks** (`snack`) and **Dessert** (`snack`), each starting with a switch. When **Snacks** is on: **Per day** (ruler input, 1 to 5, default 1) and **Calories each** (ruler input, 25 to 500 kcal, step 25, default 150). When **Dessert** is on: **Times per week** (ruler input, 1 to 7, default 3) and **Calories each** (ruler input, 50 to 800 kcal, step 25, default 250). These are the calories **set aside** for them: the meal planner and the meal predictor (sections 5 and 10) leave that room in the day and do not suggest bigger snacks or desserts. They never change the Calories card, and logging anything extra is always allowed with no warning.

**Cheat day sheet.** A **Cheat day** switch at the top (off by default). When on, it shows: **How often** (three chips: **Every week**, **Every 2 weeks**, **Every month**), **Day** (seven weekday chips, default Saturday; for "every month" it means the first of that weekday each month), and **What happens** with two chips, **Higher goal** or **No goal**. With **Higher goal**, a ruler input **Extra calories** appears (100 to 2,000 kcal, step 50, default 500). On a cheat day: with **Higher goal** that day's calorie goal is raised by that amount and the Calories card shows one quiet line such as "+500 kcal cheat day" (the same style as the smart plan's workout line); with **No goal** the Calories card shows only calories eaten with the small label "Cheat day", with no goal, no ring target and no calories-left flip, and the Data tab shows the day's macros without targets. On a cheat day **the pet is excited all day** in place of its default Happy mood (the other moods still apply, except Gentle, which never shows on a cheat day), with warm cheat-day lines in the copy bank. Cheat days are skipped when the smart plan recalculates and checks pace (they do not change the saved plan), nothing about them is ever flagged, and logging food is never required.

**Complexity and simplicity sheet.** One bottom sheet titled **Complexity and simplicity** with two stacked cards. The first, with the `chef` icon, is **Complexity** (ruler input, 1 to 5, words 1 Minimal, 2 Easy, 3 Some effort, 4 Involved, 5 Elaborate). The second, with the `quick` icon, is **Simplicity** (ruler input, 1 to 4, words **1 One flavour profile, 2 A couple, 3 Several, 4 Many**; a short grey line under it says "How many flavours a dish has"). Make them large: each ruler card is full sheet width with the value at about 44px bold, the ruler at least 72px tall and the minus and plus buttons 48px, since the earlier slider was far too small. Both are the same screens as the setup questions.

**5. UMD dining card.** Shown always. **Campus dining** is a plain **switch** (on means UMD dining; on by default if the person chose UMD in setup). When it is **off**, every other row in this card is hidden and the dining hall pages and the location pill are hidden everywhere.

| Row | Icon | Value | Opens |
|---|---|---|---|
| Campus dining | `dining` | a switch | nothing |
| Default hall | `home` | The Y, South Campus or 251 North | a three-choice sheet (this is the hall the app assumes when location cannot be used) |
| Dining hall plan | `ticket` | "Unlimited" or "5 per week" | a sheet: Unlimited, or a number of visits per week (used by the Meals tab planner later) |
| Guess hall from location | `pin` | a switch, on by default | nothing (see section 8, location button) |
| Location shortcut | `shortcut` | the Shortcut's name, empty means off | a sheet with one text field and a **How to make it** row that opens the numbered guide from section 8 |
| My recipes | `book` | the number of saved recipes | the My recipes list (the same one as the hall pages' "Build your own" > My recipes), with delete |
| Saved versions | `bookmark` | the number | the list of dishes saved with "Save my version" (section 8, composed dishes), each can be opened or reset to the hall's original |

Favorites is **not** in this card; it stays reachable from the star in the Dining hall and from the Favorites buttons.

**6. Application card.**

| Row | Icon | Value | Opens |
|---|---|---|---|
| Theme | `sun` | "Light" | a small sheet with three choices: **Light** (selected, check), **Dark** and **Auto**, where Dark and Auto are greyed out with the word "Later". Tapping a greyed one does nothing. The app always stays light |
| Home layout | `widgets` | nothing | a page (below) |
| Measurement system | `ruler` | "US" or "Metric" | a two-choice sheet: **US** (oz, lb, ft and in) or **Metric** (ml, kg, cm). It changes every amount, weight, height and container size shown in the app, and stored values are converted. Default US |
| Sound effects | `sound` | a switch, on by default | nothing |
| Haptics | `haptics` | a switch, on by default | nothing |

**Home layout page** (back arrow, the `widgets` icon and "Home layout" as a large title): first a **Change order** row (`swap`, the same icon as on Home) that opens the order page (two lists, "Home cards" and "Data sections", with drag, up and down arrows, hide or show, and "Reset to default" for each, as in section 3); then a card labelled **Show on Home** with one switch row per Home card that can be hidden: Water (`water`), Fasting (`fasting`, only listed while intermittent fasting is on), Food quality (`heart`) and Weight (`weight`). Calories is not listed because it always shows. New cards from later phases (Meal plan, Calories left to burn) get a row here the same way.

**7. About you card.**

| Row | Icon | Value | Opens |
|---|---|---|---|
| Your name | `name` | the name | a text field sheet |
| Personal details | `person` | nothing | a page with **Age** (`age`), **Sex** (`sex`, the one used in the calorie formula) and **Height** (`height`) rows, each opening its picker from setup |

**8. Support card.**

| Row | Icon | Opens |
|---|---|---|
| Request a change | `pencil` | the same Google Form as the link at the bottom of Home (opens in a new tab) |

**9. Other card.**

| Row | Icon | Value | Opens |
|---|---|---|---|
| AI and API key | `sparkle` | the provider name | the provider choice, the API key field and its help link (as in setup) |
| Export | `export` | the date of the last export | the export, as in section 15 |
| Import | `import` | nothing | the import, as in section 15 |
| Share anonymous usage count | `data` | a switch, on by default | nothing (section 15) |
| Nutrition advice sources | `book` | nothing | a short page listing the sources behind the nutrition guidance and the line "Nutrition data: USDA FoodData Central" |
| App version | `info` | the version number | nothing (not tappable, no chevron) |
| Delete all my data | `trash` | nothing | **the only coral (red) item in Settings**, label and icon in coral; it asks for a second confirming tap and then erases everything on the device (the old Reset). There is no separate Reset row |

**Sound effects and haptics** (the two switches above; either can be off on its own, since an iPhone's silent switch can mute web sound while haptics still work):
- Put them in one small module (for example `js/feedback.js`) with a function per moment, so every screen calls the same code. Both functions do nothing when their setting is off, and never throw.
- **Haptics:** iOS has no real haptics API for web apps. Use the hidden-switch method: keep one hidden `<input type="checkbox" switch>` with its `<label>` in the page and trigger a tap by calling `click()` on the label (this works on iOS 18 and newer; on older iPhones, iPads and desktops it simply does nothing). A "double tick" is two taps about 80ms apart. Call it only straight from a tap or an event that a tap started (logging a meal, for example), never from a timer. On Android use `navigator.vibrate`. **Test it on a real phone, running as the home-screen web app**, and tell me whether it worked.
- **Sound:** short, quiet, pleasant sounds made in the app with the Web Audio API (no downloaded files, nothing to license), the audio context started on the first tap. Volume about 30%. A soft **tick**, a **pop**, a two-note **chime**, and a short happy **jingle**. Do not play any sound at app start or while scrolling.
- **Moments:** a tick (haptic tick) on tab switches, switches, the card "+" buttons and picking a choice; a pop and a tick when water is added or the pet is petted; the chime and a double tick when a meal is logged (as the Logged summary slides up), when a fast ends and when a daily goal is reached; the **jingle and a double tick when a streak is gained** (the first food log of a new day, with the streak fire animation) **and when an award is unlocked**. Never anything for deleting, errors or going over a target.

**Smart plan (the page behind the Smart plan row).** The title is **Smart plan** with the `smart` icon. Top to bottom:
1. A **Smart plan** switch, on by default. On: the app works out the calorie goal and keeps it up to date. Off: the calorie goal stays exactly the number set in the Calories row. If the person edits the Calories row while the plan is on, ask once "Use this number instead of the smart plan?" with **Use this number** (turns the plan off) and **Keep smart plan**.
2. **Goal**: three chips, **Lose**, **Maintain**, **Gain**.
3. **Target weight** (`weight`, ruler input), shown for Lose and Gain only.
4. **Pace** (`pace`, ruler input in lb per week, or kg per week in metric), shown for Lose and Gain only: Lose runs 0.25 to 2 lb a week, Gain 0.25 to 1 lb a week, default 0.5 for both. Lose is also capped at 1% of body weight a week.
5. A **Your plan** card with three plain numbers: **calories a day**, **weekly change** ("-1 lb", "+0.5 lb", "No change") and, for Lose and Gain, **"About 12 weeks to reach 150 lb"** worked out from the numbers (neutral wording, never a countdown or a deadline).
6. A **Recalculate now** row (`reset`, no chevron) that asks one confirming tap and redoes the calorie, macro and water goals from the current answers.

**How the plan is worked out.** Maintenance calories come from the Mifflin-St Jeor formula with the person's sex, age, height and current weight, times an activity factor from the Activity level answer (1.2 sedentary, 1.375 light, 1.55 moderate, 1.725 very active, 1.9 extra active; blank means moderate). Daily calories are **maintenance minus 500 kcal for every 1 lb a week** of Lose pace (about 3,500 kcal a pound), **plus** that for Gain, and exactly maintenance for Maintain. **Floors and caps:** never below **1,200 kcal** on the female formula or **1,500 kcal** on the male one; if the chosen pace would go below that, use the fastest pace the floor allows and say once in neutral words "This is the fastest pace that stays above a safe minimum" (section 2). Macros follow the saved percentages unless the person typed gram goals, which stay as typed; water is unchanged.

**It keeps itself current.** The plan recalculates whenever a new weight is logged and whenever Recalculate now is tapped, using the latest weight and the same pace, and shows a quiet "Plan updated" note only when the calories change by 25 kcal or more. At most once every two weeks, and only after at least four weigh-ins in that time, if the real weekly change differs from the planned pace by more than half of it, show one gentle sheet "Want me to adjust your plan?" with **Adjust** (changes calories by up to 100 kcal, still inside the floor and caps) and **Keep as is**. When the target weight is reached, show one sheet "You reached your target weight" with **Switch to Maintain** and **Keep going**. No red, no warning, no guilt, and with no weight logged the plan simply uses the weight from setup.

**Workout allowance (also part of the smart plan, on whenever it is on).** Every plan already includes a **workout calorie allowance**: the calories the person's activity and training answers expect them to burn that day (the day's planned workout once phase 4 exists). When workout calories burned go **past that allowance**, the extra, and only the extra, is added to that day's calorie goal. Burning less than or equal to the allowance changes nothing, and nothing is ever taken away. The Calories card shows one quiet line such as "+120 kcal from workouts" only on days it applies.

**The "..." on a Home card** opens Settings scrolled so the matching card is at the top and briefly highlighted: Calories, Water, Fasting and Weight open at **Goals**, Food quality opens at **Eating preferences**, and later Calories left to burn opens at Goals and Meal plan at Eating preferences. The back arrow on Settings opened this way goes straight back to Home at the same card. There are no popup menus on cards.

**Shared screens:** each sheet or page that is also a setup question is the same screen the setup flow uses, with the same code, so a change in one is a change in both.

No guilt anywhere: changing a goal never shows a warning, and the calorie floor stays.

## 12. Phases

1. **Foundation:** the look-and-feel rules (section 2b), the floating five-slot bottom bar with the quarter-circle "+" and the quick menu, a Home made of a pet scene and reorderable cards, a Data tab holding the rings, macros, food log (in Breakfast, Lunch, Dinner and Snack dropdowns) and streak calendar with rearrangeable sections, setup flow (welcome, About you with pet and API key step, progress bar, optional sections), the six pets with moods and petting, and the water containers update. Remove UConn.
2. **Logging:** the in-app camera with plate guide, the empty-page Describe screen, the dining hall pages (three-hall picker, search, build your own, favourites star, Add food), the saved dining hall additions, the build-your-own stations, and the AI sanity check, the meal summary screens, and the bundled food database (section 8c).
3. **Polish and rewards:** streak fire, awards, challenges with coins, the Data tab's Trends, Awards and History sections, and accessory and background customization.
4. **Workouts tab:** logging, splits, custom workouts, exercise library, warm-up and cool-down.
5. **Meals tab:** planner, pantry and expiry tracking, dislikes database, and the dining hall suggestions. Extend the menu feed to fetch several days ahead.
6. **Friends and leaderboard:** needs a small online backend (Firebase or Supabase free tier). Accounts, friend codes or usernames, opt-in sharing, and a leaderboard on streaks, workouts completed, water goals hit and challenges won. Never calories, weight or macros. A shared profile shows only the pet, name and stats the person chooses.

## 13. Copy bank (pet speech)

| Moment | Line |
|---|---|
| Happy | Hi! Ready to log something tasty? |
| Excited (goal hit) | Goal hit! Let's go! |
| Sleepy (fasting, night) | Fasting... zzz. See you in the morning. |
| Hungry | a meal is overdue, or a fast is within about 30 minutes of its goal | tall eyes, small "o" mouth |
| Proud (award or milestone) | "Nice!" or "Good job!" (pick randomly) |
| Gentle (missed day or over calories) | Don't worry, tomorrow is a new day. |
| Pets (4 reactions) | See section 6 |

Personality variants (cheerful, chill, sassy) reword these lines. I will supply the wording.

## 14. Done means

- Every phase leaves the app runnable on a phone as a home-screen web app, with existing features still working.
- No UConn code or settings remain after phase 1.
- Skipping the API key never breaks the app.
- Home is exactly the middle slot of the bottom bar, and the "+" never sits under the iPhone home indicator.
- Macros and rings appear only in the Data tab, and the user's section order there is saved.
- Nothing in the app shames the user about food, weight or missed days.
- The README, export/import, tests and usage counter from section 15 exist and still work.

## 15. Code quality, backups and usage stats (do now, as part of finishing phase 1)

These are not features for the user to see, except export/import and one settings switch. Do them before phase 2 starts, and keep them true in every later phase.

**README.** Replace the one-line `README.md` with a real one: what Plate is (an AI calorie tracker built around UMD dining hall menus), 3 to 5 phone screenshots (put them in `docs/screenshots/`, leave placeholders and tell me which ones to take if you cannot make them), the main features, a short "How it works" section with a simple diagram (text or Mermaid) of the pieces: the static app on GitHub Pages, the daily GitHub Action that scrapes UMD nutrition labels into `menu/*.json`, the app matching logged foods to menu items and comparing them with the AI estimate, the user's own Gemini key called straight from the phone, and the usage counter. Then how to install it on a phone and how to get a free API key. Keep it short and readable.

**Export and import (Settings > Other).**
- **Export** saves everything Plate stores on the device (profile, days and food log, favourites, water containers, fasts, layout, pet, added dining hall foods, and anything later phases add) to one JSON file named like `plate-backup-2026-12-05.json`, through the phone's share/save sheet. The API key is **left out** of the file.
- **Import** reads that file, shows what it contains (number of days, foods, favourites) and asks for confirmation before replacing the current data. Reject files that are not a Plate backup with a plain message. Include a `version` field in the file so older backups still import after the data format changes.
- Show one quiet reminder in Settings > Other (the Export row's value) with the date of the last export. No popups or nagging.

**Code cleanup.**
- Move to ES modules (`<script type="module">`) with one clear job per file (storage, AI calls, menu matching, each tab, each sheet, pets, settings). No shared globals between files; import what you need.
- Readable style: one statement per line, descriptive names (no single-letter names outside short loops), short functions, and a one-line comment at the top of each file saying what it does. No minified-looking lines.
- Keep it plain HTML, CSS and JavaScript, with no build step, so it still runs straight from GitHub Pages.
- Do this as part of phase 1 work, not as a separate rewrite, and make sure every existing feature still works afterwards.

**Tests.** Add a small test setup that runs without installing anything heavy (Node's built-in `node --test` for JavaScript, Python's `unittest` for the scraper). Cover at least: `parseServing` and the menu-matching logic (servings, fractions, units), the macro and calorie totals, the export/import round trip, and the scraper's label parser and meal-name mapping using saved sample HTML in `scripts/tests/fixtures/`. Add a GitHub Action that runs the tests on every push. Tell me how to run them locally.

**Active-user counter (for the owner only).** I want to know how many people actually use Plate, to decide when it is worth turning into a store app.
- **What is sent:** when the app is opened, at most once per day per device, send `{ id, day, opened: true, logged }` to a tiny counter service, where `id` is a random install ID made on the device (not tied to the name, email or API key), `day` is the local date, and `logged` is true if the person logged any food or water that day (send a second ping later that day the first time something is logged, if the first one said false). Nothing else: no food, no goals, no body data, no location, no API key. If the request fails or the phone is offline, drop it silently and never slow down or break the app.
- **Service:** a Cloudflare Worker with a D1 database (both free tier) in a `server/` folder, with a step-by-step setup guide in `server/README.md` written for someone who has never used Cloudflare. It stores one row per id per day. The app reads the counter URL from one constant in a config file; if it is empty, the app sends nothing.
- **Owner stats page:** a URL on the Worker protected by a secret token (set as a Worker secret, never committed) that shows a simple page with: active users today, in the last 7 days and in the last 30 days (counting only devices with `logged` true), devices that opened the app in those same windows, total installs ever, a 30-day chart of daily active users, and week-1 retention (of devices first seen 7 to 14 days ago, how many logged something in their second week).
- **Count me out:** a switch in Settings > Other labelled "Share anonymous usage count", on by default, with one line under it: "Only sends that this phone opened Plate today. No food or personal data." When off, nothing is sent. I will turn it off on my own phone so my use is not counted.
- Mention the counter in the README and in the privacy note.
