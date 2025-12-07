// Cookie Burner - Automated cookie deletion on schedule
// Part of Ada's privacy-first architecture

class CookieBurner {
  constructor() {
    this.isActive = false;
    this.burnInterval = 60; // minutes
    this.whitelist = new Set();
    this.alarmName = 'ada-cookie-burn';
  }

  async initialize() {
    // Load settings from storage
    const settings = await chrome.storage.local.get(['cookieBurnerActive', 'burnInterval', 'cookieWhitelist']);
    this.isActive = settings.cookieBurnerActive || false;
    this.burnInterval = settings.burnInterval || 60;
    this.whitelist = new Set(settings.cookieWhitelist || []);

    // Set up alarm if active
    if (this.isActive) {
      await this.scheduleNextBurn();
    }

    // Listen for alarm
    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === this.alarmName) {
        this.burnCookies();
      }
    });
  }

  async scheduleNextBurn() {
    await chrome.alarms.create(this.alarmName, {
      delayInMinutes: this.burnInterval,
      periodInMinutes: this.burnInterval
    });
  }

  async burnCookies() {
    if (!this.isActive) return;

    try {
      // Get all cookies
      const cookies = await chrome.cookies.getAll({});
      let burnedCount = 0;

      // Burn cookies not in whitelist
      for (const cookie of cookies) {
        const domain = cookie.domain.replace(/^\./, '');
        if (!this.whitelist.has(domain)) {
          await chrome.cookies.remove({
            url: this.getCookieUrl(cookie),
            name: cookie.name,
            storeId: cookie.storeId
          });
          burnedCount++;
        }
      }

      console.log(`[Cookie Burner] Burned ${burnedCount} cookies`);

      // Store stats
      await this.updateStats(burnedCount);

    } catch (error) {
      console.error('[Cookie Burner] Error burning cookies:', error);
    }
  }

  getCookieUrl(cookie) {
    const protocol = cookie.secure ? 'https' : 'http';
    const domain = cookie.domain.replace(/^\./, '');
    return `${protocol}://${domain}${cookie.path}`;
  }

  async updateStats(burnedCount) {
    const stats = await chrome.storage.local.get(['cookieStats']);
    const currentStats = stats.cookieStats || { totalBurned: 0, lastBurn: null };

    currentStats.totalBurned += burnedCount;
    currentStats.lastBurn = new Date().toISOString();

    await chrome.storage.local.set({ cookieStats: currentStats });
  }

  async addToWhitelist(domain) {
    this.whitelist.add(domain);
    await chrome.storage.local.set({
      cookieWhitelist: Array.from(this.whitelist)
    });
  }

  async removeFromWhitelist(domain) {
    this.whitelist.delete(domain);
    await chrome.storage.local.set({
      cookieWhitelist: Array.from(this.whitelist)
    });
  }

  async setActive(active) {
    this.isActive = active;
    await chrome.storage.local.set({ cookieBurnerActive: active });

    if (active) {
      await this.scheduleNextBurn();
    } else {
      await chrome.alarms.clear(this.alarmName);
    }
  }

  async setInterval(minutes) {
    this.burnInterval = minutes;
    await chrome.storage.local.set({ burnInterval: minutes });

    if (this.isActive) {
      await chrome.alarms.clear(this.alarmName);
      await this.scheduleNextBurn();
    }
  }

  async manualBurn() {
    await this.burnCookies();
  }
}

// Export for importScripts compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CookieBurner;
}
