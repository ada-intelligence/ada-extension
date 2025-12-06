// Ada Extension Content Script

(function() {
  console.log('Ada Extension content script loaded');

  // Monitor DOM changes
  const observer = new MutationObserver((mutations) => {
    // Analyze page structure changes
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        analyzeDOMChanges(mutation);
      }
    }
  });

  // Start observing
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Listen for user interactions
  document.addEventListener('click', (e) => {
    recordInteraction('click', e.target);
  }, true);

  document.addEventListener('input', (e) => {
    recordInteraction('input', e.target);
  }, true);

  function analyzeDOMChanges(mutation) {
    // Send to background for pattern analysis
    chrome.runtime.sendMessage({
      action: 'analyze',
      data: {
        type: 'dom_change',
        nodes: mutation.addedNodes.length,
        timestamp: Date.now()
      }
    });
  }

  function recordInteraction(type, element) {
    const data = {
      type,
      tag: element.tagName,
      id: element.id,
      class: element.className,
      timestamp: Date.now()
    };

    // Send to background
    chrome.runtime.sendMessage({
      action: 'analyze',
      data
    });
  }
})();
