# Grosvenor Gardens Healthcare

Revenue and patient dashboard for Grosvenor Gardens Healthcare. Every figure is calculated from the appointment export and the price list when the page loads.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS
- **Charts**: Recharts
- **Icons**: Lucide React

## Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn

### Installation

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Building for Production

```bash
cd frontend
npm run build
```

The production files are written to `frontend/dist`.

## Replacing the data

The dashboard reads two files from `frontend/public/data/`. Replace those files and reload. No code changes are required.

- `appointments.csv` — one row per visit. Expected columns: Appointment Date, Patient ID, Appointment Type, Clinician, Clinic Site, Payer Type, Appointment Status, Transaction Amount (£), Amount Basis. A blank transaction amount is treated as £0. Dates can be `YYYY-MM-DD`, `DD/MM/YYYY`, or an Excel serial number. Column headings only need to contain those words, so a slightly different export still maps.
- `gg_website_fees.csv` — the fee page. Columns: section, treatment, price_gbp, notes.

To rebuild the visit file from a clinic workbook:

```bash
python3 frontend/scripts/export-appointments.py "path/to/appointments.xlsx"
```

Check the calculations with:

```bash
cd frontend
npm test
```

## Deploy on Vercel

Import this repository and leave the Vercel root directory as the repository root. `vercel.json` installs and builds inside `frontend`, then publishes `frontend/dist`. The appointment and fee files in `frontend/public/data` are included in the build.

- Install: `cd frontend && npm ci`
- Build: `cd frontend && npm run build`
- Output: `frontend/dist`

Setting the root directory to `frontend` also works. In that case `frontend/vercel.json` is used:

- Install: `npm ci`
- Build: `npm run build`
- Output: `dist`

## Project structure

```
frontend/
├── public/data/            # appointments.csv and gg_website_fees.csv
├── src/lib/gg/             # parsing and the analytics calculations
├── src/components/gg/      # the four tabs
├── src/components/Dashboard.tsx
└── tests/analytics.test.ts
```
