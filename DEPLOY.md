# Running and deploying NagarSaathi

NagarSaathi has two parts:

- **Website** (`frontend/`): React, built into static files in `frontend/dist/`.
- **API server** (`backend/`): Node.js + Express with a **PostgreSQL** database. It stores
  all data, checks admin logins and Google sign-ins, and makes backups.

Everything runs on **one AWS Lightsail server** (Ubuntu, Mumbai region):

```
Visitor ──HTTPS──▶ nginx on your Lightsail server ─┬─ /            website files   /var/www/nagarsaathi
                                                   ├─ /api/media/  photos, videos  /var/lib/nagarsaathi/media
                                                   └─ /api/        Node API ──▶ PostgreSQL (same server)
```

All your data stays on that server: the database, every photo and every business video.
The admin panel can download **everything as one ZIP** to keep on your own computer (section 5).

---

## 1. Run it on your computer

You need Node.js 22 or newer. You don't need to install a database: when `DATABASE_URL` is
empty, the server uses **PGlite**, a full PostgreSQL that runs inside Node and keeps its
files in `backend/.data/`.

```bash
# Terminal 1: API server on http://localhost:4000
cd backend
npm install
npm run dev

# Terminal 2: website on http://localhost:5173 (calls /api through Vite's proxy)
cd frontend
npm install
npm run dev
```

Open the website at **/admin** (e.g. http://localhost:5173/admin; there is no Admin link on the site), and create the admin password (first-time setup is
allowed in development without a setup code).

Tests: `cd backend && npm test`

Photos and videos you add locally are saved as files in `backend/.data/media/`.

To use a real PostgreSQL locally instead of PGlite, set
`DATABASE_URL=postgres://user:pass@localhost:5432/nagarsaathi` in `backend/.env`.

---

## 2. Put it on Lightsail (one-time setup)

### 2.1 Create the server

1. **AWS Console → Lightsail → Create instance.**
   - Region: **Mumbai (ap-south-1)**.
   - Platform **Linux/Unix**, blueprint **OS Only → Ubuntu 24.04 LTS**.
   - Plan: at least **2 GB RAM** (the disk size is where photos and videos live; 60 GB holds
     roughly a thousand 50 MB videos plus everything else). Check the price on that page.
   - Name it `nagarsaathi`, then **Create instance**.
2. **Networking tab → Create static IP** and attach it to the instance, so the address never
   changes.
3. **Networking tab → IPv4 firewall:** keep SSH (22) and add **HTTP (80)** and **HTTPS (443)**.
4. **Snapshots tab → Automatic snapshots: ON.** Lightsail then copies the whole server every day
   (database, photos, videos), and you can restore any of the last 7 days.
5. **Account → SSH keys:** download the default key for Mumbai (a `.pem` file). On your Mac:
   `chmod 600 ~/Downloads/LightsailDefaultKey-ap-south-1.pem`

### 2.2 Point your domain at it

At your domain provider, create two **A records**: `nagarsaathi.in` and `www.nagarsaathi.in`,
both pointing to the static IP. Wait until `ping nagarsaathi.in` shows that IP (minutes to a few hours).

### 2.3 Prepare the server (once)

From the project folder on your Mac (replace the IP and the key path with yours):

```bash
scp -i ~/Downloads/LightsailDefaultKey-ap-south-1.pem -r deploy/lightsail ubuntu@13.233.0.0:/tmp/
ssh -i ~/Downloads/LightsailDefaultKey-ap-south-1.pem ubuntu@13.233.0.0 'DOMAIN=nagarsaathi.in bash /tmp/lightsail/setup-server.sh'
```

The script installs Node.js 22, PostgreSQL, nginx and certbot, creates the database with a random
password, and writes the server settings to `/etc/nagarsaathi/backend.env` (readable by root
only; the secrets are made on the server and never leave it). At the end it prints an
**ADMIN SETUP CODE**: write it down for step 2.5.

### 2.4 Put the website and API on it

On your Mac, from the project folder:

```bash
export LIGHTSAIL_HOST=13.233.0.0
export LIGHTSAIL_KEY=~/Downloads/LightsailDefaultKey-ap-south-1.pem
bash deploy/lightsail/deploy.sh
```

It builds the website, copies the website and the API to the server (never your `.env` files or
local data), installs and restarts the API, and ends with `{"ok":true,"database":"postgres",...}`.

Then turn on **HTTPS** (free certificate from Let's Encrypt, renewed automatically). On the server
(`ssh -i <key> ubuntu@<ip>`):

```bash
sudo certbot --nginx -d nagarsaathi.in -d www.nagarsaathi.in --redirect
```

Open `https://nagarsaathi.in`: the site is live.

### 2.5 Create the admin password, then remove the setup code

Open `https://nagarsaathi.in/admin`. The first-time setup screen asks for the **setup code** from
step 2.3; then choose the admin password. Once an admin exists, setup is closed for good. Then
remove the code from the settings and restart:

```bash
sudo nano /etc/nagarsaathi/backend.env     # delete the ADMIN_SETUP_CODE line, save
nagarsaathi restart
```

This first account is the **Super Admin** with the username **admin**. Add more people in
**Admin → Admin Accounts**, each with their own username, password and role:

- **Super Admin:** everything.
- **News Admin:** only News (drafts and publishing), Homepage Headlines and News Tags.

Forgot the password? On the server: `nagarsaathi create-admin` (sets a new password for `admin`).

### 2.6 Google sign-in

In Google Cloud Console → **Credentials → your OAuth client → Authorized JavaScript origins**, add
`https://nagarsaathi.in` and `https://www.nagarsaathi.in`. Then on the server put the Client ID
after `GOOGLE_CLIENT_ID=` in `/etc/nagarsaathi/backend.env` and run `nagarsaathi restart`.

### 2.7 Move your existing data in

- **From a backup file:** Admin → Data Backup → **Download Full Backup** on the old site, then
  **Restore From File** on the new one. Photos inside old backups become files automatically.
- **From a "download everything" ZIP:** see section 5.

---

## 3. Every update

On your Mac, after changing anything:

```bash
LIGHTSAIL_HOST=13.233.0.0 LIGHTSAIL_KEY=~/Downloads/LightsailDefaultKey-ap-south-1.pem bash deploy/lightsail/deploy.sh
```

(or `npm run deploy` in `frontend/` with the same two settings). The database, photos, videos and
server settings are never touched by an update.

## 4. On the server: the `nagarsaathi` command

```
nagarsaathi status                 is the API running?
nagarsaathi logs                   the API's messages (Ctrl+C to stop)
nagarsaathi restart                restart after changing /etc/nagarsaathi/backend.env
nagarsaathi create-admin           set a new password for the admin account
nagarsaathi move-photos-to-files   move photos still stored inside the database into files
nagarsaathi restore-media FILE.zip put photos and videos from a "download everything" ZIP back
```

## 5. Backups: keeping a copy on your own device

Your data lives in three places on the server: the PostgreSQL database, the photos folder and the
videos folder. They are protected three ways:

1. **Lightsail automatic snapshots** (step 2.1): the whole server, every day, last 7 days.
   To go back: Lightsail → Snapshots → create a new instance from a snapshot.
2. **Automatic daily backups of the data** inside the server (Admin → Data Backup), newest 14 kept.
3. **Download everything (ZIP)** in **Admin → Data Backup**: one file with the full data backup,
   every photo and every business video. Save it on your computer or an external drive whenever
   you like (monthly is a good habit). It contains:
   - `data/nagarsaathi-backup.json`: all records and settings
   - `photos/`: every photo
   - `videos/listings/`: every business video
   - `README.txt`: what is inside

**Restore photos and videos from that ZIP** (for example on a new server): copy the ZIP to the
server (`scp -i <key> nagarsaathi-everything-DATE.zip ubuntu@<ip>:/tmp/`), run
`nagarsaathi restore-media /tmp/nagarsaathi-everything-DATE.zip`, then in the admin panel use
**Data Backup → Restore From File** with `data/nagarsaathi-backup.json` from the same ZIP.

Watch the disk: Lightsail → your instance → **Metrics → Disk**. If it fills up, upgrade to a larger
plan from a snapshot, or attach a Lightsail block storage disk for the media folder.

## 7. Coming Soon page

**Admin → Site Controls → 🚧 Coming Soon page.** Turn it ON and everyone opening the site sees
only a Coming Soon page (your logo, name, a title, a message, an optional launch note and your
contacts from Branding & Contact). The full website still opens for:

- you, logged in to the admin panel in that browser, and
- anyone who opened the **secret preview link** shown there
  (`https://<your-domain>/preview?key=…`). Each browser opens it once and then remembers it.

**Make a new link** cuts off everyone who used the old one. Turn Coming Soon OFF on launch day:
everyone sees the website at once, with no deploy needed. `/admin`, `/privacy` and `/terms`
always open.

Coming Soon hides the website's pages. Public data the site shows anyway (approved listings,
news) can still be fetched by someone technical who calls the API directly.

## 8. Good to know

- **Cost:** one Lightsail instance (fixed monthly price, includes a data allowance), plus its
  snapshots. Certificates are free. No load balancer, RDS or CloudFront is needed.
- **Photos and videos** are files in `/var/lib/nagarsaathi/media`; listings keep only short links
  to them. Every visitor downloads all live listings at once, which is fine for a few thousand
  listings; after that, load the directory in pages.
- **Login lockout and rate limits** are kept in the server's memory, which suits one
  instance. Run several instances only after moving them to the database or Redis.
- **Security:**
  - **Admin:** the password is bcrypt-hashed, and the login token lives only in the admin
    page's memory for 12 hours. Changing the password logs out every admin session, and
    wrong passwords lock the login.
  - **Citizens:** after the server verifies the Google sign-in, the session is a 7-day
    HttpOnly, SameSite, Secure cookie that page scripts can't read. It ends on logout, and
    the admin can end all of one user's sessions (`DELETE /api/admin/users/EMAIL/sessions`).
  - **Public data:** visitors get an allowed list of fields only. Phone numbers of
    contributors, donors' age and notes, advertisers' names, full emails, suggestions,
    enquiries, pending items and any extra field a form sends are never public.
