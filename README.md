# 💰 Loan Management System

A web-based **Loan Management System** for managing borrowers, loans, dashboard analytics, and reports using **Supabase** as the backend database. Designed for **public or internal use**, the application does not include user authentication or account management.

---

## 📖 Overview

This project provides a simple and efficient way to manage borrower information and loan records through an intuitive dashboard. It supports CRUD operations, real-time calculations, report generation, and CSV export while leveraging Supabase for data storage.

---

## ✨ Features

* 📊 Dashboard with loan statistics and financial summaries
* 👥 Borrower management (CRUD)
* 💳 Loan management (CRUD)
* 📅 Due date validation and loan status tracking
* 🧮 Automatic loan and outstanding balance calculations
* 🔍 Report filtering by borrower, payment status, and date range
* 📄 CSV export for filtered reports
* ☁️ Supabase database integration

---

## 🛠️ Technologies Used

* 🌐 HTML5
* 🎨 CSS3
* ⚡ JavaScript
* 🟢 Supabase

---

## 📂 Project Structure

```text
loan-management-system/
│
├── index.html
├── styles.css
├── app.js
├── config.js
├── config.example.js
├── supabase-schema.sql
├── seed.sql
├── .env.example
├── favicon.svg
└── README.md
```

---

## 🚀 Supabase Setup

1. Create a Supabase project.
2. Open the **SQL Editor**.
3. Run `supabase-schema.sql`.
4. (Optional) Run `seed.sql` to insert sample data.
5. Copy your **Project URL** and **Anon Key** from **Project Settings → API**.

> **Note:** This project is intended for public or internal use. The provided SQL schema disables Row Level Security (RLS) for development. If preferred, you can enable RLS and configure the appropriate policies.

---

## ⚙️ Configuration

Since this is a static web application, environment variables are loaded through `config.js`.

Update the following values:

```javascript
window.__SUPABASE_CONFIG__ = {
  SUPABASE_URL: "https://your-project-ref.supabase.co",
  SUPABASE_ANON_KEY: "your-public-anon-key"
};
```

You can use `config.example.js` as a template.

---

## ▶️ Running the Project

Open `index.html` directly in your browser, or serve the project using a static server:

```bash
npx serve .
```

---

## 📝 Notes

* 🧮 `total_payable` and `outstanding_balance` are generated columns in Supabase to ensure data consistency.
* ⚡ The frontend performs the same calculations for instant previews before saving.
* 🗑️ Deleting a borrower automatically removes all associated loan records through cascading relationships.

---

## 📄 License

This project is intended for educational and internal-use purposes.
