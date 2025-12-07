// Pattern Learner - Extract DOM signatures and user interaction patterns
// Part of Ada's pattern learning architecture

class PatternLearner {
  constructor() {
    this.patterns = [];
    this.currentSession = {
      url: null,
      interactions: [],
      domSignatures: [],
      startTime: null
    };
  }

  async initialize() {
    // Load existing patterns
    const data = await chrome.storage.local.get(['learnedPatterns']);
    this.patterns = data.learnedPatterns || [];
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

    // Extract relevant attributes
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

    // Detect patterns after threshold
    if (this.currentSession.interactions.length >= 5) {
      this.detectPatterns();
    }

    return interaction;
  }

  detectPatterns() {
    const interactions = this.currentSession.interactions;

    // Detect form filling patterns
    const formPattern = this.detectFormPattern(interactions);
    if (formPattern) {
      this.savePattern(formPattern);
    }

    // Detect navigation patterns
    const navPattern = this.detectNavigationPattern(interactions);
    if (navPattern) {
      this.savePattern(navPattern);
    }

    // Detect search patterns
    const searchPattern = this.detectSearchPattern(interactions);
    if (searchPattern) {
      this.savePattern(searchPattern);
    }
  }

  detectFormPattern(interactions) {
    const formInteractions = interactions.filter(i =>
      i.type === 'input' &&
      i.signature?.tag === 'INPUT'
    );

    if (formInteractions.length < 2) return null;

    // Check if interactions are close in time
    const timeWindow = 60000; // 1 minute
    const firstTime = formInteractions[0].timestamp;
    const lastTime = formInteractions[formInteractions.length - 1].timestamp;

    if (lastTime - firstTime > timeWindow) return null;

    return {
      type: 'form_fill',
      steps: formInteractions.map(i => ({
        selector: i.signature.cssSelector,
        xpath: i.signature.xpath,
        fieldType: i.signature.attributes?.type,
        fieldName: i.signature.attributes?.name
      })),
      url: formInteractions[0].url,
      confidence: this.calculateConfidence(formInteractions),
      timestamp: Date.now()
    };
  }

  detectNavigationPattern(interactions) {
    const clickInteractions = interactions.filter(i =>
      i.type === 'click' &&
      (i.signature?.tag === 'A' || i.signature?.tag === 'BUTTON')
    );

    if (clickInteractions.length < 2) return null;

    return {
      type: 'navigation',
      steps: clickInteractions.map(i => ({
        selector: i.signature.cssSelector,
        xpath: i.signature.xpath,
        text: i.signature.text
      })),
      url: clickInteractions[0].url,
      confidence: this.calculateConfidence(clickInteractions),
      timestamp: Date.now()
    };
  }

  detectSearchPattern(interactions) {
    const searchInteractions = interactions.filter(i =>
      i.type === 'input' &&
      (
        i.signature?.attributes?.type === 'search' ||
        i.signature?.attributes?.name?.includes('search') ||
        i.signature?.attributes?.placeholder?.toLowerCase().includes('search')
      )
    );

    if (searchInteractions.length === 0) return null;

    return {
      type: 'search',
      steps: searchInteractions.map(i => ({
        selector: i.signature.cssSelector,
        xpath: i.signature.xpath,
        searchField: true
      })),
      url: searchInteractions[0].url,
      confidence: this.calculateConfidence(searchInteractions),
      timestamp: Date.now()
    };
  }

  calculateConfidence(interactions) {
    // Simple confidence based on number of interactions and consistency
    const baseConfidence = Math.min(interactions.length * 0.15, 0.9);

    // Check for consistent selectors
    const uniqueSelectors = new Set(interactions.map(i => i.signature?.cssSelector));
    const consistency = interactions.length / uniqueSelectors.size;

    return Math.min(baseConfidence * consistency, 1.0);
  }

  async savePattern(pattern) {
    // Check if similar pattern exists
    const similar = this.patterns.find(p =>
      p.type === pattern.type &&
      p.url === pattern.url &&
      this.patternsAreSimilar(p, pattern)
    );

    if (similar) {
      // Update confidence
      similar.confidence = Math.max(similar.confidence, pattern.confidence);
      similar.occurrences = (similar.occurrences || 1) + 1;
      similar.lastSeen = Date.now();
    } else {
      pattern.occurrences = 1;
      pattern.id = `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.patterns.push(pattern);
    }

    // Save to storage
    await chrome.storage.local.set({
      learnedPatterns: this.patterns
    });

    // Notify background script
    chrome.runtime.sendMessage({
      action: 'pattern_learned',
      pattern
    });
  }

  patternsAreSimilar(p1, p2) {
    if (p1.steps.length !== p2.steps.length) return false;

    const similarSteps = p1.steps.filter((step, i) => {
      const step2 = p2.steps[i];
      return step.selector === step2.selector || step.xpath === step2.xpath;
    });

    return similarSteps.length / p1.steps.length > 0.7;
  }

  getPatternsByType(type) {
    return this.patterns.filter(p => p.type === type);
  }

  getPatternsByURL(url) {
    return this.patterns.filter(p => p.url === url);
  }

  async clearPatterns() {
    this.patterns = [];
    await chrome.storage.local.set({ learnedPatterns: [] });
  }

  getStats() {
    return {
      totalPatterns: this.patterns.length,
      byType: {
        form_fill: this.getPatternsByType('form_fill').length,
        navigation: this.getPatternsByType('navigation').length,
        search: this.getPatternsByType('search').length
      },
      currentSession: {
        interactions: this.currentSession.interactions.length,
        url: this.currentSession.url
      }
    };
  }
}

export default PatternLearner;
