import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../screens/authscreen.tsx", import.meta.url), "utf8");
const tree = ts.createSourceFile("authscreen.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const handlers = new Map();
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.initializer) {
    handlers.set(node.name.getText(tree), node.initializer);
  }
  ts.forEachChild(node, visit);
}
visit(tree);

function bind(name, context) {
  const initializer = handlers.get(name);
  assert.ok(initializer, `Missing ${name}`);
  const { outputText } = ts.transpileModule(`const handler = ${initializer.getText(tree)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  });
  return new Function(...Object.keys(context), `${outputText}\nreturn handler;`)(...Object.values(context));
}

function harness() {
  let resolveRequest;
  let rejectRequest;
  const pending = new Promise((resolve, reject) => { resolveRequest = resolve; rejectRequest = reject; });
  const state = { phoneNumber: "9876543210", otpSent: true, otpDestination: "+919876543210", mobileOtp: "123456" };
  const alerts = [];
  const events = [];
  const context = {
    isSubmitting: false,
    sanitizedPhoneNumber: "9876543210",
    fullMobileNumber: "+919876543210",
    selectedCountry: { code: "IN" },
    otpRequestVersion: { current: 0 },
    sendUserMobileOtp: () => pending,
    trackProductEvent: (...args) => events.push(args),
    Alert: { alert: (...args) => alerts.push(args) },
  };
  for (const key of ["phoneNumber", "otpSent", "otpDestination", "mobileOtp", "mobilePin", "confirmMobilePin", "selectedCountry", "pinMode", "isSubmitting"]) {
    context[`set${key[0].toUpperCase()}${key.slice(1)}`] = (value) => { state[key] = value; };
  }
  return { state, alerts, events, context, resolveRequest, rejectRequest };
}

test("editing the number clears OTP state, destination and entered credentials", () => {
  const h = harness();
  bind("handlePhoneNumberChange", h.context)("9988776655");
  assert.equal(h.state.phoneNumber, "9988776655");
  assert.equal(h.state.otpSent, false);
  assert.equal(h.state.otpDestination, null);
  assert.equal(h.state.mobileOtp, "");
  assert.equal(h.state.mobilePin, "");
});

test("late OTP success after number change cannot restore the old OTP step", async () => {
  const h = harness();
  const sending = bind("handleSendOtp", h.context)();
  bind("handlePhoneNumberChange", h.context)("9988776655");
  h.resolveRequest({});
  await sending;
  assert.equal(h.state.otpSent, false);
  assert.equal(h.state.otpDestination, null);
  assert.equal(h.state.isSubmitting, false);
  assert.deepEqual(h.alerts, []);
  assert.deepEqual(h.events, []);
});

test("late OTP failure after country change does not show an obsolete error", async () => {
  const h = harness();
  const sending = bind("handleSendOtp", h.context)();
  bind("handleCountrySelect", h.context)({ code: "US", dialCode: "+1" });
  h.rejectRequest(new Error("Old request failed"));
  await sending;
  assert.equal(h.state.otpSent, false);
  assert.equal(h.state.mobileOtp, "");
  assert.deepEqual(h.alerts, []);
});

test("an unchanged destination enters the OTP step after a successful send", async () => {
  const h = harness();
  const sending = bind("handleSendOtp", h.context)();
  h.resolveRequest({});
  await sending;
  assert.equal(h.state.otpSent, true);
  assert.equal(h.state.otpDestination, "+919876543210");
  assert.equal(h.alerts[0][0], "OTP sent");
  assert.equal(h.events.length, 1);
});
