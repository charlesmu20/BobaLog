![BobaLog](public/bobalog.png)

# BobaLog

A full-stack boba tea tracking and discovery platform: browse brand menus, log what you drink, find nearby shops on a map, rate and comment on drinks, and chat with an AI assistant that can log an order or recommend a drink from a photo or a sentence.

## Live Demo

🔗 [boba-log-one.vercel.app](https://boba-log-one.vercel.app)

No need to sign up — click **訪客測試帳號** (guest test account) on the login page to sign in instantly with a pre-populated account (drink log history, favorites, and unlocked badges already set up).

## Technical Highlights

- **Hybrid rendering with Next.js App Router.** The homepage, brand menu, and drink detail pages are Server Components that fetch the public catalog (Firestore's `brands` collection is publicly readable) directly via the client Firestore SDK — no Firebase Admin SDK needed for this data. Everything personalized or real-time (favorites, ratings, comments, login modals) is isolated into nested Client Components, so the initial HTML already contains real content instead of a loading shell. The other 8 pages, which are entirely behind auth with no server-readable session, stay Client Components rather than being converted wholesale.
- **`useSyncExternalStore` for Firestore real-time listeners.** Hooks that subscribe to `onSnapshot` (logs, favorites, ratings, comments, badges, menu reports) use React's dedicated external-store hook instead of the common `useState` + `useEffect` + manual `setState` pattern, avoiding the tearing/inconsistent-snapshot edge cases that pattern can hit under concurrent rendering.
- **Query de-duplication.** Two hooks needing the same "all brands + their drinks" data (one for display, one for search) used to each run their own N+1 Firestore query. They now share a single cache key and one hook derives its shape from the other via `useMemo`, so visiting both features in one session only pays for the fetch once.
- **AI assistant with function calling.** The chat assistant uses Gemini's multimodal input (text or receipt photo) and function calling to decide whether a message is a drink log, a recommendation request, or small talk, then extracts structured order data (brand, drink, size, add-ons) or searches the catalog for a recommendation based on location and taste keywords.
- **AI-assisted menu moderation.** Users can photograph a shop's menu; Gemini Vision compares it against the existing catalog and produces a diff (additions, removals, price changes). Nothing is written to the live catalog automatically — an admin reviews the diff and approves it, and only then does a Cloud Function apply the change.

## Features

### Homepage

Browse the full brand list and search for a brand or drink straight from the homepage.

![Homepage](docs/screenshots/homepage.png)

### Brand menu

Full menus for 40+ boba tea brands, filterable by category, with per-drink ratings and both cup-size prices. Brands with add-ons expose a popup listing them with pricing.

![Brand menu](docs/screenshots/brand-menu.png)

### Drink ratings & comments

Rate a drink, read other people's comments, and edit or delete your own.

![Drink detail](docs/screenshots/drink-detail.png)

### Drink log

Log a purchase in a few taps, search across every brand, and see monthly spend, average price per cup, a logging streak, and your top brands/drinks for the month.

![Log modal](docs/screenshots/log-modal.png)
![Log list](docs/screenshots/log-list.png)

### Map search

Nearby shops via the Google Places API, with live open/closed status and hours; tap a result to jump straight to its menu.

![Map](docs/screenshots/map.png)

### Favorites

Favorite brands or drinks and drag to reorder them.

![Favorites](docs/screenshots/favorites.png)
![Favorites edit mode](docs/screenshots/favorites-edit.png)

### Badges

Unlock badges for logging, favoriting, rating, and commenting, with progress shown toward the next one.

![Badges](docs/screenshots/badges.png)

### AI chat assistant

Log a drink or ask for a recommendation in plain language; the assistant can also read a receipt photo and log multiple drinks from it in one go.

![AI assistant — logging](docs/screenshots/chat-assistant.gif)
![AI assistant — recommendation](docs/screenshots/chat-recommend.gif)

### Menu report review

Users photograph a menu to flag out-of-date info; an admin reviews the AI-generated diff and applies it.

![Menu report submission](docs/screenshots/menu-report-submit.png)
![Menu report review](docs/screenshots/menu-report-review.png)

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, SWR |
| Backend | Firebase Cloud Functions, Firestore, Firebase Authentication, Firebase Storage |
| AI | Google Gemini (multimodal input, function calling, menu-diff comparison) |
| Search | Algolia |
| Maps | Google Maps Platform (Places API) |
| Deployment | Vercel (frontend), Firebase (backend) |
