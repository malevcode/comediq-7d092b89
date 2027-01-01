/**
 * Adam's rule (Dec 31, 2026): email fields only take addresses ending in .com.
 * One guard for the whole site, so new forms get it for free.
 *
 * It stops a form submit, button press or Enter key while a filled-in email
 * field does not end in .com. Sign-in on /auth lets other real endings through,
 * so people who already have a .edu / .org account are not locked out.
 */
const FIELDS = 'input[type="email"], input[inputmode="email"]';
/** Mistyped .com endings, refused even when signing in. */
const TYPO = /\.(coms|comm|con|cmo)$/;
const MESSAGE = 'Please use an email that ends in .com';

function badField(from: Element): HTMLInputElement | null {
  // The form, or (for buttons outside a form) the few boxes around the button.
  let box: Element | null = from.closest('form');
  for (let up = from, i = 0; !box && up.parentElement && i < 3; i++) {
    up = up.parentElement;
    if (up.querySelector(FIELDS)) box = up;
  }
  if (!box) return null;
  const signIn = location.pathname.startsWith('/auth') && !box.querySelector('[autocomplete="new-password"]');
  return (
    Array.from(box.querySelectorAll<HTMLInputElement>(FIELDS)).find((field) => {
      const value = field.value.trim().toLowerCase();
      if (value === '' || value.endsWith('.com')) return false;
      return !signIn || TYPO.test(value);
    }) ?? null
  );
}

function guard(event: Event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (event.type === 'keydown' && ((event as KeyboardEvent).key !== 'Enter' || target.tagName !== 'INPUT')) return;
  const from = event.type === 'click' ? target.closest('button, [type="submit"]') : target;
  const field = from && badField(from);
  if (!field) return;
  event.preventDefault();
  event.stopPropagation(); // keeps the page's own handler from running
  field.setCustomValidity(MESSAGE);
  field.reportValidity();
  field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
}

export function requireComEmails() {
  for (const type of ['submit', 'click', 'keydown']) document.addEventListener(type, guard, true);
}
