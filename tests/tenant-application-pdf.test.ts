import assert from "node:assert/strict";
import test from "node:test";
import { inflateSync } from "node:zlib";
import type { TenantProfileDetail } from "../src/components/tenants/tenant-types";
import {
  createTenantApplicationPdf,
  downloadTenantApplication,
  loadTenantApplicationImages,
} from "../src/lib/tenant-application-pdf";

const tenant: TenantProfileDetail = {
  id: "tenant-1",
  hostel_id: "property-1",
  hostel_name: "Maple House",
  hostel_location: "Pune",
  hostel_address: "1 Main Street, Pune",
  room_id: "room-1",
  room_number: "101",
  full_name: "Alex Sample",
  email: "alex@example.com",
  phone: "1234567890",
  phone_verified: true,
  status: "active",
  gender: "rather_not_say",
  occupation_type: "Student",
  institution_name: "College",
  govt_id_type: "Aadhaar",
  govt_id_last4: "1234",
  aadhar_last4: "1234",
  profile_photo_url: null,
  govt_id_front_url: null,
  govt_id_back_url: null,
  alternate_id_url: null,
  document_presence: {
    profile_photo: false,
    govt_id_front: false,
    govt_id_back: false,
    alternate_id: false,
  },
  profile_completion_percentage: 100,
  profile_completion_missing: [],
  agreed_rent_amount: 0,
  security_deposit: null,
  security_deposit_returned: null,
  join_date: "2026-01-01",
  rent_start_date: "2026-01-02",
  move_out_date: null,
  first_activated_at: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

function pages(pdf: ReturnType<typeof createTenantApplicationPdf>) {
  return [...pdf.output().matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].slice(0, pdf.getNumberOfPages())
    .map((match) => inflateSync(Buffer.from(match[1], "latin1")).toString("latin1"));
}

test("application uses saved details and omits the terms page when no terms are saved", () => {
  for (const terms of [null, "", "  \n "]) {
    const pdf = createTenantApplicationPdf(tenant, terms);
    assert.equal(pdf.getNumberOfPages(), 1);
    const content = pages(pdf)[0];
    assert.match(content, /Maple House/);
    assert.match(content, /Alex Sample/);
    assert.match(content, /INR 0/);
    assert.match(content, /Not provided/);
    assert.match(content, /Aadhaar ending 1234/);
    assert.doesNotMatch(content, /Terms and conditions/);
  }
});

test("a completed stay with wrapped fields keeps signatures with the application and masks the ID", () => {
  const output = pages(createTenantApplicationPdf({
    ...tenant,
    hostel_address: "West Tower, opposite the community centre, near the park entrance, Garden Lane, Pune, Maharashtra",
    occupation_type: "working_professional",
    institution_name: "School of Design and Applied Sciences, City Institute of Technology",
    status: "moved_out",
    move_out_date: "2026-11-30",
    security_deposit_returned: 12345.75,
    govt_id_last4: "private4321",
  }, "House rules"));

  assert.equal(output.length, 2);
  assert.match(output[0], /Working professional/);
  assert.match(output[0], /Moved out/);
  assert.match(output[0], /INR 12,345.75/);
  assert.match(output[0], /Aadhaar ending 4321/);
  assert.doesNotMatch(output[0], /private4321/);
  assert.match(output[0], /Applicant signature/);
  assert.match(output[0], /Property representative/);
  assert.match(output[1], /House rules/);
});

test("saved terms start on the next page and continue without truncation", () => {
  const terms = `${"House rule line\n".repeat(120)}Final rule`;
  const pdf = createTenantApplicationPdf(tenant, terms);
  const content = pages(pdf);
  assert.ok(pdf.getNumberOfPages() > 2);
  assert.doesNotMatch(content[0], /House rule line/);
  assert.match(content[1], /Terms and conditions/);
  assert.match(content[content.length - 1], /Final rule/);
});

test("a full sheet of property terms fits without a duplicate heading or orphan final line", () => {
  const rules = Array.from({ length: 10 }, (_, index) =>
    `${index + 1}. HOUSE RULES\r\n- First item\r\n- Second item\r\n- Third item`,
  );
  const terms = ["TERMS AND CONDITIONS FOR TENANTS", ...rules, "Final paragraph"].join("\r\n\r\n");
  const content = pages(createTenantApplicationPdf(tenant, terms));
  assert.equal(content.length, 2);
  assert.equal(content[1].match(/terms and conditions/gi)?.length, 1);
  assert.match(content[1], /10\. HOUSE RULES/);
  assert.match(content[1], /Final paragraph/);
});

test("photo appears on the form and ID images follow the terms", () => {
  const image = {
    data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4//8/AAX+Av5Y8msOAAAAAElFTkSuQmCC",
    width: 100,
    height: 150,
  };
  const pdf = createTenantApplicationPdf(tenant, "House rules", {
    profile_photo: image,
    govt_id_front: image,
    govt_id_back: image,
    alternate_id: image,
  });
  const content = pages(pdf);
  assert.equal(pdf.getNumberOfPages(), 4);
  assert.match(content[0], /\/I\d+ Do/);
  const frame = content[0].match(/([\d.]+) -([\d.]+) re\nW\nn/);
  assert.ok(frame, "The portrait should be clipped to its passport-size frame.");
  assert.ok(Math.abs(Number(frame[1]) * 25.4 / 72 - 35) < 0.01);
  assert.ok(Math.abs(Number(frame[2]) * 25.4 / 72 - 45) < 0.01);
  assert.match(content[1], /House rules/);
  assert.match(content[2], /Government ID - front/);
  assert.match(content[2], /Government ID - back/);
  assert.equal((content[2].match(/\/I\d+ Do/g) ?? []).length, 2);
  assert.match(content[3], /Additional ID/);
  assert.match(content[3], /\/I\d+ Do/);

  const withoutTerms = createTenantApplicationPdf(tenant, null, { govt_id_front: image });
  assert.equal(withoutTerms.getNumberOfPages(), 2);
  const idPage = pages(withoutTerms)[1];
  assert.match(idPage, /Government ID - front/);
  const scan = idPage.match(/([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm\n\/I\d+ Do/);
  assert.ok(scan);
  assert.ok(Number(scan[2]) > 500, "A single portrait scan should use the full page height.");
  assert.ok(Math.abs(Number(scan[1]) / Number(scan[2]) - image.width / image.height) < 0.001);
});

test("a stored document without an accessible URL fails instead of producing an incomplete PDF", async () => {
  await assert.rejects(
    downloadTenantApplication({
      ...tenant,
      document_presence: { ...tenant.document_presence, govt_id_front: true },
    }, null),
    /Could not access government ID - front/i,
  );
});

test("stored images are fetched, decoded and released for the PDF", async () => {
  const globals = ["fetch", "Image", "document"] as const;
  const originals = globals.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
  const createUrl = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revokeUrl = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  const requested: string[] = [];
  const revoked: string[] = [];
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: async (url: string) => {
      requested.push(url);
      return new Response(new Blob(["image"]), { status: 200 });
    },
  });
  Object.defineProperty(globalThis, "Image", {
    configurable: true,
    value: class {
      src = "";
      naturalWidth = 800;
      naturalHeight = 600;
      async decode() {}
    },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({ fillStyle: "", fillRect: () => {}, drawImage: () => {} }),
        toDataURL: () => "data:image/jpeg;base64,example",
      }),
    },
  });
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: () => "blob:sample" });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: (url: string) => revoked.push(url) });
  try {
    const images = await loadTenantApplicationImages({
      ...tenant,
      profile_photo_url: "https://example.test/photo",
      govt_id_front_url: "https://example.test/front",
      document_presence: { ...tenant.document_presence, profile_photo: true, govt_id_front: true },
    });
    assert.deepEqual(requested.sort(), ["https://example.test/front", "https://example.test/photo"]);
    assert.deepEqual(revoked, ["blob:sample", "blob:sample"]);
    assert.equal(images.profile_photo?.width, 800);
    assert.equal(images.govt_id_front?.height, 600);
    assert.equal(images.govt_id_back, undefined);
  } finally {
    globals.forEach((key, index) => {
      const original = originals[index];
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
    if (createUrl) Object.defineProperty(URL, "createObjectURL", createUrl);
    if (revokeUrl) Object.defineProperty(URL, "revokeObjectURL", revokeUrl);
  }
});

test("an image download failure is reported", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: async () => new Response(null, { status: 403 }),
  });
  try {
    await assert.rejects(loadTenantApplicationImages({
      ...tenant,
      profile_photo_url: "https://example.test/expired",
      document_presence: { ...tenant.document_presence, profile_photo: true },
    }), /Could not load profile photo/i);
  } finally {
    if (original) Object.defineProperty(globalThis, "fetch", original);
    else Reflect.deleteProperty(globalThis, "fetch");
  }
});

test("non-Latin tenant details and terms are rendered without dropping text", () => {
  const drawn: string[] = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  const context = {
    font: "",
    fillStyle: "",
    textBaseline: "",
    measureText: (value: string) => ({ width: [...value].length * 6 }),
    scale: () => {},
    fillText: (value: string) => drawn.push(value),
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        nodeType: 1,
        nodeName: "CANVAS",
        width: 0,
        height: 0,
        getContext: () => context,
        toDataURL: () => "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4//8/AAX+Av5Y8msOAAAAAElFTkSuQmCC",
      }),
    },
  });
  try {
    const terms = "नियम".repeat(120);
    const name = "अनन्या शर्मा";
    createTenantApplicationPdf({ ...tenant, full_name: name }, terms);
    assert.ok(drawn.includes(name));
    assert.ok(drawn.includes(`Applicant: ${name}`));
    assert.equal(drawn.filter((line) => !line.includes(name)).join(""), terms);
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
