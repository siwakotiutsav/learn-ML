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

interface InteractiveVisualProps {
  sandboxKind: SandboxKind;
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
}

export function InteractiveVisual({
  sandboxKind,
  mode,
  visualPhase,
  currentTime,
}: InteractiveVisualProps) {
  switch (sandboxKind) {
    case 'gradient-descent':
      return <GradientDescentVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'bias-variance':
      return <BiasVarianceVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
    case 'attention-spotlight':
      return <AttentionMechanismVisual mode={mode} visualPhase={visualPhase} currentTime={currentTime} />;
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
