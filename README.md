# NagarSaathi (React)

React + Vite port of the single-file `NagarSaathi.html` city portal (`frontend/`), with an
API server (`backend/`, Node.js + PostgreSQL) that stores all data for every visitor.
See [DEPLOY.md](DEPLOY.md) to run it locally and to put it on AWS.

## Run

```bash
# Terminal 1: backend (API) on http://localhost:4000
cd backend && npm install && npm run dev

# Terminal 2: frontend (website)
cd frontend
npm install
cp .env.example .env   # optional: add your Google OAuth Client ID
npm run dev            # http://localhost:5173 (proxies /api to the server)
npm run build          # production build in frontend/dist/
npm run lint
```

## Stack

- React 19 + Vite
- Tailwind CSS 3, configured exactly like the original's inline `tailwind.config`
- zustand for app state; data loaded from and saved to the API (`src/lib/api.js`, `src/store/actions/sync.js`)
- API: Express 5, PostgreSQL (Amazon RDS in production, PGlite locally), bcrypt + signed tokens

## Layout

```
frontend/                 the website (React + Vite)
  index.html, vite.config.js, tailwind.config.js, package.json
frontend/src/
  App.jsx                 page shell: top bar, header, all views, footer, modals
  hooks/useAppEffects.js  start-up, theme class, admin idle lock, sell-after-login
  store/
    initialState.js       starting state (site data then loads from the backend)
    store.js              zustand store (+ saving the few per-device fields)
    selectors.js          small derived-state helpers and hooks
    actions/              all state changes (listings, people, ads, admin, auth, ...)
    actions/sync.js       loading data from the server; saving admin changes
  views/                  one component per tab (home/, admin/, directory, jobs, ...)
  components/
    layout/               TopBar, Header, Footer
    cards/                listing / job seeker / news / centre / market cards
    modals/               every dialog
    common/               Toaster, Google sign-in button host, image fallback
  lib/                    pure helpers (dates, ads, analytics, weather, files, ...)
  constants/              categories, seed content, storage keys
  styles/legacy.css       the original page's custom CSS, unchanged
backend/                  the API server (Node.js + Express + PostgreSQL)
  migrations/001_init.sql database schema (all tables)
  src/app.js              Express app; routes/ public.js, user.js, admin.js
  src/collections.js      table ↔ website record mapping, what the public may see
  src/backup.js           backup export / restore (also old browser backups)
deploy/lightsail/          AWS Lightsail: server setup, nginx, the API service and the update script
DEPLOY.md                 how to run locally and put both parts on AWS
```

## Notes

- **Styling:** `frontend/src/styles/legacy.css` is the original stylesheet and loads *before*
  Tailwind. This matches the original, where the Tailwind CDN injected its styles last.
  Element ids and class names are kept, so the legacy CSS selectors still apply.
- **Google sign-in:** the browser gets Google's ID token; the server verifies its signature,
  audience and verified email, then starts a 7-day session in an HttpOnly cookie. Ratings, website reviews,
  community posts and marketplace items take the email from that session.
- **Admin password:** checked by the server (bcrypt). Wrong attempts are rate-limited, the
  session ends after 12 hours or 30 idle minutes, and changing the password logs out every
  other admin session.

## Deploy

See [DEPLOY.md](DEPLOY.md): everything (website, API, PostgreSQL, photos and videos) on one AWS Lightsail server.
