// Ada Extension Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Ada Extension installed');

  // Initialize default settings
  chrome.storage.local.set({
    enabled: true,
    automate: false,
    patterns: []
  });
});

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyze') {
    // Send to Ada Core for analysis
    analyzePattern(request.data).then(result => {
      sendResponse({ success: true, result });
    });
    return true; // Keep channel open for async response
  }

  if (request.action === 'automate') {
    // Execute automation
    executeAutomation(request.steps).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

async function analyzePattern(data) {
  // TODO: Connect to Ada Core API
  return { patterns: [], intent: null };
}

async function executeAutomation(steps) {
  // TODO: Execute automation steps
  console.log('Executing automation:', steps);
}
