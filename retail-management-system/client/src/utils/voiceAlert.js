// Web Audio API Chime + Web Speech API Text-to-Speech Engine for Low-Stock Alerts

class VoiceAlertEngine {
  constructor() {
    this.audioCtx = null;
    this.speechSynth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.selectedVoice = null;
    this.isMuted = false;
    this.isSpeaking = false;
    this.listeners = new Set();

    if (typeof window !== 'undefined') {
      this.isMuted = localStorage.getItem('aura_voice_muted') === 'true';
      this.initVoices();
    }
  }

  // Initialize and select the best natural voice
  initVoices() {
    if (!this.speechSynth) return;

    const selectVoice = () => {
      const voices = this.speechSynth.getVoices();
      if (!voices || voices.length === 0) return;

      // Prefer natural English voices
      const preferred = voices.find(v => 
        (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('David') || v.name.includes('Zira')) 
        && v.lang.startsWith('en')
      ) || voices.find(v => v.lang.startsWith('en')) || voices[0];

      this.selectedVoice = preferred;
    };

    selectVoice();
    if (this.speechSynth.onvoiceschanged !== undefined) {
      this.speechSynth.onvoiceschanged = selectVoice;
    }
  }

  // Subscribe to speaking state changes
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notifyState() {
    this.listeners.forEach(cb => cb({
      isSpeaking: this.isSpeaking,
      isMuted: this.isMuted
    }));
  }

  // Play pleasant 2-tone futuristic chime using Web Audio API
  async playChime() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      if (!this.audioCtx || this.audioCtx.state === 'suspended') {
        this.audioCtx = new AudioContext();
        await this.audioCtx.resume();
      }

      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // First tone (A5 - 880Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.18);

      // Second tone (E6 - 1318.5Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1318.51, now + 0.12);
      gain2.gain.setValueAtTime(0.15, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.38);

      // Wait for chime to complete before voice starts
      return new Promise(resolve => setTimeout(resolve, 360));
    } catch {
      // AudioContext failure should not block speech
      return Promise.resolve();
    }
  }

  // Stop any active speech
  stop() {
    if (this.speechSynth) {
      this.speechSynth.cancel();
    }
    this.isSpeaking = false;
    this.notifyState();
  }

  // Toggle mute
  toggleMute() {
    this.isMuted = !this.isMuted;
    localStorage.setItem('aura_voice_muted', this.isMuted ? 'true' : 'false');
    if (this.isMuted) {
      this.stop();
    }
    this.notifyState();
    return this.isMuted;
  }

  // Speak arbitrary text message with optional chime
  async speak(text, withChime = true) {
    if (!this.speechSynth || this.isMuted || !text) return;

    // Cancel existing utterance
    this.stop();

    if (withChime) {
      await this.playChime();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    }
    utterance.rate = 0.96; // slightly slower for high clarity
    utterance.pitch = 1.02; // natural tone

    utterance.onstart = () => {
      this.isSpeaking = true;
      this.notifyState();
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      this.notifyState();
    };

    utterance.onerror = (e) => {
      console.warn('SpeechSynthesis error:', e);
      this.isSpeaking = false;
      this.notifyState();
    };

    this.speechSynth.speak(utterance);
  }

  // Speak single product stock alert
  speakProductAlert(product, branchName = '') {
    const branchText = branchName ? ` in ${branchName}` : '';
    const message = `Stock warning: ${product.name} has only ${product.quantity_in_stock} items remaining${branchText}. Restock is required.`;
    return this.speak(message, true);
  }

  // Speak a specific notification alert
  speakNotification(notification, branchName = '') {
    const branch = notification.branch_name || branchName;
    const branchPrefix = branch ? `At ${branch}: ` : '';
    const cleanMsg = notification.message || `Low stock alert for ${notification.product_name}`;
    return this.speak(`${branchPrefix}${cleanMsg}`, true);
  }

  // Announce multiple low stock alerts (summarized cleanly)
  speakAllAlerts(alerts, branchName = '', isAllBranches = false) {
    if (!alerts || alerts.length === 0) {
      const target = branchName ? `for ${branchName}` : 'in your inventory';
      return this.speak(`All stock levels are optimal ${target}. No low stock warnings found.`, true);
    }

    if (isAllBranches) {
      // Group by branch
      const byBranch = {};
      alerts.forEach(item => {
        const b = item.branch_name || 'Main Branch';
        if (!byBranch[b]) byBranch[b] = [];
        byBranch[b].push(item);
      });

      const branchCount = Object.keys(byBranch).length;
      let text = `Attention Owner. You have ${alerts.length} low stock warnings across ${branchCount} branches. `;

      Object.entries(byBranch).forEach(([bName, items]) => {
        const itemSummaries = items.slice(0, 3).map(i => 
          `${i.product_name || i.name} has ${i.quantity_in_stock} remaining`
        ).join(', ');
        const extra = items.length > 3 ? `, plus ${items.length - 3} other items` : '';
        text += `At ${bName}: ${itemSummaries}${extra}. `;
      });

      text += 'Please review and restock immediately.';
      return this.speak(text, true);
    } else {
      // Current branch alerts
      const branchTitle = branchName ? `for ${branchName}` : '';
      const count = alerts.length;
      const itemSummaries = alerts.slice(0, 4).map(i => 
        `${i.product_name || i.name} with ${i.quantity_in_stock} units left`
      ).join(', and ');
      const extra = alerts.length > 4 ? `, and ${alerts.length - 4} more products` : '';

      const text = `Warning: ${count} products are running low ${branchTitle}. Specifically: ${itemSummaries}${extra}. Immediate restock advised.`;
      return this.speak(text, true);
    }
  }
}

export const voiceAlertEngine = new VoiceAlertEngine();
