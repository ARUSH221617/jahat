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

## 4. Next.js Suspense Boundary for useSearchParams

### Constraint
Using the `useSearchParams()` hook in Next.js App Router client components causes Next.js to bail out of static rendering during compilation. If the page is not explicitly wrapped in a React `Suspense` boundary, the Next.js production build worker will fail with a compile-time bailout error.

### Guard Pattern
* **Rule**: Always wrap any page or client component that invokes `useSearchParams()` in a `<Suspense>` boundary.
* **Implementation**: Extract the interactive UI logic utilizing search params to a child component (e.g., `LoginForm`), and expose a default page wrapper that renders the child inside `<Suspense>`.
* **Example**:
  ```typescript
  // Child component utilizing search params
  function LoginForm() {
    const searchParams = useSearchParams();
    // ...
  }

  // Main page wrapper providing the Suspense Boundary
  export default function LoginPage() {
    return (
      <Suspense fallback={<div className="loading" />}>
        <LoginForm />
      </Suspense>
    );
  }
  ```

## 5. Graceful Session Expiration / Orphaned Session Handling

### Constraint
If a user's browser possesses a valid session token/cookie but their database user record does not exist (for example, if the database was reset or re-seeded while their cookies remained intact), API routes will return a `401 Unauthorized` or `403 Forbidden` response. Client-side pages must intercept this and purge the orphaned browser session to prevent stuck UI states.

### Guard Pattern
* **Rule**: Catch `401 Unauthorized` or `403 Forbidden` responses from API requests on session-backed routes, call `signOut` to clear the invalid cookie, and redirect.
* **Implementation**: On the client, catch 401/403 response states, call NextAuth's `signOut({ redirect: false })`, and redirect to `/login?message=auth_required`.

## 6. Next.js 16 Proxy Convention for Edge Middleware

### Constraint
Starting from Next.js 16, the standard `middleware.ts` / `middleware.js` file convention is deprecated in favor of `proxy.ts` / `proxy.js`. Using the deprecated filename generates a compiler warning during build time.

### Guard Pattern
* **Rule**: Use `proxy.ts` (or `proxy.js`) instead of `middleware.ts` for Edge routing, authentication checks, and redirects.
* **Placement**:
  - For projects using the `src/` directory layout, place the file at `src/proxy.ts`.
  - Otherwise, place it at the root as `proxy.ts`.
* **Action**: Always delete any existing `middleware.ts` or `middleware.js` files to ensure Next.js uses the new `proxy` convention cleanly and does not output deprecation warnings.

## 7. Free Order Checkout Bypass Logic

### Constraint
When implementing checkout endpoints or order creation APIs, payment gateways (e.g., ZarinPal) do not accept zero-amount transactions. Forcing a zero-cost (free) order through a payment gateway will result in compile or runtime errors, and blocks the user from checkout.

### Guard Pattern
* **Rule**: If the final calculated price after discount (`priceAfterDiscount`) is zero (or less), immediately mark the order status as `"SUCCESS"` (or completed) in the database and bypass the payment gateway integration.
* **Implementation**: Return a success response and the success page redirect URL directly before initiating any payment gateway connection.
* **Example**:
  ```typescript
  // Create order with status check
  const order = await db.order.create({
    data: {
      ...,
      status: priceAfterDiscount <= 0 ? "SUCCESS" : "PENDING"
    }
  });

  // Bypass payment gateway for free checkouts
  if (priceAfterDiscount <= 0) {
    return NextResponse.json({
      redirectUrl: `/cart/complete?orderId=${order.id}&refId=FREE`
    });
  }

  // Initiate gateway (Zarinpal, etc.)
  ...
  ```

## 8. Combined Login & Register Onboarding Flow

### Constraint
If an authentication page is designated as a combined "ورود / ثبت‌نام" (Login / Register) page, it must allow both existing users to log in and new users to register. Passing strict flow enforcement flags (such as `flow: "login"`) to the OTP generation API will trigger user-not-found errors for new accounts.

### Guard Pattern
* **Rule**: Do not enforce strict user existence validation checks on combined onboarding forms.
* **Implementation**: Omit the `flow: "login"` parameter in the OTP request payload, allowing the authentication backend to generate the OTP for any valid mobile number and register the account automatically upon verification.


