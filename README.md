# Translator App

A desktop English-Arabic translator built with Electron. The app provides a simple Windows-style interface for translating text, keeping translation history, and opening a compact floating translator window when you need quick access.

## Features

- English to Arabic and Arabic to English translation
- Automatic language detection
- Offline dictionary-based translation
- Online fallback for low-confidence translations
- Translation history
- Floating always-on-top translator window
- Global keyboard shortcuts
- Modern dark interface

## Tech Stack

- Electron
- JavaScript
- HTML/CSS
- sql.js

## Getting Started

### Prerequisites

Install [Node.js](https://nodejs.org/) version 18 or later.

### Install Dependencies

```powershell
npm install
```

### Run The App

```powershell
npm start
```

### Build For Windows

```powershell
npm run build
```

The build output will be created in the `dist/` folder.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+T` | Open or focus the main window |
| `Ctrl+Alt+F` | Open the floating translator |
| `Ctrl+Alt+H` | Toggle the history panel |
| `Ctrl+Enter` | Translate immediately |
| `Ctrl+S` | Swap translation direction |
| `Escape` | Clear input or close the floating window |

## Project Structure

```text
PC translation app/
+-- package.json
+-- package-lock.json
+-- README.md
+-- src/
    +-- main.js
    +-- preload.js
    +-- renderer/
    |   +-- index.html
    |   +-- styles.css
    |   +-- renderer.js
    |   +-- floating.html
    |   +-- floating.css
    |   +-- floating-renderer.js
    +-- services/
        +-- database.js
        +-- dictionary-data.js
        +-- history.js
        +-- translation.js
```

## Notes For GitHub

The `node_modules/` folder is intentionally ignored. After cloning the repository, run `npm install` to restore dependencies.

Build outputs such as `dist/`, `release/`, and generated installer files are also ignored so the repository stays small and clean.

## License

All rights reserved.

This project is not licensed for copying, redistribution, or modification without explicit permission from the author.
