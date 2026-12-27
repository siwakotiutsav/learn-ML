import type { Lesson } from '../../types/lesson';

export const biasVarianceLesson: Lesson = {
  id: 'bias-variance',
  order: 2,
  title: 'Bias-Variance Tradeoff',
  subtitle: 'Balancing rigid oversimplification against jittery noise memorization.',
  domain: 'Generalization & Geometry',
  analogyTitle: 'The Archery Target',
  analogySummary:
    'Bias is how far your average arrow lands from the bullseye; variance is how widely your arrows scatter when conditions shift slightly.',
  durationSeconds: 74,
  videoUrl: './videos/bias-variance.mp4',
  audioUrl: './audio/bias-variance.wav',
  coreEquation: {
    label: 'Expected Test Error Decomposition',
    latex: '\\mathbb{E}[\\text{Error}] = \\text{Bias}^2 + \\text{Variance} + \\sigma_{\\text{noise}}^2',
    caption: 'Total unseen error splits into systematic miss, sample sensitivity, and irreducible noise.',
  },
  captions: [
    {
      id: 'bv-c1',
      startTime: 0,
      endTime: 15,
      text: 'Picture two archers aiming at a target bullseye. The first archer shoots a tight cluster of arrows—every shot lands in nearly the same spot, yet two feet left of center.',
      highlights: ['tight cluster', 'two feet left of center'],
      visualPhase: 0,
    },
    {
      id: 'bv-c2',
      startTime: 15,
      endTime: 30,
      text: 'That systematic off-center miss is high bias. In curve fitting, a rigid straight line trying to trace a curved wave cannot bend enough, so it underfits reality.',
      highlights: ['high bias', 'rigid straight line', 'underfits'],
      visualPhase: 1,
      equationLatex: '\\text{High Bias} \\iff \\text{Underfitting}',
    },
    {
      id: 'bv-c3',
      startTime: 30,
      endTime: 46,
      text: 'Now imagine an unsteady archer whose shots average out near the bullseye, but scatter widely across the entire board with every tiny breeze. That scatter is high variance.',
      highlights: ['scatter widely', 'high variance'],
      visualPhase: 2,
      equationLatex: '\\text{High Variance} \\iff \\text{Overfitting}',
    },
    {
      id: 'bv-c4',
      startTime: 46,
      endTime: 61,
      text: 'When you raise polynomial flexibility too far, the curve bends frantically to pass through every noisy training dot—scoring near-zero training error while swinging wildly between points.',
      highlights: ['polynomial flexibility', 'noisy training dot', 'swinging wildly'],
      visualPhase: 3,
      equationLatex: '\\text{Error} = \\text{Bias}^2 + \\text{Variance} + \\sigma^2',
    },
    {
      id: 'bv-c5',
      startTime: 61,
      endTime: 74,
      text: 'The sweet spot lives at the bottom of the U-shaped test error curve: flexible enough to capture the true smooth wave, yet restrained enough to ignore random measurement noise.',
      highlights: ['sweet spot', 'U-shaped test error curve', 'true smooth wave'],
      visualPhase: 3,
    },
  ],
  sandbox: {
    title: 'Polynomial Fit & Noisy Data Sandbox',
    objective:
      'Slide the polynomial degree from a rigid line (degree 1) to a high-flexibility curve (degree 9) and adjust data noise σ to watch both the fitted curve and archery dispersion respond live.',
    interactionHint: 'Adjust Polynomial Degree and Measurement Noise to locate the sweet spot.',
    keyInsight:
      'Degree 1 misses the wave (high bias). Degree 9 chases every noisy dot (high variance). Degree 3 balances both.',
  },
  flashcards: [
    {
      id: 'bv-fc-1',
      lessonId: 'bias-variance',
      frontQuestion: 'What happens to bias vs. variance when model complexity explodes?',
      promptHint: 'Visualize a stiff rod turning into an infinitely bendable wire.',
      backTakeaway:
        'Bias drops toward zero because the model can fit almost any shape, while variance surges because the curve contorts to memorize random noise.',
      analogyCue: 'Your arrows average near center, yet scatter widely whenever the data sample shifts.',
      equationLatex: '\\text{Complexity} \\uparrow \\implies \\text{Bias}^2 \\downarrow,\\; \\text{Variance} \\uparrow',
      diagramType: 'u-curve-complexity',
    },
    {
      id: 'bv-fc-2',
      lessonId: 'bias-variance',
      frontQuestion:
        'Why can total test error never drop all the way to zero, even with an ideal model?',
      promptHint: 'Look at the third term in the error decomposition.',
      backTakeaway:
        'Real-world measurements contain irreducible noise σ²—random variation not explained by any input feature. Even an oracle cannot predict pure random static.',
      analogyCue: 'Even a steady archer faces unpredictable gusts of wind after release.',
      equationLatex: '\\text{Error}_{\\min} = \\sigma_{\\text{noise}}^2 > 0',
      diagramType: 'archery-quadrant',
    },
  ],
  quiz: [
    {
      id: 'bv-q-1',
      lessonId: 'bias-variance',
      scenario:
        'A model achieves 99.8% accuracy on its training examples, yet drops to 61% on unseen cases—and retraining on a slightly different sample produces a very different boundary.',
      question: 'Which failure regime is dominating this model?',
      options: [
        'High variance (overfitting): it memorized sample-specific noise instead of the underlying signal.',
        'High bias (underfitting): the model is too rigid to bend around the training points.',
        'Pure irreducible noise, meaning no model could beat 99.8% on training data.',
        'Zero bias and zero variance simultaneously.',
      ],
      correctIndex: 0,
      explanation:
        'Near-perfect training fit paired with poor unseen generalization and high sensitivity to resampling is the classic signature of high variance.',
      equationLatex: '\\text{Train Error} \\ll \\text{Test Error} \\implies \\text{High Variance}',
      replayStart: 30,
      replayEnd: 46,
      replayLabel: 'High Variance & Noise Memorization (0:30 – 0:46)',
    },
    {
      id: 'bv-q-2',
      lessonId: 'bias-variance',
      scenario:
        'You fit a straight flat plane to predict seasonal energy demand that smoothly rises and falls in a wave over the year. Both training and test error stay stubbornly high.',
      question: 'What is the geometric diagnosis?',
      options: [
        'High bias (underfitting): a straight model lacks the curvature needed to trace a wave.',
        'High variance (overfitting): the line is wiggling too aggressively between months.',
        'Excessive training data causing the line to shatter.',
        'Over-regularization of a non-existent curvature parameter.',
      ],
      correctIndex: 0,
      explanation:
        'When both training error and test error remain high, the model family is systematically too rigid—high bias.',
      replayStart: 15,
      replayEnd: 30,
      replayLabel: 'High Bias & Rigid Underfitting (0:15 – 0:30)',
    },
    {
      id: 'bv-q-3',
      lessonId: 'bias-variance',
      scenario:
        'You add gentle regularization to a wildly oscillating degree-9 polynomial curve. Its training error ticks slightly up, while unseen test error drops sharply.',
      question: 'Why did trading a little extra bias improve real-world performance?',
      options: [
        'Taming the wild wiggles reduced variance far more than the small increase in bias.',
        'Regularization eliminated all irreducible noise from the physical world.',
        'Higher training error always guarantees lower bias.',
        'Regularization increased polynomial degree to infinity.',
      ],
      correctIndex: 0,
      explanation:
        'Accepting a small amount of bias to restrain extreme variance moves the model back into the bottom of the U-shaped test error valley.',
      replayStart: 61,
      replayEnd: 74,
      replayLabel: 'The U-Curve Sweet Spot (1:01 – 1:14)',
    },
  ],
};
