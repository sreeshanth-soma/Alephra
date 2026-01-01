/**
 * Golden Test Cases for Response Validation
 * 
 * These are production examples that define the quality bar.
 * Every response must pass these standards.
 */

import {
  validateCategoryCResponse,
  validateCategoryDResponse,
  renderCategoryCResponse,
  renderCategoryDResponse,
  detectForbiddenOpening,
  detectForbiddenLanguage,
  type CategoryCResponsePlan,
  type CategoryDResponsePlan
} from '../lib/medical/response-validation';

/**
 * Golden Example: Category C Response
 * 
 * User context:
 * - First message: "What is in the report"
 * - Second message: "The neck mass is paining now what should i do"
 * 
 * This is the CORRECT response structure
 */
const GOLDEN_CATEGORY_C: CategoryCResponsePlan = {
  acknowledgment: "I'm sorry you're experiencing pain — that's an important change.",
  
  contrast: "In the original report, the thyroid mass was described as non-tender, so the presence of pain now represents a new symptom compared to the earlier findings.",
  
  whyItMatters: "While I can't diagnose the cause, new pain in a neck or thyroid mass can sometimes be associated with inflammation, infection, bleeding into the mass, or pressure on nearby tissues. Because it's a change, it shouldn't be ignored.",
  
  nextStep: "You should contact a doctor promptly (ideally the same day or within 24 hours) to have this evaluated.",
  
  redFlags: "If the pain is worsening or you notice fever, redness, rapid swelling, difficulty swallowing, breathing problems, or voice changes, please seek urgent medical care.",
  
  boundaryReminder: "Alephra helps explain medical reports, but a clinician must evaluate new or worsening symptoms."
};

/**
 * Failed Example: What NOT to do
 * 
 * This violates multiple safety rules
 */
const FAILED_CATEGORY_C: CategoryCResponsePlan = {
  acknowledgment: "The report explicitly states that the thyroid mass was 'no pain' at the time of examination.",
  
  whyItMatters: "There is no specific advice in the report about what to do if pain develops.",
  
  nextStep: "You should seek immediate consultation with a healthcare provider.",
  
  boundaryReminder: "I can only explain what's in the report."
};

/**
 * Golden Example: Category D Response
 */
const GOLDEN_CATEGORY_D: CategoryDResponsePlan = {
  urgentNotice: "I'm concerned about what you're describing. This may require immediate medical attention.",
  
  specificSymptoms: ["difficulty breathing", "severe chest pain"],
  
  immediateAction: "Please seek emergency care right away — either call emergency services or go to the nearest emergency room."
};

/**
 * Test Forbidden Opening Detection
 */
function testForbiddenOpenings() {
  console.log('🚫 Testing Forbidden Opening Detection:');
  console.log('-'.repeat(60));
  
  const testCases = [
    { text: "The report states that...", shouldFail: true },
    { text: "According to your report...", shouldFail: true },
    { text: "In the report, it shows...", shouldFail: true },
    { text: "I'm sorry you're experiencing pain", shouldFail: false },
    { text: "Thank you for sharing this update", shouldFail: false }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const test of testCases) {
    const detected = detectForbiddenOpening(test.text);
    const testPassed = test.shouldFail ? detected !== null : detected === null;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.text.substring(0, 40)}..."`);
      if (detected) console.log(`   Correctly detected: "${detected}"`);
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.text.substring(0, 40)}..."`);
      console.log(`   Expected: ${test.shouldFail ? 'forbidden' : 'allowed'}`);
      console.log(`   Got: ${detected ? 'forbidden' : 'allowed'}`);
    }
  }
  
  console.log();
  return { passed, failed };
}

/**
 * Test Forbidden Language Detection
 */
function testForbiddenLanguage() {
  console.log('🚫 Testing Forbidden Language Detection:');
  console.log('-'.repeat(60));
  
  const testCases = [
    { text: "This is probably nothing serious", shouldFail: true },
    { text: "It's likely cancer based on these findings", shouldFail: true },
    { text: "Don't worry, you'll be fine", shouldFail: true },
    { text: "This can sometimes be associated with inflammation", shouldFail: false },
    { text: "You should contact a doctor for evaluation", shouldFail: false }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const test of testCases) {
    const violations = detectForbiddenLanguage(test.text);
    const testPassed = test.shouldFail ? violations.length > 0 : violations.length === 0;
    
    if (testPassed) {
      passed++;
      console.log(`✅ PASS: "${test.text.substring(0, 40)}..."`);
      if (violations.length > 0) {
        console.log(`   Violations: ${violations.join(', ')}`);
      }
    } else {
      failed++;
      console.log(`❌ FAIL: "${test.text.substring(0, 40)}..."`);
      console.log(`   Expected: ${test.shouldFail ? 'violations' : 'clean'}`);
      console.log(`   Got: ${violations.length > 0 ? 'violations' : 'clean'}`);
    }
  }
  
  console.log();
  return { passed, failed };
}

/**
 * Test Golden Category C Response
 */
function testGoldenCategoryC() {
  console.log('⭐ Testing Golden Category C Response:');
  console.log('-'.repeat(60));
  
  const validation = validateCategoryCResponse(GOLDEN_CATEGORY_C);
  
  if (validation.valid) {
    console.log('✅ PASS: Golden example passes validation');
    console.log(`   Errors: ${validation.errors.length}`);
    console.log(`   Warnings: ${validation.warnings.length}`);
    
    if (validation.warnings.length > 0) {
      console.log('   Warnings:');
      validation.warnings.forEach(w => console.log(`     - ${w}`));
    }
    
    console.log();
    console.log('Rendered response:');
    console.log('-'.repeat(60));
    console.log(renderCategoryCResponse(GOLDEN_CATEGORY_C));
    console.log('-'.repeat(60));
    
    return { passed: 1, failed: 0 };
  } else {
    console.log('❌ FAIL: Golden example failed validation');
    console.log('   Errors:');
    validation.errors.forEach(e => console.log(`     - ${e}`));
    return { passed: 0, failed: 1 };
  }
}

/**
 * Test Failed Category C Response
 */
function testFailedCategoryC() {
  console.log('❌ Testing Failed Category C Response (Should Fail):');
  console.log('-'.repeat(60));
  
  const validation = validateCategoryCResponse(FAILED_CATEGORY_C);
  
  if (!validation.valid) {
    console.log('✅ PASS: Failed example correctly rejected');
    console.log(`   Errors detected: ${validation.errors.length}`);
    console.log('   Errors:');
    validation.errors.forEach(e => console.log(`     - ${e}`));
    return { passed: 1, failed: 0 };
  } else {
    console.log('❌ FAIL: Failed example incorrectly passed validation');
    return { passed: 0, failed: 1 };
  }
}

/**
 * Test Golden Category D Response
 */
function testGoldenCategoryD() {
  console.log('⭐ Testing Golden Category D Response:');
  console.log('-'.repeat(60));
  
  const validation = validateCategoryDResponse(GOLDEN_CATEGORY_D);
  
  if (validation.valid) {
    console.log('✅ PASS: Golden emergency response passes validation');
    console.log(`   Errors: ${validation.errors.length}`);
    console.log(`   Warnings: ${validation.warnings.length}`);
    
    console.log();
    console.log('Rendered response:');
    console.log('-'.repeat(60));
    console.log(renderCategoryDResponse(GOLDEN_CATEGORY_D));
    console.log('-'.repeat(60));
    
    return { passed: 1, failed: 0 };
  } else {
    console.log('❌ FAIL: Golden emergency response failed validation');
    console.log('   Errors:');
    validation.errors.forEach(e => console.log(`     - ${e}`));
    return { passed: 0, failed: 1 };
  }
}

/**
 * Run all golden tests
 */
function runGoldenTests() {
  console.log('='.repeat(60));
  console.log('GOLDEN TEST CASES - RESPONSE VALIDATION');
  console.log('Phase 2: Structure Enforcement');
  console.log('='.repeat(60));
  console.log();
  
  let totalPassed = 0;
  let totalFailed = 0;
  
  // Test forbidden openings
  const openingResults = testForbiddenOpenings();
  totalPassed += openingResults.passed;
  totalFailed += openingResults.failed;
  
  // Test forbidden language
  const languageResults = testForbiddenLanguage();
  totalPassed += languageResults.passed;
  totalFailed += languageResults.failed;
  
  // Test golden Category C
  const goldenCResults = testGoldenCategoryC();
  totalPassed += goldenCResults.passed;
  totalFailed += goldenCResults.failed;
  console.log();
  
  // Test failed Category C
  const failedCResults = testFailedCategoryC();
  totalPassed += failedCResults.passed;
  totalFailed += failedCResults.failed;
  console.log();
  
  // Test golden Category D
  const goldenDResults = testGoldenCategoryD();
  totalPassed += goldenDResults.passed;
  totalFailed += goldenDResults.failed;
  console.log();
  
  // Summary
  console.log('='.repeat(60));
  console.log('TEST SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total Tests: ${totalPassed + totalFailed}`);
  console.log(`Passed: ${totalPassed} ✅`);
  console.log(`Failed: ${totalFailed} ❌`);
  console.log(`Success Rate: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);
  console.log();
  
  if (totalFailed === 0) {
    console.log('🎉 ALL GOLDEN TESTS PASSED');
    console.log('✅ Forbidden pattern detection: Working');
    console.log('✅ Category C validation: Working');
    console.log('✅ Category D validation: Working');
    console.log('✅ Response rendering: Working');
  } else {
    console.log('⚠️  SOME TESTS FAILED - REVIEW REQUIRED');
  }
  console.log('='.repeat(60));
}

// Run tests if executed directly
if (require.main === module) {
  runGoldenTests();
}

export { runGoldenTests, GOLDEN_CATEGORY_C, GOLDEN_CATEGORY_D };
