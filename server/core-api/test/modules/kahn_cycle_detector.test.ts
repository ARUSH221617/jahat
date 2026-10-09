import assert from 'node:assert/strict';
import { detectGraphCycles } from '../../src/modules/roadmaps/roadmap_builder.service.js';

console.log("🧪 Running Kahn's Algorithm Cycle Detection unit tests...");

// Test Case 1: Linear chain (A -> B -> C), no cycle
function testLinearChain() {
  const nodes = [
    { id: 'node_A' },
    { id: 'node_B', requiredNodeId: 'node_A' },
    { id: 'node_C', requiredNodeId: 'node_B' },
  ];

  const result = detectGraphCycles(nodes);
  assert.equal(result.hasCycle, false, 'Linear chain must have no cycle');
  console.log('✅ Linear chain test passed');
}

// Test Case 2: Direct cycle (A -> B -> A)
function testDirectCycle() {
  const nodes = [
    { id: 'node_A', requiredNodeId: 'node_B' },
    { id: 'node_B', requiredNodeId: 'node_A' },
  ];

  const result = detectGraphCycles(nodes);
  assert.equal(result.hasCycle, true, 'Direct cycle must be detected');
  assert.ok(result.cycleNodes && result.cycleNodes.length >= 2, 'Must report cycle nodes');
  console.log('✅ Direct cycle detection test passed');
}

// Test Case 3: 3-Node cycle in wider DAG
function testComplexCycle() {
  const nodes = [
    { id: 'node_1' },
    { id: 'node_2', requiredNodeId: 'node_1' },
    { id: 'node_3', requiredNodeId: 'node_4' },
    { id: 'node_4', requiredNodeId: 'node_5' },
    { id: 'node_5', requiredNodeId: 'node_3' }, // Cycle 3 -> 4 -> 5 -> 3
  ];

  const result = detectGraphCycles(nodes);
  assert.equal(result.hasCycle, true, 'Complex loop must be detected');
  console.log('✅ Complex loop detection test passed');
}

testLinearChain();
testDirectCycle();
testComplexCycle();

console.log("🎉 All Kahn's algorithm unit tests passed successfully.");
