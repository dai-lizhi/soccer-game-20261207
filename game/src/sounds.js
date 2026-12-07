// Harbor Lights Soccer — small synthesized sounds (WebAudio only, no files).
// Everything is guarded: with no user gesture yet, or muted, nothing plays.

export function createSoundboard() {
  let audio = null;
  let muted = false;

  function context() {
    if (muted) return null;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      return audio;
    } catch {
      return null;
    }
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ac = context();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ac.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + seconds);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + seconds);
    } catch {
      // Sound is decoration; a failure never stops the game.
    }
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
      tone(70, 0.12, 'triangle', 0.2);
    },
    whistle() {
      tone(2350, 0.16, 'square', 0.06);
      tone(2350, 0.22, 'square', 0.06, 0.2);
    },
    goalCheer() {
      tone(523, 0.14, 'triangle', 0.16);
      tone(659, 0.14, 'triangle', 0.16, 0.12);
      tone(784, 0.3, 'triangle', 0.18, 0.24);
      tone(2350, 0.4, 'square', 0.04, 0.1);
    },
    click() {
      tone(880, 0.05, 'sine', 0.12);
    },
  };
}
