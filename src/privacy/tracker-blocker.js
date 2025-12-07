// Tracker Blocker - Block known tracking domains and scripts
// Part of Ada's privacy-first architecture

class TrackerBlocker {
  constructor() {
    this.isActive = false;
    this.blockedDomains = new Set();
    this.stats = {
      totalBlocked: 0,
      blockedByDomain: {}
    };

    // Common tracker domains (starter list)
    this.knownTrackers = [
      'google-analytics.com',
      'googletagmanager.com',
      'doubleclick.net',
      'facebook.com/tr/',
      'connect.facebook.net',
      'analytics.twitter.com',
      'bat.bing.com',
      'scorecardresearch.com',
      'amazon-adsystem.com',
      'googlesyndication.com',
      'quantserve.com',
      'nr-data.net',
      'hotjar.com',
      'mouseflow.com',
      'crazyegg.com',
      'mixpanel.com',
      'segment.com',
      'amplitude.com',
      'fullstory.com'
    ];
  }

  async initialize() {
    // Load settings
    const settings = await chrome.storage.local.get([
      'trackerBlockerActive',
      'customBlocklist',
      'trackerStats'
    ]);

    this.isActive = settings.trackerBlockerActive !== false; // Active by default
    this.stats = settings.trackerStats || this.stats;

    // Merge custom blocklist
    if (settings.customBlocklist) {
      settings.customBlocklist.forEach(domain => this.knownTrackers.push(domain));
    }

    // Set up declarativeNetRequest rules if active
    if (this.isActive) {
      await this.setupBlockingRules();
    }

    // Listen for web requests to track blocks
    chrome.webRequest.onBeforeRequest.addListener(
      (details) => this.onRequestBlocked(details),
      { urls: ["<all_urls>"] },
      ["blocking"]
    );
  }

  async setupBlockingRules() {
    // Create rules for declarativeNetRequest
    const rules = this.knownTrackers.map((domain, index) => ({
      id: index + 1,
      priority: 1,
      action: {
        type: "block"
      },
      condition: {
        urlFilter: `*://*${domain}/*`,
        resourceTypes: [
          "script",
          "xmlhttprequest",
          "sub_frame",
          "image",
          "stylesheet"
        ]
      }
    }));

    try {
      // Remove old rules
      const oldRuleIds = (await chrome.declarativeNetRequest.getDynamicRules())
        .map(rule => rule.id);

      if (oldRuleIds.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: oldRuleIds
        });
      }

      // Add new rules (max 1000 per batch)
      await chrome.declarativeNetRequest.updateDynamicRules({
        addRules: rules.slice(0, 1000)
      });

      console.log(`[Tracker Blocker] Loaded ${rules.length} blocking rules`);
    } catch (error) {
      console.error('[Tracker Blocker] Error setting up rules:', error);
    }
  }

  onRequestBlocked(details) {
    if (!this.isActive) return;

    const url = new URL(details.url);
    const hostname = url.hostname;

    // Check if this matches a tracker
    for (const tracker of this.knownTrackers) {
      if (hostname.includes(tracker)) {
        this.recordBlock(hostname);
        return { cancel: true };
      }
    }

    return { cancel: false };
  }

  async recordBlock(domain) {
    this.stats.totalBlocked++;
    this.stats.blockedByDomain[domain] = (this.stats.blockedByDomain[domain] || 0) + 1;

    // Save stats periodically (every 10 blocks)
    if (this.stats.totalBlocked % 10 === 0) {
      await chrome.storage.local.set({ trackerStats: this.stats });
    }
  }

  async addCustomTracker(domain) {
    if (!this.knownTrackers.includes(domain)) {
      this.knownTrackers.push(domain);

      // Save to storage
      const settings = await chrome.storage.local.get(['customBlocklist']);
      const customList = settings.customBlocklist || [];
      customList.push(domain);
      await chrome.storage.local.set({ customBlocklist: customList });

      // Update rules
      if (this.isActive) {
        await this.setupBlockingRules();
      }
    }
  }

  async removeCustomTracker(domain) {
    const index = this.knownTrackers.indexOf(domain);
    if (index > -1) {
      this.knownTrackers.splice(index, 1);

      // Update storage
      const settings = await chrome.storage.local.get(['customBlocklist']);
      const customList = (settings.customBlocklist || []).filter(d => d !== domain);
      await chrome.storage.local.set({ customBlocklist: customList });

      // Update rules
      if (this.isActive) {
        await this.setupBlockingRules();
      }
    }
  }

  async setActive(active) {
    this.isActive = active;
    await chrome.storage.local.set({ trackerBlockerActive: active });

    if (active) {
      await this.setupBlockingRules();
    } else {
      // Remove all rules
      const oldRuleIds = (await chrome.declarativeNetRequest.getDynamicRules())
        .map(rule => rule.id);

      if (oldRuleIds.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: oldRuleIds
        });
      }
    }
  }

  getStats() {
    return {
      ...this.stats,
      isActive: this.isActive,
      trackersInList: this.knownTrackers.length
    };
  }
}

// Export for importScripts compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TrackerBlocker;
}
