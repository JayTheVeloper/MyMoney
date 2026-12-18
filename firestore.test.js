const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function validTimestamp() {
  return new Date(Date.now() - 1000);
}

test("Unauthenticated user: cannot read or write any user subcollections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("investments").get());
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("investments").doc("inv_1").set({
      userId: ALICE_UID,
      name: "Index Fund",
      type: "Funds",
      invested: 1000,
      value: 1100,
      createdAt: validTimestamp(),
      updatedAt: validTimestamp(),
    })
  );
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("settings").doc("preferences").get()
  );
});

test("User settings: valid create and partial update succeed; invalid currency/years or shadow fields fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 10000);
  const prefsRef = aliceDb.collection("users").doc(ALICE_UID).collection("settings").doc("preferences");

  await assertSucceeds(
    prefsRef.set({
      userId: ALICE_UID,
      currency: "₱",
      projMode: "inv",
      projStart: 0,
      projMonthly: 5000,
      projRate: 6,
      projYears: 20,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    prefsRef.update({
      currency: "$",
      projMode: "custom",
      projStart: 10000,
      projMonthly: 500,
      projRate: 7.5,
      projYears: 30,
      updatedAt: validTimestamp(),
    })
  );

  // Reject wrong currency
  await assertFails(
    prefsRef.update({
      currency: "BTC",
      updatedAt: validTimestamp(),
    })
  );

  // Reject years > 60
  await assertFails(
    prefsRef.update({
      projYears: 90,
      updatedAt: validTimestamp(),
    })
  );

  // Reject shadow field
  await assertFails(
    prefsRef.update({
      currency: "€",
      isAdmin: true,
      updatedAt: validTimestamp(),
    })
  );

  // Reject non-preferences settings document ID
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("settings").doc("other").set({
      userId: ALICE_UID,
      currency: "$",
      projMode: "inv",
      projStart: 0,
      projMonthly: 100,
      projRate: 5,
      projYears: 10,
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("Investments: Kotlin create/update/list/delete payloads succeed; id injection and tampered timestamps fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 10000);
  const invCol = aliceDb.collection("users").doc(ALICE_UID).collection("investments");

  // List empty subcollection succeeds
  await assertSucceeds(invCol.get());

  // Create without optional rate (omitted, matching Kotlin payload)
  await assertSucceeds(
    invCol.doc("inv_1").set({
      userId: ALICE_UID,
      name: "VTI ETF",
      type: "Funds",
      invested: 5000,
      value: 5400,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Create with optional rate
  await assertSucceeds(
    invCol.doc("inv_2").set({
      userId: ALICE_UID,
      name: "High Yield Bank",
      type: "Bank account",
      invested: 2000,
      value: 2050,
      rate: 4.5,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Update mutable fields
  await assertSucceeds(
    invCol.doc("inv_1").update({
      name: "Vanguard VTI",
      type: "Stocks",
      invested: 6000,
      value: 6600,
      rate: 8.0,
      updatedAt: validTimestamp(),
    })
  );

  // Reject @DocumentId `id` field inside payload
  await assertFails(
    invCol.doc("inv_bad").set({
      id: "inv_bad",
      userId: ALICE_UID,
      name: "Bad",
      type: "Stocks",
      invested: 100,
      value: 100,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Reject immutable createdAt change
  await assertFails(
    invCol.doc("inv_1").update({
      createdAt: validTimestamp(),
      updatedAt: validTimestamp(),
    })
  );

  // Reject future timestamp
  await assertFails(
    invCol.doc("inv_future").set({
      userId: ALICE_UID,
      name: "Future",
      type: "Stocks",
      invested: 100,
      value: 100,
      createdAt: new Date(Date.now() + 60000),
      updatedAt: new Date(Date.now() + 60000),
    })
  );

  // Delete succeeds
  await assertSucceeds(invCol.doc("inv_2").delete());
});

test("Transactions & Plans: Kotlin payloads succeed and enforce field constraints", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 10000);
  const txCol = aliceDb.collection("users").doc(ALICE_UID).collection("transactions");
  const plansCol = aliceDb.collection("users").doc(ALICE_UID).collection("plans");

  await assertSucceeds(
    txCol.doc("tx_1").set({
      userId: ALICE_UID,
      holdingId: "inv_1",
      date: "2026-12-18",
      kind: "dep",
      amount: 500,
      note: "Monthly transfer",
      createdAt: created,
      updatedAt: created,
    })
  );

  // Reject zero/negative amount
  await assertFails(
    txCol.doc("tx_zero").set({
      userId: ALICE_UID,
      holdingId: "inv_1",
      date: "2026-12-18",
      kind: "dep",
      amount: 0,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Savings plan with optional targetDate omitted
  await assertSucceeds(
    plansCol.doc("plan_1").set({
      userId: ALICE_UID,
      name: "Emergency Fund",
      target: 100000,
      saved: 25000,
      monthly: 5000,
      rate: 3.5,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Update plan progress
  await assertSucceeds(
    plansCol.doc("plan_1").update({
      saved: 30000,
      monthly: 6000,
      rate: 4.0,
      updatedAt: validTimestamp(),
    })
  );
});

test("Cross-user isolation: Bob cannot read, list, create, update, or delete Alice's data", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const adminDb = context.firestore();
    const created = new Date(Date.now() - 10000);
    await adminDb.collection("users").doc(ALICE_UID).collection("investments").doc("alice_inv").set({
      userId: ALICE_UID,
      name: "Alice Index",
      type: "Funds",
      invested: 1000,
      value: 1200,
      createdAt: created,
      updatedAt: created,
    });
  });

  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const aliceInv = bobDb.collection("users").doc(ALICE_UID).collection("investments");

  await assertFails(aliceInv.get());
  await assertFails(aliceInv.doc("alice_inv").get());
  await assertFails(aliceInv.doc("alice_inv").update({ value: 0, updatedAt: validTimestamp() }));
  await assertFails(aliceInv.doc("alice_inv").delete());
  await assertFails(
    aliceInv.doc("bob_inject").set({
      userId: BOB_UID,
      name: "Injected",
      type: "Stocks",
      invested: 10,
      value: 10,
      createdAt: validTimestamp(),
      updatedAt: validTimestamp(),
    })
  );
});
