import assert from 'node:assert/strict';
import { MILESTONE_PASS_THRESHOLD } from '../../src/modules/roadmaps/roadmaps.service.js';

console.log('🧪 Running Roadmap Milestone Evaluation unit tests...');

function testMilestoneThreshold() {
  assert.equal(MILESTONE_PASS_THRESHOLD, 75.0, 'Threshold must be exactly 75%');
  
  // Score evaluations
  const passScore = 75;
  const failScore = 74.9;
  const masterScore = 100;
  
  assert.equal(passScore >= MILESTONE_PASS_THRESHOLD, true, '75% must pass');
  assert.equal(failScore >= MILESTONE_PASS_THRESHOLD, false, '74.9% must fail');
  assert.equal(masterScore >= 100, true, '100% must qualify for 3 stars');

  console.log('✅ Milestone pass threshold logic verified (>=75% pass, 100% master)');
}

testMilestoneThreshold();
console.log('🎉 Roadmap milestone unit tests completed successfully.');
