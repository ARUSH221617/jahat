# React Development Guardrails & MDXEditor Integration Rules

These rules provide strict behavioral guardrails for React development, state modification lifecycles, and external component updates (such as MDXEditor) in the Jahat Educational portal.

## 1. Preventing React Infinite State/Render Loops in Hooks

### Constraint
When writing React components (especially those containing complex forms or auto-population logic like slugs, titles, and tags), any `useEffect` or lifecycle hook that modifies a state object (`formData`) while also listing that same state object (or objects derived from it) in its dependency array **MUST** be explicitly guarded.

### Guard Pattern
* **Rule**: Do NOT trigger state updates unconditionally inside hooks that depend on the updated state.
* **Implementation**: Compare the calculated target value with the current value in state before triggering the update. If the values are identical, do NOT execute `setState`.

* **Example**:
  ```typescript
  // INCORRECT (Causes infinite loop if expectedSlug is computed while sourceVal is active)
  useEffect(() => {
    if (sourceVal && !isManual) {
      setFormData(prev => ({ ...prev, slug: generateSlug(sourceVal) }));
    }
  }, [formData, isManual]);

  // CORRECT (Safe and guarded)
  useEffect(() => {
    const expectedSlug = sourceVal ? generateSlug(sourceVal) : "";
    const currentSlug = formData.slug || "";
    if (sourceVal && !isManual && currentSlug !== expectedSlug) {
      setFormData(prev => ({ ...prev, slug: expectedSlug }));
    }
  }, [formData, isManual]);
  ```

## 2. Dynamic Integration with Non-Reactive Third-Party Components (MDXEditor)

### Caveat
Third-party component packages (such as `@mdxeditor/editor` or basic rich text areas) often treat their initial value prop (`markdown` or `value`) as an initialization parameter. They do not automatically watch for dynamic, external state changes after mounting.

### Remount Pattern
* **Rule**: When dynamic external fill actions (like AI Form Fill or field-level prompts) populate rich text/markdown editor states, the component **MUST** be forced to re-mount to pick up the updated value.
* **Implementation**: Pair the editor with a reactive version/revision key (e.g. `key={\`\${field.name}-\${formRevision}\`}`) that is incremented whenever external updates occur, forcing a clean re-render.
* **Example**:
  ```typescript
  <Editor
    key={`${field.name}-${formRevision}`}
    value={value}
    onChange={onChange}
  />
  ```

## 3. GSAP Animation & CSS Transition Conflicts

### Constraint
Do NOT apply CSS transition properties (like `transition-all`, `transition: all`, or specific transitions matching animated properties) to the exact same elements that are animated by GSAP.

### Guard Pattern
* **Rule**: When animating elements with GSAP, verify that the targets do not contain transitions that block animation updates.
* **Implementation**: Either animate a wrapper div that does not have CSS transitions, or change the CSS transitions on the animated target to target only non-GSAP properties (e.g., changing `transition-all` to `transition-shadow` or `transition-colors` if GSAP is only animating `opacity` and `transform`).
