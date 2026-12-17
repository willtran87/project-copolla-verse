function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PULSE_HARMONICS = 24;

export function buildPulseWaveData(duty, harmonics = PULSE_HARMONICS) {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  real[0] = 0;
  imag[0] = 0;
  for (let n = 1; n <= harmonics; n++) {
    real[n] = 0;
    imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return { real, imag };
}

// Multi-channel GBA MP2K / Sappy style sequences.
// Note encoding: MIDI integer (>0) = note on, 0 or null = rest, '-' or <0 = sustain previous note.
const TRACKS = {
  // 0. Intro Duel Theme (64 steps, loopStart: 0) — Pokémon Red / FireRed Gengar vs. Nidorino Opening Fight
  intro: {
    stepSec: 0.118,
    loopStart: 0,
    drumGain: 0.98,
    channels: [
      {
        inst: 'brass',
        gain: 0.105,
        notes: [
          // 0-15: Standoff & Nidorino double-hop (creeping suspense)
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          // 16-31: Gengar menacing glare & shadow lunge (dramatic minor brass stabs)
          72, '-', 0, 0, 75, '-', 0, 0, 74, '-', 72, 0, 71, '-', 67, 0,
          // 32-47: Nidorino dodge hop & fierce horn charge (full driving battle duel motif)
          72, '-', 75, 74, 72, '-', 67, '-', 72, 74, 75, 79, 77, '-', 74, '-',
          // 48-63: Gengar glide-back & final leap clash crescendo
          75, '-', 74, 72, 74, '-', 75, '-', 77, '-', 79, '-', 80, 82, 83, 84,
        ],
      },
      {
        inst: 'pulse25',
        gain: 0.072,
        notes: [
          // 0-15: Eerie sparse staccato suspense notes
          72, 0, 0, 0, 75, 0, 74, 0, 0, 0, 78, 0, 79, 0, 0, 0,
          // 16-31: Urgent climbing counter-line
          60, 63, 67, 63, 66, 69, 72, 69, 67, 71, 74, 71, 72, 75, 79, 75,
          // 32-47: Driving battle duel harmony
          67, '-', 72, 71, 67, '-', 63, '-', 67, 71, 72, 75, 74, '-', 71, '-',
          // 48-63: Climbing dramatic climax
          72, '-', 70, 67, 71, '-', 72, '-', 74, '-', 75, '-', 77, 79, 79, 79,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.044,
        gate: 0.68,
        notes: [
          // 0-15: Eerie sparse staccato ticks
          0, 0, 84, 0, 0, 0, 0, 86, 0, 0, 87, 0, 0, 0, 83, 0,
          // 16-31: Tense staccato shadow ostinato
          72, 0, 75, 0, 78, 0, 79, 0, 74, 0, 77, 0, 79, 83, 84, 0,
          // 32-47: Crisp 16th-style battle arpeggios
          60, 63, 67, 72, 60, 63, 67, 72, 56, 60, 63, 68, 55, 59, 62, 67,
          // 48-63: Accelerating climax arpeggios
          60, 63, 67, 72, 62, 65, 67, 71, 65, 68, 72, 77, 68, 72, 74, 79,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.112,
        notes: [
          // 0-15: Creeping low-pitched minor tension motif
          36, 0, 36, 0, 39, 0, 38, 0, 36, 0, 43, 0, 42, 0, 39, 38,
          // 16-31: Urgent driving minor octaves
          36, 48, 36, 48, 39, 51, 39, 51, 42, 54, 43, 55, 44, 56, 43, 55,
          // 32-47: Relentless battle gallop
          36, 48, 36, 48, 39, 51, 39, 51, 44, 56, 44, 56, 43, 55, 43, 55,
          // 48-63: Final clash ascending bass drive
          36, 48, 36, 48, 38, 50, 39, 51, 41, 53, 43, 55, 44, 56, 43, 55,
        ],
      },
    ],
    drums: [
      // 0-15: Heavy low 'K' timpani pulses
      'K', 0, 0, 0, 'K', 0, 0, 0, 'K', 0, 'K', 0, 'K', 0, 'S', 0,
      // 16-31: Tight accelerating 'S' snare accents
      'K', 0, 'S', 0, 'K', 0, 'S', 'S', 'K', 'S', 'K', 'S', 'S', 'S', 'S', 'O',
      // 32-47: Pounding 'K'/'S'/'H' battle groove
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'O',
      // 48-63: Accelerating snare rolls peaking right at step 62-63
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'S', 'K', 'S', 'K', 'S', 'S', 'S', 'S', 'O',
    ],
  },

  // 1. Title Theme (96 steps, loopStart: 32) — Pokémon Red / FireRed Main Title Fanfare -> C-major March
  title: {
    stepSec: 0.134,
    loopStart: 32,
    drumGain: 0.95,
    channels: [
      {
        inst: 'brass',
        gain: 0.105,
        notes: [
          // Intro Fanfare (32): G4-G4-G4-C5 -> G4-G4-G4-C5-D5-E5-G5 soaring cadence
          67, '-', 67, 67, 72, '-', '-', '-', '-', '-', 0, 0, 67, '-', 67, 67,
          72, '-', 74, '-', 76, '-', 79, '-', '-', '-', '-', '-', 0, 0, 67, 71,
          // Main Heroic March (64)
          72, '-', 67, 72, 76, '-', 79, '-', 77, '-', 76, 74, 72, '-', '-', 0,
          70, '-', 65, 70, 74, '-', 77, '-', 76, '-', 74, 72, 74, '-', '-', 0,
          72, '-', 67, 72, 76, '-', 79, '-', 81, '-', 79, 77, 76, '-', '-', 0,
          74, '-', 76, 77, 79, '-', 77, 76, 74, '-', 72, 71, 67, '-', 67, 71,
        ],
      },
      {
        inst: 'pulse25',
        gain: 0.068,
        notes: [
          // Intro Harmony
          59, '-', 59, 59, 64, '-', '-', '-', '-', '-', 0, 0, 62, '-', 62, 62,
          64, '-', 65, '-', 67, '-', 71, '-', '-', '-', '-', '-', 0, 0, 62, 67,
          // Main Counter-Harmony
          67, '-', 64, 67, 72, '-', 76, '-', 74, '-', 72, 71, 67, '-', '-', 0,
          65, '-', 62, 65, 70, '-', 74, '-', 72, '-', 70, 69, 71, '-', '-', 0,
          67, '-', 64, 67, 72, '-', 76, '-', 77, '-', 76, 74, 72, '-', '-', 0,
          71, '-', 72, 74, 76, '-', 74, 72, 71, '-', 67, 67, 62, '-', 62, 67,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.042,
        gate: 0.72,
        notes: [
          // Intro Arpeggio
          0, 0, 0, 0, 60, 64, 67, 72, 76, 72, 67, 64, 0, 0, 0, 0,
          60, 64, 67, 72, 64, 67, 72, 76, 67, 71, 74, 79, 83, 79, 74, 0,
          // Main Driving Arps
          60, 64, 67, 72, 60, 64, 67, 72, 65, 69, 72, 77, 60, 64, 67, 72,
          58, 62, 65, 70, 58, 62, 65, 70, 60, 64, 67, 72, 55, 59, 62, 67,
          60, 64, 67, 72, 60, 64, 67, 72, 65, 69, 72, 77, 60, 64, 67, 72,
          62, 65, 69, 74, 64, 67, 72, 76, 55, 59, 62, 67, 55, 59, 62, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.11,
        notes: [
          43, 0, 43, 43, 36, 0, 48, 0, 36, 48, 36, 0, 43, 0, 43, 43,
          36, 0, 38, 0, 40, 0, 43, 0, 55, 43, 55, 43, 43, 43, 43, 0,
          36, 0, 48, 0, 36, 48, 36, 48, 41, 0, 53, 0, 36, 0, 48, 0,
          34, 0, 46, 0, 34, 46, 34, 46, 36, 0, 48, 0, 43, 0, 55, 0,
          36, 0, 48, 0, 36, 48, 36, 48, 41, 0, 53, 0, 45, 0, 57, 0,
          38, 0, 50, 0, 40, 0, 52, 0, 43, 0, 55, 43, 43, 47, 50, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'S', 'S', 'O', 0, 'S', 0, 'K', 0, 'S', 'S', 'K', 0, 'S', 'S',
      'K', 0, 'S', 0, 'K', 0, 'O', 0, 'S', 'S', 'S', 'S', 'S', 'S', 'O', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 'K', 'H', 0, 'S', 0, 'H', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 0, 'H', 'S', 'S', 'S', 'O', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 'K', 'H', 0, 'S', 0, 'H', 0,
      'K', 0, 'S', 0, 'K', 0, 'S', 0, 'K', 'K', 'S', 'S', 'O', 0, 'S', 'S',
    ],
  },

  // 2. Town Theme (64 steps, loopStart: 0) — Nostalgic Pallet Town G-major flute, celesta & harp
  town: {
    stepSec: 0.195,
    loopStart: 0,
    channels: [
      {
        inst: 'flute',
        gain: 0.095,
        notes: [
          74, 76, 78, 79, 81, 79, 78, 76, 74, '-', 71, 67, 69, '-', '-', 0,
          72, 74, 76, 78, 79, 76, 74, 72, 71, 72, 74, 71, 69, '-', '-', 0,
          79, '-', 78, 76, 74, '-', 71, 67, 76, '-', 74, 72, 71, '-', 67, 0,
          72, '-', 71, 69, 67, 69, 71, 74, 69, '-', 66, '-', 67, '-', '-', 0,
        ],
      },
      {
        inst: 'bell',
        gain: 0.048,
        notes: [
          86, 0, 0, 0, 81, 0, 0, 0, 79, 0, 0, 0, 78, 0, 0, 0,
          84, 0, 0, 0, 83, 0, 0, 0, 79, 0, 0, 0, 78, 0, 0, 0,
          91, 0, 0, 0, 86, 0, 0, 0, 84, 0, 0, 0, 83, 0, 0, 0,
          84, 0, 0, 0, 79, 0, 0, 0, 78, 0, 81, 0, 79, 0, 0, 0,
        ],
      },
      {
        inst: 'harp',
        gain: 0.052,
        notes: [
          55, 59, 62, 67, 54, 57, 62, 66, 52, 55, 59, 64, 50, 54, 57, 62,
          48, 52, 55, 60, 55, 59, 62, 67, 57, 60, 64, 69, 50, 54, 57, 62,
          55, 59, 62, 67, 52, 55, 59, 64, 48, 52, 55, 60, 55, 59, 62, 67,
          57, 60, 64, 69, 55, 59, 62, 67, 50, 54, 57, 62, 55, 59, 62, 67,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.085,
        notes: [
          43, '-', '-', '-', 42, '-', '-', '-', 40, '-', '-', '-', 38, '-', '-', '-',
          36, '-', '-', '-', 43, '-', '-', '-', 45, '-', '-', '-', 38, '-', '-', '-',
          43, '-', '-', '-', 40, '-', '-', '-', 36, '-', '-', '-', 43, '-', '-', '-',
          45, '-', '-', '-', 43, '-', '-', '-', 38, '-', '-', '-', 43, '-', '-', 0,
        ],
      },
    ],
    drums: null,
  },

  // 3. Overworld / Route 1 Theme (64 steps, loopStart: 0) — Bouncy Bb-major adventure march
  overworld: {
    stepSec: 0.145,
    loopStart: 0,
    drumGain: 0.78,
    channels: [
      {
        inst: 'pulse25',
        gain: 0.082,
        notes: [
          74, 75, 77, '-', 77, '-', 74, 70, 72, 74, 75, '-', 75, '-', 72, 69,
          70, 72, 74, 77, 79, 77, 75, 74, 72, '-', 74, 72, 70, '-', '-', 0,
          77, '-', 79, 77, 74, 70, 74, 77, 79, '-', 75, 72, 77, '-', '-', 0,
          77, 75, 74, 72, 74, 70, 67, 63, 65, 70, 72, 74, 70, '-', '-', 0,
        ],
      },
      {
        inst: 'brass',
        gain: 0.068,
        notes: [
          0, 0, 70, '-', 70, '-', 0, 0, 0, 0, 69, '-', 69, '-', 0, 0,
          65, '-', 70, '-', 72, '-', 70, '-', 69, '-', 70, 69, 65, '-', 0, 0,
          70, '-', 74, 70, 65, '-', 70, '-', 75, '-', 72, '-', 72, '-', 69, 0,
          72, 70, 69, 65, 70, '-', 67, '-', 65, '-', 69, '-', 65, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.036,
        gate: 0.65,
        notes: [
          0, 65, 0, 70, 0, 65, 0, 70, 0, 65, 0, 69, 0, 65, 0, 69,
          0, 65, 0, 70, 0, 67, 0, 70, 0, 65, 0, 69, 0, 65, 0, 70,
          0, 65, 0, 70, 0, 65, 0, 70, 0, 67, 0, 72, 0, 65, 0, 69,
          0, 65, 0, 69, 0, 67, 0, 70, 0, 65, 0, 69, 0, 65, 0, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.1,
        notes: [
          46, 0, 53, 0, 46, 0, 53, 0, 41, 0, 48, 0, 41, 0, 48, 0,
          46, 0, 53, 0, 43, 0, 50, 0, 41, 0, 48, 0, 46, 0, 53, 41,
          46, 0, 53, 0, 43, 0, 50, 0, 39, 0, 46, 0, 41, 0, 48, 0,
          41, 0, 48, 0, 43, 0, 39, 0, 41, 0, 48, 41, 46, 0, 53, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'H', 0, 'S', 0, 'H', 0, 'K', 0, 'H', 0, 'S', 0, 'H', 'S',
      'K', 0, 'H', 0, 'S', 0, 'H', 0, 'K', 0, 'H', 'S', 'S', 0, 'O', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 0, 'K', 0, 'H', 0, 'S', 0, 'H', 'S',
      'K', 0, 'H', 0, 'S', 0, 'H', 0, 'K', 'K', 'S', 'S', 'K', 0, 'H', 0,
    ],
  },

  // 4. Lab Theme (64 steps, loopStart: 0) — Cheerful Prof. Oak / Prof. Joe's Lab staccato
  lab: {
    stepSec: 0.16,
    loopStart: 0,
    drumGain: 0.55,
    channels: [
      {
        inst: 'flute',
        gain: 0.088,
        gate: 0.78,
        notes: [
          72, 0, 76, 0, 79, 76, 74, 72, 74, 0, 77, 0, 81, 79, 77, 74,
          76, 0, 79, 0, 84, 83, 81, 79, 77, 76, 74, 72, 74, '-', 0, 0,
          72, 74, 76, 79, 81, 0, 77, 0, 79, 77, 76, 74, 72, 0, 67, 0,
          69, 72, 76, 72, 74, 77, 81, 77, 79, 76, 74, 71, 72, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.04,
        gate: 0.62,
        notes: [
          60, 64, 67, 64, 60, 64, 67, 64, 62, 65, 69, 65, 59, 62, 67, 62,
          60, 64, 67, 64, 69, 72, 76, 72, 65, 69, 62, 65, 59, 62, 67, 0,
          60, 64, 67, 64, 65, 69, 72, 69, 67, 64, 60, 64, 60, 64, 67, 64,
          57, 60, 64, 60, 62, 65, 69, 65, 55, 59, 62, 67, 60, 64, 67, 0,
        ],
      },
      {
        inst: 'harp',
        gain: 0.045,
        notes: [
          48, 0, 60, 0, 48, 0, 60, 0, 50, 0, 62, 0, 43, 0, 55, 0,
          48, 0, 60, 0, 45, 0, 57, 0, 41, 0, 53, 0, 43, 0, 55, 0,
          48, 0, 60, 0, 41, 0, 53, 0, 43, 0, 55, 0, 48, 0, 60, 0,
          45, 0, 57, 0, 41, 0, 53, 0, 43, 0, 55, 0, 48, 0, 60, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.095,
        notes: [
          48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 43, 0, 55, 0,
          48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 55, 0,
          48, 0, 55, 0, 41, 0, 48, 0, 43, 0, 55, 0, 48, 0, 55, 0,
          45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 55, 0, 48, 0, 48, 0,
        ],
      },
    ],
    drums: [
      'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0,
      'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 'H',
      'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0,
      'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 'H', 0, 0, 0,
    ],
  },

  // 5. Center Theme (64 steps, loopStart: 0) — Bright D-major Pokémon Center healing lounge
  center: {
    stepSec: 0.16,
    loopStart: 0,
    drumGain: 0.58,
    channels: [
      {
        inst: 'bell',
        gain: 0.088,
        notes: [
          74, 69, 74, 78, 76, '-', '-', 0, 76, 71, 76, 79, 78, '-', '-', 0,
          81, 78, 74, 69, 71, 74, 79, 78, 76, 74, 73, 76, 74, '-', '-', 0,
          79, '-', 78, 76, 74, '-', 78, 81, 79, '-', 76, 74, 76, '-', '-', 0,
          81, '-', 79, 78, 76, 74, 71, 79, 78, 76, 73, 76, 74, '-', '-', 0,
        ],
      },
      {
        inst: 'flute',
        gain: 0.068,
        notes: [
          66, '-', '-', '-', 67, '-', 64, 0, 67, '-', '-', '-', 66, '-', 62, 0,
          74, '-', 69, '-', 71, '-', 74, '-', 73, '-', 69, '-', 66, '-', 0, 0,
          71, '-', 74, 71, 69, '-', 74, '-', 71, '-', 67, '-', 69, '-', 0, 0,
          74, '-', 71, '-', 69, '-', 67, '-', 69, '-', 64, '-', 66, '-', 0, 0,
        ],
      },
      {
        inst: 'harp',
        gain: 0.048,
        notes: [
          50, 54, 57, 62, 45, 49, 52, 57, 45, 49, 52, 57, 50, 54, 57, 62,
          50, 54, 57, 62, 43, 47, 50, 55, 45, 49, 52, 57, 50, 54, 57, 62,
          43, 47, 50, 55, 50, 54, 57, 62, 43, 47, 50, 55, 45, 49, 52, 57,
          50, 54, 57, 62, 43, 47, 50, 55, 45, 49, 52, 57, 50, 54, 57, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.09,
        notes: [
          38, 0, 45, 0, 45, 0, 40, 0, 45, 0, 40, 0, 38, 0, 45, 0,
          38, 0, 45, 0, 43, 0, 50, 0, 45, 0, 40, 0, 38, 0, 45, 0,
          43, 0, 50, 0, 38, 0, 45, 0, 43, 0, 50, 0, 45, 0, 40, 0,
          38, 0, 45, 0, 43, 0, 50, 0, 45, 0, 40, 0, 38, 0, 45, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'H', 0, 0, 0, 'H', 0, 'K', 0, 'H', 0, 0, 0, 'H', 0,
      'K', 0, 'H', 0, 0, 0, 'H', 0, 'K', 0, 'H', 0, 0, 0, 'H', 0,
      'K', 0, 'H', 0, 0, 0, 'H', 0, 'K', 0, 'H', 0, 0, 0, 'H', 0,
      'K', 0, 'H', 0, 0, 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
    ],
  },

  // 6. Wild Pokémon Battle (96 steps, loopStart: 32) — Urgent chromatic intro -> frantic E-minor GBA battle
  battle: {
    stepSec: 0.11,
    loopStart: 32,
    drumGain: 0.95,
    channels: [
      {
        inst: 'pulse25',
        gain: 0.088,
        notes: [
          // Urgent Chromatic Intro (32)
          83, 82, 81, 80, 79, 78, 77, 76, 75, 74, 73, 72, 71, 70, 69, 68,
          67, 71, 74, 79, 76, '-', 0, 0, 66, 70, 73, 78, 75, '-', 0, 0,
          // Main Battle Lead (64)
          64, 67, 71, 76, 74, 71, 72, 71, 64, 67, 71, 79, 78, 76, 74, 71,
          72, 74, 76, 79, 77, 76, 74, 72, 71, 72, 74, 76, 74, 71, 69, 67,
          64, 67, 71, 76, 79, 78, 76, 74, 72, 76, 79, 84, 83, 81, 79, 76,
          74, 72, 71, 69, 71, 72, 74, 78, 76, '-', 79, '-', 76, '-', 0, 0,
        ],
      },
      {
        inst: 'brass',
        gain: 0.075,
        notes: [
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          64, '-', '-', '-', 64, '-', 0, 0, 63, '-', '-', '-', 63, '-', 0, 0,
          52, '-', 59, '-', 64, '-', 59, '-', 52, '-', 59, '-', 67, '-', 66, '-',
          60, '-', 64, '-', 67, '-', 64, '-', 59, '-', 62, '-', 67, '-', 62, '-',
          64, '-', 67, '-', 71, '-', 67, '-', 60, '-', 64, '-', 72, '-', 71, '-',
          62, '-', 66, '-', 69, '-', 66, '-', 64, '-', 67, '-', 64, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.044,
        gate: 0.72,
        notes: [
          71, 70, 69, 68, 67, 66, 65, 64, 63, 62, 61, 60, 59, 58, 57, 56,
          55, 59, 62, 67, 64, '-', 0, 0, 54, 58, 61, 66, 63, '-', 0, 0,
          52, 55, 59, 64, 52, 55, 59, 64, 52, 55, 59, 64, 55, 59, 62, 67,
          48, 52, 55, 60, 48, 52, 55, 60, 50, 54, 57, 62, 55, 59, 62, 67,
          52, 55, 59, 64, 52, 55, 59, 64, 48, 52, 55, 60, 48, 52, 55, 60,
          50, 54, 57, 62, 50, 54, 57, 62, 52, 55, 59, 64, 52, 55, 59, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.115,
        notes: [
          40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40,
          40, 52, 40, 52, 40, 0, 40, 0, 39, 51, 39, 51, 39, 0, 47, 0,
          40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 40, 52, 43, 55, 43, 55,
          36, 48, 36, 48, 36, 48, 36, 48, 38, 50, 38, 50, 43, 55, 43, 55,
          40, 52, 40, 52, 40, 52, 40, 52, 36, 48, 36, 48, 36, 48, 36, 48,
          38, 50, 38, 50, 47, 59, 47, 59, 40, 52, 40, 52, 40, 0, 47, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'S', 0, 'K', 0, 'S', 'S', 'K', 'S', 'K', 'S', 'S', 'S', 'S', 'S',
      'O', 0, 'S', 0, 'K', 0, 'S', 0, 'O', 0, 'S', 0, 'K', 'S', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'S', 'S', 'O',
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'K', 'S', 'O', 0, 'S', 'S',
    ],
  },

  // 7. Trainer / Rival Battle (96 steps, loopStart: 16) — Syncopated horn intro -> dual-pulse C-minor duel
  trainer: {
    stepSec: 0.115,
    loopStart: 16,
    drumGain: 0.95,
    channels: [
      {
        inst: 'pulse25',
        gain: 0.085,
        notes: [
          // Intro (16)
          60, 0, 63, 0, 67, '-', 0, 63, 62, 0, 65, 0, 67, '-', '-', 0,
          // Main Duel (80)
          72, '-', 75, 74, 72, 70, 68, 67, 68, 70, 72, 75, 74, '-', 71, 0,
          72, '-', 75, 74, 72, 75, 79, 77, 75, 74, 72, 70, 74, '-', '-', 0,
          75, '-', 79, 77, 75, 74, 72, 70, 68, '-', 72, 75, 74, '-', 71, 0,
          72, 75, 79, 84, 83, 79, 77, 75, 74, 75, 77, 79, 77, 75, 74, 71,
          72, '-', 79, '-', 75, '-', 72, 74, 75, 74, 72, 71, 72, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse50',
        gain: 0.055,
        notes: [
          0, 67, 0, 72, 0, 75, 0, 72, 0, 67, 0, 71, 74, 79, 83, 0,
          60, '-', 63, 62, 60, 58, 56, 55, 56, 58, 60, 63, 62, '-', 59, 0,
          60, '-', 63, 62, 60, 63, 67, 65, 63, 62, 60, 58, 62, '-', '-', 0,
          63, '-', 67, 65, 63, 62, 60, 58, 56, '-', 60, 63, 62, '-', 59, 0,
          60, 63, 67, 72, 71, 67, 65, 63, 62, 63, 65, 67, 65, 63, 62, 59,
          60, '-', 67, '-', 63, '-', 60, 62, 63, 62, 60, 59, 60, '-', 0, 0,
        ],
      },
      {
        inst: 'brass',
        gain: 0.088,
        notes: [
          72, 0, 75, 0, 79, '-', 0, 75, 74, 0, 77, 0, 79, '-', '-', 0,
          60, '-', 0, 0, 67, '-', 0, 0, 68, '-', 0, 0, 67, '-', 71, 0,
          60, '-', 0, 0, 72, '-', 0, 0, 70, '-', 0, 0, 71, '-', 67, 0,
          63, '-', 0, 0, 70, '-', 0, 0, 68, '-', 0, 0, 71, '-', 74, 0,
          72, '-', 0, 0, 71, '-', 0, 0, 68, '-', 70, '-', 71, '-', 74, 0,
          72, '-', 75, '-', 72, '-', 67, 0, 68, '-', 71, '-', 72, '-', 0, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.115,
        notes: [
          36, 0, 36, 0, 36, 0, 43, 0, 38, 0, 38, 0, 43, 47, 50, 0,
          36, 48, 36, 48, 36, 48, 36, 48, 44, 56, 44, 56, 43, 55, 43, 55,
          36, 48, 36, 48, 36, 48, 36, 48, 39, 51, 39, 51, 43, 55, 43, 55,
          39, 51, 39, 51, 46, 58, 46, 58, 44, 56, 44, 56, 43, 55, 43, 55,
          36, 48, 36, 48, 43, 55, 43, 55, 44, 56, 46, 58, 43, 55, 43, 55,
          36, 48, 36, 48, 39, 51, 36, 48, 44, 56, 43, 55, 36, 48, 36, 0,
        ],
      },
    ],
    drums: [
      'O', 0, 'S', 0, 'K', 'S', 'S', 0, 'K', 0, 'S', 0, 'S', 'S', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'S', 'O', 0, 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'O',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'S', 'K', 'S', 'O', 0, 'S', 'S',
    ],
  },

  // 8. Gym Leader / Champion / Mewtwo Battle (128 steps, loopStart: 32) — Dramatic F#-minor GBA climax
  gym: {
    stepSec: 0.105,
    loopStart: 32,
    drumGain: 1.0,
    channels: [
      {
        inst: 'brass',
        gain: 0.095,
        notes: [
          // Intro Fanfare (32)
          66, '-', 69, '-', 73, '-', 78, '-', 77, '-', 73, '-', 72, '-', 0, 0,
          66, '-', 71, '-', 74, '-', 78, '-', 77, '-', 73, 77, 78, '-', 0, 0,
          // Soaring Climax Loop (96)
          66, '-', 69, 73, 78, '-', 77, 76, 74, '-', 73, 71, 73, '-', '-', 0,
          66, '-', 69, 73, 81, '-', 79, 78, 76, '-', 74, 73, 74, '-', '-', 0,
          78, '-', 76, 74, 73, '-', 71, 69, 71, '-', 73, 74, 73, '-', 69, 0,
          74, '-', 76, 78, 76, '-', 74, 73, 71, '-', 73, 74, 73, '-', 77, 0,
          78, '-', 81, 80, 78, 76, 74, 73, 74, 76, 78, 81, 80, '-', 77, 0,
          78, '-', 73, '-', 74, '-', 71, '-', 73, 74, 76, 77, 78, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse25',
        gain: 0.072,
        notes: [
          78, 73, 69, 66, 78, 73, 69, 66, 77, 73, 72, 69, 73, 72, 69, 66,
          78, 74, 71, 66, 78, 74, 71, 66, 77, 73, 69, 66, 73, 77, 81, 0,
          78, '-', 73, 69, 66, '-', 73, 72, 71, '-', 69, 67, 69, '-', '-', 0,
          78, '-', 73, 69, 76, '-', 74, 73, 71, '-', 69, 67, 71, '-', '-', 0,
          74, '-', 73, 71, 69, '-', 67, 66, 67, '-', 69, 71, 69, '-', 66, 0,
          71, '-', 73, 74, 73, '-', 71, 69, 67, '-', 69, 71, 69, '-', 73, 0,
          73, '-', 76, 74, 73, 71, 69, 67, 71, 73, 74, 76, 77, '-', 73, 0,
          73, '-', 69, '-', 71, '-', 67, '-', 69, 71, 73, 73, 73, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.044,
        gate: 0.72,
        notes: [
          54, 57, 61, 66, 54, 57, 61, 66, 53, 57, 61, 65, 53, 57, 61, 65,
          54, 59, 62, 66, 54, 59, 62, 66, 53, 57, 61, 65, 53, 57, 61, 0,
          54, 57, 61, 66, 54, 57, 61, 66, 50, 54, 57, 62, 49, 53, 56, 61,
          54, 57, 61, 66, 54, 57, 61, 66, 52, 56, 59, 64, 50, 54, 57, 62,
          50, 54, 57, 62, 45, 49, 52, 57, 47, 50, 54, 59, 54, 57, 61, 66,
          50, 54, 57, 62, 52, 56, 59, 64, 47, 50, 54, 59, 49, 53, 56, 61,
          54, 57, 61, 66, 52, 56, 59, 64, 50, 54, 57, 62, 49, 53, 56, 61,
          54, 57, 61, 66, 50, 54, 57, 62, 49, 53, 56, 61, 54, 57, 61, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.115,
        notes: [
          42, 42, 54, 42, 42, 54, 42, 54, 41, 41, 53, 41, 41, 53, 41, 53,
          42, 42, 54, 42, 42, 54, 42, 54, 41, 41, 53, 41, 49, 49, 49, 0,
          42, 42, 54, 42, 42, 42, 54, 42, 38, 38, 50, 38, 37, 37, 49, 37,
          42, 42, 54, 42, 42, 42, 54, 42, 40, 40, 52, 40, 38, 38, 50, 38,
          38, 38, 50, 38, 45, 45, 57, 45, 47, 47, 59, 47, 42, 42, 54, 42,
          38, 38, 50, 38, 40, 40, 52, 40, 47, 47, 59, 47, 37, 37, 49, 37,
          42, 42, 54, 42, 40, 40, 52, 40, 38, 38, 50, 38, 37, 37, 49, 37,
          42, 54, 42, 54, 38, 50, 38, 50, 37, 49, 37, 49, 42, 0, 54, 0,
        ],
      },
    ],
    drums: [
      'O', 0, 'S', 0, 'K', 'K', 'S', 'H', 'K', 0, 'S', 'H', 'K', 'S', 'S', 'S',
      'O', 0, 'S', 0, 'K', 'K', 'S', 'H', 'K', 'S', 'K', 'S', 'S', 'S', 'O', 0,
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'O',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'S',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'O',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'S',
      'K', 'S', 'K', 'S', 'K', 'S', 'K', 'S', 'K', 'S', 'S', 'S', 'O', 0, 'S', 'S',
    ],
  },

  // 9. Victory Fanfare / Hall of Fame (96 steps, loopStart: 32) — Triumphant trumpet fanfare -> victory march
  victory: {
    stepSec: 0.14,
    loopStart: 32,
    drumGain: 0.88,
    channels: [
      {
        inst: 'brass',
        gain: 0.098,
        notes: [
          // Fanfare Intro (32)
          72, 76, 79, 84, '-', '-', 79, 84, '-', '-', 0, 0, 77, 79, 81, 83,
          84, '-', '-', '-', 79, '-', 84, '-', 88, '-', '-', '-', 0, 0, 0, 0,
          // Uplifting Victory Loop (64)
          76, '-', 79, '-', 84, '-', 79, 76, 77, '-', 81, '-', 79, '-', 74, 0,
          76, '-', 72, 76, 79, '-', 76, 72, 74, '-', 76, 74, 71, '-', 67, 0,
          76, '-', 79, '-', 84, '-', 81, 79, 77, '-', 79, 81, 79, '-', 76, 0,
          74, 76, 77, 79, 81, 79, 77, 76, 74, '-', 79, '-', 72, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse25',
        gain: 0.068,
        notes: [
          60, 64, 67, 72, '-', '-', 67, 72, '-', '-', 0, 0, 69, 71, 72, 74,
          76, '-', '-', '-', 72, '-', 76, '-', 79, '-', '-', '-', 0, 0, 79, 74,
          72, '-', 76, '-', 79, '-', 76, 72, 69, '-', 77, '-', 74, '-', 71, 0,
          72, '-', 67, 72, 76, '-', 72, 67, 69, '-', 71, 69, 67, '-', 62, 0,
          72, '-', 76, '-', 79, '-', 77, 76, 72, '-', 74, 77, 76, '-', 72, 0,
          69, 71, 72, 74, 77, 76, 74, 72, 71, '-', 74, '-', 67, '-', 0, 0,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.04,
        gate: 0.7,
        notes: [
          0, 0, 0, 72, 76, 79, 84, 79, 76, 72, 0, 0, 65, 69, 72, 77,
          72, 76, 79, 84, 79, 76, 79, 84, 72, 76, 79, 84, 88, 84, 79, 0,
          60, 64, 67, 72, 60, 64, 67, 72, 65, 69, 72, 77, 55, 59, 62, 67,
          60, 64, 67, 72, 60, 64, 67, 72, 62, 65, 69, 74, 55, 59, 62, 67,
          60, 64, 67, 72, 60, 64, 67, 72, 65, 69, 72, 77, 60, 64, 67, 72,
          62, 65, 69, 74, 65, 69, 72, 77, 55, 59, 62, 67, 60, 64, 67, 0,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.105,
        notes: [
          48, 0, 55, 0, 48, 0, 55, 0, 48, 55, 48, 0, 41, 43, 45, 47,
          48, 0, 55, 0, 48, 0, 55, 0, 48, 0, 55, 0, 48, 0, 43, 0,
          48, 0, 55, 0, 48, 0, 55, 0, 41, 0, 48, 0, 43, 0, 55, 0,
          48, 0, 55, 0, 48, 0, 55, 0, 45, 0, 52, 0, 43, 0, 55, 0,
          48, 0, 55, 0, 48, 0, 55, 0, 41, 0, 48, 0, 48, 0, 55, 0,
          41, 0, 48, 0, 43, 0, 55, 0, 43, 0, 55, 43, 48, 0, 48, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'S', 0, 'O', 0, 'S', 'S', 'O', 0, 0, 0, 'K', 'S', 'S', 'S',
      'O', 0, 'S', 0, 'K', 0, 'S', 0, 'O', 0, 'S', 0, 'S', 'S', 'S', 'S',
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 0, 'H', 0, 'S', 0, 'H', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 0, 'H', 0, 'S', 'S', 'O', 0,
      'K', 0, 'H', 0, 'S', 0, 'H', 'S', 'K', 0, 'H', 0, 'S', 0, 'H', 0,
      'K', 0, 'S', 0, 'K', 0, 'S', 0, 'K', 'S', 'S', 'S', 'O', 0, 'H', 0,
    ],
  },

  // 10. Evolution Suspense Theme (64 steps, loopStart: 0) — Rising GBA chiptune pulse arpeggios
  evo: {
    stepSec: 0.125,
    loopStart: 0,
    drumGain: 0.72,
    channels: [
      {
        inst: 'pulse25',
        gain: 0.082,
        gate: 0.8,
        notes: [
          60, 64, 67, 72, 60, 64, 67, 72, 62, 66, 69, 74, 62, 66, 69, 74,
          64, 68, 71, 76, 64, 68, 71, 76, 65, 69, 72, 77, 65, 69, 72, 77,
          67, 71, 74, 79, 67, 71, 74, 79, 69, 73, 76, 81, 69, 73, 76, 81,
          71, 75, 78, 83, 72, 76, 79, 84, 74, 78, 81, 86, 76, 79, 83, 88,
        ],
      },
      {
        inst: 'pulse12',
        gain: 0.048,
        gate: 0.72,
        notes: [
          72, 67, 64, 60, 72, 67, 64, 60, 74, 69, 66, 62, 74, 69, 66, 62,
          76, 71, 68, 64, 76, 71, 68, 64, 77, 72, 69, 65, 77, 72, 69, 65,
          79, 74, 71, 67, 79, 74, 71, 67, 81, 76, 73, 69, 81, 76, 73, 69,
          83, 78, 75, 71, 84, 79, 76, 72, 86, 81, 78, 74, 88, 83, 79, 76,
        ],
      },
      {
        inst: 'gbaBass',
        gain: 0.1,
        notes: [
          48, 0, 48, 0, 48, 0, 48, 0, 50, 0, 50, 0, 50, 0, 50, 0,
          52, 0, 52, 0, 52, 0, 52, 0, 53, 0, 53, 0, 53, 0, 53, 0,
          55, 0, 55, 0, 55, 0, 55, 0, 57, 0, 57, 0, 57, 0, 57, 0,
          59, 0, 59, 0, 60, 0, 60, 0, 62, 0, 62, 0, 64, 0, 64, 0,
        ],
      },
    ],
    drums: [
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0, 'K', 0, 'H', 0,
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'K', 'S', 'S', 'S', 'S', 'S',
    ],
  },
};

TRACKS.route = TRACKS.overworld;

const CRY_PROFILES = {
  pyrojoe: { wave: 'square', accent: 'triangle', steps: [[440, 0.09, 680], [660, 0.12, 520]] },
  blazojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.13, 460], [440, 0.19, 210]] },
  bulbajoe: { wave: 'triangle', accent: 'sine', steps: [[350, 0.08, 440], [430, 0.13, 380]] },
  florajoe: { wave: 'triangle', accent: 'sine', steps: [[410, 0.09, 620], [560, 0.14, 490], [660, 0.12, 540]] },
  aquajoe: { wave: 'sine', accent: 'triangle', steps: [[380, 0.08, 580], [520, 0.13, 420]] },
  hydrojoe: { wave: 'sawtooth', accent: 'sine', steps: [[210, 0.12, 340], [320, 0.2, 175]] },
  voltajoe: { wave: 'square', accent: 'triangle', steps: [[720, 0.06, 1140], [980, 0.09, 840]] },
  thundajoe: { wave: 'square', accent: 'sawtooth', steps: [[560, 0.06, 1260], [880, 0.06, 1380], [1080, 0.12, 740]] },
  bouldajoe: { wave: 'sawtooth', accent: 'triangle', steps: [[155, 0.12, 115], [130, 0.16, 105]] },
  titanojoe: { wave: 'sawtooth', accent: 'square', steps: [[112, 0.14, 78], [96, 0.22, 68]] },
  aerojoe: { wave: 'triangle', accent: 'sine', steps: [[580, 0.08, 920], [860, 0.13, 620]] },
  galejoe: { wave: 'square', accent: 'triangle', steps: [[490, 0.09, 980], [840, 0.16, 680]] },
  spectrajoe: { wave: 'triangle', accent: 'pulse25', steps: [[640, 0.08, 390], [560, 0.09, 310], [680, 0.13, 270]] },
  nidojoe: { wave: 'sawtooth', accent: 'square', steps: [[310, 0.08, 490], [420, 0.11, 240], [360, 0.14, 190]] },
  frostajoe: { wave: 'sine', accent: 'triangle', steps: [[760, 0.07, 1020], [960, 0.12, 860]] },
  psyjoe: { wave: 'sine', accent: 'triangle', steps: [[520, 0.09, 860], [660, 0.14, 990]] },
  magmajoe: { wave: 'sawtooth', accent: 'square', steps: [[180, 0.11, 270], [240, 0.18, 135]] },
  dracojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.1, 520], [480, 0.18, 360]] },
  omnijoe: { wave: 'triangle', accent: 'sine', steps: [[440, 0.1, 880], [660, 0.12, 1320], [880, 0.22, 1046]] },
};

function hashSpeciesId(id) {
  let h = 2166136261;
  const s = String(id || 'joe');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicMuted = false;
    this.musicVolume = 0.7;
    this.sfxVolume = 0.85;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.musicCompressor = null;

    this._waves = null;
    this._noiseBuffer = null;

    this.currentTrack = 'none';
    this._stepIndex = 0;
    this._nextNoteTime = 0;
    this._schedulerId = null;
  }

  _initWaves() {
    if (!this.ctx || this._waves) return;
    const duties = {
      pulse12: 0.125,
      pulse25: 0.25,
      pulse50: 0.5,
    };
    this._waves = {};
    for (const [name, duty] of Object.entries(duties)) {
      const { real, imag } = buildPulseWaveData(duty);
      this._waves[name] = this.ctx.createPeriodicWave(real, imag);
    }
  }

  _initNoiseBuffer() {
    if (!this.ctx || this._noiseBuffer) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buffer;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume * 0.65;
        this.musicGain.connect(this.ctx.destination);

        // GBA speaker warm lowpass roll-off -> gentle glue compressor -> musicGain
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 9200;
        this.musicFilter.Q.value = 0.7;

        this.musicCompressor = this.ctx.createDynamicsCompressor();
        this.musicCompressor.threshold.value = -16;
        this.musicCompressor.knee.value = 12;
        this.musicCompressor.ratio.value = 4;
        this.musicCompressor.attack.value = 0.005;
        this.musicCompressor.release.value = 0.12;

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1.0;
        this.musicBus.connect(this.musicFilter);
        this.musicFilter.connect(this.musicCompressor);
        this.musicCompressor.connect(this.musicGain);

        this._initWaves();
        this._initNoiseBuffer();
      }
    } else {
      this._initWaves();
      this._initNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'none' && !this.musicMuted && !this._schedulerId) {
      this._startScheduler();
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.musicMuted) {
      this._stopScheduler();
    } else if (this.currentTrack !== 'none') {
      this._startScheduler();
    }
  }

  setMusicVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.musicVolume = Math.max(0, Math.min(1, n));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  setSfxVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.sfxVolume = Math.max(0, Math.min(1, n));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : this.sfxVolume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  playMusic(trackName = 'none') {
    const next = TRACKS[trackName] ? trackName : 'none';
    if (next === this.currentTrack && (next === 'none' || this._schedulerId)) {
      return;
    }
    this.currentTrack = next;
    this._stepIndex = 0;
    this._stopScheduler();
    if (next === 'none') return;
    this.unlock();
    if (!this.musicMuted) {
      this._startScheduler();
    }
  }

  _stopScheduler() {
    if (this._schedulerId !== null) {
      clearInterval(this._schedulerId);
      this._schedulerId = null;
    }
  }

  _startScheduler() {
    if (typeof window === 'undefined' || !this.ctx || this._schedulerId !== null) return;
    if (!TRACKS[this.currentTrack]) return;
    this._nextNoteTime = this.ctx.currentTime + 0.04;
    this._schedulerId = setInterval(() => this._tickMusic(), 25);
  }

  _tickMusic() {
    if (!this.ctx || this.musicMuted || !TRACKS[this.currentTrack]) return;
    if (this.ctx.state === 'suspended') return;
    const track = TRACKS[this.currentTrack];
    const totalSteps = track.channels[0].notes.length;
    const loopStart = track.loopStart || 0;
    const lookAhead = 0.16;

    if (this._nextNoteTime < this.ctx.currentTime - 0.25) {
      this._nextNoteTime = this.ctx.currentTime + 0.02;
    }

    while (this._nextNoteTime < this.ctx.currentTime + lookAhead) {
      const idx = this._stepIndex % totalSteps;
      const t0 = Math.max(this.ctx.currentTime, this._nextNoteTime);

      for (let c = 0; c < track.channels.length; c++) {
        const ch = track.channels[c];
        const note = ch.notes[idx];
        if (typeof note === 'number' && note > 0) {
          let sustainSteps = 0;
          for (let k = idx + 1; k < ch.notes.length; k++) {
            const nxt = ch.notes[k];
            if (nxt === '-' || (typeof nxt === 'number' && nxt < 0)) {
              sustainSteps++;
            } else {
              break;
            }
          }
          const gate = ch.gate ?? 0.86;
          const dur = track.stepSec * (sustainSteps > 0 ? 1 + sustainSteps - 0.08 : gate);
          this._scheduleVoice(ch.inst, midiToFreq(note), t0, dur, ch.gain);
        }
      }

      if (track.drums) {
        const drum = track.drums[idx];
        if (drum && drum !== '-' && drum !== 0) {
          this._scheduleDrum(drum, t0, track.drumGain ?? 1.0);
        }
      }

      this._nextNoteTime += track.stepSec;
      this._stepIndex += 1;
      if (this._stepIndex >= totalSteps) {
        this._stepIndex = loopStart;
      }
    }
  }

  _applyWave(osc, waveName) {
    if (this._waves && this._waves[waveName]) {
      osc.setPeriodicWave(this._waves[waveName]);
    } else if (waveName === 'pulse12' || waveName === 'pulse25' || waveName === 'pulse50') {
      osc.type = 'square';
    } else {
      osc.type = waveName;
    }
  }

  _attachVibrato(targets, startTime, dur, rate = 5.4, cents = 5, delay = 0.08) {
    if (!this.ctx || dur < delay + 0.06) return;
    const t0 = Math.max(this.ctx.currentTime, startTime);
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(rate, t0);
    lfoGain.gain.setValueAtTime(0, t0);
    lfoGain.gain.setValueAtTime(0, t0 + delay);
    lfoGain.gain.linearRampToValueAtTime(cents, t0 + delay + 0.06);
    lfo.connect(lfoGain);
    for (let i = 0; i < targets.length; i++) {
      lfoGain.connect(targets[i]);
    }
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.03);
  }

  _scheduleVoice(inst, freq, startTime, dur, gainVal) {
    if (!this.ctx) return;
    const dest = this.musicBus || this.musicGain;
    if (!dest) return;

    const t0 = Math.max(this.ctx.currentTime, startTime);
    const d = Math.max(0.025, dur);
    const peak = Math.max(0.0005, gainVal);

    if (inst === 'brass') {
      // Signature GBA FireRed/Emerald Trumpet: detuned sawtooth + pulse25 through sweeping lowpass
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t0);
      this._applyWave(osc2, 'pulse25');
      osc2.frequency.setValueAtTime(freq, t0);
      osc2.detune.setValueAtTime(6, t0);

      const atk = Math.min(0.035, d * 0.25);
      const dec = Math.max(atk + 0.015, d * 0.85);
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.4, t0);
      filter.frequency.setValueAtTime(900, t0);
      filter.frequency.exponentialRampToValueAtTime(3400, t0 + atk);
      filter.frequency.exponentialRampToValueAtTime(1800, t0 + dec);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.018, d * 0.2));
      gain.gain.linearRampToValueAtTime(peak * 0.78, t0 + Math.min(0.06, d * 0.5));
      gain.gain.setValueAtTime(peak * 0.76, t0 + Math.max(0.061, d * 0.82));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      if (d >= 0.24) {
        this._attachVibrato([osc1.detune, osc2.detune], t0, d, 5.2, 4.5, 0.09);
      }

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + d + 0.02);
      osc2.stop(t0 + d + 0.02);
      return;
    }

    if (inst === 'flute' || inst === 'bell' || inst === 'harp') {
      const fund = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const fundGain = this.ctx.createGain();
      const harmGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      fund.type = 'triangle';
      fund.frequency.setValueAtTime(freq, t0);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, t0);

      fundGain.gain.value = 0.82;
      harmGain.gain.value = inst === 'bell' ? 0.28 : 0.18;

      const tailDur = inst === 'bell' ? Math.max(d, 0.26) : inst === 'harp' ? Math.max(d, 0.16) : d;

      master.gain.setValueAtTime(0.0001, t0);
      if (inst === 'flute') {
        const atk = Math.min(0.028, tailDur * 0.25);
        master.gain.linearRampToValueAtTime(peak, t0 + atk);
        master.gain.setValueAtTime(peak * 0.88, t0 + Math.max(atk + 0.005, tailDur * 0.78));
        master.gain.exponentialRampToValueAtTime(0.0001, t0 + tailDur);
        if (tailDur >= 0.25) {
          this._attachVibrato([fund.detune, harm.detune], t0, tailDur, 5.0, 5.0, 0.1);
        }
      } else {
        const atk = 0.005;
        master.gain.linearRampToValueAtTime(peak, t0 + atk);
        master.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.22), t0 + tailDur * 0.55);
        master.gain.exponentialRampToValueAtTime(0.0001, t0 + tailDur);
      }

      fund.connect(fundGain);
      harm.connect(harmGain);
      fundGain.connect(master);
      harmGain.connect(master);
      master.connect(dest);

      fund.start(t0);
      harm.start(t0);
      fund.stop(t0 + tailDur + 0.02);
      harm.stop(t0 + tailDur + 0.02);
      return;
    }

    if (inst === 'gbaBass') {
      const main = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const mainGain = this.ctx.createGain();
      const subGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      main.type = 'triangle';
      main.frequency.setValueAtTime(freq, t0);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(Math.max(28, freq * 0.5), t0);

      mainGain.gain.value = 0.82;
      subGain.gain.value = 0.52;

      master.gain.setValueAtTime(0.0001, t0);
      master.gain.linearRampToValueAtTime(peak, t0 + 0.006);
      master.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.55), t0 + Math.max(0.015, d * 0.6));
      master.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      main.connect(mainGain);
      sub.connect(subGain);
      mainGain.connect(master);
      subGain.connect(master);
      master.connect(dest);

      main.start(t0);
      sub.start(t0);
      main.stop(t0 + d + 0.02);
      sub.stop(t0 + d + 0.02);
      return;
    }

    // GBA PSG pulse channels: 'pulse25', 'pulse12', 'pulse50' (or fallback)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    this._applyWave(osc, inst);
    osc.frequency.setValueAtTime(freq, t0);

    const atk = 0.005;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + atk);
    if (inst === 'pulse12') {
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak * 0.42), t0 + Math.max(0.015, d * 0.55));
    } else {
      gain.gain.linearRampToValueAtTime(peak * 0.72, t0 + Math.min(0.045, d * 0.4));
      gain.gain.setValueAtTime(peak * 0.68, t0 + Math.max(0.046, d * 0.8));
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    osc.connect(gain);
    gain.connect(dest);

    if (inst === 'pulse25' && d >= 0.23) {
      this._attachVibrato([osc.detune], t0, d, 5.5, 5.0, 0.085);
    }

    osc.start(t0);
    osc.stop(t0 + d + 0.02);
  }

  _scheduleDrum(code, startTime, gainScale = 1.0) {
    if (!this.ctx) return;
    const dest = this.musicBus || this.musicGain;
    if (!dest) return;

    const t0 = Math.max(this.ctx.currentTime, startTime);

    if (code === 'K') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.11);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.24 * gainScale, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.15);
      return;
    }

    if (code === 'S') {
      if (this._noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2100, t0);
        filter.Q.setValueAtTime(0.8, t0);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t0);
        nGain.gain.linearRampToValueAtTime(0.135 * gainScale, t0 + 0.003);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(dest);
        src.start(t0, Math.random() * 0.4, 0.12);
        src.stop(t0 + 0.12);
      }

      const body = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(195, t0);
      body.frequency.exponentialRampToValueAtTime(95, t0 + 0.065);
      bGain.gain.setValueAtTime(0.0001, t0);
      bGain.gain.linearRampToValueAtTime(0.11 * gainScale, t0 + 0.003);
      bGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

      body.connect(bGain);
      bGain.connect(dest);
      body.start(t0);
      body.stop(t0 + 0.09);
      return;
    }

    if (code === 'H' && this._noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6800, t0);
      filter.Q.setValueAtTime(0.7, t0);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.065 * gainScale, t0 + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(t0, Math.random() * 0.5, 0.05);
      src.stop(t0 + 0.055);
      return;
    }

    if (code === 'O' && this._noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, t0);
      filter.Q.setValueAtTime(1.1, t0);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.105 * gainScale, t0 + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(t0, Math.random() * 0.3, 0.23);
      src.stop(t0 + 0.24);
    }
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.12, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t0 = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const d = Math.max(0.015, dur);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    this._applyWave(osc, type);
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + d);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainVal), t0 + Math.min(0.01, d * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + d + 0.02);
  }

  _bellTone(freq, dur, gainVal = 0.12, delay = 0) {
    this._tone(freq, dur, 'triangle', gainVal, delay);
    this._tone(freq * 2, dur * 0.85, 'sine', gainVal * 0.32, delay);
  }

  _noiseSfx(dur, filterType = 'bandpass', freq = 1800, q = 0.9, gainVal = 0.12, delay = 0) {
    if (this.muted || !this.ctx || !this._noiseBuffer) return;
    const t0 = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const d = Math.max(0.02, dur);
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainVal), t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    src.start(t0, Math.random() * 0.4, d + 0.01);
    src.stop(t0 + d + 0.02);
  }

  playSelect() {
    this.unlock();
    this._tone(880, 0.045, 'pulse25', 0.095, 0, 1320);
  }

  playDialog() {
    this.unlock();
    this._tone(740, 0.032, 'pulse12', 0.065, 0, 920);
  }

  playAlert() {
    this.unlock();
    this._tone(987.77, 0.065, 'pulse25', 0.105, 0);
    this._tone(1479.98, 0.15, 'pulse25', 0.115, 0.065);
  }

  playEncounter() {
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this._tone(f, 0.075, 'pulse25', 0.085, i * 0.048);
      this._tone(f * 0.5, 0.075, 'pulse12', 0.05, i * 0.048);
    });
    this._noiseSfx(0.22, 'bandpass', 2400, 0.8, 0.09, 0.02);
  }

  playHit() {
    this.unlock();
    this._noiseSfx(0.14, 'lowpass', 1400, 0.7, 0.16, 0);
    this._tone(210, 0.14, 'pulse50', 0.12, 0, 68);
  }

  playSuperEffective() {
    this.unlock();
    this._noiseSfx(0.18, 'bandpass', 2200, 0.8, 0.16, 0);
    this._tone(523.25, 0.09, 'pulse25', 0.12, 0, 880);
    this._tone(880, 0.18, 'pulse25', 0.13, 0.075, 1174.66);
  }

  playStatus() {
    this.unlock();
    this._tone(440, 0.1, 'pulse12', 0.085, 0, 310);
    this._tone(369.99, 0.14, 'triangle', 0.09, 0.075, 523.25);
  }

  playFaint() {
    this.unlock();
    this._tone(493.88, 0.14, 'pulse25', 0.105, 0, 277.18);
    this._tone(277.18, 0.28, 'sawtooth', 0.1, 0.12, 98);
  }

  playRun() {
    this.unlock();
    this._tone(523.25, 0.065, 'pulse12', 0.08, 0, 392);
    this._tone(392, 0.075, 'pulse12', 0.075, 0.06, 261.63);
    this._noiseSfx(0.12, 'highpass', 3200, 0.7, 0.06, 0.02);
  }

  playThrow() {
    this.unlock();
    this._tone(360, 0.15, 'pulse12', 0.09, 0, 960);
    this._tone(360, 0.15, 'sine', 0.08, 0, 780);
  }

  playWobble() {
    this.unlock();
    this._tone(280, 0.08, 'pulse12', 0.075, 0, 360);
    this._tone(330, 0.08, 'triangle', 0.085, 0.085, 220);
  }

  playCatchSuccess() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const delay = i * 0.095;
      const dur = i === 3 ? 0.32 : 0.13;
      this._tone(f, dur, 'pulse25', 0.095, delay);
      this._bellTone(f, dur + 0.04, 0.1, delay);
    });
  }

  playCatchFail() {
    this.unlock();
    this._noiseSfx(0.12, 'bandpass', 1500, 0.9, 0.1, 0);
    this._tone(330, 0.14, 'pulse50', 0.095, 0, 145);
  }

  playHeal() {
    this.unlock();
    // Classic 5-note GBA Pokémon Center restore jingle: B4, B4, B4, G#4, E5
    const notes = [493.88, 493.88, 493.88, 415.30, 659.25];
    const times = [0, 0.16, 0.32, 0.48, 0.66];
    const durs = [0.14, 0.14, 0.14, 0.16, 0.42];
    notes.forEach((f, i) => {
      this._bellTone(f, durs[i], 0.125, times[i]);
    });
  }

  playBuy() {
    this.unlock();
    this._tone(987.77, 0.075, 'pulse25', 0.09, 0);
    this._bellTone(1318.51, 0.2, 0.115, 0.07);
  }

  playLevelUp() {
    this.unlock();
    [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
      const dur = i === 4 ? 0.3 : 0.12;
      this._tone(f, dur, 'pulse25', 0.095, i * 0.075);
      this._bellTone(f, dur, 0.08, i * 0.075);
    });
  }

  playEvolve() {
    this.unlock();
    [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.16, 'pulse25', 0.1, i * 0.09);
      this._bellTone(f, 0.18, 0.085, i * 0.09);
    });
    this._bellTone(1318.51, 0.45, 0.12, 0.65);
  }

  playBadge() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51].forEach((f, i) => {
      const dur = i === 6 ? 0.46 : 0.13;
      this._tone(f, dur, 'pulse25', 0.1, i * 0.105);
      this._tone(f * 0.5, dur, 'sawtooth', 0.055, i * 0.105);
    });
  }

  playIntroChime() {
    this.unlock();
    // Sparkling GBA Game Joe shooting-star stinger chime
    const sparkle = [1567.98, 1318.51, 1046.5, 783.99];
    sparkle.forEach((f, i) => {
      this._tone(f, 0.08, 'pulse12', 0.075, i * 0.045);
    });
    this._bellTone(2093.0, 0.42, 0.125, 0.18);
    this._bellTone(1046.5, 0.38, 0.08, 0.21);
  }

  playCrit() {
    this.unlock();
    this._noiseSfx(0.16, 'bandpass', 2600, 0.7, 0.18, 0);
    this._tone(180, 0.12, 'sawtooth', 0.14, 0, 58);
    this._tone(659.25, 0.08, 'pulse25', 0.12, 0.015, 1046.5);
    this._tone(1046.5, 0.18, 'pulse25', 0.12, 0.08, 1479.98);
  }

  playMenuOpen() {
    this.unlock();
    this._tone(587.33, 0.045, 'pulse25', 0.08, 0);
    this._tone(880.0, 0.075, 'pulse25', 0.09, 0.04);
  }

  playHallOfFame() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.55 : 0.14;
      this._tone(f, dur, 'pulse25', 0.095, i * 0.105);
      this._bellTone(f, dur, 0.09, i * 0.105);
    });
    this._tone(261.63, 0.35, 'pulse50', 0.075, 0);
    this._tone(392.0, 0.35, 'pulse50', 0.075, 0.32);
    this._tone(523.25, 0.65, 'pulse50', 0.09, 0.74);
  }

  playPoisonTick() {
    this.unlock();
    this._tone(195, 0.08, 'sawtooth', 0.095, 0, 140);
    this._tone(155, 0.11, 'pulse12', 0.08, 0.075, 105);
  }

  playItemfinderPing() {
    this.unlock();
    this._tone(1174.66, 0.065, 'pulse12', 0.09, 0, 1567.98);
    this._bellTone(1567.98, 0.14, 0.1, 0.08);
  }

  playSlotSpin() {
    this.unlock();
    this._tone(680, 0.035, 'pulse12', 0.07, 0, 920);
  }

  playSlotWin() {
    this.unlock();
    const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.38 : 0.095;
      this._tone(f, dur, 'pulse25', 0.09, i * 0.072);
      this._bellTone(f, dur, 0.085, i * 0.072);
    });
  }

  playLedgeHop() {
    this.unlock();
    this._tone(260, 0.1, 'pulse25', 0.09, 0, 580);
    this._tone(185, 0.065, 'triangle', 0.08, 0.115, 110);
  }

  playBlackout() {
    this.unlock();
    const notes = [392.0, 349.23, 311.13, 261.63, 196.0];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.44 : 0.15;
      this._tone(f, dur, 'pulse50', 0.08, i * 0.13, f * 0.92);
      this._tone(f, dur, 'triangle', 0.09, i * 0.13, f * 0.92);
    });
  }

  playCreatureCry(speciesId) {
    this.unlock();
    if (this.muted || !this.ctx) return;

    const key = String(speciesId || '').toLowerCase();
    let profile = CRY_PROFILES[key];

    if (!profile) {
      const h = hashSpeciesId(key);
      const waves = ['square', 'triangle', 'sawtooth', 'sine'];
      const base = 180 + (h % 480);
      const mid = base * (0.75 + ((h >> 8) % 80) / 100);
      const end = base * (0.65 + ((h >> 16) % 95) / 100);
      profile = {
        wave: waves[h % waves.length],
        accent: waves[(h >> 2) % waves.length],
        steps: [
          [base, 0.09, mid],
          [mid * 1.08, 0.14, end],
        ],
      };
    }

    let offset = 0;
    profile.steps.forEach(([startFreq, dur, slideFreq], i) => {
      const wave = i % 2 === 0 ? profile.wave : profile.accent;
      this._tone(startFreq, dur, wave, 0.11, offset, slideFreq);
      if (key === 'omnijoe') {
        this._tone(startFreq * 1.5, dur, 'sine', 0.06, offset, slideFreq * 1.5);
      }
      offset += dur * 0.78;
    });
  }
}

export { TRACKS, CRY_PROFILES };
export const audio = new SoundEngine();
