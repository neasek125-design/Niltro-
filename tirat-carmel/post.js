// עיבוד תמונה: הצללת סביבה, זוהר, חשיפה ודירוג צבע
import * as THREE from 'three';
import { FullScreenQuad } from './lib/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from './lib/addons/postprocessing/UnrealBloomPass.js';

const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
export class Post {
  constructor(renderer, Q) {
    this.r = renderer; this.Q = Q; const H = THREE.HalfFloatType;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: Q.msaa, depthTexture: Q.ao ? new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) : null });
    this.b = new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false });
    if (Q.ao) {
      this.a1 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.a2 = this.a1.clone();
      this.ao = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: Q.ao }, uniforms: { d: { value: null }, pi: { value: new THREE.Matrix4() }, pr: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: /* glsl */`varying vec2 vUv; uniform highp sampler2D d; uniform mat4 pi, pr; uniform vec2 px;
        vec3 P( vec2 u ){ vec4 q = pi * vec4( vec3( u, texture2D( d, u ).x ) * 2.0 - 1.0, 1.0 ); return q.xyz / q.w; }
        void main(){ float z = texture2D( d, vUv ).x; if ( z > 0.99999 ) { gl_FragColor = vec4( 1.0 ); return; } vec3 p = P( vUv ); vec3 l = P( vUv - vec2( px.x, 0.0 ) ), r = P( vUv + vec2( px.x, 0.0 ) ), b = P( vUv - vec2( 0.0, px.y ) ), t = P( vUv + vec2( 0.0, px.y ) );
          vec3 dx = abs( l.z - p.z ) < abs( r.z - p.z ) ? p - l : r - p, dy = abs( b.z - p.z ) < abs( t.z - p.z ) ? p - b : t - p; vec3 n = normalize( cross( dx, dy ) );
          float R = 0.9 + min( -p.z * 0.02, 2.2 ), sr = clamp( R * pr[1][1] / -p.z * 0.5, px.y * 3.0, 0.22 ); float an = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832, o = 0.0;
          for ( int i = 0; i < N; i++ ) { float f = ( float( i ) + 0.5 ) / float( N ), a = an + float( i ) * 2.39996; vec2 u = vUv + vec2( cos( a ) * pr[0][0] / pr[1][1], sin( a ) ) * sr * f; vec3 v = P( u ) - p; float dd = dot( v, v ); o += max( 0.0, dot( v, n ) - 0.012 * -p.z * 0.12 - 0.02 ) / ( dd + 0.02 ) * smoothstep( R * R, 0.0, dd ) * sqrt( dd ); }
          gl_FragColor = vec4( pow( clamp( 1.0 - o * 2.1 / float( N ), 0.0, 1.0 ), 1.4 ), clamp( -p.z / 400.0, 0.0, 1.0 ), 0.0, 1.0 ); }` });
      this.bl = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, s: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 s; void main(){ vec4 c = texture2D( t, vUv ); float a = 0.0, w = 0.0; for ( int i = -3; i <= 3; i++ ) { vec4 q = texture2D( t, vUv + s * float( i ) ); float k = exp( -abs( q.g - c.g ) * 90.0 / ( c.g + 0.02 ) ) * exp( -float( i * i ) * 0.12 ); a += q.r * k; w += k; } gl_FragColor = vec4( a / w, c.g, 0.0, 1.0 ); }' });
    }
    this.cp = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: Q.ao ? { AO: 1 } : {}, uniforms: { t: { value: null }, a: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 vUv; uniform sampler2D t, a; void main(){ vec3 c = min( texture2D( t, vUv ).rgb, vec3( 40.0 ) );\n#ifdef AO\n vec2 q = texture2D( a, vUv ).rg; float o = mix( q.r, 1.0, smoothstep( 0.15, 0.75, q.g ) ); c *= mix( vec3( o ), vec3( 1.0 ), 0.22 ) * mix( vec3( 1.04, 1.0, 0.97 ), vec3( 1.0 ), o );\n#endif\n gl_FragColor = vec4( c, 1.0 ); }' });
    if (Q.bloom) this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .28, .7, 1.15);
    this.fin = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.b.texture }, e: { value: 1 }, px: { value: new THREE.Vector2() }, sh: { value: .3 }, tm: { value: 0 }, flash: { value: 0 } }, vertexShader: vs, fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform float e, sh, tm, flash; uniform vec2 px;
      vec3 aces( vec3 c ){ c = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 ) * c; c = ( c * ( c + 0.0245786 ) - 0.000090537 ) / ( c * ( 0.983729 * c + 0.4329510 ) + 0.238081 ); return clamp( mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 ) * c, 0.0, 1.0 ); }
      vec3 T( vec2 u ){ return aces( texture2D( t, u ).rgb * e * 1.35 ); }
      void main(){ vec3 c = T( vUv ), b = ( T( vUv + vec2( px.x, 0.0 ) ) + T( vUv - vec2( px.x, 0.0 ) ) + T( vUv + vec2( 0.0, px.y ) ) + T( vUv - vec2( 0.0, px.y ) ) ) * 0.25; c = max( c + clamp( c - b, -0.12, 0.12 ) * sh, 0.0 );
        float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( l ), c, 1.06 ); c *= mix( vec3( 1.045, 1.0, 0.93 ), vec3( 1.05, 1.0, 0.925 ), smoothstep( 0.05, 0.9, l ) ); vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.34;
        c = mix( 12.92 * c, 1.055 * pow( max( c, vec3( 1e-5 ) ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); c += ( fract( sin( dot( gl_FragCoord.xy + tm, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.014; gl_FragColor = vec4( mix( c, vec3( 1.0 ), flash ), 1.0 ); }` });
    this.fs = new FullScreenQuad(); this.exposure = 1; this.flash = 0;
  }
  setSize(w, h) { this.w = w; this.h = h; this.rt.setSize(w, h); this.b.setSize(w, h); this.fin.uniforms.px.value.set(1 / w, 1 / h); this.bloom?.setSize(w, h); if (this.ao) { const a = w >> 1, b = h >> 1; this.a1.setSize(a, b); this.a2.setSize(a, b); this.ao.uniforms.px.value.set(1 / a, 1 / b); } }
  q(m, t) { this.r.setRenderTarget(t); this.fs.material = m; this.fs.render(this.r); }
  render(scene, cam, time) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    if (this.ao) { const u = this.ao.uniforms; u.d.value = this.rt.depthTexture; u.pi.value.copy(cam.projectionMatrixInverse); u.pr.value.copy(cam.projectionMatrix); this.q(this.ao, this.a1); const b = this.bl.uniforms; b.t.value = this.a1.texture; b.s.value.set(2 / this.w, 0); this.q(this.bl, this.a2); b.t.value = this.a2.texture; b.s.value.set(0, 2 / this.h); this.q(this.bl, this.a1); this.cp.uniforms.a.value = this.a1.texture; }
    this.cp.uniforms.t.value = this.rt.texture; this.q(this.cp, this.b); if (this.bloom) this.bloom.threshold = 1.85 / this.exposure; if (this.bloom) this.bloom.render(r, null, this.b, 0, false); const f = this.fin.uniforms; f.e.value = this.exposure; f.tm.value = time % 7; f.flash.value = this.flash; this.q(this.fin, null);
  }
}
