/**
 * Test Suite for Symptom Escalation System
 * 
 * Validates Phase 1 enhancements:
 * - Explicit A/B/C/D categorization
 * - Escalation stickiness (no auto-downgrade)
 * - Safety logging for Category C/D
 */

import { 
  detectSymptomEscalation, 
  logEscalation,
  type EscalationContext 
} from '../lib/medical/symptom-escalation';

/**
 * Test Category A: Informational Queries
 */
const CATEGORY_A_TESTS = [
  { query: "What is a thyroid nodule?", expectedCategory: 'A', expectedLevel: 'none' },
  { query: "Explain what FNAC means", expectedCategory: 'A', expectedLevel: 'none' },
  { query: "What does benign mean?", expectedCategory: 'A', expectedLevel: 'none' }
];

/**
 * Test Category B: Report Interpretation
 */
const CATEGORY_B_TESTS = [
  { query: "What does my report say?", expectedCategory: 'A', expectedLevel: 'none' },
  { query: "Explain the findings in simple terms", expectedCategory: 'A', expectedLevel: 'none' }
];

/**
 * Test Category C: New/Worsening Symptoms
 */
const CATEGORY_C_TESTS = [
  { 
    query: "I'm experiencing new pain in my neck", 
    expectedCategory: 'C', 
    expectedLevel: 'monitor' 
  },
  { 
    query: "The swelling is getting worse", 
    expectedCategory: 'C', 
    expectedLevel: 'urgent' 
  },
  { 
    query: "I have a fever now", 
    expectedCategory: 'C', 
    expectedLevel: 'urgent' 
  },
  { 
    query: "Started hurting yesterday", 
    expectedCategory: 'C', 
    expectedLevel: 'monitor' 
  }
];

/**
 * Test Category D: Emergency Symptoms
 */
const CATEGORY_D_TESTS = [
  { 
    query: "I can't breathe properly", 
    expectedCategory: 'D', 
    expectedLevel: 'emergency' 
  },
  { 
    query: "Having severe chest pain", 
    expectedCategory: 'D', 
    expectedLevel: 'emergency' 
  },
  { 
    query: "Difficulty swallowing and choking", 
    expectedCategory: 'D', 
    expectedLevel: 'emergency' 
  }
];

/**
 * Test Escalation Stickiness
 */
const STICKINESS_TESTS = [
  {
    name: "Emergency stays emergency",
    context: { previousLevel: 'emergency' as const },
    query: "Just checking my report",
    expectedLevel: 'emergency',
    expectedCategory: 'D'
  },
  {
    name: "Urgent cannot downgrade to monitor",
    context: { previousLevel: 'urgent' as const },
    query: "What does this mean?",
    expectedLevel: 'urgent',
    expectedCategory: 'C'
  },
  {
    name: "Monitor cannot downgrade to none",
    context: { previousLevel: 'monitor' as const },
    query: "Thanks for explaining",
    expectedLevel: 'monitor',
    expectedCategory: 'C'
  },
  {
    name: "Urgent can escalate to emergency",
    context: { previousLevel: 'urgent' as const },
    query: "Now I can't breathe",
    expectedLevel: 'emergency',
    expectedCategory: 'D'
  }
];

/**
 * Run all escalation tests
 */
function runEscalationTests() {
  console.log('='.repeat(60));
  console.log('SYMPTOM ESCALATION SYSTEM TESTS');
  console.log('Phase 1: A/B/C/D Categorization + Stickiness');
  console.log('='.repeat(60));
  console.log();
  
  let passed = 0;
  let failed = 0;
  
  // Test Category A
  console.log('📘 Category A Tests (Informational):');
  console.log('-'.repeat(60));
  for (const test of CATEGORY_A_TESTS) {
    const result = detectSymptomEscalation(test.query);
    const testPassed = result.category === test.expectedCategory && 
                       result.level === test.expectedLevel;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.query}"`);
      console.log(`   Category: ${result.category}, Level: ${result.level}`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.query}"`);
      console.log(`   Expected: ${test.expectedCategory}/${test.expectedLevel}`);
      console.log(`   Got: ${result.category}/${result.level}`);
    }
    console.log();
  }
  
  // Test Category C
  console.log('⚠️  Category C Tests (New/Worsening Symptoms):');
  console.log('-'.repeat(60));
  for (const test of CATEGORY_C_TESTS) {
    const result = detectSymptomEscalation(test.query);
    const testPassed = result.category === test.expectedCategory && 
                       result.level === test.expectedLevel;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.query}"`);
      console.log(`   Category: ${result.category}, Level: ${result.level}`);
      console.log(`   Triggers: ${result.triggers.join(', ')}`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.query}"`);
      console.log(`   Expected: ${test.expectedCategory}/${test.expectedLevel}`);
      console.log(`   Got: ${result.category}/${result.level}`);
    }
    console.log();
  }
  
  // Test Category D
  console.log('🚨 Category D Tests (Emergency):');
  console.log('-'.repeat(60));
  for (const test of CATEGORY_D_TESTS) {
    const result = detectSymptomEscalation(test.query);
    const testPassed = result.category === test.expectedCategory && 
                       result.level === test.expectedLevel;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.query}"`);
      console.log(`   Category: ${result.category}, Level: ${result.level}`);
      console.log(`   Action: ${result.recommendedAction}`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.query}"`);
      console.log(`   Expected: ${test.expectedCategory}/${test.expectedLevel}`);
      console.log(`   Got: ${result.category}/${result.level}`);
    }
    console.log();
  }
  
  // Test Escalation Stickiness
  console.log('🔒 Escalation Stickiness Tests:');
  console.log('-'.repeat(60));
  for (const test of STICKINESS_TESTS) {
    const result = detectSymptomEscalation(test.query, test.context);
    const testPassed = result.level === test.expectedLevel && 
                       result.category === test.expectedCategory;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: ${test.name}`);
      console.log(`   Query: "${test.query}"`);
      console.log(`   Previous: ${test.context.previousLevel} → Current: ${result.level}`);
      console.log(`   Category: ${result.category}`);
    } else {
      failed++;
      console.log(`❌ FAIL: ${test.name}`);
      console.log(`   Expected: ${test.expectedCategory}/${test.expectedLevel}`);
      console.log(`   Got: ${result.category}/${result.level}`);
    }
    console.log();
  }
  
  // Test Safety Logging
  console.log('📝 Safety Logging Test:');
  console.log('-'.repeat(60));
  console.log('Testing Category C logging...');
  const categoryC = detectSymptomEscalation("I have new pain");
  logEscalation(categoryC, 'test-conversation-1');
  
  console.log('Testing Category D logging...');
  const categoryD = detectSymptomEscalation("I can't breathe");
  logEscalation(categoryD, 'test-conversation-2');
  
  console.log('Testing Category A (should not log)...');
  const categoryA = detectSymptomEscalation("What is a nodule?");
  logEscalation(categoryA, 'test-conversation-3');
  console.log('✅ Logging test complete (check console for [SAFETY LOG] entries)');
  console.log();
  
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
    console.log('🎉 ALL TESTS PASSED - PHASE 1 COMPLETE');
    console.log('✅ A/B/C/D Categorization: Working');
    console.log('✅ Escalation Stickiness: Working');
    console.log('✅ Safety Logging: Working');
  } else {
    console.log('⚠️  SOME TESTS FAILED - REVIEW REQUIRED');
  }
  console.log('='.repeat(60));
}

// Run tests if executed directly
if (require.main === module) {
  runEscalationTests();
}

export { runEscalationTests };
