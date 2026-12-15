import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

// jsdom does not implement <dialog> modality; a minimal open/close is enough for component tests.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
}

// jsdom has no layout, so scrolling is a no-op (tests spy on it where scroll behaviour matters).
window.scrollTo = (() => {}) as typeof window.scrollTo;

// jsdom has no object URLs. Downloads revoke theirs on a 1 s timer, which can fire after a test has removed its own
// stub (seen on slower CI machines), so keep harmless defaults in place underneath any per-test stubs.
if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:jsdom';
if (!URL.revokeObjectURL) URL.revokeObjectURL = () => undefined;
