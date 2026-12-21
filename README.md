# Haven — Residence Manager

[Live application](https://haven-residence-manager.vercel.app) · [GitHub repository](https://github.com/pateatharva261/apartment-maintenance-tracker) · [Run locally](#local-setup) · [Try the demo](#demo-walkthrough) · [Code0 development experience](#code0-development-experience)

Haven helps apartment managers answer two recurring questions. Which flats still owe maintenance this month? Which repairs are waiting for action? It brings payments and complaints into one building dashboard. Each owner can check their own balance, save receipts and follow repair updates without asking the manager for a copy of the ledger.

**Reviewing the project?** The live site requires a registered account. The screenshots and walkthrough below use fictional residents from the [local seed script](server/src/seed.ts). Demo credentials and on-screen OTPs work only in local development.

## Screenshots

The manager has selected **Pending**. Five of eight flats have paid, so the progress bar shows 63% after rounding. The three remaining fees add up to ₹9,500.

![Manager dashboard showing ₹27,500 expected, ₹18,000 collected and three unpaid flats](docs/screenshots/dashboard.png)

<details>
<summary>Owner portal · A-103's balance, building notices and lift repair</summary>

![Owner portal for A-103 showing ₹2,500 due, two notices and a lift complaint in progress](docs/screenshots/owner-portal.png)

</details>

<details>
<summary>Manager complaint log · six requests by category, priority and status</summary>

![Complaint log showing two open, two in-progress and two resolved requests](docs/screenshots/complaints.png)

</details>

## Features and workflows

| Task | Residence manager | Flat owner |
| --- | --- | --- |
| Onboarding | Add a flat, set the monthly fee and copy a one-time invite link | Accept the invite, set a password and edit contact details |
| Maintenance | Select a billing month, search the ledger, filter payment status and record payments | Check current dues, record a demo payment and print or save a receipt as PDF |
| Repairs | Filter complaints by priority or status and update repair progress | Submit a complaint with an optional photo and track it from Open to Resolved |
| Building updates | Publish normal or urgent notices and manage expenses | Read society notices in the owner portal |

## Local setup

Use Node.js 22.12 or later in the 22.x series, npm and a running MongoDB instance. For a quick demo, use a fresh local database. The seed command writes to the database selected by `MONGO_URI`.

### 1. Clone and install

```sh
git clone https://github.com/pateatharva261/apartment-maintenance-tracker.git
cd apartment-maintenance-tracker
npm --prefix server ci
npm --prefix client ci
```

### 2. Configure the environment

Create `server/.env` from [server/.env.example](server/.env.example) if it does not already exist. For a local MongoDB server, use these settings.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/haven_demo
PORT=5000
JWT_SECRET=
CLIENT_URL=http://localhost:5173
OTP_DEMO_MODE=true
```

- **MongoDB Atlas** users can replace `MONGO_URI` with a development connection string. Grant the database user read/write access and allow the development machine's IP in Atlas.
- **Session keys** are generated on startup when `JWT_SECRET` is blank in development. Restarting the server then signs users out.
- **Client configuration** is optional. The Vite dev server uses `http://localhost:5000/api` by default. If you change the API origin, set `VITE_API_URL` in `client/.env` using [client/.env.example](client/.env.example). If you change the browser origin, update `CLIENT_URL` for CORS and invite links.

Keep private environment files out of Git. Database credentials belong on the server.

### 3. Seed and run

From the repository root, start the API in the first terminal.

```sh
npm --prefix server run seed
npm --prefix server run dev
```

Start the frontend in a second terminal from the same directory.

```sh
npm --prefix client run dev
```

Open [Haven locally](http://localhost:5173). The [API health check](http://localhost:5000/health) should return `{"status":"ok"}`.

A fresh seed creates one manager, eight linked owners, eight flats, five current-month payments, six complaints, two notices and three expenses. Running the seed again in the same month preserves existing payments and complaint statuses. If a flat already has a different resident, the script keeps their details and skips that flat's demo payments and complaints.

## Demo walkthrough

Use two browser profiles or a private window to keep the manager and owner sessions separate. These steps assume a fresh seed and the current billing month.

| Local sign-in | How to log in |
| --- | --- |
| Residence Manager | Use `manager@haven.local` and password `HavenDemo!2026`. |
| Flat Owner · A-103 | Choose **OTP Login**, enter `9876500103`, select **Request OTP** and enter the six digits displayed in the demo banner. |
| Flat Owner · invite | In the manager's **Flats directory**, select **Copy Invite Link** for a flat. Open the link in a private window and set a password of at least eight characters. Use **Flat Owner → Password** for later visits. |

1. **Find an unpaid flat.** As manager, select **Pending** on the dashboard. A-103, B-202 and B-204 should appear.
2. **Record a payment.** As A-103, choose **Pay Maintenance**, leave UPI selected and click **Record ₹2,500**. Open **Download Receipt → Print / Save PDF**.
3. **Reconcile the ledger.** Refresh the manager dashboard. Six flats have paid, collections have risen to ₹20,500 and ₹7,000 remains outstanding. The progress bar shows 75%.
4. **Follow a repair.** As A-103, submit a Plumbing complaint about a leaking tap. As manager, open **Complaints** and change the request to **In Progress**. Return to the owner's window to see the update. The portal refreshes on focus and every 30 seconds while visible.

## Technologies and architecture

Haven uses the **MERN stack** with TypeScript on both sides of the API.

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Browser | React, Vite, TypeScript, CSS | Role-specific views, forms, responsive layout and printable receipts |
| HTTP API | Node.js, Express.js, TypeScript | Request validation, permissions and monthly summaries |
| Persistence | MongoDB, Mongoose | Schemas, relationships, unique indexes and queries |
| Authentication | bcryptjs, JSON Web Tokens, Express rate limiting | Password verification, eight-hour sessions and login throttling |
| Deployment | Vercel, MongoDB Atlas | Static React build, Express function and hosted database |

The [React client](client/src/App.tsx) calls the [typed Fetch client](client/src/api.ts). [Express](server/src/app.ts) checks the session and role before dispatching protected requests. The [routes](server/src/routes) and [controllers](server/src/controllers) use [Mongoose models](server/src/models) to read and write MongoDB.

### How access and payment records work


The server reloads the signed-in account on each protected request. Owner routes use the account's `flatId` for payments, receipts and complaints. The server reads the payment amount from that flat's fee. Owners can change their contact details, but only a manager can change the fee or flat number.

The [payment model](server/src/models/Payment.ts) enforces a unique combination of flat ID, month and year. A second payment for the same period returns `409`, even if two requests arrive together. The [flat controller](server/src/controllers/flatController.ts) blocks deletion when payment records exist so the ledger retains its references.

## Code0 development experience

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in three stages. Starting with the data model made it possible to check the API against stored records, then compare the dashboard with the API. The links below point to the corresponding implementation commits.

| Development activity | How Code0 helped | Independent verification | Outcome |
| --- | --- | --- | --- |
| [1. MongoDB models and server startup](https://github.com/pateatharva261/apartment-maintenance-tracker/commit/4125455f9b50baaeb6baf4865bff168796aa93d4) | Helped scaffold the database connection, Flat, Payment and Complaint schemas, and shared error handling. | Started the API against a separate MongoDB instance. Submitted a zero monthly fee, a duplicate flat number and a second payment for the same billing period. | The invalid fee returned `400`. Both duplicates returned `409` and the total stayed unchanged. |
| [2. Express routes and controllers](https://github.com/pateatharva261/apartment-maintenance-tracker/commit/c455f01b3c915d45d457c0185ff58657a585cb92) | Helped implement flat management, payment summaries and complaint routes, including CORS for the local frontend. | Compared the monthly summary with the seeded fees, recorded A-103's payment and requested the summary again. Also requested month 13. | The paid count rose from five to six, the outstanding balance fell by ₹2,500 and the invalid month returned `400`. |
| [3. React views and API integration](https://github.com/pateatharva261/apartment-maintenance-tracker/commit/536c2fca4544d36ffc6945f6128643ac482cf79b) | Helped build the React and Vite client, connect it to the API and create the dashboard, directory and complaint log. | In Chrome, switched between Paid and Pending, searched for Amit in the directory and filtered the complaint log to Open. | The ledger showed five paid and three pending flats. The search returned A-103 and the complaint filter returned two open requests. |

**Further development.** Codex assisted with the later role-based login, owner portal, deletion guard, page refactor, deployment and verification. The checks above were run separately against the working application with seeded data.

## Testing and debugging

The [demo walkthrough](#demo-walkthrough) reproduces the main browser checks. The following results came from local browser and HTTP checks against an isolated database.

| Check | Observed result |
| --- | --- |
| Run the seed twice in the same month | The second run added zero flats, payments or complaints. |
| Delete a flat with a payment | The API returned `400` and the flat remained in the ledger. |
| Request the flats directory while signed out, then as an owner | The API returned `401` and `403`, respectively. |
| Request another flat's receipt | The API returned `404` without exposing the payment. |
| Change a complaint's status as manager | The owner saw the updated status on returning to the portal. |

One bug surfaced during invite testing. After an owner accepted an invite and signed out, the login page reopened the used invitation. Clearing the saved invite code after sign-in fixed the problem. A repeat test confirmed that the owner could sign out and sign back in with the new password.

### Type checks and production builds

```sh
npm --prefix server run typecheck
npm --prefix server run build
npm --prefix client run build
```

Use `npm --prefix server start` to run the compiled API. The client build produces `client/dist`. The commands above check compilation and bundling. The browser and API checks are separate.

## Known limitations

- **Payments are simulated.** Haven records a payment method and amount. It does not transfer money or verify transactions with a gateway. Each flat can have one payment per month, so instalments are unsupported.
- **Historical dues use current fees.** The summary adds the fees on the current flat records. Changing a fee can affect expected dues for earlier months.
- **Messages are simulated.** Managers share invite links manually. There is no SMS or WhatsApp provider. Production disables demo OTPs and the seeded manager account.
- **One building per database.** The application has no separate society or building identifier for isolating multiple communities.
