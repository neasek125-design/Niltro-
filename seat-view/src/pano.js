// Panorama renderer. Every seat has three path-traced light layers (sky, cabin lighting,
// lamps and screens) that are mixed live, so dimming and time of day stay physically consistent.
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 v;
uniform sampler2D w0,l0,s0,a0,w1,l1,s1,a1,ext,ext2,wing;uniform vec3 cw,cl,cs,ce;uniform float fade,flip0,flip1,tanF,asp,yaw,pit,expo,T,wingOn,night,mixE,dimW;
const float PI=3.14159265;
vec3 dec(vec3 e,float k){vec3 g=pow(e,vec3(2.2));return g/max(1.-g,.004)/k;}
vec2 uvP(vec3 d){float lo=atan(d.x,-d.z),la=asin(clamp(d.y,-1.,1.));return vec2((lo/PI*180.+130.)/260.,(la/PI*180.+75.)/135.);}
vec2 uvE(vec3 d){float lo=atan(d.x,-d.z),la=asin(clamp(d.y,-1.,1.));return vec2((lo/PI*180.+172.8)/172.8,(la/PI*180.+45.)/77.4);}
vec3 skyT(sampler2D t,vec3 d){vec2 q=uvE(d);return dec(texture2D(t,clamp(q,.002,.998)).rgb,.5);}
vec3 skyM(vec3 d){return mixE<.01?skyT(ext,d):mix(skyT(ext,d),skyT(ext2,d),mixE);}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 outside(vec3 d){
  vec3 c;
  if(d.y<-.02){ // drift the deck towards the tail, cross-fading two phases
    vec3 g=d/-d.y;float a=fract(T/16.),b=fract(T/16.+.5),s=smoothstep(.02,.16,-d.y);
    vec3 p=g,q=g;p.z-=(a-.5)*.9*s;q.z-=(b-.5)*.9*s;c=mix(skyM(normalize(p)),skyM(normalize(q)),abs(a*2.-1.));
  } else c=skyM(d);
  c*=ce;
  if(night>.01&&d.y>0.){vec3 g=d*210.;float h=h3(floor(g));c+=night*smoothstep(.9955,1.,h)*smoothstep(.4,0.,length(fract(g)-.5))*.35;}
  if(wingOn>.5){vec2 q=uvE(d);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 m=texture2D(wing,q);vec3 z=dec(m.rgb/max(m.a,.01),1.);c=mix(c,z*ce*mix(vec3(1.),vec3(.85,.52,.34),mixE),m.a);}}
  return c*(1.-dimW)*mix(vec3(1.),vec3(.55,.75,1.),dimW);
}
vec3 room(sampler2D w,sampler2D l,sampler2D s,sampler2D a,vec3 d,float f){
  if(f>.5)d.x=-d.x;vec2 q=clamp(uvP(d),.001,.999);
  float al=smoothstep(.04,.96,texture2D(a,q).r);
  vec3 c=dec(texture2D(w,q).rgb,1.)*cw*(1.-dimW*.97)+dec(texture2D(l,q).rgb,1.)*cl+dec(texture2D(s,q).rgb,4.)*cs;
  return al>.995?c:c+outside(d)*(1.-al);
}
vec3 agx(vec3 c){
  const mat3 A=mat3(.856627153,.137318973,.11189821,.0951212405,.761241990,.0767994186,.0482516061,.101439037,.811302369);
  const mat3 B=mat3(1.1271005,-.1413297,-.1413297,-.1106066,1.1578237,-.1106066,-.0164939,-.0164939,1.2519364);
  c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;
  c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;c=pow(max(c,0.),vec3(1.16));
  float m=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(m),c,1.12);return clamp(B*c,0.,1.);
}
void main(){
  vec3 d=normalize(vec3(v.x*tanF*asp,v.y*tanF,-1.));
  float cp=cos(pit),sp=sin(pit);d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp);
  float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);
  vec3 c=room(w0,l0,s0,a0,d,flip0);if(fade>.001)c=mix(c,room(w1,l1,s1,a1,d,flip1),fade);
  c=agx(c*expo*(1.-.22*dot(v,v)*.5));
  c+=(fract(sin(dot(gl_FragCoord.xy+T,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; // sensor grain
  gl_FragColor=vec4(c,1.);
}`;
export class Pano {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('webgl');
    this.canvas = canvas; this.cache = new Map();
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(p, 'p'), 2, g.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, k) => (o[k] ??= g.getUniformLocation(p, k)) });
    this.blank = this.tex(null); this.max = g.getParameter(g.MAX_TEXTURE_SIZE);
  }
  tex(img) {
    const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (img) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    for (const [a, b] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, a, b);
    return t;
  }
  async image(url) { const i = new Image(); i.src = url; await i.decode(); return this.tex(i); }
  view(id) { // loads the four layers of one seat, keeping the last few in memory
    if (this.cache.has(id)) { const v = this.cache.get(id); this.cache.delete(id); this.cache.set(id, v); return v; }
    const v = Promise.all([...'wlsa'].map(k => this.image(`pano/${id}_${k}.jpg`))); this.cache.set(id, v); v.catch(() => this.cache.delete(id));
    if (this.cache.size > 5) { const k = this.cache.keys().next().value, old = this.cache.get(k); this.cache.delete(k); old.then(l => l.forEach(t => this.g.deleteTexture(t)), () => {}); }
    return v;
  }
  draw(o) {
    const g = this.g, c = this.canvas; g.viewport(0, 0, c.width, c.height);
    const t = [...(o.a || Array(4).fill(this.blank)), ...(o.b || o.a || Array(4).fill(this.blank)), o.ext || this.blank, o.ext2 || o.ext || this.blank, o.wing || this.blank];
    ['w0', 'l0', 's0', 'a0', 'w1', 'l1', 's1', 'a1', 'ext', 'ext2', 'wing'].forEach((n, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t[i]); g.uniform1i(this.u[n], i); });
    for (const k of ['cw', 'cl', 'cs', 'ce']) g.uniform3fv(this.u[k], o[k]);
    for (const k of ['fade', 'flip0', 'flip1', 'yaw', 'pit', 'expo', 'T', 'night', 'mixE', 'dimW']) g.uniform1f(this.u[k], o[k]);
    g.uniform1f(this.u.wingOn, o.wing ? 1 : 0); g.uniform1f(this.u.tanF, Math.tan(o.fov * Math.PI / 360)); g.uniform1f(this.u.asp, c.width / c.height);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
