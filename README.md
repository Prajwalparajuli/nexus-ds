<div align="center">

# Nexus DS

### The Open-Source Data Science Workbench

*Explore, clean, transform, and export datasets — entirely in your browser.*

[![License: MIT](https://img.shields.io/badge/License-MIT-olive.svg)](LICENSE)
[![Built with React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-7-purple.svg)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)

</div>

---

## What is Nexus DS?

Nexus DS is a **browser-based data science workbench** that lets you load, explore, clean, and transform datasets without writing a single line of code. It runs entirely in your browser — no backend servers, no cloud uploads, **your data stays on your machine**.

Think of it as a modern, visual alternative to Jupyter notebooks for data exploration and preprocessing.

---

## Features

### 📥 Data Ingestion
- **CSV / Excel** — Upload `.csv`, `.xlsx`, `.parquet` files
- **Sample Dataset** — Start exploring instantly with built-in demo data
- Automatic column type detection (numeric, categorical, datetime, text)
- Smart domain classification and semantic detection

### 📊 Exploratory Data Analysis (EDA)
- Interactive charts and visualizations powered by Recharts
- Missing value heatmaps
- Target variable analysis
- Distribution plots and correlation matrices
- Time-series analysis
- Drift detection for data quality monitoring

### 🔧 Data Workbench
- Full data table with sorting, filtering, and column operations
- Column transformations (rename, retype, derive)
- String operations and binning
- Join wizard for combining datasets
- Window functions
- Scaling and normalization

### ⚗️ Feature Forge
- Feature engineering with intelligent suggestions
- Feature selection scoring
- Multicollinearity detection
- Train/test split planner
- ML model advisor — recommends algorithms based on your data

### 🛡️ Data Intelligence
- Automated data quality scoring
- Privacy & PII scanning
- Geographic data detection
- Domain-specific insights

### 📤 Export
- Export cleaned data as CSV
- Data dictionary generation
- Automated report generation
- Export validation

### 🎨 Themes
- **Light Mode** — Warm cream aesthetic inspired by Granola.ai
- **Dark Mode** — Sage-accented dark theme for comfortable night work
- **System** — Follows your OS preference

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or later

### Option 1: Double-click to launch (easiest)

**Windows:**
```
1. Download or clone this repo
2. Double-click  start.bat
3. The app opens in your browser automatically
```

**Mac / Linux:**
```bash
chmod +x start.sh
./start.sh
```

### Option 2: Command line

```bash
# Clone the repo
git clone https://github.com/Prajwalparajuli/nexus-ds.git
cd nexus-ds

# Install dependencies
npm install

# Start the app
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Create a Desktop Shortcut (Windows)

Want quick access from your desktop? Run the included shortcut creator:

```
Double-click  create-shortcut.bat
```

This creates a **"Nexus DS"** shortcut on your desktop with the app icon. Click it anytime to launch the workbench.

**Manual method:** Right-click your Desktop → New → Shortcut → browse to `start.bat` → finish. Then right-click the shortcut → Properties → Change Icon → browse to `assets/icon.ico`.

---

## Project Structure

```
nexus-ds/
├── src/
│   ├── components/
│   │   ├── eda/            # Charts, heatmaps, analysis views
│   │   ├── export/         # Export drawer, data dictionary
│   │   ├── features/       # Feature Forge, split planner
│   │   ├── ingestion/      # Data source selector, file upload
│   │   ├── intelligence/   # Domain intelligence, privacy scanner
│   │   ├── onboarding/     # Tutorial overlay
│   │   ├── workbench/      # Data table, column ops, join wizard
│   │   ├── icons/          # Custom SVG icon set
│   │   ├── status/         # Status bar
│   │   └── ui/             # Reusable UI components (shadcn/ui)
│   ├── services/           # Business logic & data processing
│   ├── hooks/              # Custom React hooks
│   ├── store/              # State management
│   ├── types/              # TypeScript type definitions
│   ├── App.tsx             # Root application component
│   └── index.css           # Design tokens & theme definitions
├── assets/
│   ├── icon.svg            # App icon (SVG source)
│   └── icon.ico            # App icon (Windows shortcut)
├── start.bat               # Windows launcher
├── start.sh                # Mac/Linux launcher
├── create-shortcut.bat     # Desktop shortcut creator (Windows)
└── package.json
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React 19 + TypeScript 5.9 |
| **Build** | Vite 7 |
| **Styling** | Tailwind CSS 3.4 + CSS Variables |
| **UI Components** | shadcn/ui (Radix primitives) |
| **Data Table** | TanStack Table v8 |
| **Charts** | Recharts |
| **Animations** | Framer Motion |
| **Code Editor** | Monaco Editor |

---

## Development

```bash
# Start dev server with hot reload
npm run dev

# Type-check and build for production
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

---

## Privacy

Nexus DS runs **100% client-side**. Your data never leaves your browser — no servers, no telemetry, no cloud uploads. All processing happens locally using JavaScript.

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Built with ❤️ for the data science community**

</div>
