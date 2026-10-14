import assert from 'node:assert/strict';
import {
  isStudentCommentType,
  STUDENT_COMMENT_TYPES,
} from '../../src/modules/comments/comments.service.js';

console.log('🧪 Running Comments Service unit checks...');

// 1. Check student comment type classification
assert.equal(isStudentCommentType('learning'), true, 'learning must be student comment type');
assert.equal(isStudentCommentType('student'), true, 'student must be student comment type');
assert.equal(isStudentCommentType('lesson'), true, 'lesson must be student comment type');
assert.equal(isStudentCommentType('interactive_video'), true, 'interactive_video must be student comment type');
assert.equal(isStudentCommentType('course'), false, 'course must not be student comment type');
assert.equal(isStudentCommentType('post'), false, 'post must not be student comment type');
assert.equal(isStudentCommentType('product'), false, 'product must not be student comment type');

console.log('✅ Student comment types verified successfully:');
console.log(STUDENT_COMMENT_TYPES);
console.log('🎉 Comments unit self-checks completed.');
