# FoodDash Architecture

FoodDash uses a monorepo layout that separates server-side domain logic (`backend/`) from UI templates and asset bundling (`frontend/`), while keeping Laravel SSR + WebSockets tightly integrated with zero duplication.

## Workspace Layout

### `backend/` — Laravel 12 Server
- `app/Console/Commands/` — Scheduled and utility commands (`restaurants:auto-toggle`, rating recalculation, order flow test)
- `app/Events/` — Broadcast events for orders, delivery offers, rider location updates, typing indicators, and chat
- `app/Http/Controllers/` — Role-scoped controllers (`Admin`, `Customer`, `Restaurant`, `Rider`) plus auth, chat, notifications, profile, push subscriptions, and settings
- `app/Http/Middleware/` — `RoleMiddleware`, `EnsureUserIsApproved`, `UpdateLastSeen`
- `app/Jobs/` — `FindRiderForOrder` (multi-batch expanding radius search)
- `app/Models/` — Eloquent models (`User`, `Restaurant`, `MenuItem`, `Order`, `Rider`, `Review`, `Message`, `SystemConfig`, etc.)
- `app/Notifications/` — 17+ notification classes (database, broadcast, and WebPush)
- `app/Services/` — `RiderSearchService` and `Services/Ai/` (Repohive AI Gateway client + RAG context tools)
- `config/view.php` — Resolves Blade views from `../frontend/src/views`
- `routes/` — `web.php`, `auth.php`, `channels.php`, `console.php`
- `public/` — Web entry point (`index.php`), PWA assets, and compiled Vite bundle (`public/build/`)

### `frontend/` — UI Templates & Assets
- `src/views/` — Blade templates grouped by role (`admin/`, `auth/`, `customer/`, `restaurant/`, `rider/`, `layouts/`, `notifications/`, `partials/`, `profile/`, `settings/`)
- `src/css/app.css` — Tailwind CSS entry point
- `src/js/` — Client-side entry (`app.js`), Axios/Echo (`bootstrap.js`, `echo.js`), and Web Push registration (`push.js`)
- `vite.config.js` — Reads `VITE_*` variables from `../backend/.env` and outputs production bundles to `../backend/public/build`
- `tailwind.config.js` — Scans `./src/views/**/*.blade.php` and `./src/js/**/*.js`

### `docs/` — Documentation
- `architecture.md` — System and workspace overview
- `setup.md` — Local development, testing, and Apache deployment guide

## How `backend/` and `frontend/` Connect

1. **Views:** `backend/config/view.php` sets the Blade view path to `../frontend/src/views`.
2. **Environment Variables:** `frontend/vite.config.js` sets `envDir: '../backend'`, so Vite picks up `VITE_REVERB_*` and `VITE_APP_NAME` directly from `backend/.env`.
3. **Asset Serving:** `laravel-vite-plugin` writes the dev hot file to `../backend/public/hot` and builds production assets into `../backend/public/build/`, matching `@vite(['src/css/app.css', 'src/js/app.js'])` in the Blade templates.
