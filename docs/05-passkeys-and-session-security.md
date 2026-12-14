# E. Passkeys and session security

[← Back to the README](../README.md)

This release adds **passkey sign-in** (no password, ever) and hardens how the desktop app protects your session.
It needs the matching backend release (passkeys endpoints, `docs/SECURITY_STEP3_PASSKEYS.md` on the server side).

## What users see

| Where | What changed |
| --- | --- |
| Sign-in page | A **Sign in with a passkey** button. No identifier to type: the passkey says who you are. The authenticator-code form stays for accounts that have no passkey yet. |
| Profile > **Passkeys** | List, add, remove. Adding the *first* passkey asks for a fresh authenticator code. Once an account owns a passkey, **authenticator codes stop working for it** (no downgrade). |
| Sensitive actions (backups, roles and permissions, deleting users, purging or transferring platforms) | A **Confirm it's you** dialog appears: an authenticator code, or a passkey confirmation for accounts that own one. The action resumes by itself afterwards. |
| Lost device | **Account recovery** with a recovery code opens a 10-minute restricted session that can only register a new passkey and remove the lost ones. An administrator can also reset a user's passkeys from the user page. |

Register **two** passkeys per account (ideally one hardware security key kept somewhere safe). Removing your last passkey is refused.

## Turning it on

1. Deploy the backend release, then this app release.
2. Backend `.env` (the packaged app is served from `http://localhost:24173`):

   ```
   WEBAUTHN_RP_ID=localhost
   WEBAUTHN_ORIGINS=http://localhost:24173
   ```

   In development (`pnpm dev`, port 9173) add the origin: `WEBAUTHN_ORIGINS=http://localhost:24173,http://localhost:9173`.
   **`WEBAUTHN_RP_ID` cannot be changed later** without invalidating every registered passkey. Do not enable passkeys on the public demo.
3. If you had set `STEP_UP_REQUIRED=false` on the backend while waiting for this release, set it back to `true`.
4. Each user opens **Profile > Passkeys** and registers two passkeys.

Passkeys were verified in the desktop app (Electron 44.7, Windows Hello). Hardware security keys that need a PIN, and phone-based passkeys, were **not** tested.

## Connecting to a private HTTPS server

The BackOS LAN server serves HTTPS with a certificate authority (CA) of its own, because no public authority can certify a private address. Windows does not know that CA, and the app deliberately does **not** ask you to install it in Windows (it would become trusted for the whole computer). Instead the app **pins its fingerprint**:

1. In **File > Server address...**, enter the `https://` address(es) and click **Test addresses**.
2. The app answers that the authority is *not trusted yet* and shows the **fingerprint** the server presented.
3. On the server, run `deploy\show-ca.bat`. If the fingerprint it prints is **identical**, paste it in *Server certificate authority fingerprint*. If it differs, stop: someone may be impersonating your server.
4. **Test addresses** again (reachable), then **Save and apply**. The app restarts itself so the new trust applies cleanly.

What the app guarantees once a fingerprint is pinned:

- it trusts that CA **only for the addresses you configured**, nothing else on the computer;
- the server's certificate must really be **signed by that CA** (a certificate that merely carries the CA's name is refused), valid today, made for a server, and issued for the exact address you connected to;
- if the check fails, the connection is refused **before any request is sent**: no token, no code leaves the app;
- the server renews its certificate every few months on its own; you do nothing, because you pinned the CA and not the certificate. If the CA itself is replaced (its volume was lost), the app refuses until you pin the new fingerprint.

`http://` addresses are accepted **only for this computer** (`localhost`): anything else would send tokens in clear text across the network. `BACKOS_ALLOW_INSECURE_HTTP=1` lifts that rule for troubleshooting only. Set the repository variable `NEXT_PUBLIC_API_URL` (default addresses of the installer) to `https://` addresses.

## What the desktop app now protects

- **Session tokens.** The 7-day refresh token is kept by the app's main process, encrypted by Windows (DPAPI). The web page never receives it: a script injected into the page can no longer steal a week-long session. The 15-minute access token lives in memory only. Tokens that an older version left in `localStorage` are migrated, then erased. If Windows encryption is unavailable, nothing is written to disk and you sign in again after a restart.
- **Navigation.** The window only follows links whose origin is *exactly* the app's. Anything else opens in your browser, and only `http(s)` links are ever handed to it.
- **Content Security Policy.** The page may only talk to itself and to the BackOS servers you configured; no plugins, no framing, no form posts elsewhere.
- **Permissions.** Camera, microphone, location, notifications... are refused. Only the copy buttons and full screen are allowed.
- **Developer tools** are closed in the installed app.
- Only the main window can use the session bridge; other windows are refused.

Troubleshooting switches (environment variables of the *app process*, not for daily use):

| Variable | Effect |
| --- | --- |
| `BACKOS_DESKTOP_DEVTOOLS=1` | Re-enables the developer tools in the installed app. |
| `BACKOS_DESKTOP_CSP=off` | Disables only the Content Security Policy, to check whether it blocks something. |
| `BACKOS_ALLOW_INSECURE_HTTP=1` | Accepts non-local `http://` server addresses (no encryption). Troubleshooting only. |

## Known limits

- **Browser / Docker build.** Without the desktop bridge, tokens stay in `localStorage` as before. A browser offers nothing safer unless the server issues HttpOnly cookies.
- **CSP.** `script-src` keeps `'unsafe-inline'` because Next.js injects inline scripts for hydration. Fonts still come from Google Fonts; self-hosting them (`next/font`) would let the policy drop that exception.
- **Deleting your own account** (`Profile > Danger zone`) still asks for an authenticator code, which accounts with a passkey can no longer use: they must ask an administrator.
- **Generated platforms** keep accepting authenticator codes for their internal login unless the backend sets `PASSKEY_BLOCK_GENERATED_BACKEND_TOTP=true`.
- **Verdict cache.** Chromium keeps its verdict about a server certificate for the life of the app, so each *Test addresses* runs in a throw-away session and saving new fingerprints restarts the app. This was observed on Electron 44 and handled; it is the reason for the restart.
- The Windows encryption path (DPAPI) is covered by unit tests with a stand-in for Windows' key store and by a real Electron run on Linux, where encryption is unavailable by design; it has not run on a Windows machine yet. Check that after the first install: sign in, quit the app completely, reopen it, and you should still be signed in.
