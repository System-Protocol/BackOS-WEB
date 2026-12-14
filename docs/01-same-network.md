# A. Same network as the server

[← Back to the README](../README.md)

Use this when your computer (**PC2**, where the app runs) and the BackOS server (**PC1**) are on the **same local network**: the same box, the same Wi-Fi. The app reaches the server through its **local IP address**.

| At a glance        |                                                                                  |
| ------------------ | -------------------------------------------------------------------------------- |
| **Address to use** | `https://<local IP of the server>:4803/api` (for example `https://192.168.1.20:4803/api`) |
| **Needs**          | Both computers on the same network. No tunnel, no Internet                       |
| **Steps 1 to 3**   | Done on the **server** (PC1). If someone else runs it, ask them for the result   |

**On this page:** [1. Find the server's address](#1-find-the-servers-local-address) · [2. Fix it](#2-make-the-address-permanent) · [3. Test from your computer](#3-test-from-your-computer) · [4. Open the port if needed](#4-if-the-test-fails-open-the-port-on-the-server) · [5. Point the app at it](#5-point-the-app-at-the-server) · [Troubleshooting](#troubleshooting)

---

## 1. Find the server's local address

On the **server**, in a terminal:

| System  | Command                    | Look for                                  |
| ------- | -------------------------- | ----------------------------------------- |
| Windows | `ipconfig`                 | *IPv4 Address*, for example `192.168.1.20` |
| Linux   | `hostname -I`              | The first address                         |
| macOS   | `ipconfig getifaddr en0`   | The address printed                       |

Write it down: it is `<local IP of the server>` below.

## 2. Make the address permanent

In your box's administration page, **reserve this address for the server** (the option is usually called *DHCP reservation* or *static lease*). Without it, the address can change after a restart, and the app will no longer find the server.

## 3. Test from your computer

From **your computer**, with no app involved:

```bash
curl --cacert backos-ca.crt https://192.168.1.20:4803/api/health
```

(Replace `192.168.1.20` with your server's address. On Windows PowerShell, use `curl.exe`.)

✅ You must get a `200` answer. If you do, skip to [step 5](#5-point-the-app-at-the-server).

> [!NOTE]
> If the server was started with the **Local** stack instead of the **LAN** stack, its port is the `LOCAL_PORT` of its settings (`4803` unless changed). Use that port everywhere below.

## 4. If the test fails: open the port on the server

On a **Windows server**, the firewall may block incoming connections on port `4803`. In a PowerShell opened **as administrator**, on the server:

```powershell
New-NetFirewallRule -DisplayName "BackOS LAN 4803" -Direction Inbound -Protocol TCP -LocalPort 4803 -Action Allow -RemoteAddress LocalSubnet
```

This only lets machines of your **local network** in, never the Internet. Run the test of step 3 again.

> [!WARNING]
> Never forward port `4803` on your router. It would expose the server to the whole Internet. This guide only needs the local network.

## 5. Point the app at the server

In the app, open **File → Server address…** (`Ctrl` + `,`), then:

1. Type the address, ending with `/api`:

   ```
   https://192.168.1.20:4803/api
   ```

2. Click **Test addresses**: you want ✓ *reachable*.
3. Click **Save and apply**.

> [!IMPORTANT]
> **The server uses HTTPS with its own certificate authority.** The first time, the app does not know it yet, so **Test addresses** answers *"the server's certificate authority is not trusted yet"* and shows a **fingerprint** (32 pairs of hex digits). On the server, run `deploy\show-ca.bat`: it prints the fingerprint of the authority it created. **If both are identical**, paste that fingerprint in the *Server certificate authority fingerprint* box, click **Test addresses** again (✓ *reachable*), then **Save and apply**. The app restarts by itself. Never paste a fingerprint you did not read on the server itself. Details: [Passkeys and session security](05-passkeys-and-session-security.md#connecting-to-a-private-https-server).

No restart and nothing to rebuild. Details of this screen are in [step 3 of the README](../README.md#a3-tell-the-app-where-the-server-is).

---

## Troubleshooting

| Symptom                                           | Cause and fix                                                                                                                                             |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The `curl` test times out                         | The two computers are not on the same network (a guest Wi-Fi, for example), or the server's firewall blocks the port (step 4).                            |
| The `curl` test says *connection refused*         | The BackOS server is not running. On the server, check that its containers are up (`docker ps`).                                                          |
| It worked yesterday, not today                    | The server's local IP changed. Reserve a fixed one (step 2), then update the address in **File → Server address…**.                                       |
| The `curl` works but the app shows *Network error* | The app's origin (`http://localhost:24173`) is refused by the server (CORS), or the address saved in the app is not the one you tested. Click **Test addresses** and see the [README's troubleshooting](../README.md#troubleshooting). |

## Next

- You also use BackOS away from home? → [B. From anywhere with WireGuard](02-from-anywhere-wireguard.md)
- You switch between both situations? → [C. Automatic address selection](03-automatic-address-selection.md)
