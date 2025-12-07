// Fingerprint Defender - Randomize browser fingerprint
// Part of Ada's privacy-first architecture

class FingerprintDefender {
  constructor() {
    this.isActive = false;
    this.spoofLevel = 'moderate'; // 'light', 'moderate', 'aggressive'
  }

  async initialize() {
    const settings = await chrome.storage.local.get([
      'fingerprintDefenderActive',
      'spoofLevel'
    ]);

    this.isActive = settings.fingerprintDefenderActive !== false;
    this.spoofLevel = settings.spoofLevel || 'moderate';

    if (this.isActive) {
      await this.injectDefenses();
    }
  }

  async injectDefenses() {
    // Inject content script to all tabs to randomize fingerprint
    const injectionScript = this.generateInjectionScript();

    // Register content script dynamically
    try {
      await chrome.scripting.registerContentScripts([{
        id: 'fingerprint-defender',
        matches: ['<all_urls>'],
        js: ['src/privacy/fingerprint-injection.js'],
        runAt: 'document_start',
        world: 'MAIN'
      }]);
    } catch (error) {
      // Script might already be registered
      console.log('[Fingerprint Defender] Script registration:', error.message);
    }
  }

  generateInjectionScript() {
    // This creates a script that will be injected into pages
    return `
      (function() {
        'use strict';

        const spoofLevel = '${this.spoofLevel}';

        // Canvas fingerprint protection
        const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function() {
          if (spoofLevel !== 'light') {
            const context = this.getContext('2d');
            const imageData = context.getImageData(0, 0, this.width, this.height);
            // Add random noise to canvas
            for (let i = 0; i < imageData.data.length; i += 4) {
              imageData.data[i] += Math.random() * 2 - 1;
            }
            context.putImageData(imageData, 0, 0);
          }
          return originalToDataURL.apply(this, arguments);
        };

        // WebGL fingerprint protection
        const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function(param) {
          if (spoofLevel === 'aggressive') {
            if (param === this.RENDERER || param === this.VENDOR) {
              return 'Generic Renderer';
            }
          }
          return originalGetParameter.apply(this, arguments);
        };

        // Audio fingerprint protection
        const originalGetChannelData = AudioBuffer.prototype.getChannelData;
        AudioBuffer.prototype.getChannelData = function() {
          const data = originalGetChannelData.apply(this, arguments);
          if (spoofLevel !== 'light') {
            // Add subtle noise
            for (let i = 0; i < data.length; i++) {
              data[i] += (Math.random() - 0.5) * 0.0001;
            }
          }
          return data;
        };

        // Screen resolution spoofing
        if (spoofLevel === 'aggressive') {
          Object.defineProperty(window.screen, 'width', {
            get: () => 1920
          });
          Object.defineProperty(window.screen, 'height', {
            get: () => 1080
          });
          Object.defineProperty(window.screen, 'availWidth', {
            get: () => 1920
          });
          Object.defineProperty(window.screen, 'availHeight', {
            get: () => 1040
          });
        }

        // Hardware concurrency spoofing
        if (spoofLevel !== 'light') {
          Object.defineProperty(navigator, 'hardwareConcurrency', {
            get: () => 4
          });
        }

        // Device memory spoofing
        if (spoofLevel !== 'light') {
          Object.defineProperty(navigator, 'deviceMemory', {
            get: () => 8
          });
        }

        // Battery API blocking
        if (spoofLevel === 'aggressive') {
          Object.defineProperty(navigator, 'getBattery', {
            value: () => Promise.reject(new Error('Battery API not available'))
          });
        }

        // Timezone randomization
        if (spoofLevel === 'aggressive') {
          const originalGetTimezoneOffset = Date.prototype.getTimezoneOffset;
          Date.prototype.getTimezoneOffset = function() {
            return 0; // UTC
          };
        }

        console.log('[Ada Fingerprint Defender] Protection active (${this.spoofLevel} mode)');
      })();
    `;
  }

  async createInjectionFile() {
    // Create the actual injection file
    const script = this.generateInjectionScript();
    // This would normally be saved as a file, but for service workers
    // we need to handle it differently
    return script;
  }

  async setActive(active) {
    this.isActive = active;
    await chrome.storage.local.set({ fingerprintDefenderActive: active });

    if (active) {
      await this.injectDefenses();
    } else {
      // Unregister content scripts
      try {
        await chrome.scripting.unregisterContentScripts({
          ids: ['fingerprint-defender']
        });
      } catch (error) {
        console.log('[Fingerprint Defender] Unregister:', error.message);
      }
    }
  }

  async setSpoofLevel(level) {
    if (['light', 'moderate', 'aggressive'].includes(level)) {
      this.spoofLevel = level;
      await chrome.storage.local.set({ spoofLevel: level });

      if (this.isActive) {
        // Re-inject with new level
        await this.setActive(false);
        await this.setActive(true);
      }
    }
  }

  getStatus() {
    return {
      isActive: this.isActive,
      spoofLevel: this.spoofLevel,
      protections: [
        'Canvas fingerprinting',
        'WebGL fingerprinting',
        'Audio fingerprinting',
        'Screen resolution',
        'Hardware info',
        'Battery API',
        'Timezone'
      ]
    };
  }
}

// Export for importScripts compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FingerprintDefender;
}
