# Running and deploying NagarSaathi

NagarSaathi has two parts:

- **Website** (`frontend/`): React, built into static files in `frontend/dist/`.
- **API server** (`backend/`): Node.js + Express with a **PostgreSQL** database. It stores
  all data, checks admin logins and Google sign-ins, and makes backups.

```
Visitor ──HTTPS──▶ CloudFront ─┬─ /*      ──▶ S3 bucket (website files, private)
                               └─ /api/*  ──HTTPS──▶ load balancer (api.YOUR-DOMAIN)
                                                     ──▶ API server (Elastic Beanstalk)
                                                     ──TLS, certificate checked──▶ Amazon RDS PostgreSQL
```

The website calls `/api` on its own domain, so there is no CORS to set up. Every hop that
leaves the server is encrypted: visitor → CloudFront, CloudFront → API, and API → database.
(The load balancer → server hop stays inside your private AWS network.)

**You need a domain name** (e.g. `nagarsaathi.in`), because CloudFront only talks HTTPS to an
API whose certificate matches its name, and AWS issues certificates only for domains you own.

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

To use a real PostgreSQL locally instead of PGlite, set
`DATABASE_URL=postgres://user:pass@localhost:5432/nagarsaathi` in `backend/.env`.

---

## 2. Put it on AWS (one-time setup)

Use region **ap-south-1 (Mumbai)** for everything except the CloudFront certificate (us-east-1).

### 2.0 Certificates (free, from AWS Certificate Manager)

Request two certificates and validate each by DNS (ACM shows a CNAME record to add at your
domain registrar; it turns "Issued" within minutes to an hour):

| For | Name | ACM region |
|---|---|---|
| The API (load balancer) | `api.nagarsaathi.in` | **ap-south-1 (Mumbai)** |
| The website (CloudFront) | `www.nagarsaathi.in` | **us-east-1 (N. Virginia)** |

### 2.1 AWS CLI

```bash
brew install awscli    # or the installer from https://aws.amazon.com/cli/
aws configure          # access key of an IAM user (not root), region ap-south-1
```

### 2.2 Database: Amazon RDS for PostgreSQL

In the AWS console go to **RDS → Create database**:

- Engine: **PostgreSQL** (16 or 17). Template: **Free tier** if offered, otherwise Production → Single-AZ.
- Instance: `db.t4g.micro`. Storage: 20 GB gp3.
- Master username `nagarsaathi`, and a strong password (save it in a password manager).
- Credentials: **Self managed** (not Secrets Manager, which would change the password).
- Connectivity: default VPC, **Public access: No**.
- Additional configuration: initial database name `nagarsaathi`, **automated backups 7 days**.

When it is ready, copy the **endpoint** (for example `nagarsaathi.xxxx.ap-south-1.rds.amazonaws.com`).

RDS requires encrypted connections. The server encrypts them and checks the database's
certificate against Amazon's RDS certificates, which ship in `backend/certs/`. Don't add
`sslmode=...` to `DATABASE_URL`: the server ignores it so it can't switch the check off.

### 2.3 API server: AWS Elastic Beanstalk

1. Make the upload file:
   ```bash
   cd backend && npm run bundle     # creates backend/backend-bundle.zip
   ```
2. **Elastic Beanstalk → Create application**: name `nagarsaathi-api`, platform **Node.js 22**,
   upload `backend-bundle.zip`, preset **High availability** (this gives it a load balancer,
   which holds the HTTPS certificate). Use the same VPC as the database. Under **Capacity**,
   set instances **min 1, max 1** (the login lockout lives in one server's memory).
3. **Configuration → Load balancer** (Application Load Balancer):
   - **Add listener**: port **443**, protocol **HTTPS**, certificate `api.nagarsaathi.in` (from
     2.0), SSL policy `ELBSecurityPolicy-TLS13-1-2-2021-06`.
   - Turn **off** the port 80 listener, so the API cannot be reached unencrypted.
   - **Processes → default → Health check path**: `/api/health`.
4. **Configuration → Updates, monitoring and logging → Environment properties**
   (checklist: `backend/.env.production.example`):

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | `postgres://nagarsaathi:PASSWORD@ENDPOINT:5432/nagarsaathi` |
   | `DATABASE_SSL` | `true` |
   | `JWT_SECRET` | output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `ORIGIN_SECRET` | another random value made the same way (also used in step 2.4) |
   | `GOOGLE_CLIENT_ID` | your Google OAuth Web Client ID |
   | `ADMIN_SETUP_CODE` | output of `node -e "console.log(require('crypto').randomBytes(12).toString('hex'))"` (**temporary**, see 2.5) |
   | `BACKUP_S3_BUCKET` | added in step 2.4b (automatic backups to S3) |

   If the database password contains special characters such as `@ : / ?`, URL-encode them.
   The server refuses to start in production without `DATABASE_URL` and a strong
   `JWT_SECRET`, and with `DATABASE_SSL=false`. Never put these values in a file in the
   project, in git, or in the zip (`npm run bundle` refuses to include `.env` files).
5. Let the API reach the database: **RDS → your database → VPC security group → Inbound
   rules → Add rule**: PostgreSQL, port 5432, source = the Elastic Beanstalk **instance**
   security group. Nothing else may reach the database (it has no public access).
6. At your domain registrar, add a **CNAME** from `api` to the Elastic Beanstalk environment
   address (`YOUR-ENV.ap-south-1.elasticbeanstalk.com`).
7. Check it: open `https://api.nagarsaathi.in/api/health`. It should show
   `{"ok":true,"database":"postgres",...}` with a valid padlock. The tables are created
   automatically on start.

### 2.4 Website: S3 + CloudFront

```bash
aws cloudformation deploy --region ap-south-1 --stack-name nagarsaathi \
  --template-file deploy/cloudformation.yml \
  --parameter-overrides \
    ApiOriginDomain=api.nagarsaathi.in \
    ApiOriginProtocol=https-only \
    OriginSecret=THE-SAME-ORIGIN_SECRET \
    DomainName=www.nagarsaathi.in \
    CertificateArn=arn:aws:acm:us-east-1:...   # the us-east-1 certificate from 2.0
cd frontend && npm run deploy   # builds the website, uploads it, prints the live address
```

Then add a CNAME from `www` to the stack's `CloudFrontDomain` output.

`https://www.nagarsaathi.in/api/health` should now answer through CloudFront. Calling
`https://api.nagarsaathi.in/api/...` directly is refused with 403 (except `/api/health`),
because only CloudFront knows `ORIGIN_SECRET`.

### 2.4b Automatic backups to S3

The stack from 2.4 also made a private backup bucket and a policy that allows only it.

```bash
aws cloudformation describe-stacks --region ap-south-1 --stack-name nagarsaathi \
  --query "Stacks[0].Outputs[?OutputKey=='BackupBucketName' || OutputKey=='BackupPolicyArn'].[OutputKey,OutputValue]" --output table
```

1. **IAM → Roles → `aws-elasticbeanstalk-ec2-role` → Add permissions → Attach policies**:
   attach the policy whose ARN is `BackupPolicyArn`.
2. **Elastic Beanstalk → Configuration → Environment properties**: add
   `BACKUP_S3_BUCKET` = the `BackupBucketName` value. Apply.
3. In the admin panel → **Backups**, click **Make a backup now**. The list should show it,
   and “Stored in” should say **Amazon S3**.

The server then makes a backup by itself once a day and keeps the newest 14
(`BACKUP_KEEP`); S3 deletes any file older than 35 days. Without `BACKUP_S3_BUCKET` the daily
backups are kept in the database instead (a warning is printed at start-up).

### 2.4c Business videos (S3)

Businesses can add one short video (MP4, WebM or MOV, up to 50 MB, under 3 minutes) to their
listing. The phone uploads it straight to a private S3 bucket with a 15-minute signed link from
the API, so videos never pass through the server. CloudFront plays approved videos at `/media/…`.

The website stack above already creates the bucket (`MediaBucketName` output) and a policy
(`MediaPolicyArn` output). If your stack is older, update it first with the same
`deploy` command, so it gets the bucket and the `/media/*` route.

1. **IAM → Roles → `aws-elasticbeanstalk-ec2-role` → Add permissions → Attach policies**: pick
   the policy from the `MediaPolicyArn` output.
2. **Elastic Beanstalk → Configuration → Environment properties**: add
   `MEDIA_S3_BUCKET` = the `MediaBucketName` value. Apply.
3. Check: open a listing form on the live site: the **🎬 Business Video** box appears. Upload a
   short video, submit, approve it in the admin panel and open the listing: the video plays.

Without `MEDIA_S3_BUCKET` the video box stays hidden on the live site (a server's own disk is
wiped on every deploy, so videos are never kept there). Optional settings: `VIDEO_MAX_MB`
(default 50) and `VIDEO_UPLOADS=false` to switch uploads off. Videos are **not** inside the
database backups: they stay in the media bucket (kept even if the stack is deleted).

### 2.5 Create the admin password, then remove the setup code

Open `https://<your-domain>/admin`. The first-time setup screen asks for the **setup code**: type
the `ADMIN_SETUP_CODE` from step 2.3, then choose the admin password. Without the code nobody
can create the admin account, and once an admin exists setup is closed for good. Then, in
Elastic Beanstalk, **delete the `ADMIN_SETUP_CODE` property**. From then on, the password can
only be changed from **My Password** while logged in.

This first account is the **Super Admin** with the username **admin**. Add more people in
**Admin → Admin Accounts**: each gets their own username and password and a role:

- **Super Admin:** everything.
- **News Admin:** only News (drafts and publishing), Homepage Headlines and News Tags. The
  server refuses everything else for this role (approvals, users, settings, backups, logs).

Turning an account off, changing its role or resetting its password logs that person out at
once. The Activity Log shows which account made each change.

Forgot the password? Add a new `ADMIN_SETUP_CODE`, clear the table with
`DELETE FROM admin_users;` (from a PostgreSQL client that can reach RDS), set a new
password with the code, then delete the code again. From a machine that can reach the
database you can also run `cd backend && DATABASE_URL=... npm run create-admin`.

### 2.6 Google sign-in

In Google Cloud Console → **Credentials → your OAuth client → Authorized JavaScript
origins**, add the live address (`https://YOUR-SITE.cloudfront.net` and/or your domain).
Put the same Client ID in `VITE_GOOGLE_CLIENT_ID` (`frontend/.env`) and `GOOGLE_CLIENT_ID`
(Elastic Beanstalk).

### 2.7 Move your existing data in

Data saved by the old version lives only in the browser where it was entered.

- **From a backup file (recommended):** in the old site, Admin → Backup → **Download Full
  Backup**. On the live site, Admin → Backup → **Restore From File** and choose that file. Old
  browser backups are accepted and converted.
- **From the same browser:** if the new site is opened in the browser and address where the
  old data was saved, Admin → Backup shows **"Copy this browser's data to the server"**.

The old admin password is not carried over. You create a new one in step 2.5.

---

## 3. Every update

```bash
cd frontend && npm run deploy          # website
cd backend && npm run bundle           # API: then Elastic Beanstalk → Upload and deploy
```

Database changes go in a new file `backend/migrations/002_....sql`. They are applied
automatically when the API starts.

---

## 4. Domain

The domain is part of the setup (steps 2.0, 2.3.6 and 2.4): `www` points to CloudFront and
`api` to the Elastic Beanstalk load balancer. Add the `www` address to the Google OAuth
origins (2.6). Without a custom website domain you can leave `DomainName` and
`CertificateArn` out and use the `*.cloudfront.net` address, but the API still needs
`api.YOUR-DOMAIN` for HTTPS.

---

## 5. Backups

There are three layers:

- **Daily website backups (Admin → Backups):** the API makes a full backup file every day
  (S3 after step 2.4b, else the database) and keeps the newest 14. Each can be downloaded or
  restored from the admin panel, which is the quickest way to undo a mistake. **Make a backup
  now** makes one at once (do it before big changes).
- **Database snapshots:** RDS keeps daily backups for 7 days and can restore to any minute in
  that window (RDS → your database → Actions → Restore to point in time). This covers the
  whole database, for example after a server fault.
- **Your own copy:** Admin → Backups → **Download Full Backup** saves every table as one JSON
  file. Keep copies off AWS (e.g. Google Drive). Restoring replaces the live data, so make a
  fresh backup first.

## 5b. Coming Soon page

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

## 6. Good to know

- **Cost:** after the free tier, roughly a small RDS instance, a small EC2 instance, the
  load balancer needed for HTTPS (about $16–20 a month), and a little CloudFront/S3.
  Certificates are free. Check with the AWS Pricing Calculator for ap-south-1 before launch.
- **Photos** are stored inside the database records and every visitor downloads all live
  listings at once. That is fine for a few hundred listings. Once it grows, move photos to S3
  and load the directory in pages.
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
