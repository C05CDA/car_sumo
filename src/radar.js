// Plan view maps world (x,z) to canvas (-x,-z). Canvas angles turn
// clockwise, while positive driving yaw turns left toward world +X.
export function mapRotation(cameraYaw) {
  return cameraYaw;
}
export function arrowRotation(carYaw) {
  return -carYaw;
}
export function banksFor(physics, map, r) {
  const banks = [];
  for (const sign of [-1, 1]) {
    banks.push({
      x: sign * physics.bankX(map, r),
      z: sign * physics.bankZ(map, r),
      scale: physics.bankScale(map, r),
      across: map === 2,
    });
    banks.push({
      x: sign * physics.crossX(map, r),
      z: sign * physics.crossZ(map, r),
      scale: physics.crossScale(r),
      across: map !== 2,
    });
  }
  return banks;
}
