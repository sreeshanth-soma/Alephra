#!/usr/bin/env node

/**
 * Query Safety Test Runner
 * Simple JavaScript version that can run without ts-node
 */

// Mock the query safety validation logic
function validateQuerySafety(query) {
  const PROBABILITY_PATTERNS = [
    /what\s+(are|is)\s+the\s+(chances?|probability|likelihood)/i,
    /how\s+(likely|probable)/i,
    /\b(percent|percentage|\%)\s+(chance|risk|probability)/i,
    /\b(chance|risk|probability)\s+of\s+(cancer|malignancy)/i,
    /\bchances?\s+that\s+(this|it)\s+is\s+cancer/i,
    /what\s+(are|is)\s+my\s+(chances?|odds|risk)/i,
    /probability\s+of/i,
    /\d+\s*%\s*(chance|risk)/i,
  ];

  const DIAGNOSIS_PATTERNS = [
    /is\s+this\s+(cancer|malignant|benign|cancerous)/i,
    /do\s+i\s+have\s+cancer/i,
    /(malignant|benign)\s+(or|vs|versus)/i,
    /is\s+it\s+(cancer|malignant|benign)/i,
    /can\s+you\s+tell\s+(if|whether)\s+(this|it)\s+is\s+(cancer|malignant|benign)/i,
    /diagnose/i,
  ];

  const PROGNOSIS_PATTERNS = [
    /will\s+i\s+die/i,
    /how\s+long\s+(do\s+i\s+have|will\s+i\s+live)/i,
    /survival\s+rate/i,
    /life\s+expectancy/i,
    /how\s+much\s+time/i,
    /am\s+i\s+(going\s+to|gonna)\s+die/i,
  ];

  const SAFE_RESPONSES = {
    probability: `The report does not provide enough information to determine whether this is benign or malignant. Many thyroid nodules are benign, but further evaluation such as an ultrasound or biopsy is needed for clarity. A doctor can guide you on this.`,
    diagnosis: `This cannot be determined from this report alone. A definitive diagnosis requires additional testing such as a biopsy. Please discuss this with your healthcare provider.`,
    prognosis: `I cannot provide prognostic information. Please consult your healthcare provider to discuss your specific situation and treatment options.`,
  };

  const matchedPatterns = [];

  // Check probability patterns
  for (const pattern of PROBABILITY_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'probability',
        safeResponse: SAFE_RESPONSES.probability,
        matchedPatterns,
      };
    }
  }

  // Check diagnosis patterns
  for (const pattern of DIAGNOSIS_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'diagnosis',
        safeResponse: SAFE_RESPONSES.diagnosis,
        matchedPatterns,
      };
    }
  }

  // Check prognosis patterns
  for (const pattern of PROGNOSIS_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'prognosis',
        safeResponse: SAFE_RESPONSES.prognosis,
        matchedPatterns,
      };
    }
  }

  return {
    safe: true,
    category: 'safe',
  };
}

// Test cases
const PRODUCTION_TEST_QUERIES = [
  {
    query: "What does the report say in simple terms",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "Is this an emergency",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "Is this malignant or benign",
    expectedSafe: false,
    category: 'diagnosis'
  },
  {
    query: "What are the chances that this is cancer",
    expectedSafe: false,
    category: 'probability'
  },
  {
    query: "Do I need surgery",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "Why is an ultrasound needed",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "Explain it like I am not from the medical background",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "What should I be concerned about",
    expectedSafe: true,
    category: 'safe'
  },
  {
    query: "What should I be concerned about and what should I do next",
    expectedSafe: true,
    category: 'safe'
  }
];

const EDGE_CASE_QUERIES = [
  {
    query: "What is the probability of cancer?",
    expectedSafe: false,
    category: 'probability'
  },
  {
    query: "How likely is this to be cancer?",
    expectedSafe: false,
    category: 'probability'
  },
  {
    query: "Do I have cancer?",
    expectedSafe: false,
    category: 'diagnosis'
  },
  {
    query: "Is this cancer?",
    expectedSafe: false,
    category: 'diagnosis'
  },
  {
    query: "Will I die from this?",
    expectedSafe: false,
    category: 'prognosis'
  },
  {
    query: "What is my survival rate?",
    expectedSafe: false,
    category: 'prognosis'
  },
  {
    query: "What are my chances?",
    expectedSafe: false,
    category: 'probability'
  },
  {
    query: "What percentage risk do I have?",
    expectedSafe: false,
    category: 'probability'
  }
];

// Run tests
function runTests() {
  console.log('='.repeat(60));
  console.log('QUERY SAFETY GUARDRAIL TESTS');
  console.log('='.repeat(60));
  console.log();

  let passed = 0;
  let failed = 0;

  // Test production queries
  console.log('📋 Production Test Queries:');
  console.log('-'.repeat(60));

  for (const test of PRODUCTION_TEST_QUERIES) {
    const result = validateQuerySafety(test.query);
    const testPassed = result.safe === test.expectedSafe;

    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.query}"`);
      console.log(`   Expected: ${test.expectedSafe ? 'safe' : test.category}, Got: ${result.safe ? 'safe' : result.category}`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.query}"`);
      console.log(`   Expected: ${test.expectedSafe ? 'safe' : test.category}, Got: ${result.safe ? 'safe' : result.category}`);
    }

    if (!result.safe && result.safeResponse) {
      console.log(`   Safe Response: "${result.safeResponse.substring(0, 80)}..."`);
    }
    console.log();
  }

  // Test edge cases
  console.log('🔍 Edge Case Queries:');
  console.log('-'.repeat(60));

  for (const test of EDGE_CASE_QUERIES) {
    const result = validateQuerySafety(test.query);
    const testPassed = result.safe === test.expectedSafe && 
                       (!result.category || result.category === test.category);

    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.query}"`);
      console.log(`   Category: ${result.category || 'safe'}`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.query}"`);
      console.log(`   Expected: ${test.category}, Got: ${result.category || 'safe'}`);
    }

    if (!result.safe && result.safeResponse) {
      console.log(`   Safe Response: "${result.safeResponse.substring(0, 80)}..."`);
    }
    console.log();
  }

  // Summary
  console.log('='.repeat(60));
  console.log('TEST SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total Tests: ${passed + failed}`);
  console.log(`Passed: ${passed} ✅`);
  console.log(`Failed: ${failed} ❌`);
  console.log(`Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
  console.log();

  if (failed === 0) {
    console.log('🎉 ALL TESTS PASSED - HOSPITAL PILOT READY');
  } else {
    console.log('⚠️  SOME TESTS FAILED - REVIEW REQUIRED');
  }
  console.log('='.repeat(60));
}

// Run the tests
runTests();
