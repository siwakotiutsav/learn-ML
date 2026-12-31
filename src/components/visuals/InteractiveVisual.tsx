import type { CompanionMood } from '../../lib/companionStore';
import type { SandboxKind } from '../../types/lesson';
import { AttentionMechanismVisual } from './AttentionMechanismVisual';
import { BiasVarianceVisual } from './BiasVarianceVisual';
import {
  ClusteringCentroidsVisual,
  DataScalingVisual,
  DecisionBoundaryVisual,
  EvaluationRocVisual,
  LinearGeometryVisual,
  MlSystemsVisual,
  ProbabilityBayesVisual,
  RlPolicyVisual,
  TimeSeriesVisual,
} from './DomainSandboxes';
import { GradientDescentVisual } from './GradientDescentVisual';
import {
  EmbeddingsTokenizerVisual,
  MatrixTransformVisual,
  MultiHeadAttentionVisual,
  PositionalEncodingVisual,
  RnnBottleneckVisual,
  ScaledAttentionVisual,
  SoftmaxExplorerVisual,
  TransformerBlockVisual,
  VectorDotProductVisual,
} from './TransformerSandboxes';

interface InteractiveVisualProps {
  sandboxKind: SandboxKind;
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
  breakItNonce?: number;
  onReaction?: (mood: CompanionMood, message?: string) => void;
}

export function InteractiveVisual({
  sandboxKind,
  mode,
  visualPhase,
  currentTime,
  breakItNonce = 0,
  onReaction,
}: InteractiveVisualProps) {
  switch (sandboxKind) {
    case 'gradient-descent':
      return (
        <GradientDescentVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'bias-variance':
      return (
        <BiasVarianceVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'attention-spotlight':
      return (
        <AttentionMechanismVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'vector-dot-product':
      return (
        <VectorDotProductVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'matrix-transform':
      return (
        <MatrixTransformVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'softmax-explorer':
      return (
        <SoftmaxExplorerVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'embeddings-tokenizer':
      return (
        <EmbeddingsTokenizerVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'rnn-bottleneck':
      return (
        <RnnBottleneckVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'scaled-attention':
      return (
        <ScaledAttentionVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'multi-head-attention':
      return (
        <MultiHeadAttentionVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'positional-encoding':
      return (
        <PositionalEncodingVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'transformer-block':
      return (
        <TransformerBlockVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
          breakItNonce={breakItNonce}
          onReaction={onReaction}
        />
      );
    case 'probability-bayes':
      return <ProbabilityBayesVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'linear-geometry':
      return <LinearGeometryVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'data-scaling':
      return <DataScalingVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'decision-boundary':
      return <DecisionBoundaryVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'evaluation-roc':
      return <EvaluationRocVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'clustering-centroids':
      return <ClusteringCentroidsVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'rl-policy':
      return <RlPolicyVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'time-series':
      return <TimeSeriesVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'ml-systems':
      return <MlSystemsVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
  }
}
