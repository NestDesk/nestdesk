import assert from "node:assert/strict";
import test from "node:test";
import { catalog, searchGuides } from "../src/app/help/catalog";

test("topic shortcuts, FAQs and next steps resolve within their own portal", () => {
  for (const { topics, shortcuts, questions } of Object.values(catalog)) {
    const guides = topics.flatMap(topic => topic.guides);
    const ids = new Set(guides.map(guide => guide.id));
    assert.equal(ids.size, guides.length);
    for (const [, id] of shortcuts) assert.ok(ids.has(id), id);
    for (const { guide } of questions) assert.ok(ids.has(guide), guide);
    for (const { nextGuide } of guides) {
      if (nextGuide) assert.ok(ids.has(nextGuide), nextGuide);
    }
  }
});

test("task searches find the right guide even from the other portal", () => {
  assert.equal(searchGuides("How do I add a new tenant?", "tenant")[0]?.guide.id, "invite-tenants");
  assert.equal(searchGuides("RENT RECEIPTS", "owner")[0]?.guide.id, "download-receipt");
  assert.equal(searchGuides("How can I pay my rent?", "owner")[0]?.guide.id, "pay-rent");
  assert.equal(searchGuides("raise a complaint", "owner")[0]?.guide.id, "report-issue");
  assert.deepEqual(searchGuides("no-such-topic", "owner"), []);
  assert.deepEqual(searchGuides("   ", "tenant"), []);
});

test("shared guides appear once, in the selected portal", () => {
  for (const role of ["owner", "tenant"] as const) {
    const resets = searchGuides("forgot password", role).filter(item => item.guide.id === "reset-password");
    assert.deepEqual(resets.map(item => item.role), [role]);
  }
});
