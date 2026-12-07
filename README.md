# Writers' HQ dashboard

A React dashboard for Writers' HQ membership, retreat, and customer figures. The numbers are computed in the browser from the CSV files in `frontend/data`.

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

Import this repository and leave the Vercel root directory as the repository root. `vercel.json` installs and builds inside `frontend`, then publishes `frontend/dist`.

Setting the root directory to `frontend` also works. In that case `frontend/vercel.json` is used:

- Install: `npm ci`
- Build: `npm run build`
- Output: `dist`

## Project Structure

```
frontend/
├── data/          # Source CSV files, bundled at build time
├── src/           # Dashboard
└── vercel.json    # Used when the Vercel root directory is frontend
vercel.json        # Used when the Vercel root directory is the repository root
```
