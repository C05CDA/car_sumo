import * as T from "three";

// The work bay faces the garage camera. All tools live in its local frame.
export function garage(texture, box, mesh) {
  const g = new T.Group();
  g.rotation.y = Math.atan2(7.5, 6.45);
  const steel = 0x242e34,
    red = 0xb82817,
    black = 0x101419,
    aluminum = 0xa9b8ba;
  const lit = (color) => new T.MeshBasicMaterial({ color });
  const white = lit(0xfff6d6),
    orange = lit(0xffad31);
  const B = (...args) => box(g, ...args);
  const sign = (map, x, y, z, w, h) =>
    mesh(
      g,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
    );
  function grime(c, w, h) {
    const pixels = c.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      let n = (Math.random() - 0.5) * 27;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
    }
    c.putImageData(pixels, 0, 0);
  }
  const floor = texture(1536, 1024, (c) => {
    c.fillStyle = "#484e50";
    c.fillRect(0, 0, 1536, 1024);
    for (let i = 0; i < 1536; i += 128) {
      c.fillStyle = "#252c31";
      c.fillRect(i, 0, 2, 1024);
      c.fillRect(0, i, 1536, 2);
    }
    c.fillStyle = "#ecac30";
    for (let x of [513, 1009]) c.fillRect(x, 175, 10, 644);
    for (let z of [290, 725]) c.fillRect(515, z, 504, 6);
    for (let i = 0; i < 120; i++) {
      c.strokeStyle = "#10181e20";
      c.lineWidth = 3 + Math.random() * 14;
      c.beginPath();
      c.arc(
        Math.random() * 1536,
        Math.random() * 1024,
        180 + Math.random() * 110,
        i,
        i + 1.6,
      );
      c.stroke();
    }
    for (let x of [332, 705, 1150]) {
      const grad = c.createRadialGradient(x, 435, 0, x, 435, 340);
      grad.addColorStop(0, "#fff6d690");
      grad.addColorStop(1, "#badcef00");
      c.fillStyle = grad;
      c.fillRect(x - 340, 0, 680, 820);
    }
    for (let i = 0; i < 260; i++) {
      c.fillStyle = "#ffffff0b";
      c.fillRect(90 + Math.random() * 1250, Math.random() * 900, 80, 2);
    }
    grime(c, 1536, 1024);
  });
  sign(floor, 0, 0.001, 0, 24, 16).rotation.x = -Math.PI / 2;
  const wall = texture(2048, 512, (c) => {
    c.fillStyle = "#767b77";
    c.fillRect(0, 0, 2048, 512);
    c.fillStyle = "#23424a";
    c.fillRect(0, 282, 2048, 230);
    c.fillStyle = "#ed9826";
    c.fillRect(0, 255, 2048, 20);
    for (let y = 0; y < 512; y += 28)
      for (let x = -(y % 56); x < 2048; x += 64) {
        c.fillStyle = "#0c131944";
        c.fillRect(x, y, 64, 2);
        c.fillRect(x, y, 2, 28);
        c.fillStyle = "rgba(16,19,23," + Math.random() * 0.16 + ")";
        c.fillRect(x, y, 64, 28);
      }
    let shadow = c.createLinearGradient(0, 0, 0, 512);
    shadow.addColorStop(0, "#10151ce6");
    shadow.addColorStop(0.52, "#17202828");
    shadow.addColorStop(1, "#0e111ada");
    c.fillStyle = shadow;
    c.fillRect(0, 0, 2048, 512);
    grime(c, 2048, 512);
  });
  sign(wall, 0, 3, -5.7, 24, 6);
  B(steel, 0, 5.85, 0, 26, 0.22, 14);
  for (let x of [-10, -6, -2, 2, 6, 10]) {
    B(steel, x, 2.85, -5.45, 0.22, 5.7, 0.3);
    B(steel, x, 5.5, 0, 0.18, 0.31, 12);
    B(black, x, 0.65, -5.37, 0.32, 1.3, 0.32);
    for (let y of [0.27, 0.64, 1.01])
      B(orange, x, y, -5.37, 0.333, 0.16, 0.333);
  }
  for (let y of [3.68, 3.8]) B(black, 0, y, -5.42, 22, 0.066, 0.07);
  for (let x of [-8, -4, 0, 4, 8]) {
    B(steel, x, 3.44, -5.23, 3.1, 0.19, 0.3);
    B(white, x, 3.41, -5.06, 2.94, 0.09, 0.04);
    for (let z of [-3, 1]) B(white, x, 5.22, z, 2.8, 0.08, 0.28);
  }
  // Rolling shutter, painted bay number and glazing
  const door = texture(512, 512, (c) => {
    for (let i = 0; i < 512; i += 17) {
      c.fillStyle = "#283638";
      c.fillRect(0, i, 512, 17);
      c.fillStyle = "#45565a";
      c.fillRect(0, i, 512, 12);
      c.fillStyle = "#647272";
      c.fillRect(0, i, 512, 2);
    }
    c.fillStyle = "#f7bc47";
    c.font = "italic 900 182px sans-serif";
    c.textAlign = "center";
    c.fillText("07", 256, 254);
    c.font = "bold 30px sans-serif";
    c.fillText("SERVICE BAY", 256, 303);
    grime(c, 512, 512);
  });
  sign(door, 0, 1.64, -5.39, 3.69, 3.28);
  const logo = texture(768, 168, (c) => {
    c.fillStyle = "#101b21";
    c.fillRect(0, 0, 768, 168);
    c.strokeStyle = "#efac32";
    c.lineWidth = 7;
    c.strokeRect(4, 4, 760, 160);
    c.fillStyle = "#ffae36";
    c.font = "italic 900 102px sans-serif";
    c.fillText("WESTPORT", 58, 105);
    c.fillStyle = "#eee6d0";
    c.font = "bold 24px sans-serif";
    c.fillText("M O T O R   W O R K S     /     E S T .   1 9 9 6", 78, 143);
    grime(c, 768, 168);
  });
  sign(logo, -4, 2.84, -5.32, 3.54, 0.78);
  // Workbench, pegboard, socket sets and tool drawers.
  for (let x of [-4, 4]) {
    B(black, x, 1.01, -4.85, 3.54, 0.11, 1);
    B(steel, x, 1.75, -5.39, 3.44, 1.26, 0.09);
    B(white, x, 2.39, -5.23, 3.28, 0.05, 0.14);
    for (let j = 0; j < 15; j++) {
      let tx = x - 1.42 + j * 0.2;
      B(
        j % 4 === 0 ? red : aluminum,
        tx,
        1.93,
        -5.31,
        0.048,
        0.29 + (j % 5) * 0.064,
        0.05,
      );
      B(black, tx, 2.15, -5.28, 0.088, 0.086, 0.061);
    }
    for (let s of [-1, 1]) {
      let cx = x + s * 1.04;
      B(red, cx, 0.5, -4.88, 1.33, 0.95, 0.85);
      for (let n = 0; n < 5; n++) {
        B(black, cx, 0.23 + n * 0.16, -4.44, 1.25, 0.04, 0.034);
        B(aluminum, cx, 0.25 + n * 0.16, -4.41, 1.1, 0.015, 0.025);
      }
    }
    for (let j = 0; j < 8; j++) {
      const tx = x + Math.sin(j * 8) * 1.31;
      B(
        [red, steel, aluminum, 0xe9a323][j % 4],
        tx,
        1.22,
        -4.74,
        0.132,
        0.32,
        0.151,
      );
      B(black, tx, 1.41, -4.74, 0.077, 0.07, 0.08);
    }
  }
  const rubber = new T.CylinderGeometry(0.405, 0.405, 0.264, 20);
  for (let x of [-3.48, 3.56, -5.46])
    for (let n = 0; n < 4; n++) {
      mesh(g, rubber, black, x, 0.14 + n * 0.283, -2.62);
      B(0x464546, x, 0.18 + n * 0.283, -2.22, 0.13, 0.048, 0.02);
    }
  for (let x of [-7.3, 7.3]) {
    B(steel, x, 1.81, -4.88, 2.2, 3.62, 0.45);
    for (let i = 0; i < 3; i++)
      for (let j of [-0.5, 0.5]) {
        const y = 0.67 + 1.02 * i;
        mesh(g, rubber, black, x + j, y, -4.5).rotation.x = Math.PI / 2;
        for (let k = 0; k < 4; k++)
          B(aluminum, x + j, y, -4.35, 0.052, 0.56, 0.05).rotation.z =
            k * 0.785;
      }
  }
  for (let x of [-3.85, 3.85]) {
    B(steel, x, 0.09, -0.7, 0.77, 0.18, 0.91);
    B(0x255875, x, 1.96, -0.7, 0.35, 3.88, 0.5);
    B(black, x, 1.94, -0.44, 0.14, 3.8, 0.06);
    B(orange, x, 0.58, -0.38, 0.29, 0.45, 0.12);
    B(white, x, 2.49, -0.375, 0.054, 2.35, 0.06);
  }
  const fill = new T.PointLight(0xffdaae, 35, 12);
  fill.position.set(1, 4, 2);
  g.add(fill);
  const rim = new T.PointLight(0x9fe5ff, 32, 10);
  rim.position.set(-2, 3, -3);
  g.add(rim);
  return g;
}
