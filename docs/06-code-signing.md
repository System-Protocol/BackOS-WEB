# F. Signing the Windows installer

[← Back to the README](../README.md)

Without a signature, the automatic updates are only as safe as your GitHub account: anyone who could publish a Release there could ship an installer that every PC would run. With a **code signing certificate**, the app installs an update only if it is signed by *your* publisher name.

This is optional and **does nothing until you set the secrets below**.

## What you need

A code signing certificate for Windows (OV or EV, `.pfx` file) issued to your organisation. Its **publisher name** is the certificate's common name, exactly as shown in the file's properties (for example `BACKOS SAS`).

> Microsoft Azure Trusted Signing is a cloud alternative, but it uses different settings (`azureSignOptions`) that this project does not wire up yet.

## Set it up (GitHub repository > Settings > Secrets and variables > Actions)

| Secret | Value |
| --- | --- |
| `CSC_LINK` | The `.pfx` file encoded in base64 (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx"))`) |
| `CSC_KEY_PASSWORD` | The certificate password |
| `BACKOS_SIGN_PUBLISHER` | The publisher name, e.g. `BACKOS SAS` |

Define the three together. When `BACKOS_SIGN_PUBLISHER` is set:

- the build **fails** if the installer is not signed, so an unsigned installer cannot leave by mistake;
- the app only accepts updates signed by that publisher.

When the secrets are empty the release behaves exactly as before.

## The first signed release

Computers that already have the unsigned app will update to the first signed release through the old, unverified path, one last time. From that release on, verification is enforced. For the first signed release, prefer installing it by hand on each PC. Windows SmartScreen may warn on a freshly signed app until it builds reputation (an EV certificate avoids that).

## Keep the certificate safe

The `.pfx` and its password are as powerful as the publisher name: store them only in GitHub secrets (never in the repository), and revoke the certificate with its issuer if it leaks.
