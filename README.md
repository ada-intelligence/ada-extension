# Ada Browser Extension

**PUBLIC REPOSITORY** - Chrome/Edge/Firefox extension for Ada-powered web automation.

## Features

- 🔍 **Automatic pattern recognition** - Learns from your browsing behavior
- 🤖 **Intelligent automation** - Automates repetitive tasks
- 🧠 **DOM archaeology** - Deep page structure analysis
- 📊 **Pattern sharing** - Share learned patterns with Ada Network

## Installation

### Chrome/Edge

1. Download or clone this repository
2. Open `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `ada-extension` folder

### Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Select `manifest.json` from `ada-extension` folder

## Usage

1. Click the Ada icon in your browser toolbar
2. Navigate to any website
3. Perform actions you want to automate
4. Click "Analyze Current Page"
5. Ada learns the patterns
6. Click "Start Automation" to replay

## Development

```bash
npm install
npm run build
npm run watch  # For development
```

## Architecture

- **background.js** - Service worker handling core logic
- **content.js** - Injected into pages for DOM analysis
- **popup.html/js** - Extension UI

## Connecting to Ada Core

Set your Ada API endpoint in extension settings:

```javascript
chrome.storage.local.set({
  adaApiUrl: 'http://localhost:8080'
});
```

## Privacy

All pattern data is stored locally. Sharing with Ada Network is opt-in.

## License

MIT License
