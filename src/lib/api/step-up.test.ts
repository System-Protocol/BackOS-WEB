import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, StepUpCancelledError, StepUpRequiredError } from "./errors.ts";
import { MAX_STEP_UP_ATTEMPTS, runWithStepUp, stepUpMethodOf } from "./step-up.ts";

test("stepUpMethodOf : seule une 401 avec le code dédié demande un step-up", () => {
  assert.equal(stepUpMethodOf(401, { error: "StepUpRequired" }), "totp");
  assert.equal(stepUpMethodOf(401, { error: "StepUpPasskeyRequired" }), "passkey");
  // Une session expirée ou un mauvais code NE SONT PAS des demandes de step-up.
  assert.equal(stepUpMethodOf(401, { error: "Unauthorized", message: "Re-authentication failed." }), null);
  assert.equal(stepUpMethodOf(401, undefined), null);
  assert.equal(stepUpMethodOf(401, null), null);
  assert.equal(stepUpMethodOf(401, "StepUpRequired"), null);
  // Le code seul ne suffit pas : il faut bien une 401.
  assert.equal(stepUpMethodOf(403, { error: "StepUpRequired" }), null);
  assert.equal(stepUpMethodOf(200, { error: "StepUpRequired" }), null);
});

test("runWithStepUp : une action qui n'exige rien s'exécute une seule fois, sans interroger l'utilisateur", async () => {
  let handlerCalls = 0;
  const result = await runWithStepUp(
    async (headers) => {
      assert.deepEqual(headers, {});
      return "ok";
    },
    () => async () => {
      handlerCalls++;
      return {};
    },
  );
  assert.equal(result, "ok");
  assert.equal(handlerCalls, 0);
});

test("runWithStepUp : demande la preuve puis rejoue l'action avec les en-têtes fournis", async () => {
  const seen: Array<Record<string, string>> = [];
  const asked: Array<[string, string | null]> = [];
  const result = await runWithStepUp(
    async (headers) => {
      seen.push(headers);
      if (!headers["X-TOTP-Code"]) throw new StepUpRequiredError("totp", "Step-up required");
      return "done";
    },
    () => async (method, previousError) => {
      asked.push([method, previousError]);
      return { "X-TOTP-Code": "123456" };
    },
  );
  assert.equal(result, "done");
  assert.deepEqual(seen, [{}, { "X-TOTP-Code": "123456" }]);
  assert.deepEqual(asked, [["totp", null]]);
});

test("runWithStepUp : un compte avec passkey reçoit la méthode 'passkey'", async () => {
  let method = "";
  await runWithStepUp(
    async (headers) => {
      if (!headers["X-Step-Up-Token"]) throw new StepUpRequiredError("passkey", "Use your passkey");
      return 1;
    },
    () => async (m) => {
      method = m;
      return { "X-Step-Up-Token": "t".repeat(43) };
    },
  );
  assert.equal(method, "passkey");
});

test("runWithStepUp : un mauvais code est redemandé avec le message du serveur, puis accepté", async () => {
  const messages: Array<string | null> = [];
  let call = 0;
  let n = 0;
  const handler = async (_m: string, previousError: string | null) => {
    messages.push(previousError);
    return { "X-TOTP-Code": n++ === 0 ? "000000" : "111111" };
  };
  const result = await runWithStepUp(
    async (headers) => {
      call++;
      if (call === 1) throw new StepUpRequiredError("totp", "Step-up required");
      if (headers["X-TOTP-Code"] === "000000") throw new ApiError(401, "Re-authentication failed.");
      return "ok";
    },
    () => handler,
  );
  assert.equal(result, "ok");
  assert.deepEqual(messages, [null, "Re-authentication failed."]);
});

test("runWithStepUp : plafond de tentatives, puis la dernière erreur est renvoyée", async () => {
  let handlerCalls = 0;
  let execCalls = 0;
  const handler = async () => {
    handlerCalls++;
    return { "X-TOTP-Code": "000000" };
  };
  await assert.rejects(
    runWithStepUp(
      async (headers) => {
        execCalls++;
        if (!headers["X-TOTP-Code"]) throw new StepUpRequiredError("totp", "Step-up required");
        throw new ApiError(401, "Re-authentication failed.");
      },
      () => handler,
    ),
    (err: unknown) => err instanceof ApiError && err.message === "Re-authentication failed.",
  );
  assert.equal(handlerCalls, MAX_STEP_UP_ATTEMPTS);
  assert.equal(execCalls, 1 + MAX_STEP_UP_ATTEMPTS); // jamais plus que prévu : pas de boucle infinie
});

test("runWithStepUp : annuler la boîte de dialogue annule l'action, sans rejeu", async () => {
  let execCalls = 0;
  await assert.rejects(
    runWithStepUp(
      async () => {
        execCalls++;
        throw new StepUpRequiredError("totp", "Step-up required");
      },
      () => async () => {
        throw new StepUpCancelledError();
      },
    ),
    (err: unknown) => err instanceof StepUpCancelledError,
  );
  assert.equal(execCalls, 1);
});

test("runWithStepUp : une autre erreur (403, 500...) pendant le rejeu n'est PAS retentée", async () => {
  let handlerCalls = 0;
  await assert.rejects(
    runWithStepUp(
      async (headers) => {
        if (!headers["X-TOTP-Code"]) throw new StepUpRequiredError("totp", "Step-up required");
        throw new ApiError(403, "You are not allowed to do this.");
      },
      () => async () => {
        handlerCalls++;
        return { "X-TOTP-Code": "123456" };
      },
    ),
    (err: unknown) => err instanceof ApiError && err.statusCode === 403,
  );
  assert.equal(handlerCalls, 1);
});

test("runWithStepUp : sans interface de confirmation enregistrée, l'erreur remonte telle quelle", async () => {
  await assert.rejects(
    runWithStepUp(
      async () => {
        throw new StepUpRequiredError("totp", "Step-up required");
      },
      () => null,
    ),
    (err: unknown) => err instanceof StepUpRequiredError,
  );
});

test("runWithStepUp : une erreur ordinaire au premier appel n'ouvre aucune confirmation", async () => {
  let handlerCalls = 0;
  await assert.rejects(
    runWithStepUp(
      async () => {
        throw new ApiError(500, "boom");
      },
      () => async () => {
        handlerCalls++;
        return {};
      },
    ),
    (err: unknown) => err instanceof ApiError && err.statusCode === 500,
  );
  assert.equal(handlerCalls, 0);
});
