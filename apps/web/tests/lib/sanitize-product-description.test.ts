import sanitizeHtml from "sanitize-html";

function assertEqual(actual: string, expected: string, message: string) {
  if (actual !== expected) {
    throw new Error(`Assertion failed [${message}]: expected "${expected}", got "${actual}"`);
  }
}

function assertNotContains(actual: string, unexpected: string, message: string) {
  if (actual.includes(unexpected)) {
    throw new Error(`Assertion failed [${message}]: expected "${actual}" not to contain "${unexpected}"`);
  }
}

console.log("Running sanitize-product-description validation...");

// Test 1: script tags
const input1 = "<p>Product info</p><script>alert('xss')</script>";
const output1 = sanitizeHtml(input1);
assertEqual(output1, "<p>Product info</p>", "strips script tags");

// Test 2: event handlers
const input2 = `<img src="x" onerror="alert('xss')" alt="image" />`;
const output2 = sanitizeHtml(input2);
assertNotContains(output2, "onerror", "strips onerror handler");
assertNotContains(output2, "alert", "strips alert in onerror");

// Test 3: javascript: URIs
const input3 = `<a href="javascript:alert(1)">Click here</a>`;
const output3 = sanitizeHtml(input3);
assertEqual(output3, "<a>Click here</a>", "strips javascript: URIs");

// Test 4: safe markup
const input4 = "<h1>Title</h1><p>Description with <strong>bold</strong> and <em>italic</em> text.</p>";
const output4 = sanitizeHtml(input4);
assertEqual(output4, input4, "preserves safe markup");

console.log("All sanitize-product-description tests passed successfully!");
