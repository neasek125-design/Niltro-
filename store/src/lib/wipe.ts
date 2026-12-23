/**
 * Page transition: the tread print spreads from wherever you clicked until its
 * rings close over the page, then opens again on the next one. Raw WebGL, one quad.
 */
import { reduced } from "./stage";
const FS = `precision highp float; uniform vec2 r,o; uniform float t,m; uniform vec3 c;
float field(vec2 p){ float w=.035*sin(3.1*p.x+1.3)+.03*sin(5.3*p.y+2.1*p.x)+.012*sin(11.*p.x-7.*p.y);
 float a=length(vec2(p.x*.8,p.y*1.15)), b=length(vec2((p.x+1.5)*.86,p.y*1.2)); float k=.16; return -k*log(exp(-a/k)+exp(-b/k))+w; }
void main(){ vec2 p=(gl_FragCoord.xy-o)/min(r.x,r.y)*1.7; p=p.yx; float d=field(p); float reach=t*(length(r)/min(r.x,r.y)*1.9+1.6);
 float fill=clamp((reach-d)*.95,0.,1.); float w=abs(fract(d/.17)-.5)*2.; float e=fwidth(d/.17)*2.2;
 float s=smoothstep(1.-fill-e,1.-fill+e,w)*step(.001,fill); s=mix(s,1.,smoothstep(.9,1.,fill)); if(m>.5) s=1.-s; gl_FragColor=vec4(c*s,s); }`;

let cv: HTMLCanvasElement | null = null, gl: WebGLRenderingContext | null = null, U: Record<string, WebGLUniformLocation | null> = {}, raf = 0;
let at: [number, number] = [0, 0], covered = false;

function init() {
  if (cv) return gl;
  cv = document.createElement("canvas");
  cv.className = "wipe"; cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  gl.getExtension("OES_standard_derivatives");
  const P = gl.createProgram()!;
  for (const [k, src] of [[gl.VERTEX_SHADER, "attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, "#extension GL_OES_standard_derivatives : enable\n" + FS]] as const) {
    const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s);
  }
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return null; }
  gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const n of ["r", "o", "t", "m", "c"]) U[n] = gl.getUniformLocation(P, n);
  return gl;
}

function run(from: number, to: number, ms: number, mode: number) {
  return new Promise<void>((done) => {
    cancelAnimationFrame(raf);
    const t0 = performance.now(), g = gl!, end = () => { clearTimeout(guard); done(); };
    const guard = setTimeout(end, ms + 400); // never strand the visitor if frames stop
    const f = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k);
      g.uniform1f(U.t, from + (to - from) * e); g.uniform1f(U.m, mode);
      g.drawArrays(g.TRIANGLES, 0, 3);
      if (k < 1) raf = requestAnimationFrame(f); else end();
    };
    raf = requestAnimationFrame(f);
  });
}

export async function cover(x: number, y: number, hex: string) {
  if (reduced() || !init() || !cv || !gl) return;
  const s = Math.min(devicePixelRatio, 1.25);
  cv.width = innerWidth * s; cv.height = innerHeight * s;
  gl.viewport(0, 0, cv.width, cv.height);
  at = [x * s, cv.height - y * s];
  gl.uniform2f(U.r, cv.width, cv.height); gl.uniform2f(U.o, at[0], at[1]);
  gl.uniform3f(U.c, ...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
  cv.style.display = "block"; covered = true;
  await run(0, 1, 620, 0);
}
export async function reveal() {
  if (!covered || !cv || !gl) return;
  covered = false;
  await run(0, 1, 760, 1);
  if (!covered) cv.style.display = "none";
}
export const isCovered = () => covered;
