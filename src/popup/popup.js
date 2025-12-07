// Ada Extension Popup
// Privacy mode toggle and statistics display

document.addEventListener('DOMContentLoaded', async () => {
  await loadPrivacyStatus();
  await loadStats();
  setupEventListeners();
});

// Mode descriptions
const modeDescriptions = {
  earn: 'Minimal privacy - Allow tracking for personalized experience',
  balanced: 'Balanced protection - Recommended for most users',
  ghost: 'Maximum privacy - Block all tracking and fingerprinting'
};

async function loadPrivacyStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'get_privacy_status'
    });

    if (response && response.success) {
      updatePrivacyMode(response.mode);
      updateFeatureStatus(response);
    }
  } catch (error) {
    console.error('[Popup] Error loading privacy status:', error);
  }
}

async function loadStats() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'get_stats'
    });

    if (response && response.success) {
      updateStats(response.stats);
    }
  } catch (error) {
    console.error('[Popup] Error loading stats:', error);
  }
}

function updatePrivacyMode(mode) {
  // Update active button
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.mode === mode) {
      btn.classList.add('active');
    }
  });

  // Update description
  const description = document.getElementById('modeDescription');
  description.textContent = modeDescriptions[mode] || modeDescriptions.balanced;
}

function updateStats(stats) {
  // Pattern count
  const patternCount = document.getElementById('patternCount');
  if (patternCount) {
    patternCount.textContent = stats.patterns?.total || 0;
  }

  // Cookie count
  const cookieCount = document.getElementById('cookieCount');
  if (cookieCount) {
    cookieCount.textContent = stats.privacy?.cookiesBurned || 0;
  }

  // Tracker count
  const trackerCount = document.getElementById('trackerCount');
  if (trackerCount) {
    trackerCount.textContent = stats.privacy?.trackersBlocked || 0;
  }
}

function updateFeatureStatus(status) {
  // Cookie Burner
  const cookieStatus = document.getElementById('cookieBurnerStatus');
  if (cookieStatus && status.cookieBurner) {
    updateFeatureIndicator(
      cookieStatus,
      status.cookieBurner.active,
      status.cookieBurner.active ? `Every ${status.cookieBurner.interval}m` : 'Inactive'
    );
  }

  // Tracker Blocker
  const trackerStatus = document.getElementById('trackerBlockerStatus');
  if (trackerStatus && status.trackerBlocker) {
    updateFeatureIndicator(
      trackerStatus,
      status.trackerBlocker.isActive,
      status.trackerBlocker.isActive ? 'Active' : 'Inactive'
    );
  }

  // Fingerprint Defender
  const fingerprintStatus = document.getElementById('fingerprintStatus');
  if (fingerprintStatus && status.fingerprintDefender) {
    updateFeatureIndicator(
      fingerprintStatus,
      status.fingerprintDefender.isActive,
      status.fingerprintDefender.spoofLevel || 'Inactive'
    );
  }
}

function updateFeatureIndicator(element, isActive, text) {
  const indicator = element.querySelector('.status-indicator');
  const statusText = element.querySelector('.status-text');

  if (indicator) {
    indicator.classList.toggle('active', isActive);
  }

  if (statusText) {
    statusText.textContent = text;
  }
}

function setupEventListeners() {
  // Privacy mode buttons
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.mode;
      await setPrivacyMode(mode);
    });
  });

  // Burn cookies button
  const burnBtn = document.getElementById('burnCookies');
  if (burnBtn) {
    burnBtn.addEventListener('click', async () => {
      burnBtn.textContent = '🔥 Burning...';
      burnBtn.disabled = true;

      try {
        await chrome.runtime.sendMessage({
          action: 'manual_cookie_burn'
        });

        burnBtn.textContent = '✅ Cookies Burned!';
        setTimeout(() => {
          burnBtn.textContent = '🔥 Burn Cookies Now';
          burnBtn.disabled = false;
          loadStats();
        }, 2000);
      } catch (error) {
        console.error('[Popup] Error burning cookies:', error);
        burnBtn.textContent = '❌ Error';
        setTimeout(() => {
          burnBtn.textContent = '🔥 Burn Cookies Now';
          burnBtn.disabled = false;
        }, 2000);
      }
    });
  }

  // View patterns button
  const viewPatternsBtn = document.getElementById('viewPatterns');
  if (viewPatternsBtn) {
    viewPatternsBtn.addEventListener('click', async () => {
      // Open patterns view (could be a new tab or expanded popup)
      try {
        const response = await chrome.runtime.sendMessage({
          action: 'get_patterns',
          filters: { limit: 10 }
        });

        if (response && response.success) {
          console.log('[Popup] Recent patterns:', response.patterns);
          alert(`Learned ${response.patterns.length} patterns.\nCheck console for details.`);
        }
      } catch (error) {
        console.error('[Popup] Error getting patterns:', error);
      }
    });
  }

  // Export data button
  const exportBtn = document.getElementById('exportData');
  if (exportBtn) {
    exportBtn.addEventListener('click', async () => {
      try {
        const response = await chrome.runtime.sendMessage({
          action: 'export_patterns'
        });

        if (response) {
          const blob = new Blob([JSON.stringify(response, null, 2)], {
            type: 'application/json'
          });

          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `ada-patterns-${new Date().toISOString()}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        console.error('[Popup] Error exporting data:', error);
      }
    });
  }

  // Settings link
  const settingsLink = document.getElementById('openSettings');
  if (settingsLink) {
    settingsLink.addEventListener('click', (e) => {
      e.preventDefault();
      // Open settings page (to be implemented)
      alert('Settings page coming soon!');
    });
  }
}

async function setPrivacyMode(mode) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'set_privacy_mode',
      mode
    });

    if (response && response.success) {
      updatePrivacyMode(mode);
      await loadPrivacyStatus();
      await loadStats();
    }
  } catch (error) {
    console.error('[Popup] Error setting privacy mode:', error);
  }
}

// Refresh stats every 5 seconds
setInterval(loadStats, 5000);
