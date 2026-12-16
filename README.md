# DashBite (`FoodDash-Monorepo`)

A full-stack **local food delivery platform** built with **Laravel 12**, **React 19**, **Inertia.js v3**, **Tailwind CSS 3**, **Vite 6**, **Laravel Reverb**, and a native **Android APK wrapper** (`pro.dashbite.app`).

**Scope & Purpose:** DashBite is designed specifically for **independent local restaurants** (such as *Pizza Kid*, *Oro Eatery*, and community eateries) that do not have their own online ordering or delivery systems—not large fast-food chains like Jollibee or McDonald's.

---

## Repository Structure

```text
FoodDash/
├── backend/       # Laravel 12 server (controllers, models, migrations, jobs, Reverb, public/build, public/dashbite.apk)
├── frontend/      # React 19 + Inertia v3 SPA, Admin Blade views, Tailwind CSS 3, Vite 6, Echo & Web Push
├── android-twa/   # Native Android WebView + Custom Tabs wrapper (pro.dashbite.app v1.0.4)
├── img/           # Brand artwork (D-icon.png, loadingscreen.png, no-connection.png)
├── docs/          # Formal Word documentation (DashBite_System_Documentation_v2.docx), architecture & setup guides
├── .htaccess      # Apache root rewrite routing to backend/public/
└── README.md
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Laravel 12, PHP 8.2+, Inertia Laravel, Laravel Socialite, Laravel Sanctum |
| **Frontend** | React 19, Inertia.js v3, Tailwind CSS 3, Vite 6 (with Blade + Alpine.js 3 for Admin views) |
| **Database** | MySQL / MariaDB (or SQLite for local testing) |
| **Real-Time** | Laravel Reverb (WebSockets + Laravel Echo + Pusher JS) with visibility-aware polling fallback |
| **Push Notifications** | Web Push API + VAPID + Service Worker (`sw.js`) |
| **Maps & Routing** | Leaflet 1.9.4 + OpenStreetMap + OSRM + Haversine distance filtering |
| **AI Assistant** | Repohive Cloud AI Gateway / Groq fallback (`AnalyticsAssistant` RAG) |
| **Mobile App** | Android SDK 36 (`minSdkVersion 24`), native `WebView`, Chrome Custom Tabs Google OAuth bridge, `ConnectivityManager` monitor |

---

## Key Features

- **5 User Experiences:** Guest browsing, Customer ordering, Local Restaurant portal, Delivery Rider app, and Admin console (with partner approval workflow).
- **End-to-End Order Lifecycle:** Cart checkout (COD, GCash, Maya), restaurant confirmation or rejection (with required rejection reason visible to customers), expanding-radius rider search (`FindRiderForOrder`), kitchen prep milestones, live delivery tracking, `Order Received` / `Didn't Arrive` confirmation, and anonymous/named reviews.
- **Circular Nearby Store Scanner:** Customer-only floating scan trigger tucked behind the mobile navbar that opens a circle-only radar scan, smoothly zooming out with GPU transforms and popping nearby open restaurants like bubbles.
- **Real-Time Chat & Auto-Switching Rider Map:** Private Customer ↔ Rider order chat with typing indicators & read receipts, plus a floating rider navigation map that switches automatically from the restaurant to the customer upon `Out for Delivery`.
- **"Dash" AI Food Assistant:** Floating customer AI bubble grounded in live open stores, menu pricing, reviews, and active orders.
- **Native Android Wrapper (`v1.0.4`):** Installable via `https://dashbite.pro/dashbite.apk` with custom `D-icon`, full-screen illustrated splash screen (`loadingscreen.png`), Google Sign-In Custom Tabs bridge (`dashbite://auth`), live `No Connection` banner/overlay, and a scroll-aware web download banner that auto-hides inside the wrapper app.
- **Database-Synced Dark Mode & Animated Modals:** Per-user Light/Dark/System theme persisted across reloads and logouts, mobile-first auth layout, and animated logout confirmation.

---

## Quick Start

### 1. Backend Setup (`backend/`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan webpush:vapid
php artisan migrate --seed
php artisan storage:link
```

Configure database, Reverb, Google OAuth, VAPID, and optional AI credentials inside `backend/.env`.

### 2. Frontend Setup (`frontend/`)

```bash
cd frontend
npm install
npm run build
```

### 3. Run in Development

From `backend/` (runs PHP server, queue listener, Reverb WebSocket server, and Vite HMR concurrently):

```bash
cd backend
composer run dev
```

Visit `http://localhost:8000`.

### 4. Android APK Build (`android-twa/`)

```powershell
Push-Location android-twa
.\gradlew.bat assembleRelease bundleRelease
Pop-Location
```

Sign the aligned APK/AAB with `dashbite-upload.keystore` (`zipalign` + `apksigner` / `jarsigner`) and copy the signed APK to `backend/public/dashbite.apk`.

---

## Documentation

- [Complete Word Documentation (`DashBite_System_Documentation_v2.docx`)](docs/DashBite_System_Documentation_v2.docx)
- [Architecture Overview](docs/architecture.md)
- [Detailed Setup & Deployment Guide](docs/setup.md)

---

## Default Seeded Accounts

Password for all default accounts: `password`

| Role | Name | Email |
| :--- | :--- | :--- |
| **Admin** | System Admin | `adminvoid00@gmail.com` |
| **Customer** | Jelvie | `aparicijelvie09x@gmail.com` |
| **Restaurant** | Kid (PizzaKid) | `jelvieaparici09x@gmail.com` |
| **Restaurant** | Ben (Oro Eatery) | `restaurantoro90@gmail.com` |
| **Rider** | El Isog | `voidsystem88@gmail.com` |
| **Rider** | Juan | `fooddashrider@gmail.com` |

---

## License

Open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).
