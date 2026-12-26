export const computeAimAngle = (p,launchX,FLOOR_Y,BALL_R,dragOrigin) => {
    // Support both direct aiming (point above floor) and pull-back slingshot (point below floor)
    let dx = p.x - launchX;
    let dy = p.y - (FLOOR_Y - BALL_R);
    if (dy > 14 && dragOrigin) {
      // Slingshot pull-back relative to floor
      dx = launchX - p.x;
      dy = (FLOOR_Y - BALL_R) - p.y;
    }
    if (Math.hypot(dx, dy) < 12) return null;
    if (dy >= -10) return null;
    let ang = Math.atan2(dy, dx);
    // Clamp between -168° and -12° so balls always travel upward
    const minA = -Math.PI + 0.21;
    const maxA = -0.21;
    ang = Math.max(minA, Math.min(maxA, ang));
    return ang;
  };

