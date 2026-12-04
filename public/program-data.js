// Structured 12-week vertical jump & plyometrics plan tailored for a 6'4" casual basketball player.
// Effort levels: 'soft' (Warm-up), 'controlled' (Form/Tempo), 'high' (Explosive ~85-90%), 'max' (100% Max Effort)

const DEFAULT_PROGRAM = {
  athleteProfile: {
    unitSystem: 'imperial',
    heightInches: 76,
    standingReachInches: 100,
    rimHeightInches: 120,
    targetSessionsPerWeek: 3,
    minWeeklyMinutes: 75,
    optimalWeeklyMinutesMax: 165,
    overtrainingWeeklyMinutes: 220,
    optimalWeeklyContactsMax: 300,
    overtrainingWeeklyContacts: 360
  },
  basketballSchedule: {
    enabled: true,
    label: 'Basketball Practice',
    days: [2, 4], // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
    startTime: '20:00',
    endTime: '21:30',
    estimatedContacts: 90,
    cancelledDates: [],
    cancelledWeeks: []
  },
  equipment: [
    {
      id: 'weighted-vest',
      name: 'Weighted Vest',
      category: 'load',
      configType: 'vest',
      owned: false,
      description: 'Torso load for progressive strength & controlled plyo progressions.',
      config: {
        preset: 'domyos-6-10',
        label: 'Domyos 6–10 kg',
        baseKg: 6,
        plateKg: 1,
        plateCount: 4
      }
    },
    {
      id: 'resistance-band',
      name: 'Resistance Band',
      category: 'band',
      configType: 'bands',
      owned: false,
      description: 'Used for Isometric Spanish Squats, warm-ups & tendon armor.',
      config: {
        levels: ['heavy']
      }
    },
    {
      id: 'dumbbells',
      name: 'Dumbbells',
      category: 'load',
      configType: 'dumbbells',
      owned: false,
      description: 'Loads Bulgarian split squats, single-leg RDLs & calf raises.',
      config: {
        style: 'adjustable',
        maxKg: 15
      }
    },
    {
      id: 'plyo-box',
      name: 'Plyo Box / Sturdy Bench',
      category: 'surface',
      configType: 'box',
      owned: false,
      description: 'Used for box jumps, low-box depth jumps & split squats.',
      config: {
        heights: ['low', 'medium']
      }
    },
    {
      id: 'basketball',
      name: 'Basketball & Hoop',
      category: 'court',
      configType: 'court',
      owned: false,
      description: 'Used for max approach rim touches & pickup runs.',
      config: {
        items: ['ball', 'rim-10ft']
      }
    },
    {
      id: 'pullup-bar',
      name: 'Pull-up Bar',
      category: 'other',
      configType: 'bar',
      owned: false,
      description: 'Used for hanging knee raises & core bracing.',
      config: {
        location: 'home'
      }
    },
    {
      id: 'weight-plates',
      name: 'Weight Plates / Kettlebell',
      category: 'load',
      configType: 'plates',
      owned: false,
      description: 'Optional extra load for Spanish squats, hinges & calf raises.',
      config: {
        maxKg: 10
      }
    }
  ],
  phases: [
    {
      id: 'phase-1',
      name: 'Tendon Armor & Landing',
      weeks: 'Weeks 1–4',
      focus: 'Tendon stiffness, quiet landings, single-leg control.',
      targetWeeklyMinutes: '95–125 min',
      targetContactsPerSession: '55–75'
    },
    {
      id: 'phase-2',
      name: 'Force & Elasticity',
      weeks: 'Weeks 5–8',
      focus: 'Rhythmic bounds, box jumps, explosive strength.',
      targetWeeklyMinutes: '115–145 min',
      targetContactsPerSession: '75–100'
    },
    {
      id: 'phase-3',
      name: 'Peak Bounce & Dunk',
      weeks: 'Weeks 9–12',
      focus: 'Low-box depth jumps and max rim approaches.',
      targetWeeklyMinutes: '110–140 min',
      targetContactsPerSession: '65–90'
    }
  ],
  workouts: [
    {
      id: 'day-a',
      code: 'Day A',
      title: 'Two-Foot Elasticity',
      targetMinutes: 40,
      recommendedRestDayAfter: true,
      exercises: [
        {
          id: 'ex-ankle-rocks',
          name: 'Knee-to-Wall Ankle Rocks',
          effort: 'soft',
          sets: 2,
          reps: '10 / side',
          restSec: 0,
          contacts: 0,
          muscles: { primary: ['ankles', 'calves'], secondary: ['tibialis'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'SMOOTH & CONTROLLED: Keep heel flat on the floor and gently drive knee over toes toward the wall. No rushing — just open up ankle range.',
          link: 'https://www.youtube.com/results?search_query=knee+to+wall+ankle+mobility+drill'
        },
        {
          id: 'ex-wgs',
          name: 'World\'s Greatest Stretch',
          effort: 'soft',
          sets: 1,
          reps: '5 / side',
          restSec: 0,
          contacts: 0,
          muscles: { primary: ['hipFlexors', 'glutes', 'hamstrings'], secondary: ['core', 'upperBack'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'SMOOTH & CONTROLLED: Deep lunge, drop inside elbow toward ankle, then rotate chest and reach up. Hold 2s at the top.',
          link: 'https://www.youtube.com/results?search_query=worlds+greatest+stretch+form'
        },
        {
          id: 'ex-a-skips-a',
          name: 'A-Skips',
          effort: 'soft',
          sets: 2,
          reps: '20m',
          restSec: 30,
          contacts: 0,
          muscles: { primary: ['calves', 'hipFlexors'], secondary: ['quads', 'hamstrings', 'ankles'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'QUICK & RHYTHMIC (Warm-up): Light springy skips, pull toes up, stay tall and bouncy — wake up feet without going max effort.',
          link: 'https://www.youtube.com/results?search_query=a+skips+warmup+form+basketball'
        },
        {
          id: 'ex-pogo-hops',
          name: 'Stiff-Ankle Pogo Hops',
          effort: 'high',
          sets: 3,
          reps: '12 reps',
          restSec: 60,
          contacts: 36,
          muscles: { primary: ['calves', 'ankles'], secondary: ['tibialis', 'quads'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'BOTH — QUICK & TALL (Stiff bounce): Minimal time on the ground AND pop up as tall as you can off the balls of your feet. Toes up mid-air, minimal knee bend. Keep reps sharp (10–15 quality reps > 40 tired ones).',
          link: 'https://www.youtube.com/results?search_query=pogo+hops+plyometrics+form+vertical+jump'
        },
        {
          id: 'ex-snap-downs',
          name: 'Altitude Snap Downs',
          effort: 'controlled',
          sets: 3,
          reps: '5 reps',
          restSec: 75,
          contacts: 15,
          muscles: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves', 'core'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'QUICK DROP, STICK QUIET: Reach tall on tiptoes, snap fast into a silent quarter-squat, hold 2s. Quality over reps (5–8 crisp reps) — trains braking force for a harder takeoff.',
          link: 'https://www.youtube.com/results?search_query=snap+downs+plyometric+landing+mechanics'
        },
        {
          id: 'ex-box-jump',
          name: 'Countermovement Box Jump',
          effort: 'max',
          sets: 4,
          reps: '4 reps',
          restSec: 120,
          contacts: 16,
          muscles: { primary: ['quads', 'glutes', 'calves'], secondary: ['hamstrings', 'core'] },
          requiredEquipment: ['plyo-box'],
          optionalLoad: ['weighted-vest'],
          cues: 'TALL (100% Max Height): Jump for max head height, not max knee tuck. Reset fully between reps (4–5 max-intent jumps, full 2 min rest) and step down one foot at a time.',
          link: 'https://www.youtube.com/results?search_query=proper+box+jump+form+vertical+jump+step+down'
        },
        {
          id: 'ex-spanish-squat',
          name: 'Isometric Spanish Squat',
          effort: 'controlled',
          sets: 3,
          reps: '40s hold',
          restSec: 90,
          contacts: 0,
          muscles: { primary: ['quads'], secondary: ['glutes', 'core'] },
          requiredEquipment: ['resistance-band'],
          optionalLoad: ['dumbbells', 'weight-plates', 'weighted-vest'],
          cues: 'CONTROLLED HOLD (Add DB/plate when comfy): Vertical shins, sit to ~70° knee angle. Quad burn is normal; sharp knee pain is not. Hold a dumbbell at your chest once 40s feels easy.',
          link: 'https://www.youtube.com/results?search_query=spanish+squat+isometric+patellar+tendon'
        },
        {
          id: 'ex-calf-raise',
          name: 'Single-Leg Bent-Knee Calf Raise',
          effort: 'controlled',
          sets: 3,
          reps: '12 / side',
          restSec: 60,
          contacts: 0,
          muscles: { primary: ['calves'], secondary: ['ankles'] },
          requiredEquipment: [],
          optionalLoad: ['dumbbells', 'weighted-vest', 'weight-plates'],
          cues: 'CONTROLLED DOWN, FAST UP (Add DB when comfy): Keep knee slightly bent the whole time to load the soleus. Slow 2s down, fast drive up. Hold a dumbbell once 12–15 reps feel easy.',
          link: 'https://www.youtube.com/results?search_query=bent+knee+single+leg+calf+raise+soleus'
        }
      ]
    },
    {
      id: 'day-b',
      code: 'Day B',
      title: 'Unilateral Power',
      targetMinutes: 38,
      recommendedRestDayAfter: true,
      exercises: [
        {
          id: 'ex-hip-airplanes',
          name: 'Hip Airplanes',
          effort: 'soft',
          sets: 2,
          reps: '6 / side',
          restSec: 0,
          contacts: 0,
          muscles: { primary: ['glutes', 'hipFlexors'], secondary: ['hamstrings', 'core'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'SMOOTH & CONTROLLED: Hinge on one leg (hold wall for balance) and slowly open and close your hips to unlock hip rotation.',
          link: 'https://www.youtube.com/results?search_query=hip+airplanes+exercise+form'
        },
        {
          id: 'ex-glute-bridge',
          name: 'Glute Bridges',
          effort: 'soft',
          sets: 2,
          reps: '12 reps',
          restSec: 30,
          contacts: 0,
          muscles: { primary: ['glutes'], secondary: ['hamstrings', 'core'] },
          requiredEquipment: [],
          optionalLoad: ['weight-plates', 'dumbbells'],
          cues: 'CONTROLLED (Warm-up): Drive through heels, squeeze glutes hard at the top for 1s without arching lower back.',
          link: 'https://www.youtube.com/results?search_query=glute+bridge+proper+form+activation'
        },
        {
          id: 'ex-lateral-lunges',
          name: 'Bodyweight Lateral Lunges',
          effort: 'soft',
          sets: 2,
          reps: '6 / side',
          restSec: 0,
          contacts: 0,
          muscles: { primary: ['adductors', 'quads', 'glutes'], secondary: ['hamstrings'] },
          requiredEquipment: [],
          optionalLoad: ['dumbbells', 'weighted-vest'],
          cues: 'SMOOTH & CONTROLLED: Sit hips back into the working leg while keeping the opposite leg straight. Open up groin and hips.',
          link: 'https://www.youtube.com/results?search_query=bodyweight+lateral+lunge+warmup+form'
        },
        {
          id: 'ex-broad-jump',
          name: 'Standing Broad Jump',
          effort: 'max',
          sets: 4,
          reps: '3 reps',
          restSec: 120,
          contacts: 12,
          muscles: { primary: ['glutes', 'quads', 'hamstrings'], secondary: ['calves', 'core'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'MAX DISTANCE (100% Intent): Explode forward with full arm swing. Stick the landing, walk back, and reset fully — 3 max-effort reps beat sloppy high reps.',
          link: 'https://www.youtube.com/results?search_query=standing+broad+jump+technique+plyometrics'
        },
        {
          id: 'ex-skater-bounds',
          name: 'Lateral Skater Bounds',
          effort: 'high',
          sets: 3,
          reps: '6 / side',
          restSec: 90,
          contacts: 36,
          muscles: { primary: ['glutes', 'quads', 'adductors'], secondary: ['calves', 'ankles'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'BOTH — FAR & QUICK (Explosive): Push hard side-to-side for distance; stick each single-leg landing cleanly for 1s before firing back.',
          link: 'https://www.youtube.com/results?search_query=lateral+skater+bounds+basketball+plyometrics'
        },
        {
          id: 'ex-bss',
          name: 'Bulgarian Split Squat',
          effort: 'high',
          sets: 3,
          reps: '6–8 / side',
          restSec: 90,
          contacts: 0,
          muscles: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'adductors', 'core'] },
          requiredEquipment: ['plyo-box'],
          optionalLoad: ['dumbbells', 'weighted-vest'],
          cues: 'SLOW DOWN, FAST UP (Add dumbbells once comfy!): Lower 2–3s with control, then explode up fast. Holding dumbbells here is one of the fastest ways to raise your jump ceiling.',
          link: 'https://www.youtube.com/results?search_query=bulgarian+split+squat+vertical+jump+athletes'
        },
        {
          id: 'ex-rdl',
          name: 'Single-Leg RDL',
          effort: 'controlled',
          sets: 3,
          reps: '8 / side',
          restSec: 75,
          contacts: 0,
          muscles: { primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'core', 'ankles'] },
          requiredEquipment: [],
          optionalLoad: ['dumbbells', 'weight-plates', 'weighted-vest'],
          cues: 'CONTROLLED DOWN, SNAP UP (Add dumbbell once comfy): Hinge at hips with soft front knee, then snap hips through fast at the top. Load with a dumbbell as soon as balance feels solid.',
          link: 'https://www.youtube.com/results?search_query=single+leg+romanian+deadlift+form+athletes'
        },
        {
          id: 'ex-tib-raises',
          name: 'Wall Tibialis Raises',
          effort: 'controlled',
          sets: 3,
          reps: '20 reps',
          restSec: 45,
          contacts: 0,
          muscles: { primary: ['tibialis'], secondary: ['ankles'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'CONTROLLED BURN (Bodyweight): Back against wall, pull toes to shins with full squeeze. Step feet further from the wall to make it harder — protects knees & shins.',
          link: 'https://www.youtube.com/results?search_query=wall+tibialis+raises+knees+over+toes'
        }
      ]
    },
    {
      id: 'day-c',
      code: 'Day C',
      title: 'Approach & Reactive',
      targetMinutes: 42,
      recommendedRestDayAfter: true,
      exercises: [
        {
          id: 'ex-a-skips-c',
          name: 'High-Knee A-Skips',
          effort: 'soft',
          sets: 2,
          reps: '20m',
          restSec: 30,
          contacts: 0,
          muscles: { primary: ['hipFlexors', 'calves'], secondary: ['quads', 'hamstrings', 'core'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'QUICK & CRISP (Warm-up): Fast rhythmic skips with sharp arm swing to wake up your nervous system before max jumps.',
          link: 'https://www.youtube.com/results?search_query=a+skips+warmup+form+basketball'
        },
        {
          id: 'ex-carioca',
          name: 'Carioca (Grapevine)',
          effort: 'soft',
          sets: 2,
          reps: '20m',
          restSec: 0,
          contacts: 0,
          muscles: { primary: ['adductors', 'hipFlexors', 'calves'], secondary: ['core', 'ankles'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'QUICK & LOOSE (Warm-up): Loose hips, fast feet crossing in front and behind.',
          link: 'https://www.youtube.com/results?search_query=carioca+drill+basketball+warmup'
        },
        {
          id: 'ex-submax-approach',
          name: 'Sub-Max Approach Jumps (70%)',
          effort: 'soft',
          sets: 1,
          reps: '4 jumps',
          restSec: 60,
          contacts: 4,
          muscles: { primary: ['quads', 'glutes', 'calves'], secondary: ['hamstrings', 'core'] },
          requiredEquipment: [],
          optionalLoad: [],
          cues: 'SMOOTH & RHYTHMIC (70%): Dial in a long, low penultimate step and upward arm swing. Save 100% effort for the next drill.',
          link: 'https://www.youtube.com/results?search_query=penultimate+step+two+foot+jump+technique+basketball'
        },
        {
          id: 'ex-approach-jumps',
          name: 'Max Approach Rim Touches',
          effort: 'max',
          sets: 5,
          reps: '2–3 jumps',
          restSec: 150,
          contacts: 15,
          muscles: { primary: ['quads', 'glutes', 'calves'], secondary: ['hamstrings', 'core', 'shoulders'] },
          requiredEquipment: ['basketball'],
          optionalLoad: [],
          cues: 'TALL (100% Max Height + Add Ball): Full 2.5 min rest; stop early if height drops. Once grabbing rim comfortably (~Wk 4–5), do half your sets holding a basketball (or tennis/volleyball first) so you don\'t lose 3–5 cm with the ball.',
          link: 'https://www.youtube.com/results?search_query=penultimate+step+two+foot+jump+technique+basketball'
        },
        {
          id: 'ex-low-depth-jump',
          name: 'Low-Box Depth Jump (12–16")',
          effort: 'max',
          sets: 3,
          reps: '4 reps',
          restSec: 120,
          contacts: 12,
          muscles: { primary: ['calves', 'quads', 'glutes'], secondary: ['ankles', 'hamstrings'] },
          requiredEquipment: ['plyo-box'],
          optionalLoad: [],
          cues: 'BOTH — ULTRA-QUICK & TALL: Step off a LOW box, touch the floor like hot lava, and rebound as high as possible. Keep reps low (4 max-intent reps) and rest full 2 min.',
          link: 'https://www.youtube.com/results?search_query=depth+jump+vs+drop+jump+proper+form+box+height'
        },
        {
          id: 'ex-sl-hops',
          name: 'Single-Leg Forward Hops',
          effort: 'high',
          sets: 3,
          reps: '5 / side',
          restSec: 90,
          contacts: 30,
          muscles: { primary: ['calves', 'quads', 'ankles'], secondary: ['glutes', 'hamstrings'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'BOTH — QUICK & SPRINGY: Fast ground contact with strong forward/upward pop. Builds 1-foot takeoff elasticity.',
          link: 'https://www.youtube.com/results?search_query=single+leg+hops+plyometrics+basketball'
        },
        {
          id: 'ex-tuck-jumps',
          name: 'Split Squat Jumps',
          effort: 'high',
          sets: 3,
          reps: '6 total',
          restSec: 90,
          contacts: 18,
          muscles: { primary: ['quads', 'glutes'], secondary: ['calves', 'hamstrings', 'core'] },
          requiredEquipment: [],
          optionalLoad: ['weighted-vest'],
          cues: 'TALL & EXPLOSIVE (Bodyweight): Drive knees tall for max height, switch mid-air, land quiet. Keep reps crisp — stop if bounce fades.',
          link: 'https://www.youtube.com/results?search_query=split+squat+jumps+plyometrics+form'
        },
        {
          id: 'ex-core-pallof',
          name: 'Hanging Knee Raises / Dead Bug',
          effort: 'controlled',
          sets: 3,
          reps: '10 reps',
          restSec: 60,
          contacts: 0,
          muscles: { primary: ['core', 'hipFlexors'], secondary: ['upperBack', 'shoulders'] },
          requiredEquipment: ['pullup-bar'],
          optionalLoad: [],
          cues: 'CONTROLLED (Bodyweight): Brace core tight with zero lower-back arch. Transfers force from legs through your torso on takeoff.',
          link: 'https://www.youtube.com/results?search_query=dead+bug+core+stability+athletes+vertical+jump'
        }
      ]
    },
    {
      id: 'day-pickup',
      code: 'Court',
      title: 'Pickup Basketball',
      targetMinutes: 60,
      recommendedRestDayAfter: false,
      exercises: [
        {
          id: 'ex-wall-sit',
          name: 'Isometric Wall Sit',
          effort: 'soft',
          sets: 2,
          reps: '30s hold',
          restSec: 30,
          contacts: 0,
          muscles: { primary: ['quads'], secondary: ['glutes', 'calves'] },
          requiredEquipment: [],
          optionalLoad: ['weight-plates', 'dumbbells', 'weighted-vest'],
          cues: 'CONTROLLED HOLD (Pre-game tendon primer): Primes patellar tendons before hooping so knees feel warm and pain-free.',
          link: 'https://www.youtube.com/results?search_query=isometric+wall+sit+patellar+tendon+warmup'
        },
        {
          id: 'ex-bw-calf',
          name: 'Bodyweight Calf Raises',
          effort: 'soft',
          sets: 2,
          reps: '15 reps',
          restSec: 20,
          contacts: 0,
          muscles: { primary: ['calves'], secondary: ['ankles'] },
          requiredEquipment: [],
          optionalLoad: ['dumbbells', 'weighted-vest'],
          cues: 'SMOOTH & CONTROLLED (Warm-up): Full range of motion, slow and controlled to wake up Achilles tendons before running.',
          link: 'https://www.youtube.com/results?search_query=bodyweight+calf+raises+warmup+form'
        },
        {
          id: 'ex-pickup-games',
          name: 'Pickup Runs / Full-Court',
          effort: 'high',
          sets: 1,
          reps: '45–75 min',
          restSec: 0,
          contacts: 80,
          muscles: { primary: ['quads', 'calves', 'glutes'], secondary: ['hamstrings', 'core', 'shoulders'] },
          requiredEquipment: ['basketball'],
          optionalLoad: [],
          cues: 'PLAY SMART (Counts toward jump load): Full-court runs add real tendon stress — avoid stacking hard plyos the next day if legs feel heavy.',
          link: 'https://www.youtube.com/results?search_query=how+to+balance+plyometrics+and+pickup+basketball'
        }
      ]
    }
  ]
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_PROGRAM };
} else {
  globalThis.RimReachProgram = { DEFAULT_PROGRAM };
}
