# Data Analysis Dashboard

A blank analytics dashboard shell, built with React, TypeScript, and Tailwind CSS. The layout is ready for a new client analysis.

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

## Deploy on Vercel

Import [this repository](https://github.com/Jenith-21/Creeds_da). Leave the Vercel root directory as the repository root. The sales files sit next to `frontend`, and the app bundles them at build time.

`vercel.json` already sets the install, the build, and the output folder:

- Install: `npm ci --prefix frontend`
- Build: `npm run build --prefix frontend`
- Output: `frontend/dist`

Do not set the Vercel root directory to `frontend`. That folder cannot see the sales files.

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── Dashboard.tsx   # Header, navigation, and content shell
│   │   ├── KpiCard.tsx     # KPI card
│   │   └── ui/Card.tsx     # Card
│   ├── assets/             # Header image and logo
│   ├── index.css           # Design system
│   └── lib/utils.ts
└── public/
```
