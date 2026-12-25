// Open Relay's published static-auth service (TURN REST, time-limited usernames).
// https://www.metered.ca/tools/openrelay/#-static-auth
// Only the public project secret belongs here. Never bundle private keys.
export async function relayServers() {
  const encode = (value) => new TextEncoder().encode(value);
  const username = String(Math.floor(Date.now() / 1000) + 86400);
  const key = await crypto.subtle.importKey(
    "raw",
    encode("openrelayprojectsecret"),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encode(username));
  return [
    {
      urls: [
        "turn:staticauth.openrelay.metered.ca:80?transport=udp",
        "turn:staticauth.openrelay.metered.ca:80?transport=tcp",
        "turn:staticauth.openrelay.metered.ca:443?transport=tcp",
        "turns:staticauth.openrelay.metered.ca:443?transport=tcp",
      ],
      username,
      credential: btoa(String.fromCharCode(...new Uint8Array(signature))),
    },
  ];
}

export async function networkOptions(port) {
  if (port) {
    const config = { iceServers: [] };
    const turnPort = import.meta.env.VITE_LOCAL_TURN_PORT;
    if (import.meta.env.DEV && turnPort) {
      const [relay] = await relayServers();
      relay.urls = "turn:127.0.0.1:" + Number(turnPort) + "?transport=tcp";
      config.iceServers.push(relay);
      config.iceTransportPolicy = "relay";
    }
    return {
      config,
      host: location.hostname,
      port: +port,
      path: "/",
    };
  }
  const iceServers = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
    {
      urls: [
        "turn:eu-0.turn.peerjs.com:3478",
        "turn:us-0.turn.peerjs.com:3478",
      ],
      username: "peerjs",
      credential: "peerjsp",
    },
  ];
  try {
    iceServers.push(...(await relayServers()));
  } catch (error) {
    console.warn("Extra TURN routes unavailable", error);
  }
  return { config: { iceServers } };
}
