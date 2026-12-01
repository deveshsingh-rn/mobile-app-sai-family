import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function loadAuth() {
  const saved = [];
  let guestEnded = 0;
  const secureStore = {
    isAvailableAsync: async () => true,
    setItemAsync: async (...args) => saved.push(args),
  };
  const source = readFileSync(new URL("../services/auth.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const requireMock = (name) => {
    if (name === "expo-secure-store") return secureStore;
    if (name === "./guest-session") return { endGuestSession: async () => { guestEnded += 1; } };
    return {};
  };
  new Function("require", "module", "exports", outputText)(requireMock, module, module.exports);
  return { ...module.exports, saved, guestEnded: () => guestEnded };
}

test("phone-only users have a usable account without inventing a Devotee ID", () => {
  const auth = loadAuth();
  const account = auth.authUserToDevoteeAccount({ id: "user-1", mobileNumber: "+919876543210", memberId: null });
  assert.equal(account.id, "user-1");
  assert.equal(account.authorId, "user-1");
  assert.equal(account.mobileNumber, "+919876543210");
  assert.equal(account.memberId, "");
  assert.equal(account.name, "Sai Devotee");
});

test("verified phone-only sign-in persists tokens and ends guest access", async () => {
  const auth = loadAuth();
  const session = { user: { id: "user-1", memberId: null }, tokens: { accessToken: "test-token" } };
  await auth.saveAuthSession(session);
  assert.deepEqual(JSON.parse(auth.saved[0][1]), session);
  assert.equal(auth.guestEnded(), 1);
});

test("an incomplete authentication response does not end guest access", async () => {
  const auth = loadAuth();
  await auth.saveAuthSession({ user: { id: "user-1" } });
  assert.equal(auth.guestEnded(), 0);
});

test("completed accounts retain their actual Devotee ID", () => {
  const auth = loadAuth();
  assert.equal(auth.authUserToDevoteeAccount({ id: "user-1", memberId: "SAI123" }).memberId, "SAI123");
});

test("login proceeds for a verified user without requiring profile completion", async () => {
  const source = readFileSync(new URL("../screens/authscreen.tsx", import.meta.url), "utf8");
  const tree = ts.createSourceFile("authscreen.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let initializer;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(tree) === "completeLogin") initializer = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(tree);
  assert.ok(initializer, "The sign-in completion handler must exist");
  const { outputText } = ts.transpileModule(`const completeLogin = ${initializer.getText(tree)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  });
  const auth = loadAuth();
  const saved = [];
  const actions = [];
  let continued = 0;
  const completeLogin = new Function("saveDevoteeAccount", "authUserToDevoteeAccount", "dispatch", "loadSavedDevoteeAccountRequest", "onContinue", `${outputText}\nreturn completeLogin;`)(
    async (account) => saved.push(account), auth.authUserToDevoteeAccount,
    (action) => actions.push(action), () => ({ type: "load-saved" }), () => { continued += 1; },
  );
  await completeLogin({ id: "user-1", mobileNumber: "+919876543210", memberId: null });
  assert.equal(saved[0].id, "user-1");
  assert.equal(saved[0].memberId, "");
  assert.equal(continued, 1);
  assert.deepEqual(actions, [{ type: "load-saved" }]);
  await assert.rejects(() => completeLogin({}), /profile was not returned/);
});
