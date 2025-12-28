import { calculateCategoryTrend, calculateScoreConfidence } from './health-analytics-helpers';

// NOTE: status is descriptive only.
// It reflects deviation from reference ranges and must NOT
// be interpreted as diagnosis, urgency, or medical risk.
export interface HealthMetric {
  name: string;
  value: number;
  unit: string;
  normalRange: { min: number; max: number };
  status: 'within_range' | 'outside_range' | 'significantly_outside';
  trend: 'improving' | 'stable' | 'declining';
}

export interface ReportInsight {
  type: 'improvement' | 'concern' | 'stable' | 'new_finding';
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  recommendation?: string;
  relatedMetrics: string[];
}

export interface HealthScore {
  overall: number;
  cardiovascular: number;
  metabolic: number;
  liver: number;
  kidney: number;
  trend: 'improving' | 'stable' | 'declining';
  lastUpdated: Date;
  categoryTrends?: Record<string, CategoryTrend>;
  confidence?: ScoreConfidence;
}

// NOTE: improved/worsened indicate relative deviation from reference ranges,
// not clinical improvement or deterioration.
export interface ReportComparison {
  current: string;
  previous: string;
  changes: {
    improved: string[]; // Metrics showing less deviation from reference ranges
    worsened: string[]; // Metrics showing more deviation from reference ranges
    new: string[];
    resolved: string[];
  };
  overallTrend: 'improving' | 'stable' | 'declining';
}

export type TrendDirection = 'improving' | 'stable' | 'declining';

export interface CategoryTrend {
  category: string;
  direction: TrendDirection;
  delta: number; // internal only
  confidence: 'low' | 'medium' | 'high';
}

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface ScoreConfidence {
  level: ConfidenceLevel;
  reason: string;
}

// Common medical metrics and their normal ranges
export const MEDICAL_METRICS = {
  // Cardiovascular
  'Heart Rate': { min: 60, max: 100, unit: 'bpm' },
  'Blood Pressure (Systolic)': { min: 90, max: 120, unit: 'mmHg' },
  'Blood Pressure (Diastolic)': { min: 60, max: 80, unit: 'mmHg' },
  'Cholesterol Total': { min: 0, max: 200, unit: 'mg/dL' },
  'HDL Cholesterol': { min: 40, max: 200, unit: 'mg/dL' },
  'LDL Cholesterol': { min: 0, max: 100, unit: 'mg/dL' },
  'Triglycerides': { min: 0, max: 150, unit: 'mg/dL' },
  
  // Metabolic
  'Glucose': { min: 70, max: 100, unit: 'mg/dL' },
  'HbA1c': { min: 4, max: 5.7, unit: '%' },
  'Insulin': { min: 2, max: 25, unit: 'μU/mL' },
  
  // Liver Function
  'ALT': { min: 7, max: 56, unit: 'U/L' },
  'AST': { min: 10, max: 40, unit: 'U/L' },
  'Bilirubin Total': { min: 0.1, max: 1.2, unit: 'mg/dL' },
  'ALP': { min: 44, max: 147, unit: 'U/L' },
  
  // Kidney Function
  'Creatinine': { min: 0.6, max: 1.2, unit: 'mg/dL' },
  'BUN': { min: 6, max: 24, unit: 'mg/dL' },
  'eGFR': { min: 90, max: 120, unit: 'mL/min/1.73m²' },
  
  // Complete Blood Count
  'Hemoglobin': { min: 12, max: 16, unit: 'g/dL' },
  'Hematocrit': { min: 36, max: 46, unit: '%' },
  'WBC': { min: 4.5, max: 11, unit: 'K/μL' },
  'Platelets': { min: 150, max: 450, unit: 'K/μL' },
  
  // Thyroid
  'TSH': { min: 0.4, max: 4, unit: 'mIU/L' },
  'T3': { min: 80, max: 200, unit: 'ng/dL' },
  'T4': { min: 4.5, max: 12, unit: 'μg/dL' },
};

export function extractMetricsFromReport(reportText: string): HealthMetric[] {
  const metrics: HealthMetric[] = [];
  const lines = reportText.split('\n');
  
  // Debug: Log the report text to see what we're working with
  console.log('Extracting metrics from report:', reportText.substring(0, 500));
  
  // More comprehensive patterns for different report formats
  const patterns = {
    'Heart Rate': [
      /(?:heart rate|hr|pulse|pulse rate)[\s:]*(\d+)/gi, 
      /(\d+)\s*bpm/gi,
      /heart[\s\w]*rate[\s:]*(\d+)/gi
    ],
    'Blood Pressure (Systolic)': [
      /(?:systolic|syst|bp systolic)[\s:]*(\d+)/gi, 
      /blood pressure[\s:]*(\d{2,3})\/\d{2,3}/gi,
      /bp[\s:]*(\d{2,3})\/\d{2,3}/gi,
      /(\d{2,3})\/\d{2,3}\s*mmhg/gi,
      /blood pressure[\s:]*(\d{2,3})\/\d{2,3}\s*mmhg/gi
    ],
    'Blood Pressure (Diastolic)': [
      /(?:diastolic|diast|bp diastolic)[\s:]*(\d+)/gi, 
      /blood pressure[\s:]*\d{2,3}\/(\d{2,3})/gi,
      /bp[\s:]*\d{2,3}\/(\d{2,3})/gi,
      /\d{2,3}\/(\d{2,3})\s*mmhg/gi,
      /blood pressure[\s:]*\d{2,3}\/(\d{2,3})\s*mmhg/gi
    ],
    'Cholesterol Total': [
      /(?:total cholesterol|cholesterol total|cholesterol|total chol)[\s:]*(\d+)/gi,
      /chol[\s:]*(\d+)/gi
    ],
    'HDL Cholesterol': [
      /(?:hdl|hdl cholesterol|hdl-c)[\s:]*(\d+)/gi,
      /high density lipoprotein[\s:]*(\d+)/gi
    ],
    'LDL Cholesterol': [
      /(?:ldl|ldl cholesterol|ldl-c)[\s:]*(\d+)/gi,
      /low density lipoprotein[\s:]*(\d+)/gi
    ],
    'Triglycerides': [
      /(?:triglycerides|trig|triglyceride)[\s:]*(\d+)/gi
    ],
    'Glucose': [
      /(?:glucose|blood sugar|bs|blood glucose|glucose level)[\s:]*(\d+)/gi,
      /sugar[\s:]*(\d+)/gi
    ],
    'HbA1c': [
      /(?:hba1c|a1c|hemoglobin a1c|hba1c)[\s:]*(\d+\.?\d*)/gi,
      /glycated hemoglobin[\s:]*(\d+\.?\d*)/gi
    ],
    'Creatinine': [
      /(?:creatinine|creat|serum creatinine)[\s:]*(\d+\.?\d*)/gi
    ],
    'BUN': [
      /(?:bun|blood urea nitrogen|urea nitrogen)[\s:]*(\d+)/gi
    ],
    'ALT': [
      /(?:alt|alanine aminotransferase|sgot)[\s:]*(\d+)/gi
    ],
    'AST': [
      /(?:ast|aspartate aminotransferase|sgpt)[\s:]*(\d+)/gi
    ],
    'Bilirubin': [
      /(?:bilirubin|total bilirubin|serum bilirubin)[\s:]*(\d+\.?\d*)/gi
    ],
    'ALP': [
      /(?:alp|alkaline phosphatase)[\s:]*(\d+)/gi
    ]
  };
  
  for (const [metricName, ranges] of Object.entries(MEDICAL_METRICS)) {
    const metricPatterns = patterns[metricName as keyof typeof patterns] || [
      new RegExp(`${metricName}[\\s:]*([\\d.]+)`, 'i')
    ];
    
    for (const pattern of metricPatterns) {
      for (const line of lines) {
        const match = line.match(pattern);
        if (match) {
          const value = parseFloat(match[1]);
          if (!isNaN(value) && value > 0) {
            console.log(`Found ${metricName}: ${value} ${ranges.unit} in line: ${line.trim()}`);
            const status = getMetricStatus(value, ranges);
            metrics.push({
              name: metricName,
              value,
              unit: ranges.unit,
              normalRange: { min: ranges.min, max: ranges.max },
              status,
              trend: 'stable'
            });
            break; // Found this metric, move to next
          }
        }
      }
    }
  }
  
  // Fallback: Look for any numbers with medical units that we might have missed
  if (metrics.length === 0) {
    console.log('No metrics found with specific patterns, trying fallback...');
    const fallbackPatterns = [
      { name: 'Blood Pressure (Systolic)', pattern: /blood pressure[\s:]*(\d{2,3})\/\d{2,3}/gi, unit: 'mmHg' },
      { name: 'Blood Pressure (Diastolic)', pattern: /blood pressure[\s:]*\d{2,3}\/(\d{2,3})/gi, unit: 'mmHg' },
      { name: 'Heart Rate', pattern: /(?:heart rate|pulse)[\s:]*(\d{2,3})/gi, unit: 'bpm' },
      { name: 'Glucose', pattern: /(?:glucose|rbs)[\s:]*(\d{2,3})/gi, unit: 'mg/dL' },
      { name: 'Cholesterol Total', pattern: /(?:cholesterol|chol)[\s:]*(\d{2,3})/gi, unit: 'mg/dL' }
    ];
    
    for (const fallback of fallbackPatterns) {
      const matches = reportText.match(fallback.pattern);
      if (matches) {
        for (const match of matches) {
          const value = parseFloat(match.match(/\d+/)?.[0] || '0');
          if (value > 0) {
            console.log(`Fallback found ${fallback.name}: ${value} ${fallback.unit}`);
            const ranges = MEDICAL_METRICS[fallback.name as keyof typeof MEDICAL_METRICS];
            if (ranges) {
              const status = getMetricStatus(value, ranges);
              metrics.push({
                name: fallback.name,
                value,
                unit: fallback.unit,
                normalRange: { min: ranges.min, max: ranges.max },
                status,
                trend: 'stable'
              });
            }
          }
        }
      }
    }
  }
  
  // Remove duplicates - keep the first occurrence of each metric
  const uniqueMetrics = [];
  const seenMetrics = new Set();
  
  for (const metric of metrics) {
    const key = `${metric.name}-${metric.value}`;
    if (!seenMetrics.has(key)) {
      seenMetrics.add(key);
      uniqueMetrics.push(metric);
    } else {
      console.log(`Duplicate metric removed: ${metric.name}: ${metric.value} ${metric.unit}`);
    }
  }
  
  console.log(`Extracted ${uniqueMetrics.length} unique metrics:`, uniqueMetrics);
  return uniqueMetrics;
}

function getMetricStatus(value: number, ranges: { min: number; max: number }): 'within_range' | 'outside_range' | 'significantly_outside' {
  const { min, max } = ranges;
  
  // More reasonable thresholds
  if (value >= min && value <= max) {
    return 'within_range';
  }
  
  // Calculate deviation using midpoint (aligned with scoring logic)
  const midpoint = (min + max) / 2;
  const halfRange = (max - min) / 2;
  const deviation = Math.abs(value - midpoint) / halfRange;
  
  // More lenient thresholds
  if (deviation <= 0.1) return 'within_range';      // Within 10% of normal range
  if (deviation <= 0.3) return 'outside_range';    // 10-30% outside normal range
  return 'significantly_outside';                          // More than 30% outside normal range
}

export function calculateHealthScore(
  metrics: HealthMetric[],
  history?: {
    overall: number[];
    categories: Record<string, number[]>;
    daysCovered: number;
  }
): HealthScore {

  if (metrics.length === 0) {
    return {
      overall: 0,
      cardiovascular: 0,
      metabolic: 0,
      liver: 0,
      kidney: 0,
      trend: 'stable',
      lastUpdated: new Date()
    };
  }

  const categoryMap = {
    cardiovascular: ['Heart Rate', 'Blood Pressure', 'Cholesterol', 'HDL', 'LDL', 'Triglycerides'],
    metabolic: ['Glucose', 'HbA1c', 'Insulin'],
    liver: ['ALT', 'AST', 'Bilirubin', 'ALP'],
    kidney: ['Creatinine', 'BUN', 'eGFR']
  };

  const categoryScores: Record<string, number> = {};
  const contributing: number[] = [];

  for (const [category, names] of Object.entries(categoryMap)) {
    const relevant = metrics.filter(m =>
      names.some(n => m.name.includes(n))
    );

    if (relevant.length === 0) {
      continue; // do not set category at all - UI can detect "no data"
    }

    const scores = relevant.map(m => {
      const mid = (m.normalRange.min + m.normalRange.max) / 2;
      const half = (m.normalRange.max - m.normalRange.min) / 2;
      
      // Prevent division by zero if range is 0 (unlikely for health metrics defined)
      if (half === 0) return 100;

      const deviation = Math.abs(m.value - mid) / half;

      // deviation 0 -> 100
      // deviation 1 (on edge) -> ~70
      // Caps at 40 just to avoid negative scores
      const score = Math.max(40, Math.round(100 - deviation * 30));
      return score;
    });

    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    categoryScores[category] = avg;
    contributing.push(avg);
  }

  const overall =
    contributing.length > 0
      ? Math.round(contributing.reduce((a, b) => a + b, 0) / contributing.length)
      : 0;

  // ---- Trends (optional) ----
  let trend: 'improving' | 'stable' | 'declining' = 'stable';
  let categoryTrends: Record<string, CategoryTrend> | undefined;

  if (history) {
    const historyAvg = history.overall.length > 0 
      ? history.overall.reduce((a,b)=>a+b,0) / history.overall.length 
      : overall;
      
    const delta = overall - historyAvg;
    if (Math.abs(delta) >= 3) {
      trend = delta > 0 ? 'improving' : 'declining';
    }

    categoryTrends = {};
    for (const [cat, score] of Object.entries(categoryScores)) {
      // Skip if score is 0 due to no data, unless we want to track that. 
      // Usually trend implies comparison of valid scores.
      if (score === 0 && !categoryMap[cat as keyof typeof categoryMap].some(n => metrics.some(m => m.name.includes(n)))) {
          continue; 
      }

      const prev = history.categories?.[cat];
      if (prev && prev.length >= 2) {
        categoryTrends[cat] = {
          ...calculateCategoryTrend(prev, score),
          category: cat
        };
      }
    }
  }

  // ---- Confidence ----
  const confidence =
    history && history.overall.length >= 2
      ? calculateScoreConfidence(
          metrics.length,
          history.daysCovered,
          Math.max(...history.overall) - Math.min(...history.overall)
        )
      : undefined;

  return {
    overall,
    cardiovascular: categoryScores.cardiovascular ?? 0,
    metabolic: categoryScores.metabolic ?? 0,
    liver: categoryScores.liver ?? 0,
    kidney: categoryScores.kidney ?? 0,
    trend,
    categoryTrends,
    confidence,
    lastUpdated: new Date()
  };
}

export function generateInsights(metrics: HealthMetric[]): ReportInsight[] {
  const insights: ReportInsight[] = [];
  const REVIEW_NOTE = 'This information may be reviewed with a healthcare provider.';
  
  // Check for critical values - DESCRIPTIVE ONLY, NO URGENCY
  const criticalMetrics = metrics.filter(m => m.status === 'significantly_outside');
  if (criticalMetrics.length > 0) {
    criticalMetrics.forEach(m => {
      const { value, normalRange } = m;
      const range = `${normalRange.min}-${normalRange.max} ${m.unit}`;
      
      // Descriptive text instead of percentage
      let deviationText = '';
      if (value > normalRange.max) {
        const deviation = value - normalRange.max;
        deviationText = deviation > normalRange.max * 0.5 
          ? 'significantly above the typical range'
          : 'noticeably above the typical range';
      } else {
        const deviation = normalRange.min - value;
        deviationText = deviation > normalRange.min * 0.5
          ? 'significantly below the typical range'
          : 'noticeably below the typical range';
      }
      
      insights.push({
        type: 'concern',
        title: `${m.name}: ${value} ${m.unit}`,
        description: `This value is ${deviationText}. Typical range: ${range}.`,
        severity: 'high',
        recommendation: REVIEW_NOTE,
        relatedMetrics: [m.name]
      });
    });
  }

  // Check for abnormal values - DESCRIPTIVE ONLY
  const abnormalMetrics = metrics.filter(m => m.status === 'outside_range');
  if (abnormalMetrics.length > 0) {
    const abnormalList = abnormalMetrics.map(m => `${m.name}: ${m.value} ${m.unit}`).join(', ');
    insights.push({
      type: 'concern',
      title: 'Values Outside Typical Range',
      description: `${abnormalMetrics.length} metric(s) are outside the typical range: ${abnormalList}`,
      severity: 'medium',
      recommendation: REVIEW_NOTE,
      relatedMetrics: abnormalMetrics.map(m => m.name)
    });
  }

  // Check for all normal values
  const normalMetrics = metrics.filter(m => m.status === 'within_range');
  if (normalMetrics.length === metrics.length && metrics.length > 0) {
    insights.push({
      type: 'stable',
      title: 'All Values Within Typical Range',
      description: 'All detected metrics are within expected ranges.',
      severity: 'low',
      relatedMetrics: normalMetrics.map(m => m.name)
    });
  }

  return insights;
}

export function compareReports(currentMetrics: HealthMetric[], previousMetrics: HealthMetric[]): ReportComparison {
  const currentMap = new Map(currentMetrics.map(m => [m.name, m]));
  const previousMap = new Map(previousMetrics.map(m => [m.name, m]));
  
  const changes = {
    improved: [] as string[],
    worsened: [] as string[],
    new: [] as string[],
    resolved: [] as string[]
  };

  // Check for improvements and worsening
  for (const [name, current] of Array.from(currentMap.entries())) {
    const previous = previousMap.get(name);
    if (previous) {
      if (current.status === 'within_range' && previous.status !== 'within_range') {
        changes.improved.push(name);
      } else if (current.status !== 'within_range' && previous.status === 'within_range') {
        changes.worsened.push(name);
      }
    } else {
      changes.new.push(name);
    }
  }

  // Check for resolved issues
  for (const [name, previous] of Array.from(previousMap.entries())) {
    if (!currentMap.has(name)) {
      changes.resolved.push(name);
    }
  }

  // Determine overall trend
  let overallTrend: 'improving' | 'stable' | 'declining' = 'stable';
  const improvementCount = changes.improved.length + changes.resolved.length;
  const worseningCount = changes.worsened.length + changes.new.filter(name => 
    currentMap.get(name)?.status !== 'within_range'
  ).length;

  if (improvementCount > worseningCount) {
    overallTrend = 'improving';
  } else if (worseningCount > improvementCount) {
    overallTrend = 'declining';
  }

  return {
    current: 'Current Report',
    previous: 'Previous Report',
    changes,
    overallTrend
  };
}

export function getHealthTrendDescription(score: HealthScore): string {
  if (score.overall >= 90) {
    return 'Most health indicators are within typical ranges.';
  } else if (score.overall >= 80) {
    return 'Health indicators are generally within typical ranges with minor variations.';
  } else if (score.overall >= 70) {
    return 'Some health indicators show variation from typical ranges.';
  } else if (score.overall >= 60) {
    return 'Several health indicators are outside typical ranges.';
  } else {
    return 'Multiple health indicators are outside typical ranges.';
  }
}

export function getCategoryDescription(
  category: 'cardiovascular' | 'metabolic' | 'liver' | 'kidney', 
  score: number
): string {
  const descriptions = {
    cardiovascular: {
      excellent: 'Cardiovascular metrics are within typical ranges.',
      good: 'Cardiovascular metrics show minor variations from typical ranges.',
      fair: 'Some cardiovascular metrics are outside typical ranges.',
      poor: 'Multiple cardiovascular metrics are outside typical ranges.'
    },
    metabolic: {
      excellent: 'Metabolic metrics are within typical ranges.',
      good: 'Metabolic metrics show minor variations from typical ranges.',
      fair: 'Some metabolic metrics are outside typical ranges.',
      poor: 'Multiple metabolic metrics are outside typical ranges.'
    },
    liver: {
      excellent: 'Liver function metrics are within typical ranges.',
      good: 'Liver function metrics show minor variations from typical ranges.',
      fair: 'Some liver function metrics are outside typical ranges.',
      poor: 'Multiple liver function metrics are outside typical ranges.'
    },
    kidney: {
      excellent: 'Kidney function metrics are within typical ranges.',
      good: 'Kidney function metrics show minor variations from typical ranges.',
      fair: 'Some kidney function metrics are outside typical ranges.',
      poor: 'Multiple kidney function metrics are outside typical ranges.'
    }
  };

  const categoryDesc = descriptions[category];
  if (score >= 90) return categoryDesc.excellent;
  if (score >= 80) return categoryDesc.good;
  if (score >= 70) return categoryDesc.fair;
  return categoryDesc.poor;
}
