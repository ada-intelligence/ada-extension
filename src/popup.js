// Ada Extension Popup Script

document.addEventListener('DOMContentLoaded', () => {
  // Load current status
  chrome.storage.local.get(['enabled', 'patterns'], (result) => {
    const status = result.enabled ? 'Active' : 'Inactive';
    const patternCount = result.patterns?.length || 0;

    document.getElementById('status').innerHTML = `Status: <strong>${status}</strong>`;
    document.getElementById('patterns').innerHTML = `Patterns: <strong>${patternCount}</strong>`;
  });

  // Analyze button
  document.getElementById('analyze').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'analyze' });
    });
  });

  // Automate button
  document.getElementById('automate').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'automate', steps: [] });
  });

  // Settings button
  document.getElementById('settings').addEventListener('click', () => {
    // Open settings page
    chrome.runtime.openOptionsPage();
  });

  // Reset button
  document.getElementById('reset').addEventListener('click', () => {
    if (confirm('Reset all learned patterns?')) {
      chrome.storage.local.set({ patterns: [] });
      location.reload();
    }
  });
});
