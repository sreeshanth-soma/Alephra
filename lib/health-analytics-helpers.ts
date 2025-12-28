import type { CategoryTrend, ScoreConfidence } from './health-analytics';

/**
 * Calculate category-level trend based on historical scores
 * Requires minimum 2 data points, ignores noise < ±3 points
 */
export function calculateCategoryTrend(
  previousScores: number[],
  currentScore: number
): CategoryTrend {
  if (previousScores.length < 2) {
    return {
      category: '',
      direction: 'stable',
      delta: 0,
      confidence: 'low'
    };
  }

  const avg = previousScores.reduce((a, b) => a + b, 0) / previousScores.length;
  const delta = currentScore - avg;

  // Ignore noise (< ±3 points)
  if (Math.abs(delta) < 3) {
    return {
      category: '',
      direction: 'stable',
      delta,
      confidence: 'medium'
    };
  }

  return {
    category: '',
    direction: delta > 0 ? 'improving' : 'declining',
    delta,
    confidence: previousScores.length >= 5 ? 'high' : 'medium'
  };
}

/**
 * Calculate score confidence based on data completeness and stability
 * NOT medical confidence - this is data quality confidence
 */
export function calculateScoreConfidence(
  dataPoints: number,
  daysCovered: number,
  scoreVariance: number
): ScoreConfidence {
  if (dataPoints < 3) {
    return {
      level: 'low',
      reason: 'Limited data available'
    };
  }

  if (daysCovered < 14 || scoreVariance > 12) {
    return {
      level: 'medium',
      reason: 'Some variability in recent data'
    };
  }

  return {
    level: 'high',
    reason: 'Consistent data over time'
  };
}
