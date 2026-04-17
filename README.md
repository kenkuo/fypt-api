# fypt-api

Cloudflare Workers API for FYPT (Fight Your Property Taxes). Uses Cloudflare D1 (SQLite) for data storage.

## Setup

```bash
npm install
```

### Create the D1 database

```bash
npm run db:create
```

Copy the `database_id` from the output and paste it into `wrangler.toml`.

### Apply the schema

```bash
npm run db:schema
```

### Import data

See the [fypt-import](https://github.com/JeremyJohnston81/fypt-import) README for generating and importing HCAD data.

## Development

```bash
npm run dev
```

This starts a local dev server with a local D1 database.

## Deployment

```bash
npm run deploy
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /version` | API version |
| `GET /search/:address` | Search for property by address |
| `GET /property/:account` | Get property details |
| `GET /comps/:account` | Get comparable properties |
| `GET /lastUpdated` | Last HCAD data update date |