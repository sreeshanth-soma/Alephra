/**
 * Test Suite for Query Safety Guardrails
 * 
 * Validates that probability, diagnosis, and prognosis questions
 * are correctly detected and blocked with safe refusal responses.
 */

import { validateQuerySafety } from '../lib/medical/query-safety';

/**
 * Test cases from production review
 */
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

/**
 * Additional edge case tests
 */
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

/**
 * Run all tests
 */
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

// Run tests if executed directly
if (require.main === module) {
  runTests();
}

export { runTests };
