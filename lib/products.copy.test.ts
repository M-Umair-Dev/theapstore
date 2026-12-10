import assert from "node:assert/strict";
import test from "node:test";
import { nextCopyName, slugify } from "./products.ts";

test("first copy suffixes the original title", () => {
  const copy = nextCopyName("Netflix Premium", new Set());
  assert.equal(copy.title, "Netflix Premium (Copy)");
  assert.equal(copy.slug, slugify("Netflix Premium (Copy)"));
  assert.equal(copy.slug, "netflix-premium-copy");
});

test("a taken slug uses Copy 2 on the original title", () => {
  const copy = nextCopyName(
    "Netflix Premium",
    new Set(["netflix-premium-copy"]),
  );
  assert.equal(copy.title, "Netflix Premium (Copy 2)");
  assert.equal(copy.slug, "netflix-premium-copy-2");
  assert.equal(copy.title.includes("(Copy) (Copy)"), false);
});

test("Copy 2 taken skips to Copy 3", () => {
  const copy = nextCopyName(
    "Netflix Premium",
    new Set(["netflix-premium-copy", "netflix-premium-copy-2"]),
  );
  assert.equal(copy.title, "Netflix Premium (Copy 3)");
  assert.equal(copy.slug, "netflix-premium-copy-3");
});

test("does not reuse the source slug", () => {
  const copy = nextCopyName("Widget", new Set(["widget"]));
  assert.equal(copy.slug, "widget-copy");
  assert.notEqual(copy.slug, "widget");
});

test("gives up when every copy slug is taken", () => {
  const taken = new Set<string>();
  for (let n = 1; n <= 100; n++) {
    const title = n === 1 ? "A (Copy)" : `A (Copy ${n})`;
    taken.add(slugify(title));
  }
  assert.throws(() => nextCopyName("A", taken), /free name/);
});
