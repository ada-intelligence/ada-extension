// Ada Extension Background Service Worker
// Orchestrates privacy features and pattern learning

// Import modules (in service worker context, using importScripts)
importScripts(
  'privacy/cookie-burner.js',
  'privacy/tracker-blocker.js',
  'privacy/fingerprint-defender.js',
  'patterns/store.js',
  'patterns/sync.js'
);

// Global state
let cookieBurner;
let trackerBlocker;
let fingerprintDefender;
let patternStore;
let patternSync;

let privacyMode = 'balanced'; // 'earn', 'balanced', 'ghost'

// Initialize on install/startup
chrome.runtime.onInstalled.addListener(async () => {
  console.log('[Ada Extension] Installing...');

  // Initialize default settings
  await chrome.storage.local.set({
    enabled: true,
    privacyMode: 'balanced',
    patterns: [],
    cookieBurnerActive: true,
    trackerBlockerActive: true,
    fingerprintDefenderActive: true,
    burnInterval: 60, // minutes
    spoofLevel: 'moderate'
  });

  await initialize();
});

// Initialize on startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('[Ada Extension] Starting up...');
  await initialize();
});

async function initialize() {
  try {
    // Load settings
    const settings = await chrome.storage.local.get(['privacyMode']);
    privacyMode = settings.privacyMode || 'balanced';

    // Initialize privacy modules
    cookieBurner = new CookieBurner();
    await cookieBurner.initialize();

    trackerBlocker = new TrackerBlocker();
    await trackerBlocker.initialize();

    fingerprintDefender = new FingerprintDefender();
    await fingerprintDefender.initialize();

    // Initialize pattern modules
    patternStore = new PatternStore();
    await patternStore.initialize();

    patternSync = new PatternSync();
    await patternSync.initialize();

    console.log('[Ada Extension] Initialized successfully');
  } catch (error) {
    console.error('[Ada Extension] Initialization error:', error);
  }
}

// Message handling from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender).then(sendResponse);
  return true; // Keep channel open for async response
});

async function handleMessage(request, sender) {
  try {
    switch (request.action) {
      // Pattern learning
      case 'pattern_learned':
        return await handlePatternLearned(request.pattern);

      case 'get_patterns':
        return await handleGetPatterns(request.filters);

      case 'save_pattern':
        return await patternStore.save(request.pattern);

      case 'delete_pattern':
        return await patternStore.delete(request.patternId);

      // Privacy controls
      case 'set_privacy_mode':
        return await handleSetPrivacyMode(request.mode);

      case 'get_privacy_status':
        return await handleGetPrivacyStatus();

      case 'manual_cookie_burn':
        return await cookieBurner.manualBurn();

      case 'add_cookie_whitelist':
        return await cookieBurner.addToWhitelist(request.domain);

      case 'remove_cookie_whitelist':
        return await cookieBurner.removeFromWhitelist(request.domain);

      case 'add_tracker':
        return await trackerBlocker.addCustomTracker(request.domain);

      case 'remove_tracker':
        return await trackerBlocker.removeCustomTracker(request.domain);

      case 'set_spoof_level':
        return await fingerprintDefender.setSpoofLevel(request.level);

      // Stats and info
      case 'get_stats':
        return await handleGetStats();

      case 'export_patterns':
        return await patternStore.export();

      case 'import_patterns':
        return await patternStore.import(request.data);

      default:
        console.warn('[Ada Extension] Unknown action:', request.action);
        return { success: false, error: 'Unknown action' };
    }
  } catch (error) {
    console.error('[Ada Extension] Error handling message:', error);
    return { success: false, error: error.message };
  }
}

async function handlePatternLearned(pattern) {
  const saved = await patternStore.save(pattern);

  if (saved && patternSync.isEnabled) {
    await patternSync.broadcastPattern(pattern);
  }

  return { success: saved };
}

async function handleGetPatterns(filters) {
  const patterns = await patternStore.query(filters || {});
  return { success: true, patterns };
}

async function handleSetPrivacyMode(mode) {
  // Privacy modes:
  // 'earn' - Minimal privacy, allow tracking for personalization
  // 'balanced' - Moderate privacy protection (default)
  // 'ghost' - Maximum privacy, block everything

  if (!['earn', 'balanced', 'ghost'].includes(mode)) {
    return { success: false, error: 'Invalid privacy mode' };
  }

  privacyMode = mode;
  await chrome.storage.local.set({ privacyMode: mode });

  // Adjust privacy features based on mode
  switch (mode) {
    case 'earn':
      await cookieBurner.setActive(false);
      await trackerBlocker.setActive(false);
      await fingerprintDefender.setSpoofLevel('light');
      break;

    case 'balanced':
      await cookieBurner.setActive(true);
      await cookieBurner.setInterval(60); // 1 hour
      await trackerBlocker.setActive(true);
      await fingerprintDefender.setSpoofLevel('moderate');
      break;

    case 'ghost':
      await cookieBurner.setActive(true);
      await cookieBurner.setInterval(15); // 15 minutes
      await trackerBlocker.setActive(true);
      await fingerprintDefender.setSpoofLevel('aggressive');
      break;
  }

  console.log(`[Ada Extension] Privacy mode set to: ${mode}`);

  return { success: true, mode };
}

async function handleGetPrivacyStatus() {
  return {
    success: true,
    mode: privacyMode,
    cookieBurner: {
      active: cookieBurner.isActive,
      interval: cookieBurner.burnInterval,
      stats: await chrome.storage.local.get(['cookieStats']).then(d => d.cookieStats)
    },
    trackerBlocker: trackerBlocker.getStats(),
    fingerprintDefender: fingerprintDefender.getStatus(),
    patternSync: patternSync.getStatus()
  };
}

async function handleGetStats() {
  const patternStats = patternStore.getStats();
  const trackerStats = trackerBlocker.getStats();
  const cookieStats = await chrome.storage.local.get(['cookieStats']).then(d => d.cookieStats || {});

  return {
    success: true,
    stats: {
      patterns: patternStats,
      privacy: {
        mode: privacyMode,
        cookiesBurned: cookieStats.totalBurned || 0,
        trackersBlocked: trackerStats.totalBlocked || 0,
        fingerprintProtection: fingerprintDefender.isActive
      }
    }
  };
}

// Web navigation listener for pattern context
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId === 0) {
    // Main frame loaded, notify content script
    chrome.tabs.sendMessage(details.tabId, {
      action: 'page_loaded',
      url: details.url
    }).catch(() => {
      // Tab might not have content script yet
    });
  }
});

console.log('[Ada Extension] Background script loaded');
