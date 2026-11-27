# EstateTrack
EstateTrack is a university Web Programming project for individual real estate
investors and landlords. It stores properties, protects each user's portfolio,
and presents financial summaries using the values entered by the user.

## Main features
- Registration, login, browser-session authentication, profile, and logout
- Account-specific property Create, Read, Update, and Delete operations
- Dashboard totals and detailed portfolio financial calculations
- Property search, filtering, sorting, and responsive layouts
- Local Chart.js income, value, and occupancy charts

## Technologies
- HTML, CSS, and vanilla JavaScript
- Node.js 20, Express 5, and express-session
- MySQL with the mysql2 driver
- Chart.js 4, stored locally for offline demonstrations

## Database setup
1. Install and start MySQL Server.
2. From the project folder, run:

```bash
mysql -u root -p < setup.sql
```

`setup.sql` creates the `estatetrack` database, the `users` table for account
credentials, and the `properties` table for user-owned real estate records.
Existing tables and records are not reset.

## Install dependencies
Use Node.js 20 or a compatible current Node.js release:

```bash
npm ci
```

## Environment variables
`.env.example` lists the required variable names, but Node.js does not load that
file automatically. Export the values in the same terminal used to start the app:

```bash
export ROOTPASS="your-local-mysql-password"
export SESSION_SECRET="a-long-random-secret"
export DB_NAME="estatetrack"
export NODE_ENV="development"
```

Never commit real credentials. `DB_NAME` defaults to `estatetrack` if omitted.

## Run the website
```bash
npm start
```

Open `http://localhost:3000/`, register a test account, and log in. Each account
can view and change only its own properties. Chart.js is MIT licensed, and the
homepage photograph is credited to Joachim Lesne on Unsplash in the site footer.
