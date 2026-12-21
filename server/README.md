# Apartment Maintenance Tracker API

Node.js, TypeScript, Express, and MongoDB backend scaffold.

## Requirements

- Node.js and npm
- A reachable MongoDB instance

## Install

From this directory, install the dependencies:

```sh
npm install
```

## Configure

Set `MONGO_URI` to the connection string for your MongoDB instance. `PORT` is optional and defaults to `5000`.

For PowerShell:

```powershell
$env:MONGO_URI = "mongodb://127.0.0.1:27017/apartment-maintenance-tracker"
$env:PORT = "5000"
```

For macOS or Linux shells:

```sh
export MONGO_URI="mongodb://127.0.0.1:27017/apartment-maintenance-tracker"
export PORT=5000
```

The `.env.example` file shows the expected values; copy them into your shell environment or your local environment manager. Keep real credentials out of source control.

## Develop

With `MONGO_URI` set, start the TypeScript development server:

```sh
npm run dev
```

The process connects to MongoDB before opening the HTTP listener. `GET /health` returns `{ "status": "ok" }` when the server is available.

## Typecheck and build

```sh
npm run typecheck
npm run build
```

The build output is written to `dist/`.

## Run the build

Set `MONGO_URI` (and optionally `PORT`) in the environment, then run:

```sh
npm start
```
