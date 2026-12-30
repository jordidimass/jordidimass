const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes,uLight;
uniform float uTurn,uClear,uDark,uSeed,uOpen,uPress,uTime;

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec3 p){p=fract(p*.3183099+.1+uSeed);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}

const float HALF=.50;
float grown(vec3 p){
  vec3 a=abs(p);
  float edge=max(min(a.x,a.y),min(max(a.x,a.y),a.z));
  float where=smoothstep(.46,.70,noise(p*1.5+5.));
  return smoothstep(HALF-.24,HALF-.02,edge)*where*(1.-uClear);
}
float cube(vec3 p){vec3 q=abs(p)-HALF+.07;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.07;}
float map(vec3 p){
  float c=cube(p);
  if(c>.26)return c-.16;
  float g=grown(p);
  return c-g*(.012+.030*noise(p*7.));
}
vec3 normal(vec3 p){
  vec2 e=vec2(.006,-.006);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
}

vec4 film(float x){
  vec3 c=mix(vec3(.012,.010,.030),vec3(.23,.17,.86),smoothstep(.20,.36,x));
  c=mix(c,vec3(.86,.24,.78),smoothstep(.34,.50,x));
  c=mix(c,vec3(1.,.478,.361),smoothstep(.48,.64,x));
  c=mix(c,vec3(1.,.80,.62),smoothstep(.62,.74,x));
  c=mix(c,vec3(.62,.90,.98),smoothstep(.72,.90,x));
  return vec4(c,smoothstep(1.28,.66,x));
}
float miss(vec3 o,vec3 d){
  vec3 s=vec3(.40,.54,.40);
  vec3 q=o/s,r=normalize(d/s);
  vec3 near=q-r*dot(q,r);
  float reach=length(near);
  float swell=mix(1.,.44,uOpen)*(1.+1.5*uPress);
  float wave=sin(reach*11.-uTime*3.)*.075*uOpen*smoothstep(.04,.40,reach)*(1.-clamp(uPress,0.,1.));
  return reach*swell+wave+dot(near,vec3(.16,-.12,.10))+(noise(near*1.6+2.)-.5)*.28;
}

float studio(vec3 d,vec3 light){
  float box=smoothstep(.72,.95,dot(d,light));
  float strip=smoothstep(.10,.02,abs(d.x*.8+d.y*.35+.45))*smoothstep(-.4,.5,d.z);
  return box+strip*.55+smoothstep(-.2,-1.,d.y)*.16;
}

void main(){
  vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;
  vec3 ro=vec3(uv*1.02,2.4),rd=normalize(vec3(uv*.10,-1.));
  vec3 light=normalize(vec3(uLight,.85));
  mat2 tilt=rot(.42),turn=rot(uTurn);
  mat2 lean=rot(.20);
  #define IN(v) v.xy=lean*v.xy;v.yz=tilt*v.yz;v.xz=turn*v.xz;
  IN(ro) IN(rd) IN(light)

  float t=1.2,h=1.;
  for(int i=0;i<56;i++){h=map(ro+rd*t);if(h<.0025||t>3.8)break;t+=h*.85;}
  if(h>.02){gl_FragColor=vec4(0.);return;}

  vec3 p=ro+rd*t,n=normal(p);
  float frost=smoothstep(.05,.90,grown(p))*.80;
  float facing=clamp(-dot(n,rd),0.,1.),rim=pow(1.-facing,2.6);

  vec3 bent=mix(n,normalize(n+(vec3(noise(p*21.),noise(p*21.+7.),noise(p*21.+13.))-.5)*.7),frost);
  float s=mix(.030,.055,frost);
  vec4 r=film(miss(p,refract(rd,bent,.72-s)));
  vec4 g=film(miss(p,refract(rd,bent,.72)));
  vec4 b=film(miss(p,refract(rd,bent,.72+s)));
  vec3 inside=vec3(r.r,g.g,b.b);
  float held=(r.a+g.a+b.a)/3.;
  float core=miss(p,refract(rd,bent,.72));
  float pulse=pow(.5+.5*sin(core*13.-uTime*3.2),3.)*smoothstep(.34,.10,core);
  inside+=vec3(.16,.24,.95)*pulse*uOpen*.85;
  inside+=vec3(.10,.14,.62)*smoothstep(.26,.0,core)*uOpen*.55;
  float hot=max(uPress,0.)*smoothstep(.62,.0,core*.8);
  inside=mix(inside,vec3(.80,.86,1.),hot);
  held=max(held,hot);

  vec3 skin=.5+.5*cos(6.2832*(facing*1.5+noise(p*2.)*.6+vec3(0.,.28,.55)));
  vec3 mirror=reflect(rd,n);
  float shine=studio(mirror,light);
  float lit=max(dot(n,light),0.);

  vec3 edge=mix(vec3(.165,.180,.192),vec3(.86,.90,.94),uDark);
  vec3 col=mix(inside,mix(edge,skin,.45),rim*.75);
  float alpha=clamp(max(held,mix(.16,.12,uDark))+rim*.70,0.,1.);
  col=mix(mix(vec3(.70,.735,.735),vec3(.44,.47,.52),uDark),col,clamp(held+rim,0.,1.));

  float grit=noise(p*34.);
  vec3 ice=mix(vec3(.40,.43,.47),vec3(.93,.95,.97),clamp(lit*.85+grit*.35-.05,0.,1.));
  ice=mix(ice,skin,.10+rim*.22);
  ice=mix(ice,inside,held*.34);
  col=mix(col*mix(1.,.90,uDark),ice,frost*.85);
  alpha=mix(alpha,1.,frost);

  float glare=clamp(shine*mix(1.,.45+grit*.4,frost)*(.35+rim*.9),0.,1.);
  col=mix(col,vec3(1.),glare);
  alpha=max(alpha,glare);

  alpha*=smoothstep(.02,.004,h);
  gl_FragColor=vec4(col*alpha,alpha);
}`;

type Spring = { at: number; speed: number };

function spring(body: Spring, to: number, { stiffness, damping }: { stiffness: number; damping: number }, seconds: number) {
  for (let left = seconds; left > 0; left -= SPRING_STEP_S) {
    const step = Math.min(left, SPRING_STEP_S);
    body.speed += ((to - body.at) * stiffness - body.speed * damping) * step;
    body.at += body.speed * step;
  }
}

export type RelicState = {
  dark: boolean;
  moving: boolean;
  clear: boolean;
  pressed: boolean;
};

export type RelicField = {
  set: (patch: Partial<RelicState>) => void;
  light: (x: number, y: number) => void;
  dispose: () => void;
};

const FRAME_MS = 1000 / 30;
const LIVELY_FRAME_MS = 1000 / 60;
const RADIANS_PER_MS = 0.000125;
const OPEN_SPRING = { stiffness: 46, damping: 8.6 };
const PRESS_SPRING = { stiffness: 380, damping: 17 };
const SPRING_STEP_S = 0.004;
const RESTING_ANGLE = 0.62;
const RESTING_LIGHT = { x: -0.5, y: 0.75 };

export async function createRelicField(
  canvas: HTMLCanvasElement,
  initial: RelicState,
  seed: number,
  onLost: () => void,
): Promise<RelicField | null> {
  const context = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;
  const gl = context;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") {
      console.error(gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    }
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uRes = at("uRes");
  const uLight = at("uLight");
  const uTurn = at("uTurn");
  const uClear = at("uClear");
  const uDark = at("uDark");
  const uOpen = at("uOpen");
  const uPress = at("uPress");
  const uTime = at("uTime");
  gl.uniform1f(at("uSeed"), seed);

  const state = { ...initial };
  const target = { ...RESTING_LIGHT };
  const lamp = { ...RESTING_LIGHT };
  let turned = 0;
  let clear = 0;
  let flowed = 0;
  const open: Spring = { at: 0, speed: 0 };
  const press: Spring = { at: 0, speed: 0 };
  let last = 0;
  let raf = 0;
  let onScreen = true;
  let disposed = false;

  function draw(now: number) {
    raf = 0;
    if (disposed) return;
    const lively = state.clear || state.pressed || Math.abs(open.at) + Math.abs(press.at) > 0.01;
    if (state.moving && now - last < (lively ? LIVELY_FRAME_MS : FRAME_MS) - 2) {
      schedule();
      return;
    }
    const dt = Math.min(now - (last || now), 100);
    last = now;
    const ease = (ms: number) => (state.moving ? 1 - Math.exp(-dt / ms) : 1);
    const wide = state.clear || state.pressed ? 1 : 0;
    if (state.moving) {
      spring(open, wide, OPEN_SPRING, dt / 1000);
      spring(press, state.pressed ? 1 : 0, PRESS_SPRING, dt / 1000);
      turned += dt * RADIANS_PER_MS;
      flowed += dt / 1000;
    } else {
      open.at = wide;
      press.at = 0;
    }
    lamp.x += (target.x - lamp.x) * ease(260);
    lamp.y += (target.y - lamp.y) * ease(260);
    clear += ((state.clear ? 1 : 0) - clear) * ease(420);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uLight, lamp.x, lamp.y);
    gl.uniform1f(uTurn, RESTING_ANGLE + turned);
    gl.uniform1f(uClear, clear);
    gl.uniform1f(uDark, state.dark ? 1 : 0);
    gl.uniform1f(uOpen, open.at);
    gl.uniform1f(uPress, press.at);
    gl.uniform1f(uTime, flowed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (state.moving) schedule();
  }

  function schedule() {
    if (!raf && !disposed && onScreen && document.visibilityState === "visible") {
      raf = requestAnimationFrame(draw);
    }
  }
  const wake = () => {
    last = 0;
    schedule();
  };

  const sizer = new ResizeObserver(([entry]) => {
    const scale = Math.min(devicePixelRatio, 2) * 1.5;
    canvas.width = Math.round(entry.contentRect.width * scale);
    canvas.height = Math.round(entry.contentRect.height * scale);
    cancelAnimationFrame(raf);
    last = 0;
    draw(performance.now());
  });
  sizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) wake();
  });
  watcher.observe(canvas);
  const lost = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    onLost();
  };
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);

  return {
    set: (patch) => {
      Object.assign(state, patch);
      schedule();
    },
    light: (x, y) => {
      if (!state.moving) return;
      target.x = x;
      target.y = y;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      sizer.disconnect();
      watcher.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
