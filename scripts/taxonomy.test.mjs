import test from "node:test";
import assert from "node:assert/strict";
import { applyChange, emptyTaxonomy, readTaxonomy, MAX_CATEGORIES, MAX_NAME_LENGTH, TaxonomyError } from "../src/lib/taxonomy.ts";

const now = "2026-12-31T00:00:00Z";
const later = "2026-12-31T01:00:00Z";
const apply = (data, change, id = "new", timestamp = now) => applyChange(data, change, id, timestamp);
const code = expected => error => error instanceof TaxonomyError && error.code === expected;
const create = (data, name, id) => apply(data, { kind: "createCategory", name }, id);
const sub = (data, categoryId, name, id) => apply(data, { kind: "createSubcategory", categoryId, name }, id);

test("category creation normalizes Unicode and whitespace and does not change original data", () => {
  const before = emptyTaxonomy();
  const after = create(before, "  Ｖehicles    &   transport ", "vehicles");
  assert.equal(after.categories[0].name, "Vehicles & transport");
  assert.equal(after.categories[0].createdAt, now);
  assert.deepEqual(before, emptyTaxonomy());
  assert.deepEqual(readTaxonomy(JSON.parse(JSON.stringify(after))), after);
});

test("invalid, reserved and duplicate category names are rejected", () => {
  const data = create(emptyTaxonomy(), "Personal", "personal");
  for (const name of [" ", "", "line\nbreak", "x".repeat(MAX_NAME_LENGTH + 1)]) {
    assert.throws(() => create(data, name, "new"), code("invalidName"));
  }
  assert.throws(() => create(data, "unCategorized", "new"), code("reservedName"));
  assert.throws(() => create(data, "Sin categoría", "new"), code("reservedName"));
  assert.throws(() => create(data, " PERSONAL ", "new"), code("duplicateName"));
  assert.equal(create(data, "x".repeat(MAX_NAME_LENGTH), "new").categories.length, 2);
});

test("rename keeps IDs, children and creation timestamps", () => {
  const data = sub(create(emptyTaxonomy(), "Vehicle", "vehicle"), "vehicle", "Insurance", "insurance");
  const renamed = apply(data, { kind: "renameCategory", id: "vehicle", name: "Vehículos" }, "unused", later);
  assert.equal(renamed.categories[0].id, "vehicle");
  assert.equal(renamed.categories[0].updatedAt, later);
  assert.equal(renamed.categories[0].createdAt, now);
  assert.equal(renamed.categories[0].name, "Vehículos");
  assert.deepEqual(renamed.subcategories, data.subcategories);
});

test("subcategory names are scoped to the parent and cannot be orphaned", () => {
  const parents = create(create(emptyTaxonomy(), "Vehicle", "vehicle"), "House", "house");
  const data = sub(sub(parents, "vehicle", "Insurance", "vehicle-insurance"), "house", "INSURANCE", "house-insurance");
  assert.equal(data.subcategories.length, 2);
  assert.throws(() => sub(data, "vehicle", " insurance ", "duplicate"), code("duplicateName"));
  assert.throws(() => sub(data, "missing", "Insurance", "orphan"), code("notFound"));
});

test("moving and renaming subcategories preserves IDs and refuses duplicate destination names", () => {
  const parents = create(create(emptyTaxonomy(), "Vehicle", "vehicle"), "House", "house");
  const data = sub(sub(parents, "vehicle", "Insurance", "one"), "house", "Insurance", "two");
  assert.throws(() => apply(data, { kind: "editSubcategory", id: "one", categoryId: "house", name: "Insurance" }), code("duplicateName"));
  const next = apply(data, { kind: "editSubcategory", id: "one", categoryId: "house", name: "Car insurance" }, "unused", later);
  assert.deepEqual(next.subcategories[0], { id: "one", categoryId: "house", name: "Car insurance", createdAt: now, updatedAt: later });
});

test("delete never cascades and requires empty parent", () => {
  const data = sub(create(emptyTaxonomy(), "Vehicle", "vehicle"), "vehicle", "Insurance", "insurance");
  assert.throws(() => apply(data, { kind: "deleteCategory", id: "vehicle" }), code("notEmpty"));
  const next = apply(data, { kind: "deleteSubcategory", id: "insurance" });
  const empty = apply(next, { kind: "deleteCategory", id: "vehicle" });
  assert.deepEqual(empty, emptyTaxonomy());
  assert.equal(data.subcategories.length, 1);
  assert.throws(() => apply(empty, { kind: "deleteCategory", id: "missing" }), code("notFound"));
});

test("malformed/version-incompatible/duplicate/orphan storage is not silently reset", () => {
  const data = sub(create(emptyTaxonomy(), "Vehicle", "vehicle"), "vehicle", "Insurance", "insurance");
  for (const invalid of [
    null, { version: 2 }, { ...data, categories: null }, { ...data, categories: [data.categories[0], data.categories[0]] },
    { ...data, subcategories: [{ ...data.subcategories[0], categoryId: "orphan" }] },
    { ...data, subcategories: [{ ...data.subcategories[0], id: "vehicle" }] },
  ]) assert.throws(() => readTaxonomy(invalid), code("storage"));
});

test("category limit is enforced", () => {
  let data = emptyTaxonomy();
  for (let i = 0; i < MAX_CATEGORIES; i++) data = create(data, "Category " + i, String(i));
  assert.throws(() => create(data, "Extra", "extra"), code("limit"));
});
