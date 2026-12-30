# Hirvexo

**Smart Hiring. Stronger Teams.**

Hirvexo is a recruitment and talent management platform. It replaces resume guesswork with skill proofs, blind screening, structured scorecards and clear updates for candidates.

There are three separate sections, each with its own login:

| Section | Who uses it | What it covers |
|---|---|---|
| Admin | Workspace admins | Overview, users, jobs, scorecards, analytics, audit log, settings |
| Hiring team | Recruiters, hiring managers, interviewers | Dashboard, jobs and hiring room, pipeline, blind screening, interviews, calibration, offers, onboarding pack, talent pool, messages |
| Candidates | Applicants | Application tracker, job search, challenges, video introduction, interview booking, offers and signing, messages, profile |

## Technology

- **Client:** React 19, Vite, Tailwind CSS 4, React Router DOM, Axios, Lucide React
- **Server:** Node.js, Express 5, JWT, bcrypt
- **Database:** PostgreSQL with Prisma ORM 7

## Folder structure

```text
Hirvexo/
├── client/
│   ├── public/              Hero image and logo
│   ├── src/
│   │   ├── admin/           Admin login and pages
│   │   ├── hiringteam/      Hiring team login and pages
│   │   ├── candidates/      Candidate login and pages, job list, status link
│   │   ├── App.jsx          All routes, and the role check for each section
│   │   ├── Home.jsx         Home, About and Contact Us
│   │   ├── Layout.jsx       Sidebar and header used by all three dashboards
│   │   ├── Login.jsx        Login form used by the three login pages
│   │   ├── ui.jsx           Shared buttons, cards, tables, forms and messages
│   │   ├── api.js           Axios setup and the saved login
│   │   ├── index.css        Colours and font
│   │   └── ...              A few more shared files
│   └── .env.example
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed-users.js
│   │   └── seed-data.js
│   ├── src/
│   │   ├── admin/           routes, controllers, services
│   │   ├── hiringteam/      routes, controllers, services
│   │   └── candidates/      routes, controllers, services
│   ├── server.js            The only Express entry file
│   ├── auth.js              Login, JWT and role checks
│   ├── helpers.js           Validation, audit log, stage changes, metrics
│   ├── db.js                Prisma connection
│   ├── prisma.config.js     Tells Prisma 7 where the database is
│   └── .env.example
└── README.md
```

## Before you start

- **Node.js 22.12 or newer** ([nodejs.org](https://nodejs.org))
- **PostgreSQL 14 or newer** ([postgresql.org/download](https://www.postgresql.org/download/)). Remember the password you choose for the `postgres` user.

## 1. Create the database

Open a terminal and run:

```bash
psql -U postgres -c "CREATE DATABASE hirvexo;"
```

You can also create a database named `hirvexo` in pgAdmin.

## 2. Set up the server

```bash
cd server
npm install
cp .env.example .env
```

On Windows Command Prompt, use `copy .env.example .env`.

Open `server/.env` and set your own values:

| Name | Meaning |
|---|---|
| `PORT` | Server port. The default is 5000 |
| `DATABASE_URL` | Replace `password` with your PostgreSQL password. Write special characters in URL form, for example `@` as `%40` |
| `JWT_SECRET` | Any long random text. Create one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `CLIENT_URL` | Address of the website. Only this address may call the API |

Then create the tables, add the sample data and start the server:

```bash
npx prisma generate
npx prisma migrate dev --name init
npm run seed:users
npm run seed:data
npm run dev
```

The API runs at **http://localhost:5000/api**. Check it at http://localhost:5000/api/health.

### Seed files

| Command | What it does |
|---|---|
| `npm run seed:users` | Runs `seed-users.js`: creates the login accounts |
| `npm run seed:data` | Runs `seed-data.js`: adds jobs, applications, interviews, offers and messages. Run the users file first |
| `npm run seed` | Runs both, in the right order |

You can run them again. Existing records are skipped, never duplicated.

To start over with fresh sample data:

```bash
npx prisma migrate reset
npm run seed
```

**This deletes everything in the database.**

## 3. Set up the client

Open a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open **http://localhost:5173**. Keep both terminals running.

## Development logins

Every account uses the password `Hirvexo@123`.

| Section | Email | Role |
|---|---|---|
| Admin | `admin@hirvexo.test` | Admin |
| Hiring team | `hiring@hirvexo.test` | Recruiter |
| Hiring team | `manager@hirvexo.test` | Hiring manager |
| Hiring team | `interviewer@hirvexo.test` | Interviewer |
| Candidate | `candidate@hirvexo.test` | Candidate with an interview, an offer and an open challenge |

These are for development only. Never run `seed:users` on a live database. To use another password, set `SEED_PASSWORD` in `server/.env` before seeding.

## Try a complete hire

1. **Candidate:** create an account, fill in the profile, apply for a job and send the challenge.
2. **Recruiter:** open Screening, rate the candidate and move them to interviews. The name appears only now.
3. **Candidate:** pick an interview time.
4. **Recruiter:** open the interview and choose "Mark interview as done", so you do not have to wait for the real time.
5. **Interviewers on the panel:** send their scorecards. The sample interviewers are `interviewer@`, `neha.joshi@` and `vikram.shah@hirvexo.test`.
6. **Hiring manager:** open Calibration, compare the scores and choose Go.
7. **Recruiter:** write the offer. **Hiring manager:** approve it. **Recruiter:** send it.
8. **Candidate:** sign the offer. The recruiter can now open the onboarding pack.

## API

Base URL: `http://localhost:5000/api`

| Module | Prefix | Login |
|---|---|---|
| Admin | `/api/admin` | `POST /api/admin/login` |
| Hiring team | `/api/hiringteam` | `POST /api/hiringteam/login` |
| Candidates | `/api/candidates` | `POST /api/candidates/login` |

Send the token as `Authorization: Bearer <token>`. It lasts 8 hours. Each module lists all its endpoints in its `routes` folder.

## Notes for developers

- **Prisma version:** the project uses Prisma 7.10.1. Prisma 8 removed `prisma generate` and `prisma migrate dev`, so do not run `npm audit fix --force` or upgrade Prisma without planning for that.
- **Migrations:** the first `migrate dev` creates `server/prisma/migrations`. Commit that folder. On a live server use `npx prisma migrate deploy`.
- **Permissions** are checked on the server for every request. Hiding a menu item is never the only protection.
- **Blind screening** happens in `presentCandidate` in `server/src/hiringteam/services/access.js`. Always send candidates to the hiring team through that function. It also removes names, contact details and years from free text, but it cannot catch every clue a candidate writes.
- **Colours** are in `client/src/index.css`.
- **Messages and updates** appear inside the app. Email and SMS are not connected.
- **Videos** are stored in PostgreSQL to keep setup simple. For heavy use, move them to file storage.
- **Video transcripts** are written by the browser where it supports speech recognition, such as Chrome. Chrome sends the audio to Google for this. Candidates can always type or correct the text.
- **Before going live:** use HTTPS, a strong `JWT_SECRET`, real accounts and database backups.

## If something goes wrong

| Problem | What to do |
|---|---|
| `Can't reach database server` | Start PostgreSQL and check `DATABASE_URL` |
| `Authentication failed` | The password in `DATABASE_URL` is wrong |
| `@prisma/client did not initialize yet` | Run `npx prisma generate` in `server` |
| "The server cannot be reached" on the website | Start the server, and check `VITE_API_URL` in `client/.env` |
| CORS error in the browser | `CLIENT_URL` in `server/.env` must match the website address exactly |
| Port 5000 is already in use (common on macOS) | Turn off AirPlay Receiver, or change `PORT` and `VITE_API_URL` |
