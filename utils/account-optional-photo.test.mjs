import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function accountService() {
  const calls = [];
  const source = readFileSync(new URL("../services/devotee-account.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const requireMock = (name) => name === "./api" ? { apiClient: {
    post: async (url, body) => {
      calls.push({ url, body });
      return { data: { account: { id: "test-user", memberId: "SAI123", profileImageUrl: null } } };
    },
  } } : {};
  class NativeFormData {
    entries = [];
    append(key, value) { this.entries.push([key, value]); }
  }
  new Function("require", "module", "exports", "FormData", outputText)(requireMock, module, module.exports, NativeFormData);
  return { ...module.exports, calls };
}

const form = {
  name: "Test Devotee", email: "devotee@example.test", mobileNumber: "+919876543210",
  completeAddress: "Test address", pincode: "400001", occupation: "Teacher",
  city: "Mumbai", state: "Maharashtra", country: "India", language: "en",
};

test("registration sends required details without a profile-image part when photo is skipped", async () => {
  const service = accountService();
  const account = await service.createDevoteeAccount(form);
  assert.equal(account.id, "test-user");
  assert.equal(service.calls[0].url, "/accounts");
  const parts = Object.fromEntries(service.calls[0].body.entries);
  assert.equal(parts.mobileNumber, form.mobileNumber);
  assert.equal(parts.name, form.name);
  assert.equal(Object.hasOwn(parts, "profileImage"), false);
});

test("registration includes a selected photo with native upload metadata", async () => {
  const service = accountService();
  await service.createDevoteeAccount({ ...form, profileImage: { uri: "file:///test-avatar.png", fileName: "avatar.png", mimeType: "image/png" } });
  const parts = Object.fromEntries(service.calls[0].body.entries);
  assert.deepEqual(parts.profileImage, { uri: "file:///test-avatar.png", name: "avatar.png", type: "image/png" });
});
