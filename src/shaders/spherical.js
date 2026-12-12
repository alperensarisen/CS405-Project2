import { vec2, atan, asin, abs, fract, select, dFdx, dFdy, texture } from 'three/tsl';

export function sphUV(d) {
  return vec2(
    atan(d.z, d.x).div(2 * Math.PI).add(0.5),
    asin(d.y.clamp(-1, 1)).div(Math.PI).add(0.5),
  );
}

export function wrappedSample(tex, st) {
  const st2 = vec2(fract(st.x.add(0.5)), st.y);
  const pick = (deriv) =>
    select(abs(deriv(st).x).lessThan(abs(deriv(st2).x)), deriv(st), deriv(st2));
  return texture(tex, st).grad(pick(dFdx), pick(dFdy));
}
