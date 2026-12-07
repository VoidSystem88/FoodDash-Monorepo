# FoodDash Monorepo

A complete local food delivery system built with **Laravel 12**, **Blade**, **Alpine.js 3**, **Tailwind CSS 3**, **Vite 6**, and **Laravel Reverb** — organized into a clean monorepo separating backend services from frontend UI and build tooling.

---

## Repository Structure

```text
FoodDash/
├── backend/            # Laravel 12 application (API/controllers, models, migrations, jobs, Reverb, tests)
├── frontend/           # Separated frontend workspace (Blade views, Tailwind CSS, JS/Echo/Push, Vite 6)
├── docs/               # Architecture and setup documentation
├── .gitignore          # Monorepo ignore rules
├── .htaccess           # Apache root rewrite routing to backend/public/
└── README.md
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Laravel 12, PHP 8.2+ |
| **Frontend** | Blade, Alpine.js 3, Tailwind CSS 3, Vite 6 |
| **Database** | MySQL / MariaDB (or SQLite for testing) |
| **Real-time** | Laravel Reverb (WebSockets + Laravel Echo) |
| **Push Notifications** | Web Push API + VAPID |
| **Maps & Routing** | Leaflet + OpenStreetMap + OSRM |
| **Charts** | Chart.js 4 |
| **AI Assistant** | Repohive Cloud AI Gateway (`gpt-4o-mini`) |
| **PWA** | Service Worker + Web App Manifest |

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

Configure database, Reverb, VAPID, and optional Groq credentials inside `backend/.env`.

### 2. Frontend Setup (`frontend/`)

```bash
cd frontend
npm install
npm run build
```

### 3. Run in Development

From `backend/` (runs Laravel server, queue worker, Pail logs, and Vite dev server concurrently):

```bash
cd backend
composer run dev
```

And start the Reverb WebSocket server in another terminal:

```bash
cd backend
php artisan reverb:start --debug
```

Visit `http://localhost:8000`.

---

## Documentation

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
