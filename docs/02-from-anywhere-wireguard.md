# B. From anywhere, with WireGuard

[← Back to the README](../README.md)

Use this when your computer is **not** on the same network as the BackOS server: a café, a 4G connection, another home. The app reaches the server through an **encrypted WireGuard tunnel**, as if you were on the server's local network.

| At a glance        |                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------- |
| **Address to use** | `https://10.8.0.1:4803/api` (the server's private address **inside** the tunnel)              |
| **Needs**          | A server already set up for WireGuard, and a WireGuard app on your computer                  |
| **You get from the administrator** | The server's public key, its public address and port, and **one tunnel address of your own** |

**On this page:** [How it works](#how-it-works) · [1. What the administrator gives you](#1-what-the-server-administrator-gives-you) · [2. Install WireGuard](#2-install-wireguard-on-your-computer) · [3. Create the tunnel](#3-create-the-tunnel) · [4. Send your public key](#4-send-your-public-key-to-the-administrator) · [5. Test](#5-test-the-tunnel) · [6. Point the app at it](#6-point-the-app-at-the-server) · [Troubleshooting](#troubleshooting)

---

## How it works

```
Your computer (10.8.0.2)  ── encrypted WireGuard tunnel ──  Server (10.8.0.1)
   BackOS Front (app)                                          BackOS API :4803
```

Once the tunnel is on, your computer reaches the server at its private address **`10.8.0.1`**. Only the tunnel's traffic goes through it: your normal browsing is not affected.

**Three rules**

- **One key pair per device.** Never share your key with someone else, or between your own devices.
- **Your private key never leaves your computer.** You only ever send your **public** key.
- **One tunnel address per device.** `10.8.0.1` is the server. Each device gets its own: `10.8.0.2`, `10.8.0.3`… never the same one twice.

> [!NOTE]
> The server must already be set up for WireGuard (a dynamic DNS name, port `51820/UDP` forwarded on its router, a WireGuard server on it). If **you** run the server, follow the [server-side WireGuard guide](https://github.com/System-Protocol/BackOS-API/blob/main/docs/deployments/DEPLOIEMENT_WIREGUARD.md) first, then come back here.

---

## 1. What the server administrator gives you

Ask for these four things:

| You need                         | Looks like                                    |
| -------------------------------- | --------------------------------------------- |
| The server's **public key**      | `x8Jq…=` (44 characters)                      |
| The server's **public address**  | `my-backos.duckdns.org:51820`                 |
| **Your own tunnel address**      | `10.8.0.2/32` (a different number per device) |
| The **API port** of the server   | `4803` (unless they changed it)               |

## 2. Install WireGuard on your computer

Install the official client for your system: <https://www.wireguard.com/install/> (Windows, macOS, Linux), or the **WireGuard** app from the App Store or Google Play for a phone.

## 3. Create the tunnel

1. Open WireGuard and create an **empty tunnel**. The app generates a key pair for this device.
2. Replace the content of the editor with the following, **keeping the `PrivateKey` line that the app generated**:

   ```ini
   [Interface]
   PrivateKey = <already filled by the app, do not change it>
   Address = 10.8.0.2/32

   [Peer]
   PublicKey = <the SERVER's public key>
   Endpoint = my-backos.duckdns.org:51820
   AllowedIPs = 10.8.0.0/24
   PersistentKeepalive = 25
   ```

   Use **your** tunnel address in `Address`, and the server's real public address in `Endpoint`.

3. Do **not** switch the tunnel on yet: the server does not know your key.

`AllowedIPs = 10.8.0.0/24` means that only the traffic to the server goes through the tunnel. There is deliberately no `DNS` line: you reach the server by its address, and your usual DNS keeps working.

## 4. Send your public key to the administrator

Your public key is shown at the top of the tunnel's window in the app. Send **that** one (never the private key) to the administrator. They add it to the server and reload the server's tunnel. Then you can switch yours on.

## 5. Test the tunnel

Switch the tunnel **on**. For a real test, be **outside** the server's network (4G, for example). Then:

```bash
ping 10.8.0.1
curl --cacert backos-ca.crt https://10.8.0.1:4803/api/health
```

(On Windows PowerShell, use `curl.exe`.)

✅ The `ping` answers and the `curl` returns `200`.

> [!NOTE]
> If the `ping` works but the `curl` does not, the server's firewall may be blocking the BackOS port for the tunnel. The administrator can allow it, on a Windows server, with this command in a PowerShell opened as administrator:
> `New-NetFirewallRule -DisplayName "BackOS via WireGuard" -Direction Inbound -Protocol TCP -LocalPort 4803 -Action Allow -RemoteAddress 10.8.0.0/24`

## 6. Point the app at the server

In the app, open **File → Server address…** (`Ctrl` + `,`), then:

1. Type the address, ending with `/api`:

   ```
   https://10.8.0.1:4803/api
   ```

2. With the tunnel **on**, click **Test addresses**: you want ✓ *reachable*. The first time, the app asks you to pin the server's certificate authority: follow the **fingerprint** step of [Same network, step 5](01-same-network.md#5-point-the-app-at-the-server) (one fingerprint covers all your addresses, local and WireGuard). The tunnel already encrypts the traffic; the certificate additionally proves that you reached the real server.
3. Click **Save and apply**.

No restart and nothing to rebuild. Details of this screen are in [step 3 of the README](../README.md#a3-tell-the-app-where-the-server-is).

> [!IMPORTANT]
> The tunnel must be **on** whenever you use the app. With the tunnel off, `10.8.0.1` does not exist and every request fails. If you also work from the server's own network, see [C. Automatic address selection](03-automatic-address-selection.md).

---

## Troubleshooting

| Symptom                                                    | Cause and fix                                                                                                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The tunnel switches on but nothing answers                 | The server does not know your key yet, or its tunnel was not reloaded after adding it. Ask the administrator. Also check the `Endpoint` address and port.      |
| `ping 10.8.0.1` fails                                      | You are not really outside the server's network (try 4G), the server's router does not forward UDP `51820`, or the server is off. Also check that your tunnel is on. |
| The `ping` works but the `curl` does not                   | A firewall on the server blocks the BackOS port for the tunnel (see the note in step 5).                                                                       |
| It worked, and now it does not                             | The server's public IP changed and its dynamic DNS name was not updated, or the server is off. Ask the administrator.                                           |
| The tunnel was off when I opened the app                   | Switch it on. With only this one address, press `Ctrl` + `R` once the tunnel is up. With a second address in the list, the app switches by itself (see [C](03-automatic-address-selection.md)). |
| Two devices disturb each other                             | They use the same tunnel address. Each device needs its own (`10.8.0.2`, `10.8.0.3`…).                                                                          |
| The app shows *Network error* but the `curl` works         | The server refuses the app's origin `http://localhost:24173` (CORS), or the address saved in the app is not the one you tested. Click **Test addresses** and see the [README's troubleshooting](../README.md#troubleshooting). |

## Next

- You are sometimes on the server's own network? → [A. Same network](01-same-network.md), or [C. Automatic address selection](03-automatic-address-selection.md) to avoid editing anything when you move.
