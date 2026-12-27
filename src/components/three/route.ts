import { Vector3 } from "three";

// Local metres relative to the north side of Jl. A. Yani (114.83070, -3.44285).
// East is +X, north is -Z. Ground alignment follows OSM ways 550459645 and 310008555.
// The gaze has its own path so it can anticipate a bend and settle on a landmark.
const shots = [
  // progress, camera XYZ, gaze XYZ
  [0,     -8, 68, 112,  -52,  0,  -12],
  [0.09, -10, 39,  44,  -21,  1,  -42],
  [0.15,  -1, 14, -10,   -1,  1,  -73],
  [0.23,  -1,  8, -83,   -2,  1, -128],
  [0.28,   0,  7,-126,  -10,  2, -143],
  [0.31, -10,  6,-134,  -19,  2, -150],
  [0.34, -21,  4,-146,  -17,  2, -175],
  [0.38, -20, 2.4,-177, -16,  2, -205],
  [0.49, -18, 2.2,-241, -17,  2, -270],
  [0.55, -17, 2.1,-280, -16,  1, -304],
  [0.61, -16, 1.9,-298, -15,  0, -307],
  [0.68, -16, 1.7,-303, -15,  0, -307],
  [0.73, -16, 2.5,-322, -15,  2, -351],
  [0.80, -15, 4, -375,   -4,  5, -438],
  [0.85, -23, 11,-408,   27,  7, -435],
  [0.91, -28, 78,-389,   23,  0, -417],
  [1,     24,295,-265,   24,  0, -266],
];

// Limit tangents at extrema so the camera cannot overshoot the curb or the surface.
function slope(index: number, axis: number) {
  const previous = shots[index - 1];
  const current = shots[index];
  const next = shots[index + 1];
  if (!previous || !next) return 0;
  const incoming = (current[axis] - previous[axis]) / (current[0] - previous[0]);
  const outgoing = (next[axis] - current[axis]) / (next[0] - current[0]);
  if (incoming * outgoing <= 0) return 0;
  return (2 * incoming * outgoing) / (incoming + outgoing);
}

export function cameraAt(progress: number) {
  const value = Math.min(1, Math.max(0, progress));
  const end = shots.findIndex(([time], index) => index > 0 && time >= value);
  const start = end - 1;
  const duration = shots[end][0] - shots[start][0];
  const t = (value - shots[start][0]) / duration;
  const blend = t * t * (3 - 2 * t);
  function sample(axis: number) {
    const position = shots[start][axis] * (1 - blend) + shots[end][axis] * blend;
    const tangent = slope(start, axis) * (1 - t) - slope(end, axis) * t;
    return position + duration * t * (1 - t) * tangent;
  }
  const position = new Vector3(sample(1), sample(2), sample(3));
  const target = new Vector3(sample(4), sample(5), sample(6));
  if (end === shots.length - 1) {
    // Heading becomes unstable near vertical. Ease the bearing independently
    // from the viewing distance during the final ascent.
    const last = shots[start];
    const bearing = Math.atan2(last[4] - last[1], last[3] - last[6]) * (1 - blend);
    const radius = Math.hypot(target.x - position.x, target.z - position.z);
    target.x = position.x + radius * Math.sin(bearing);
    target.z = position.z - radius * Math.cos(bearing);
  }
  return { position, target };
}
