import type { Lesson } from '../../types/lesson';

export const gradientDescentLesson: Lesson = {
  id: 'gradient-descent',
  order: 1,
  title: 'Gradient Descent',
  subtitle: 'Navigating a foggy loss valley using only the slope beneath your feet.',
  domain: 'Optimization & Geometry',
  analogyTitle: 'The Foggy Valley',
  analogySummary:
    'Picture standing blindfolded on a misty mountainside trying to reach the lowest lakebed by feeling the steepness underfoot and stepping downhill.',
  durationSeconds: 72,
  accentHex: '#00F0FF',
  secondaryHex: '#8B5CF6',
  videoUrl: '/videos/gradient-descent.mp4',
  audioUrl: '/audio/gradient-descent.wav',
  coreEquation: {
    label: 'The Downhill Step',
    latex: '\\theta_{\\text{next}} = \\theta - \\eta \\nabla \\mathcal{L}(\\theta)',
    caption: 'Move opposite the local slope, scaled by your step size (learning rate).',
  },
  captions: [
    {
      id: 'gd-c1',
      startTime: 0,
      endTime: 14,
      text: 'Imagine being dropped onto a misty mountain valley at night. You cannot see the whole terrain, yet your goal is to reach the lowest point on the valley floor.',
      highlights: ['misty mountain valley', 'lowest point'],
      visualPhase: 0,
    },
    {
      id: 'gd-c2',
      startTime: 14,
      endTime: 29,
      text: 'In machine learning, altitude is error—called the loss landscape—and your position along the ground represents the model parameters. Lower ground means sharper predictions.',
      highlights: ['loss landscape', 'model parameters', 'Lower ground'],
      visualPhase: 1,
      equationLatex: '\\mathcal{L}(\\theta) \\;\\longrightarrow\\; \\text{altitude of error}',
    },
    {
      id: 'gd-c3',
      startTime: 29,
      endTime: 44,
      text: 'Even in thick fog, you can feel the slope beneath your boots. That slope is the gradient: it always points steeply uphill, so we deliberately step in the opposite direction.',
      highlights: ['slope', 'gradient', 'opposite direction'],
      visualPhase: 2,
      equationLatex: '-\\nabla \\mathcal{L}(\\theta)',
    },
    {
      id: 'gd-c4',
      startTime: 44,
      endTime: 59,
      text: 'How bold should each stride be? That is the learning rate. Tiny steps crawl painfully slowly, while giant leaps overshoot the canyon walls and bounce wildly out of control.',
      highlights: ['learning rate', 'Tiny steps', 'overshoot'],
      visualPhase: 3,
      equationLatex: '\\theta_{\\text{next}} = \\theta - \\eta \\nabla \\mathcal{L}(\\theta)',
    },
    {
      id: 'gd-c5',
      startTime: 59,
      endTime: 72,
      text: 'Notice the natural braking effect: as the marble nears the basin floor, the slope flattens toward zero, so your updates shrink smoothly until the marble settles at the minimum.',
      highlights: ['natural braking effect', 'slope flattens', 'minimum'],
      visualPhase: 3,
      equationLatex: '\\nabla \\mathcal{L}(\\theta^*) = 0',
    },
  ],
  sandbox: {
    title: 'Foggy Valley Physics Sandbox',
    objective:
      'Drag the glowing marble along the terrain or tune the learning rate η, then watch how step size turns smooth convergence into chaotic canyon-bouncing.',
    interactionHint: 'Drag the marble horizontally on the curve, adjust η, and trigger Step or Roll.',
    keyInsight:
      'A moderate learning rate glides straight into the basin; push η too high and the marble ricochets higher on every bounce.',
  },
  flashcards: [
    {
      id: 'gd-fc-1',
      lessonId: 'gradient-descent',
      frontQuestion: 'Why do we subtract the gradient instead of adding it?',
      promptHint: 'Think about which direction the slope vector naturally points on a hillside.',
      backTakeaway:
        'The gradient always points in the direction of steepest ascent (uphill). Subtracting it walks directly downhill to reduce error.',
      analogyCue: 'If the ground rises to your right, stepping left lowers your elevation.',
      equationLatex: '\\theta_{\\text{next}} = \\theta - \\eta \\nabla \\mathcal{L}(\\theta)',
      diagramType: 'valley-slope',
    },
    {
      id: 'gd-fc-2',
      lessonId: 'gradient-descent',
      frontQuestion:
        'Why does a well-tuned gradient descent marble slow down automatically near the valley floor?',
      promptHint: 'Look at the two factors multiplied together in the update step.',
      backTakeaway:
        'Even with a fixed learning rate η, the step size multiplies η by the local slope. Near a minimum the curve flattens, so the gradient approaches zero and updates naturally brake.',
      analogyCue: 'A marble loses acceleration as the bowl flattens beneath it.',
      equationLatex: '|\\Delta \\theta| = \\eta \\cdot |\\nabla \\mathcal{L}(\\theta)| \\to 0',
      diagramType: 'step-size-bounce',
    },
  ],
  quiz: [
    {
      id: 'gd-q-1',
      lessonId: 'gradient-descent',
      scenario:
        'You start training a model and watch its error jump back and forth—first 4.2, then 9.8, then 27.5, climbing higher with every update.',
      question: 'What is physically happening on the loss landscape?',
      options: [
        'The learning rate is too large, causing each stride to overshoot the opposite valley wall higher than where it started.',
        'The marble reached a flat global minimum and ran out of momentum.',
        'The gradient is pointing downhill instead of uphill, trapping the model in place.',
        'The valley is completely flat everywhere so every step moves zero distance.',
      ],
      correctIndex: 0,
      explanation:
        'When η exceeds the curvature limit of the valley, each downhill leap jumps past the bottom and lands higher up the opposite slope—creating diverging oscillations.',
      equationLatex: '\\eta > \\frac{2}{L} \\implies \\text{overshoot and divergence}',
      replayStart: 44,
      replayEnd: 59,
      replayLabel: 'Learning Rate & Overshooting (0:44 – 0:59)',
    },
    {
      id: 'gd-q-2',
      lessonId: 'gradient-descent',
      scenario:
        'A marble sits on a steep left-hand slope where the curve falls downward as you move to the right (so the slope is negative).',
      question: 'Which way will the update rule move the marble?',
      options: [
        'To the right (increasing θ), because subtracting a negative slope adds a positive step.',
        'To the left (decreasing θ), climbing back up the steep wall.',
        'It stays frozen until the slope becomes positive.',
        'It jumps to a random point to escape the negative slope.',
      ],
      correctIndex: 0,
      explanation:
        'Subtracting a negative derivative yields a positive shift, nudging θ rightward down the slope toward the basin.',
      equationLatex: '\\nabla \\mathcal{L} < 0 \\implies -\\eta \\nabla \\mathcal{L} > 0',
      replayStart: 29,
      replayEnd: 44,
      replayLabel: 'Gradient Direction & Stepping Downhill (0:29 – 0:44)',
    },
    {
      id: 'gd-q-3',
      lessonId: 'gradient-descent',
      scenario:
        'Your loss drops cleanly at first, then creeps downward by a microscopic 0.0001 per step while still far from the true valley floor.',
      question: 'Which geometric combination best explains this sluggish crawl?',
      options: [
        'Either the learning rate is far too tiny, or the marble entered a nearly flat plateau where the slope is close to zero.',
        'The learning rate is exploding past the canyon walls.',
        'The model is memorizing every training point with infinite curvature.',
        'The gradient has inverted sign at every alternating step.',
      ],
      correctIndex: 0,
      explanation:
        'Update distance equals learning rate times slope magnitude. If either η is microscopic or the landscape forms a flat plateau, progress crawls.',
      replayStart: 59,
      replayEnd: 72,
      replayLabel: 'Flat Slopes & Natural Braking (0:59 – 1:12)',
    },
  ],
};
