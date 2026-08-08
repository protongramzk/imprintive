// Cassava UI Multimodal Feedback Loop Orchestrator
const FeedbackEngine = {
  audioContext: null,

  initAudio() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  /**
   * Orchestrates high, medium, and low tone synth triggers
   * @param {string} toneType 'high' | 'medium' | 'low'
   */
  playFeedbackSound(toneType) {
    try {
      this.initAudio();

      // Resume audio context if suspended
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }

      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.connect(gain);
      gain.connect(this.audioContext.destination);

      let freq = 440;
      let duration = 0.08;
      let volume = 0.1;

      if (toneType === 'high') {
        freq = 880;
        duration = 0.06;
        volume = 0.08;
        osc.type = 'sine';
      } else if (toneType === 'medium') {
        freq = 523.25; // C5
        duration = 0.08;
        volume = 0.12;
        osc.type = 'triangle';
      } else if (toneType === 'low') {
        freq = 220;
        duration = 0.15;
        volume = 0.15;
        osc.type = 'triangle';
      }

      osc.frequency.setValueAtTime(freq, this.audioContext.currentTime);

      // Envelope curve
      gain.gain.setValueAtTime(volume, this.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.audioContext.currentTime + duration);

      osc.start(this.audioContext.currentTime);
      osc.stop(this.audioContext.currentTime + duration);
    } catch (e) {
      console.warn('Web Audio API is not supported or was blocked by browser policies.', e);
    }
  },

  /**
   * Triggers micro-haptic targeted vibrations (ticks)
   * @param {number} durationMs millisecond duration
   */
  triggerHapticTick(durationMs = 15) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(durationMs);
      } catch (err) {
        console.warn('Vibration API blocked or not supported on this device.', err);
      }
    }
  },

  /**
   * Unified trigger for multimodal action responses
   * @param {string} type 'high' | 'medium' | 'low'
   */
  trigger(type = 'medium') {
    this.playFeedbackSound(type);

    let duration = 15;
    if (type === 'high') duration = 8;
    if (type === 'low') duration = 30;

    this.triggerHapticTick(duration);
  }
};

window.FeedbackEngine = FeedbackEngine;
