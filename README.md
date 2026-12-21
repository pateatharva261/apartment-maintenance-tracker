# Haven — Residence Manager

Haven is a MERN and TypeScript application for apartment maintenance in India. Managers run the building and owners sign in to their own residence.

| Residence Manager | Flat Owner |
| --- | --- |
| Manage flats, resident contacts and one-time invitations | See one flat, edit contact details and check monthly dues |
| Review building collections, filter paid and pending flats, record payments | Record a demo payment, view history and print a receipt or save it as PDF |
| Review complaints, photos and repair status | Submit a complaint with an optional photo and follow its status |
| Publish society notices and manage expenses | Read normal and urgent notices |

SMS and WhatsApp delivery are simulated. Payments record a method and amount in MongoDB. **No funds move through Haven.** Use a private development database and fictional resident data for demonstrations.

## Demo sign-in

After seeding, open [Haven](http://localhost:5173). Use separate browser profiles or a private window to demonstrate both roles at once. Tabs in the same profile share a session.

| Login | Credentials and steps |
| --- | --- |
| Residence Manager | `manager@haven.local` or `9876500000` with password `HavenDemo!2026` |
| Flat Owner with OTP | Use `9876500102` for A-102. Select **Request OTP** and enter the six digits shown in the demo banner. |
| Flat Owner with an invite | In **Flats directory**, choose **Copy Invite Link**. Open the link in a private window and set a password of at least eight characters. |
| Returning owner | Select **Flat Owner → Password** and enter the registered phone or email and the password set through the invite. |

On a fresh seed A-101 uses `9876500101` and `a-101@haven.local`. An existing A-101 keeps its registered details. Look up the current contact in the manager directory. Use A-103 on a fresh seed to demonstrate an unpaid flat.

```mermaid
flowchart TD
  A[Manager adds a flat or requests a new invite] --> B[One-time link valid for 24 hours]
  B --> C[Owner accepts invite and sets a password]
  D[Owner enters registered phone or email] --> E[Request a six-digit demo OTP]
  E --> F[Verify within five minutes]
  C --> G[Issue JWT for the linked owner]
  F --> G
  G --> H[Open only the mapped flat]
  I[Manager signs in with password] --> J[Issue manager JWT]
  J --> K[Open building dashboard]
```

Each new invitation replaces the previous one. Codes are single-use and a new OTP replaces the old one. After five incorrect OTP attempts request another code. Changing a phone number or email invalidates previous sessions, codes and the password. An owner who updates their own contact gets a replacement session.

## Architecture

The React and TypeScript client uses Vite, React hooks and plain CSS. Its typed Fetch client sends JSON to an Express API running on Node.js. Routes dispatch to controllers, which use Mongoose models to read and write MongoDB. The server connects to MongoDB before listening for requests.

```text
client/
  .env.example          Optional API URL template
  src/
    main.tsx            React entry point
    App.tsx             Navigation, data loading and notifications
    AuthContext.tsx     Session restoration, login and logout
    pages/              Login, manager pages and owner portal
    components/         Modal, PageHeading and StatCard
    api.ts              API types and requests
    money.ts            INR formatting
    styles.css          Original responsive styles
    portal.css          Role views and print layout
server/
  .env.example          MongoDB and port template
  src/
    index.ts            Environment loading and startup
    app.ts              Express middleware and routes
    config/             Database connection
    models/             Flat, User, Payment, Complaint, Notice and Expense schemas
    routes/             HTTP endpoints
    controllers/        Request handling and monthly summaries
    middleware/         Token verification, role checks and error handling
    seed.ts             Repeatable demo data
```

## Local setup

Use Node.js 22.12 or newer in the 22.x line, npm and a reachable MongoDB instance. Run the commands from the repository root.

1. Install the two packages from their lockfiles.

   ```sh
   npm --prefix server ci
   npm --prefix client ci
   ```

2. Use [server/.env.example](server/.env.example) as the template for a private `server/.env` file. Keep an existing configuration intact. Set `MONGO_URI` to a development database and `PORT` to `5000`. For Atlas, allow your IP address, use a database user with read/write access and URL-encode special characters in the credentials. For local MongoDB, use `mongodb://127.0.0.1:27017/apartment_tracker`.

   The client defaults to `http://localhost:5000/api`. If the API runs elsewhere, use [client/.env.example](client/.env.example) to set `VITE_API_URL` in a private `client/.env` file. Include the `/api` suffix. Keep database credentials on the server. Only commit the example files.

   Set `CLIENT_URL` to the browser origin, normally `http://localhost:5173`. Haven uses it for CORS and invite links. Set `OTP_DEMO_MODE=true` for local OTP hints. With demo mode disabled, OTP requests return `503` until a delivery provider is configured. Passwords and invites still work.

   For local development a blank `JWT_SECRET` generates a random server key at startup. Restarting the server then signs everyone out. To keep sessions across restarts, store a strong random secret privately. Production requires a secret of at least 32 characters, disables demo OTPs, blocks the seeded manager login and refuses demo seeding. Provision a separate manager account before deployment.

3. Seed a development database to create the demo manager, owner links, two notices and three expenses. This writes to the database selected by `MONGO_URI`.

   ```sh
   npm --prefix server run seed
   ```

   On an empty database this adds eight flats, five payments for the current month and six complaints. Three flats remain pending. Running `npm run seed` from `server/` has the same effect. Repeating the command preserves existing records and complaint statuses. A later month gets its own payments. If an existing flat number belongs to a different resident, Haven links the existing resident and skips demo payments and complaints for that flat. Phone numbers and supplied emails must be unique across flats. Resolve duplicate contacts before migrating existing data.

4. Start the API and client in separate terminals.

   ```sh
   npm --prefix server run dev
   ```

   ```sh
   npm --prefix client run dev
   ```

   Open the URL printed by Vite, typically [localhost:5173](http://localhost:5173). Check [API health](http://localhost:5000/health) for `{"status":"ok"}`.

## Builds

```sh
npm --prefix server run build
npm --prefix client run build
```

Run the compiled API with `npm --prefix server start`. Serve `client/dist/` with a static web server. Vite reads `VITE_API_URL` at build time.

## Deploy to Vercel

Use the repository root as one Vercel project with the **Other** preset. The root `vercel.json` builds both packages, serves `client/dist` and routes `/api/*` and `/health` to the Express function in `api/haven.ts`. Production browser requests default to the same origin. Leave `VITE_API_URL` unset for this configuration.

Set `MONGO_URI` and a stable, random `JWT_SECRET` as sensitive production variables in the Vercel project. Do not upload a local environment file. Ensure Atlas permits connections from the deployment. The production domain provides the invite-link origin automatically. Set `CLIENT_URL` only to override it with a trusted HTTPS origin.

From a signed-in Vercel CLI, link the repository root with `vercel link`, configure those variables, then run `vercel deploy --prod`. Verify that `/health` returns 200 and `/api/flats` without a token returns 401. Use an existing non-demo manager account to sign in. Production blocks the seed manager and simulated OTP delivery.

## Authentication and permissions

Use JSON request bodies. Successful sign-in returns `{ token, user, flat }`. The API signs eight-hour JWTs and reloads the account and role for authenticated requests. The client stores the token in `localStorage`, sends `Authorization: Bearer <token>` and clears it on logout or session expiry. JavaScript on the same origin can read this token. Avoid untrusted scripts and use HTTPS outside local development.

| Method | Path | Access and purpose |
| --- | --- | --- |
| GET | `/health` | Public API health check |
| POST | `/api/auth/manager/login` | Manager phone or email and `password` |
| POST | `/api/auth/owner/request-otp` | Registered phone or email. Demo response includes `devOtp` |
| POST | `/api/auth/owner/verify-otp` | Same contact and six-digit `otp` |
| POST | `/api/auth/owner/accept-invite` | Single-use `inviteCode` and `newPassword` |
| POST | `/api/auth/owner/login` | Registered contact and invite-based password |
| GET | `/api/auth/me` | Signed-in user and linked flat for owners |

Login accepts `email`, `phone` or `identifier`. Passwords use bcrypt. The server stores hashes of invitations and OTPs. Development logs include the simulated invite link, so keep the console private.

### Owner endpoints

The server uses the authenticated account's flat ID for every lookup. A receipt belonging to another flat returns `404`. Repair status and notices refresh on window focus and every 30 seconds while visible.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/owner/dashboard` | My flat, current dues, payment history and shared notices |
| POST | `/api/owner/payments` | Record a demo payment by `mode`, `month` and `year`. The server uses the flat's fee |
| GET | `/api/owner/receipts/:paymentId` | Get my receipt for **Download Receipt → Print / Save PDF** |
| GET | `/api/owner/complaints` | List my flat's complaints |
| POST | `/api/owner/complaints` | Send `category`, `priority`, `description` and optional `image` as a JPEG, PNG or WebP data URL up to 500 KB before encoding |
| PATCH | `/api/owner/flat` | Change only `residentName`, `phone` or `email` |

### Manager endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/flats/:id/invite` | Issue a fresh code and link for the registered owner |
| GET | `/api/notices` | List society notices |
| POST | `/api/notices` | Publish a title, message and Normal or Urgent priority |
| GET | `/api/expenses` | List building expenses |
| POST | `/api/expenses` | Record a title, category, date, amount and optional notes |
| PUT | `/api/expenses/:id` | Edit an expense |
| DELETE | `/api/expenses/:id` | Remove an expense |
| GET | `/api/flats` | List flats by flat number |
| GET | `/api/flats/:id` | Read one flat |
| POST | `/api/flats` | Create a flat with `flatNumber`, `residentName`, `phone`, optional `email` and `monthlyFee`. Returns an invitation |
| PUT | `/api/flats/:id` | Update flat details |
| DELETE | `/api/flats/:id` | Remove a flat with no payments |
| GET | `/api/payments/summary?month=12&year=2026` | Get monthly totals, payments and unpaid flats. Both parameters are required. Month ranges from 1 to 12 |
| POST | `/api/payments` | Record `flatId`, `month`, `year`, `amount` and `mode`. The server sets `paidAt` |
| GET | `/api/complaints` | List complaints, optionally filtered by `flatNumber`, `category`, `priority` or `status` |
| GET | `/api/complaints/:id` | Read one complaint |
| POST | `/api/complaints` | Submit `flatNumber`, `category`, `description` and `priority`. Status defaults to Open |
| PATCH | `/api/complaints/:id` | Update a complaint, including its status or priority |
| DELETE | `/api/complaints/:id` | Remove a complaint |

Missing or invalid credentials return `401`. The wrong role returns `403`. Too many login attempts return `429`. Successful creation returns `201` and deletion returns `204`. Invalid input and attempts to delete a paid flat return `400`. Missing records return `404`. Duplicate flat numbers or a second payment for the same flat, month and year return `409`.

## AI development log

- **CodeZero** assisted with planning the server scaffold, REST routes and initial React views.
- **Codex** reviewed the project, cleaned up Git tracking and the environment template, added payment-aware deletion and demo seeding, split the UI into pages and components, and verified builds and browser workflows. The role upgrade added login, owner mapping, notices, expenses, printable receipts and access checks.
