# Loan Management System

A public/internal-use web app for managing borrowers, loans, dashboard totals, and CSV reports with Supabase as the database backend. There is no sign up, login, or authentication flow.

## Files

- `index.html` - App shell and screens.
- `styles.css` - Responsive dashboard, forms, tables, and sidebar.
- `config.js` - Browser-readable Supabase credentials for this local app.
- `config.example.js` - Safe browser config template.
- `app.js` - Supabase client setup, CRUD operations, calculations, filters, and CSV export.
- `supabase-schema.sql` - Tables, relationships, generated totals, timestamps, indexes, and RLS notes.
- `seed.sql` - Sample borrowers and loans.
- `.env.example` - Supabase credential names.
- `favicon.svg` - App favicon.

## Supabase Setup

1. Create a Supabase project.
2. Open the Supabase SQL editor.
3. Run `supabase-schema.sql`.
4. Run `seed.sql` if you want sample data.
5. Copy your project URL and anon key from Project Settings > API.

This app is intentionally public/internal-use. The SQL script disables RLS for development. If you prefer RLS enabled, uncomment the public anon policies in `supabase-schema.sql`.

## Configure the App

Because this is a static browser app, `.env` files are not read automatically. The browser reads `config.js`, which should define `window.__SUPABASE_CONFIG__`.

### Edit `config.js`

Set these values:

```js
window.__SUPABASE_CONFIG__ = {
  SUPABASE_URL: "https://your-project-ref.supabase.co",
  SUPABASE_ANON_KEY: "your-public-anon-key"
};
```

Use `config.example.js` as a safe template for new environments.

## Run Locally

Open `index.html` in a browser, or serve the folder with any static server:

```bash
npx serve .
```

## Features

- Dashboard cards for total loans, active loans, paid loans, overdue loans, principal, interest fees, service fees, and outstanding balance.
- Borrower KYC CRUD with contact, address, ID, occupation, emergency contact, and ID image URL fields.
- Loan CRUD with borrower linking, status, notes, amount paid, due date validation, and calculated payable/outstanding values.
- Reports with date range, borrower, and payment status filters.
- CSV export for the filtered report.

## Notes

- `total_payable` and `outstanding_balance` are generated columns in Supabase, so database values stay consistent.
- The frontend also computes the same values immediately for form previews.
- Deleting a borrower cascades to that borrower's loans and payments.
