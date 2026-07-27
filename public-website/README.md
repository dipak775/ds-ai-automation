# DS Computer Institute Public Website

Separate public website frontend for DS Computer Institute.

## Tech Stack

- React
- Vite
- Tailwind CSS

## API

The website uses only the public API contract from:

```text
../docs/public-website-api-contract.md
```

Development API base URL:

```text
http://localhost:5000/api/v1/public
```

The public website must not call CRM-only AI routes, must not use admin JWT, must not access MongoDB directly, and must not contain backend secrets.

## Setup

```bash
npm install
```

Create `.env` from `.env.example` if you need to override the public API base URL:

```bash
cp .env.example .env
```

## Run Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:5174
```

## Build

```bash
npm run build
```

## Pages

- Home: `/`
- Course listing: `/courses`
- Course details: `/courses/:slug`
- About: `/about`
- Contact: `/contact`
- Quick enquiry: `/enquiry`
- Free demo booking: `/free-demo`
- Online admission: `/admission`