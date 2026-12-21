# Haven — Residence Manager

Haven helps an apartment administrator manage residents, record monthly maintenance dues in Indian rupees (₹), and track complaints from submission to resolution.

- **Dashboard** shows expected dues, collections, outstanding balances and a searchable ledger for the selected month and year. Progress measures the share of flats that have paid.
- **Flats directory** lets you add, edit, search and remove flats. A flat with a payment in any month cannot be deleted.
- **Complaints** groups issues by category, priority and status. Filter requests and move them between Open, In Progress and Resolved.

Haven records payments made by UPI, cash, bank transfer or card. It does not process money. The API has no authentication and allows requests from any origin. Keep access restricted to trusted users until you add authentication, authorization and an origin allowlist.

## Architecture

The React and TypeScript client uses Vite, React hooks and plain CSS. Its typed Fetch client sends JSON to an Express API running on Node.js. Routes dispatch to controllers, which use Mongoose models to read and write MongoDB. The server connects to MongoDB before listening for requests.

```text
client/
  .env.example          Optional API URL template
  src/
    main.tsx            React entry point
    App.tsx             Navigation, data loading and notifications
    pages/              DashboardPage, FlatsPage and ComplaintsPage
    components/         Modal, PageHeading and StatCard
    api.ts              API types and requests
    money.ts            INR formatting
    styles.css          Responsive styles
server/
  .env.example          MongoDB and port template
  src/
    index.ts            Environment loading and startup
    app.ts              Express middleware and routes
    config/             Database connection
    models/             Flat, Payment and Complaint schemas
    routes/             HTTP endpoints
    controllers/        Request handling and monthly summaries
    middleware/         Centralized error handling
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

3. Optionally seed a demo database. This writes to the database selected by `MONGO_URI`.

   ```sh
   npm --prefix server run seed
   ```

   On an empty database this adds eight flats, five payments for the current month and six complaints. Three flats remain pending. Running `npm run seed` from `server/` has the same effect. Repeating the command preserves existing records and complaint statuses. A later month gets its own payments. If an existing flat number belongs to a different resident, the script skips that flat and its related demo records.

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

## HTTP API

Requests with bodies use JSON. The default server origin is `http://localhost:5000`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Check that the API is listening |
| GET | `/api/flats` | List flats by flat number |
| GET | `/api/flats/:id` | Read one flat |
| POST | `/api/flats` | Create a flat with `flatNumber`, `residentName`, `phone` and `monthlyFee` |
| PUT | `/api/flats/:id` | Update flat details |
| DELETE | `/api/flats/:id` | Remove a flat with no payments |
| GET | `/api/payments/summary?month=12&year=2026` | Get monthly totals, payments and unpaid flats. Both parameters are required. Month ranges from 1 to 12 |
| POST | `/api/payments` | Record `flatId`, `month`, `year`, `amount` and `mode`. The server sets `paidAt` |
| GET | `/api/complaints` | List complaints, optionally filtered by `flatNumber`, `category`, `priority` or `status` |
| GET | `/api/complaints/:id` | Read one complaint |
| POST | `/api/complaints` | Submit `flatNumber`, `category`, `description` and `priority`. Status defaults to Open |
| PATCH | `/api/complaints/:id` | Update a complaint, including its status or priority |
| DELETE | `/api/complaints/:id` | Remove a complaint |

Successful creation returns `201` and deletion returns `204`. Invalid input and attempts to delete a paid flat return `400`. Missing records return `404`. Duplicate flat numbers or a second payment for the same flat, month and year return `409`.

## AI development log

- **CodeZero** assisted with planning the server scaffold, REST routes and initial React views.
- **Codex** reviewed the project, cleaned up Git tracking and the environment template, added payment-aware deletion and demo seeding, split the UI into pages and components, and verified builds and browser workflows.
