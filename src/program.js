// Structured 12-week vertical jump & plyometrics plan tailored for a 6'4" casual basketball player.
// Effort levels: 'soft' (Warm-up), 'controlled' (Form/Tempo), 'high' (Explosive ~85-90%), 'max' (100% Max Effort)

const DEFAULT_PROGRAM = {
  athleteProfile: {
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
          cues: 'Keep heel flat on the floor and gently drive knee over toes toward the wall.',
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
          cues: 'Deep lunge, drop inside elbow toward ankle, then rotate chest and reach up.',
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
          cues: 'Light rhythmic skips, pull toes up, stay tall and bouncy.',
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
          cues: 'Bounce off balls of feet like a spring. Pull toes up in the air; minimal knee bend.',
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
          cues: 'Reach tall on tiptoes, snap fast into a quiet quarter-squat, hold 2s.',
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
          cues: 'Jump for max height, not max tuck. Step down one foot at a time.',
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
          cues: 'Vertical shins, sit to ~70° knee angle. Bulletproofs patellar tendons.',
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
          cues: 'Slight knee bend throughout to load the soleus.',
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
          cues: 'Hinge on one leg (hold wall for balance) and slowly open and close your hips.',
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
          cues: 'Drive through heels, squeeze glutes at the top for 1s without arching lower back.',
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
          cues: 'Sit hips back into the working leg while keeping the opposite leg straight.',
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
          cues: 'Explode horizontally with full arm swing. Stick landing and reset.',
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
          cues: 'Push explosively side-to-side; stick each single-leg landing cleanly.',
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
          cues: 'Lower slow (2–3s), drive up fast and explosive.',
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
          cues: 'Hinge at hips with soft front knee; snap hips through at the top.',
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
          cues: 'Back against wall, pull toes to shins with full squeeze.',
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
          cues: 'Quick rhythmic skips with crisp arm swing to wake up your nervous system.',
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
          cues: 'Loose hips, quick feet crossing in front and behind.',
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
          cues: 'Smooth penultimate step at 60–75% effort to dial in timing before max jumps.',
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
          cues: '100% intent. Full 2.5 min rest — stop early if jump height drops.',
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
          cues: 'Step off a LOW box and rebound upward as fast and high as possible.',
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
          cues: 'Quick, springy rhythmic hops for 1-foot takeoff transfer.',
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
          cues: 'Drive knees tall, switch mid-air, land quiet.',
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
          cues: 'Brace core tight; no lower-back arch.',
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
          cues: 'Primes patellar tendons before playing so knees feel warm and pain-free.',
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
          cues: 'Full range of motion, slow and controlled to warm up Achilles tendons.',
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
          cues: 'Counts toward weekly load so you avoid overtraining.',
          link: 'https://www.youtube.com/results?search_query=how+to+balance+plyometrics+and+pickup+basketball'
        }
      ]
    }
  ]
};

module.exports = { DEFAULT_PROGRAM };
