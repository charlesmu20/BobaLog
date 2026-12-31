![BobaLog](public/bobalog.png)

# BobaLog

A full-stack boba tea tracking and discovery platform: browse brand menus, log what you drink, find nearby shops on a map, rate and comment on drinks, and chat with an AI assistant that can log an order or recommend a drink from a photo or a sentence.

## Live Demo

🔗 [boba-log-one.vercel.app](https://boba-log-one.vercel.app)

No need to sign up — click **訪客測試帳號** (guest test account) on the login page to sign in instantly with a pre-populated account (drink log history, favorites, and unlocked badges already set up).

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
