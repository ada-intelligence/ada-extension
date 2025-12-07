// Ada Extension Content Script
// DOM observation and pattern learning

// Import pattern learner (in content script context)
// Note: For modules, we'll need to use dynamic import or inline the class

class PatternLearnerInstance {
  constructor() {
    this.patterns = [];
    this.currentSession = {
      url: window.location.href,
      interactions: [],
      domSignatures: [],
      startTime: Date.now()
    };
  }

  extractDOMSignature(element) {
    if (!element) return null;

    const signature = {
      tag: element.tagName,
      id: element.id || null,
      classes: Array.from(element.classList),
      attributes: {},
      text: element.textContent?.slice(0, 100) || null,
      xpath: this.getXPath(element),
      cssSelector: this.getCSSSelector(element),
      position: {
        x: element.getBoundingClientRect()?.x,
        y: element.getBoundingClientRect()?.y
      },
      timestamp: Date.now()
    };

    ['type', 'name', 'placeholder', 'aria-label', 'role'].forEach(attr => {
      const value = element.getAttribute(attr);
      if (value) signature.attributes[attr] = value;
    });

    return signature;
  }

  getXPath(element) {
    if (element.id) {
      return `//*[@id="${element.id}"]`;
    }

    const parts = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let index = 0;
      let sibling = current.previousSibling;

      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === current.nodeName) {
          index++;
        }
        sibling = sibling.previousSibling;
      }

      const tagName = current.nodeName.toLowerCase();
      const part = index > 0 ? `${tagName}[${index + 1}]` : tagName;
      parts.unshift(part);

      current = current.parentNode;
    }

    return '/' + parts.join('/');
  }

  getCSSSelector(element) {
    if (element.id) {
      return `#${element.id}`;
    }

    const path = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let selector = current.nodeName.toLowerCase();

      if (current.className) {
        const classes = Array.from(current.classList)
          .filter(c => c && !c.includes(' '))
          .slice(0, 3)
          .join('.');
        if (classes) selector += `.${classes}`;
      }

      path.unshift(selector);

      if (current.parentNode && current.parentNode.querySelectorAll(selector).length === 1) {
        break;
      }

      current = current.parentNode;
    }

    return path.join(' > ');
  }

  recordInteraction(type, element, data = {}) {
    const signature = this.extractDOMSignature(element);

    const interaction = {
      type,
      signature,
      data,
      timestamp: Date.now(),
      url: window.location.href
    };

    this.currentSession.interactions.push(interaction);

    // Send to background for pattern analysis
    if (this.currentSession.interactions.length % 5 === 0) {
      this.sendPatternsToBackground();
    }

    return interaction;
  }

  sendPatternsToBackground() {
    chrome.runtime.sendMessage({
      action: 'analyze_interactions',
      interactions: this.currentSession.interactions,
      url: window.location.href
    });
  }
}

// Initialize pattern learner
const patternLearner = new PatternLearnerInstance();

console.log('[Ada Content] Content script loaded on:', window.location.href);

// Monitor DOM changes for dynamic content
const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
      analyzeDOMChanges(mutation);
    }
  }
});

// Start observing document body
if (document.body) {
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
} else {
  // Wait for body to load
  document.addEventListener('DOMContentLoaded', () => {
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  });
}

// Listen for user interactions
document.addEventListener('click', (e) => {
  recordInteraction('click', e.target);
}, true);

document.addEventListener('input', (e) => {
  recordInteraction('input', e.target);
}, true);

document.addEventListener('submit', (e) => {
  recordInteraction('submit', e.target);
}, true);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    recordInteraction('enter', e.target);
  }
}, true);

function analyzeDOMChanges(mutation) {
  // Detect significant DOM changes (modals, popups, loaded content)
  const addedElements = Array.from(mutation.addedNodes)
    .filter(node => node.nodeType === Node.ELEMENT_NODE);

  if (addedElements.length > 0) {
    chrome.runtime.sendMessage({
      action: 'dom_changed',
      data: {
        type: 'nodes_added',
        count: addedElements.length,
        timestamp: Date.now(),
        url: window.location.href
      }
    });
  }
}

function recordInteraction(type, element) {
  if (!element) return;

  const interaction = patternLearner.recordInteraction(type, element);

  // Send important interactions immediately
  if (type === 'submit' || type === 'click' && element.tagName === 'BUTTON') {
    chrome.runtime.sendMessage({
      action: 'pattern_learned',
      pattern: {
        type: 'user_action',
        interaction,
        url: window.location.href,
        timestamp: Date.now()
      }
    });
  }
}

// Inject privacy controls UI
function injectPrivacyControls() {
  // Check if already injected
  if (document.getElementById('ada-privacy-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'ada-privacy-widget';
  widget.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 60px;
    height: 60px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    border-radius: 30px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    cursor: pointer;
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    transition: all 0.3s ease;
  `;

  widget.innerHTML = '🛡️';
  widget.title = 'Ada Privacy Controls';

  widget.addEventListener('click', () => {
    // Open extension popup
    chrome.runtime.sendMessage({ action: 'open_popup' });
  });

  widget.addEventListener('mouseenter', () => {
    widget.style.transform = 'scale(1.1)';
  });

  widget.addEventListener('mouseleave', () => {
    widget.style.transform = 'scale(1)';
  });

  document.body.appendChild(widget);
}

// Inject widget after page loads
if (document.readyState === 'complete') {
  setTimeout(injectPrivacyControls, 1000);
} else {
  window.addEventListener('load', () => {
    setTimeout(injectPrivacyControls, 1000);
  });
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'page_loaded') {
    // Reset session for new page
    patternLearner.currentSession = {
      url: window.location.href,
      interactions: [],
      domSignatures: [],
      startTime: Date.now()
    };
  }

  if (request.action === 'get_page_info') {
    sendResponse({
      url: window.location.href,
      title: document.title,
      interactions: patternLearner.currentSession.interactions.length
    });
  }
});

console.log('[Ada Content] Monitoring started');
