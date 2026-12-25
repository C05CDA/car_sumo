# OVERDROP

A rooftop car sumo game for 2–8 drivers, including bots. [Play on GitHub Pages](https://C05CDA.github.io/car_sumo/).

Pick a car with the arrows. Start solo or create an online lobby and copy the invite link. Guests can also paste the link or six-character room code into Join Lobby. The host sets eligible classes, arena, round count and bot count. Disabling a class moves affected drivers to the first eligible car.
If WebGL 2 fails, the game automatically uses simplified Canvas 2D graphics with the same physics and multiplayer. To skip WebGL entirely, open [compatibility mode](https://c05cda.github.io/car_sumo/?graphics=canvas) or put `?graphics=canvas` before the room code in an invite, as in `?graphics=canvas#ABC123`.


| Action | Keyboard | Standard controller |
|---|---|---|
| Choose vehicle | Click garage arrows | LB / RB |
| Start as host | Click Start | Start or A |
| Drive / reverse | W / S or up / down | RT / LT or A / B |
| Steer | A / D or left / right | Left stick or D-pad |
| Recover after rolling | Hold A or D | Hold left stick or D-pad left or right |
| Near / far chase camera | C | Y |
| Handbrake | Space | RB or X |
| Look back | Hold Q | Press right stick |
| Mute or unmute effects | M or the speaker button | |
| Orbit camera | Drag mouse | Right stick |
| Spectate previous / next driver | A / D, left / right arrows, or on-screen buttons | LB / RB or D-pad left / right |

Click the game and press a controller button to wake it. Open Controller (or Pad ✓) in the garage to select a device, test the live inputs, or rebind controls. Release the controls first, click an action, then move one axis fully or press a button. Bindings are saved per device in this browser. Reset restores defaults. If no device appears, open the HTTPS page directly and try a USB connection. Steering and trigger pressure support analog input. Brake before a bend to load the front wheels. Tap the handbrake while turning to swing the rear out. Use the on-screen arrows on touch devices. Steering is relative to the car. White headlights mark the front.

Hold both pedals (W + S or RT + LT) to brake into a burnout. Steer while spinning the rear tires to pivot, then release the brake to drive away. Side impacts compress the loaded suspension and can lift the opposite tires. The simulation resolves gravity and tire and roof contact at 240 Hz. Airborne cars lose tire grip. Extreme closing speeds can tip the car over, with assisted recovery if stranded on the side or roof.

The right stick or mouse orbits horizontally and vertically. The view stays where you leave it while stopped. While driving it eases back behind the car after a short pause. Set sensitivity and vertical inversion under Controller.

## Power-ups

Drive through a floating icon to activate its effect. Nitro boosts acceleration and top speed. Shield reduces damage and knockback. Grip increases lateral tire force. Each driver can hold one effect at a time, and bots can collect them too. The timer appears above the controls.

The host can turn pickups off or set rare, normal or frequent spawns (about every 14, 8 or 4 seconds). Pickup settings select the allowed effects and a duration of 4, 7 or 10 seconds. Two pickups appear at the start. Unclaimed items expire after 20 seconds or when overtaken by the shrinking edge.

## Sound effects

Open **SFX** in the garage to adjust the effects volume. Your browser saves the setting locally. If you start with only a controller, click the speaker or press M to unlock browser audio. Engines, tire noise, impacts, falls, pickups and round signals are synthesized locally in `src/sound.js`. All effects share one volume control. No music is included.

## Match rules

Select an arena in the garage to see its starting layout. Open **Preview +** for dimensions, ramps, barriers and a driving tip. Guests can inspect the host’s selection. Redrock Mesa has clipped corners over a sandstone canyon. Glacier Pass has opposing starts and a narrow middle above an alpine lake. Sunset Cay is a hexagonal offshore flight deck surrounded by palm-covered islands.

After elimination you can switch between surviving drivers. The camera automatically follows another survivor if the driver you are watching is eliminated. Your view resets when the next round starts. Right-click menus are disabled across the game.

Each arena has four double-sided ramps marked in amber on the radar. Approach straight for a clean landing. A partial overhang can be recovered while tires still have purchase. The camera follows a fall until the car drops 13 meters below deck. The roof starts shrinking after 40 seconds. Last survivor earns one point. Simultaneous exits score zero. Most points after the selected rounds wins, with ties allowed. Leaving as host ends play for everyone.

The host advances the AssemblyScript WebAssembly world at 60 Hz. Each tick contains two rigid-body updates and four suspension samples. The four tires share each wheel's available grip between braking, drive and cornering based on its normal force. The steering rack uses speed-sensitive limits and different inside and outside wheel angles. The host transmits steering, lean and brake dive with the match state.

Cars use two rigid boxes, a lower body and a narrower cabin sized to the vehicle. Their orientation follows the car's yaw, pitch and roll. When cars tilt or their heights differ, the host checks all 15 box separating axes and resolves the deepest overlap with 3D impulses, rotation and friction. Upright, nearly level bumper contacts use a faster planar solver with assisted lift. There are three contact passes per update. Deck contact uses suspension and chassis samples, with steering-assisted recovery. The shapes approximate the cars and stay rigid as the visible panels deform. Armor reduces deformation and accumulated damage. Hits push individual panel vertices inward, crease and darken the paint, displace trim and bend wheels. Mechanical wear builds quadratically up to 32% less acceleration and 38% less steering. Collision volumes stay fixed. All cars reset between rounds.

## Networking

GitHub Pages serves static assets. PeerJS Cloud brokers connections. WebRTC uses Google and Cloudflare STUN for address discovery, plus PeerJS and [Open Relay](https://www.metered.ca/tools/openrelay/) TURN for networks that need a relay. Both browsers contact these services during setup. Encrypted game traffic can travel directly or through a relay over UDP, TCP or TLS. Public relay availability and latency vary. No dedicated game server or accounts. Keep the host tab active. Restrictive networks may prevent connections. Only share links with trusted friends, who may see your network address. No host migration, matchmaking, mid-match rejoin or anti-cheat. The host retries lobby signaling after a temporary disconnect.

If one player cannot join, refresh both browsers and send a fresh invite. “Lobby not found” means the room code is unknown to the service. “No route to host” means the browsers could not establish a data channel. Try a different network and make sure WebRTC is enabled.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Run `npm test` to build and check physics. Run `npm run build` and commit both the regenerated root index.html and docs directory. Pages can publish from main / (current setting) or main /docs.

With Chromium at /usr/bin/chromium and Vite running on localhost:5173, run `node solo.mjs` for a simulated controller match or `node check.mjs` for two browsers with a local transport double. Run `URL=http://localhost:5173/ node pad-check.mjs` to test simulated controller selection, binding and burnouts. Set `NO_WEBGL_GUEST=1` to test a Canvas guest with a WebGL host. Use `REAL=1 node check.mjs` for real PeerJS. For local signaling run `npx peerjs --port 9000` and launch Vite with VITE_SIGNAL_PORT=9000. The override is only for local testing.

To exercise TCP relay-only joins locally, start a loopback-only coturn server with TURN REST authentication using the public Open Relay test secret from `src/network.js`. Set `VITE_LOCAL_TURN_PORT` to its listening port alongside `VITE_SIGNAL_PORT` when starting Vite, then run `REAL=1 node check.mjs`. The local TURN override is dev-only.
