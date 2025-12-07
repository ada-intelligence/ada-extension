// Pattern Store - Save and retrieve learned patterns
// Part of Ada's pattern learning architecture

class PatternStore {
  constructor() {
    this.patterns = [];
    this.maxPatterns = 1000;
    this.version = '1.0';
  }

  async initialize() {
    const data = await chrome.storage.local.get(['patterns', 'patternVersion']);

    if (data.patternVersion !== this.version) {
      // Migration logic here if needed
      console.log('[Pattern Store] Version mismatch, migrating patterns');
      await this.migrate(data.patterns || [], data.patternVersion);
    } else {
      this.patterns = data.patterns || [];
    }

    // Clean up old patterns
    await this.cleanup();
  }

  async save(pattern) {
    // Validate pattern
    if (!this.validatePattern(pattern)) {
      console.error('[Pattern Store] Invalid pattern:', pattern);
      return false;
    }

    // Add metadata
    pattern.createdAt = pattern.createdAt || Date.now();
    pattern.updatedAt = Date.now();
    pattern.version = this.version;

    // Check for duplicates
    const existingIndex = this.patterns.findIndex(p => p.id === pattern.id);

    if (existingIndex >= 0) {
      // Update existing
      this.patterns[existingIndex] = pattern;
    } else {
      // Add new
      this.patterns.push(pattern);

      // Enforce max patterns limit
      if (this.patterns.length > this.maxPatterns) {
        // Remove oldest/least used patterns
        this.patterns.sort((a, b) => {
          const scoreA = this.calculatePatternScore(a);
          const scoreB = this.calculatePatternScore(b);
          return scoreA - scoreB;
        });
        this.patterns = this.patterns.slice(-this.maxPatterns);
      }
    }

    // Persist to storage
    await this.persist();
    return true;
  }

  validatePattern(pattern) {
    return (
      pattern &&
      pattern.type &&
      pattern.steps &&
      Array.isArray(pattern.steps) &&
      pattern.steps.length > 0 &&
      pattern.url
    );
  }

  calculatePatternScore(pattern) {
    // Score based on: recency, frequency, confidence
    const recencyScore = pattern.updatedAt || pattern.createdAt || 0;
    const frequencyScore = (pattern.occurrences || 1) * 1000000; // Weight frequency highly
    const confidenceScore = (pattern.confidence || 0.5) * 100000;

    return recencyScore + frequencyScore + confidenceScore;
  }

  async get(id) {
    return this.patterns.find(p => p.id === id);
  }

  async getAll() {
    return [...this.patterns];
  }

  async query(filters = {}) {
    let results = [...this.patterns];

    // Filter by type
    if (filters.type) {
      results = results.filter(p => p.type === filters.type);
    }

    // Filter by URL
    if (filters.url) {
      results = results.filter(p => p.url.includes(filters.url));
    }

    // Filter by domain
    if (filters.domain) {
      results = results.filter(p => {
        try {
          const url = new URL(p.url);
          return url.hostname.includes(filters.domain);
        } catch {
          return false;
        }
      });
    }

    // Filter by minimum confidence
    if (filters.minConfidence) {
      results = results.filter(p => (p.confidence || 0) >= filters.minConfidence);
    }

    // Filter by date range
    if (filters.startDate) {
      results = results.filter(p => (p.createdAt || 0) >= filters.startDate);
    }

    if (filters.endDate) {
      results = results.filter(p => (p.createdAt || 0) <= filters.endDate);
    }

    // Sort
    if (filters.sortBy) {
      results.sort((a, b) => {
        switch (filters.sortBy) {
          case 'confidence':
            return (b.confidence || 0) - (a.confidence || 0);
          case 'occurrences':
            return (b.occurrences || 0) - (a.occurrences || 0);
          case 'recent':
            return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
          default:
            return 0;
        }
      });
    }

    // Limit
    if (filters.limit) {
      results = results.slice(0, filters.limit);
    }

    return results;
  }

  async delete(id) {
    const index = this.patterns.findIndex(p => p.id === id);
    if (index >= 0) {
      this.patterns.splice(index, 1);
      await this.persist();
      return true;
    }
    return false;
  }

  async deleteByFilter(filters) {
    const toDelete = await this.query(filters);
    let deletedCount = 0;

    for (const pattern of toDelete) {
      if (await this.delete(pattern.id)) {
        deletedCount++;
      }
    }

    return deletedCount;
  }

  async clear() {
    this.patterns = [];
    await this.persist();
  }

  async cleanup() {
    // Remove patterns older than 90 days
    const ninetyDaysAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);

    this.patterns = this.patterns.filter(p => {
      const age = p.updatedAt || p.createdAt || 0;
      return age > ninetyDaysAgo;
    });

    await this.persist();
  }

  async persist() {
    try {
      await chrome.storage.local.set({
        patterns: this.patterns,
        patternVersion: this.version,
        lastUpdate: Date.now()
      });
      return true;
    } catch (error) {
      console.error('[Pattern Store] Error persisting patterns:', error);
      return false;
    }
  }

  async migrate(oldPatterns, oldVersion) {
    // Migration logic for future versions
    console.log(`[Pattern Store] Migrating from ${oldVersion} to ${this.version}`);

    this.patterns = oldPatterns.map(p => ({
      ...p,
      version: this.version,
      migratedFrom: oldVersion
    }));

    await this.persist();
  }

  async export() {
    return {
      version: this.version,
      exportDate: new Date().toISOString(),
      patternCount: this.patterns.length,
      patterns: this.patterns
    };
  }

  async import(data) {
    if (!data || !data.patterns || !Array.isArray(data.patterns)) {
      console.error('[Pattern Store] Invalid import data');
      return false;
    }

    // Validate and merge patterns
    const validPatterns = data.patterns.filter(p => this.validatePattern(p));

    for (const pattern of validPatterns) {
      await this.save(pattern);
    }

    console.log(`[Pattern Store] Imported ${validPatterns.length} patterns`);
    return true;
  }

  getStats() {
    const now = Date.now();
    const dayAgo = now - (24 * 60 * 60 * 1000);
    const weekAgo = now - (7 * 24 * 60 * 60 * 1000);

    return {
      total: this.patterns.length,
      byType: this.patterns.reduce((acc, p) => {
        acc[p.type] = (acc[p.type] || 0) + 1;
        return acc;
      }, {}),
      recent: {
        lastDay: this.patterns.filter(p => (p.updatedAt || p.createdAt || 0) > dayAgo).length,
        lastWeek: this.patterns.filter(p => (p.updatedAt || p.createdAt || 0) > weekAgo).length
      },
      averageConfidence: this.patterns.reduce((sum, p) => sum + (p.confidence || 0), 0) / (this.patterns.length || 1),
      topDomains: this.getTopDomains(5)
    };
  }

  getTopDomains(limit = 5) {
    const domainCounts = {};

    this.patterns.forEach(p => {
      try {
        const url = new URL(p.url);
        const domain = url.hostname;
        domainCounts[domain] = (domainCounts[domain] || 0) + 1;
      } catch {
        // Skip invalid URLs
      }
    });

    return Object.entries(domainCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([domain, count]) => ({ domain, count }));
  }
}

// Export for importScripts compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PatternStore;
}
