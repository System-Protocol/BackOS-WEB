/**
 * Thin wrapper around the browser WebAuthn API (passkeys).
 *
 * The server sends the ceremony options as JSON; `PublicKeyCredential.parse*OptionsFromJSON` turns them
 * into the binary form the browser wants, and `credential.toJSON()` turns the answer back into JSON for
 * the server. Both are built into Chromium (so into the Electron desktop app), no library needed.
 *
 * The RP ID and the allowed origin are fixed by the SERVER's configuration, never by this code.
 */

/** The user closed the system dialog, or it timed out. Not an error worth showing in red. */
export class PasskeyCancelledError extends Error {
  constructor() {
    super("Passkey request cancelled.");
    this.name = "PasskeyCancelledError";
  }
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function"
  );
}

function translate(error: unknown): never {
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "AbortError":
        throw new PasskeyCancelledError();
      case "InvalidStateError":
        throw new Error("This device already has a passkey for your account.");
      case "NotSupportedError":
        throw new Error("This device or app cannot create a passkey with the required security level.");
      case "SecurityError":
        throw new Error("Passkeys cannot be used from this address. Please contact an administrator.");
    }
  }
  throw error;
}

/** Opens the system dialog to create a passkey. Returns the JSON to send to `register/verify`. */
export async function createPasskey(options: unknown): Promise<unknown> {
  if (!isPasskeySupported()) throw new Error("Passkeys are not supported on this device.");
  try {
    const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(options as PublicKeyCredentialCreationOptionsJSON);
    const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
    if (!credential) throw new PasskeyCancelledError();
    return credential.toJSON();
  } catch (error) {
    return translate(error);
  }
}

/** Opens the system dialog to sign in with a passkey. Returns the JSON to send to `login/verify`. */
export async function getPasskey(options: unknown): Promise<unknown> {
  if (!isPasskeySupported()) throw new Error("Passkeys are not supported on this device.");
  try {
    const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options as PublicKeyCredentialRequestOptionsJSON);
    const credential = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
    if (!credential) throw new PasskeyCancelledError();
    return credential.toJSON();
  } catch (error) {
    return translate(error);
  }
}
