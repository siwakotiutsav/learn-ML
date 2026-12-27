import type { Lesson } from '../../types/lesson';

export const attentionTransformersLesson: Lesson = {
  id: 'attention-transformers',
  order: 3,
  title: 'Attention & Transformers',
  subtitle: 'Dynamic context spotlights that match queries against keys across space.',
  domain: 'Representation Geometry',
  analogyTitle: 'The Dynamic Spotlight',
  analogySummary:
    'Every word holds a flashlight (Query) scanning the room for matching name-tags (Keys), then blends the stories (Values) of the words it lights up.',
  durationSeconds: 76,
  accentHex: '#00F0FF',
  secondaryHex: '#10B981',
  videoUrl: '/videos/attention-transformers.mp4',
  audioUrl: '/audio/attention-transformers.wav',
  coreEquation: {
    label: 'Scaled Dot-Product Attention',
    latex: '\\text{Attention}(Q, K, V) = \\text{softmax}\\!\\left(\\frac{Q K^\\top}{\\sqrt{d_k}}\\right) V',
    caption: 'Measure alignment between Query and Keys, focus via Softmax, and blend Values.',
  },
  captions: [
    {
      id: 'at-c1',
      startTime: 0,
      endTime: 15,
      text: 'Read this sentence: "The trophy did not fit in the suitcase because it was too big." How did your brain instantly know "it" refers to the trophy and not the suitcase?',
      highlights: ['"it"', 'trophy', 'suitcase'],
      visualPhase: 0,
    },
    {
      id: 'at-c2',
      startTime: 15,
      endTime: 31,
      text: 'Earlier sequence models read word by word through a narrow memory tunnel, forgetting distant clues. Transformers instead let every word shine a direct spotlight across the entire sentence.',
      highlights: ['narrow memory tunnel', 'direct spotlight', 'entire sentence'],
      visualPhase: 1,
    },
    {
      id: 'at-c3',
      startTime: 31,
      endTime: 47,
      text: 'Each word broadcasts three roles: a Query asking "what am I looking for?", a Key advertising "here is what I contain", and a Value holding the actual meaning to share.',
      highlights: ['Query', 'Key', 'Value'],
      visualPhase: 2,
      equationLatex: '\\text{score}(i, j) = \\frac{\\mathbf{q}_i \\cdot \\mathbf{k}_j}{\\sqrt{d_k}}',
    },
    {
      id: 'at-c4',
      startTime: 47,
      endTime: 62,
      text: 'When a Query vector aligns closely with a Key vector, their dot product glows bright. Softmax turns those raw scores into spotlight percentages that sum cleanly to one hundred percent.',
      highlights: ['dot product', 'Softmax', 'spotlight percentages'],
      visualPhase: 3,
      equationLatex: '\\alpha_{ij} = \\text{softmax}\\!\\left(\\frac{\\mathbf{q}_i \\cdot \\mathbf{k}_j}{\\sqrt{d_k}}\\right)',
    },
    {
      id: 'at-c5',
      startTime: 62,
      endTime: 76,
      text: 'Finally, the word blends the Value vectors weighted by those glowing beams. Now "it" absorbs the geometry of "trophy" and "big"—meaning emerges directly from context.',
      highlights: ['blends the Value vectors', 'glowing beams', 'meaning emerges'],
      visualPhase: 3,
      equationLatex: '\\mathbf{z}_i = \\sum_j \\alpha_{ij}\\,\\mathbf{v}_j',
    },
  ],
  sandbox: {
    title: 'Dynamic Spotlight & Attention Matrix Lab',
    objective:
      'Tap any word in the sentence to move the Query spotlight, switch "big" vs "small", and slide attention temperature τ to watch focus sharpen or diffuse.',
    interactionHint: 'Click tokens along the top sentence and drag Temperature τ to reshape the spotlight.',
    keyInsight:
      'Changing a single adjective ("big" → "small") shifts the Query-Key alignment so "it" redirects its glowing beam from "trophy" to "suitcase".',
  },
  flashcards: [
    {
      id: 'at-fc-1',
      lessonId: 'attention-transformers',
      frontQuestion: 'In the spotlight analogy, what distinct jobs do Query, Key, and Value perform?',
      promptHint: 'Think of searching a library or scanning name-tags in a dark room.',
      backTakeaway:
        'Query asks what context a word needs; Key advertises what each other word offers; Value is the actual semantic payload blended once the spotlight locks on.',
      analogyCue: 'Query = flashlight aim, Key = reflective badge, Value = message carried back.',
      equationLatex: '\\text{Attention}(Q,K,V) = \\text{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)V',
      diagramType: 'spotlight-qkv',
    },
    {
      id: 'at-fc-2',
      lessonId: 'attention-transformers',
      frontQuestion: 'Why do we divide the Query-Key dot product by √d_k before Softmax?',
      promptHint: 'Think about what happens to a spotlight when raw scores become huge numbers.',
      backTakeaway:
        'In high dimensions, dot products grow large in magnitude, pushing Softmax into razor-sharp saturation where one token takes ~100% and gradients vanish. Scaling by √d_k keeps the spotlight smooth and learnable.',
      analogyCue: 'Scaling keeps the spotlight beam focused without blinding the lens.',
      equationLatex: '\\frac{\\mathbf{q}\\cdot\\mathbf{k}}{\\sqrt{d_k}} \\;\\text{keeps variance } \\approx 1',
      diagramType: 'softmax-temperature',
    },
  ],
  quiz: [
    {
      id: 'at-q-1',
      lessonId: 'attention-transformers',
      scenario:
        'We flip the ending of the sentence from "...because it was too big" to "...because it was too small".',
      question: 'How does self-attention dynamically respond for the pronoun "it"?',
      options: [
        'Its attention weights shift so the brightest spotlight now lands on "suitcase" and "small" instead of "trophy".',
        'Its meaning stays permanently frozen to "trophy" because attention weights never change per sentence.',
        'It averages every word equally with identical weight regardless of meaning.',
        'It deletes "suitcase" from memory because it appeared earlier in the sequence.',
      ],
      correctIndex: 0,
      explanation:
        'Self-attention computes fresh Query-Key alignments for every sentence, letting context dynamically redirect which words pour meaning into "it".',
      replayStart: 0,
      replayEnd: 15,
      replayLabel: 'Context Resolution & The Trophy Example (0:00 – 0:15)',
    },
    {
      id: 'at-q-2',
      lessonId: 'attention-transformers',
      scenario:
        'You lower the Softmax temperature τ close to zero (making the attention scores extremely sharp).',
      question: 'What happens geometrically to the spotlight beams leaving a Query token?',
      options: [
        'Nearly 100% of the spotlight snaps onto the single highest-scoring Key, turning the blend into a hard lookup.',
        'The spotlight spreads uniformly across every word in the sentence equally.',
        'All attention weights become negative numbers.',
        'The Value vectors disappear completely.',
      ],
      correctIndex: 0,
      explanation:
        'Low temperature amplifies score differences before exponentiation, collapsing Softmax onto the single winning Key; high temperature flattens the beam into an even blend.',
      equationLatex: '\\tau \\to 0^+ \\implies \\text{softmax}(s/\\tau) \\to \\text{one-hot argmax}',
      replayStart: 47,
      replayEnd: 62,
      replayLabel: 'Dot Products & Softmax Spotlight Weights (0:47 – 1:02)',
    },
    {
      id: 'at-q-3',
      lessonId: 'attention-transformers',
      scenario:
        'Two words sit 500 tokens apart in a long document, yet one directly resolves an ambiguous pronoun in the other.',
      question: 'Why does self-attention connect them cleanly compared to older step-by-step recurrent models?',
      options: [
        'Self-attention creates a direct single-hop geometric comparison between every Query and Key regardless of distance.',
        'Self-attention compresses the first 499 words into a single scalar number.',
        'Self-attention only reads words right next to each other.',
        'Self-attention discards all word order and only counts frequency.',
      ],
      correctIndex: 0,
      explanation:
        'Instead of passing whispers down a 500-step chain, attention computes direct dot-product bridges across the full sequence in parallel.',
      replayStart: 15,
      replayEnd: 31,
      replayLabel: 'Breaking the Sequential Memory Tunnel (0:15 – 0:31)',
    },
  ],
};
