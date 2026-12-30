export const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

/**
 * First pass. One texel per character cell: a solid turning on its own axis,
 * marched at the resolution of the type that will print it.
 * r: how dense the glyph is, g: heat (nearness to the core), a: inside the solid.
 */
export const FORM = `
precision highp float;
uniform vec2 uCell,uAt;
uniform float uUnit,uSpin,uShape,uTime;

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float star(vec3 p,vec3 r){p=pow(abs(p)/r+1e-4,vec3(.5));return (p.x+p.y+p.z-1.)*.10;}
float ring(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
float box(vec3 p,float s){p=abs(p);return max(p.x,max(p.y,p.z))-s;}
float frame(vec3 p,float s,float w){
  p=abs(p);
  float hole=min(max(p.x,p.y),min(max(p.y,p.z),max(p.x,p.z)));
  return max(box(p,s),(s-w)-hole);
}

float form(vec3 p){
  if(uShape<.5)return star(p,vec3(.56,.68,.56));
  if(uShape<1.5)return max(box(p,.235),.083-min(max(abs(p.x),abs(p.y)),min(max(abs(p.y),abs(p.z)),max(abs(p.x),abs(p.z)))));
  if(uShape<2.5){
    vec3 q=p;q.yz=rot(1.15)*q.yz;q.xz=rot(uSpin*.9)*q.xz;
    return min(length(p)-.10,min(ring(p,.38,.030),ring(q,.27,.026)));
  }
  if(uShape<3.5)return length(p)-.325;
  if(uShape<4.5){vec3 q=p;q.xy=rot(.785)*q.xy;return min(star(p,vec3(.52,.62,.40)),star(q,vec3(.60,.60,.34)));}
  if(uShape<5.5){
    float a=atan(p.y,p.x);a=mod(a+.5236,1.0472)-.5236;
    vec2 s=length(p.xy)*vec2(cos(a),sin(a));
    float spoke=max(max(abs(s.y)-.016,abs(p.z)-.02),length(p.xy)-.34);
    return min(min(ring(p,.35,.044),spoke),length(p*vec3(1.,1.,1.4))-.065);
  }
  return frame(p,.24,.036);
}

vec3 pose(vec3 p){
  p.yz=rot(uShape<.5||(uShape>3.5&&uShape<4.5)?.10:.42)*p.yz;
  p.xz=rot(uSpin)*p.xz;
  return p;
}

void main(){
  vec2 cell=floor(gl_FragCoord.xy);
  vec2 p=((cell+.5)*uCell-uAt)/uUnit;
  float d=length(p);
  float lit=0.,inside=0.;

  if(d<.70){
    const int STEPS=72;
    float z=.62,dz=1.24/float(STEPS);
    for(int i=0;i<STEPS;i++){
      if(form(pose(vec3(p,z)))<0.){inside=1.;break;}
      z-=dz;
    }
    if(inside>.5){
      vec3 h=vec3(p,z+dz*.5);
      vec2 e=vec2(.006,0.);
      vec3 n=normalize(vec3(
        form(pose(h+e.xyy))-form(pose(h-e.xyy)),
        form(pose(h+e.yxy))-form(pose(h-e.yxy)),
        form(pose(h+e.yyx))-form(pose(h-e.yyx)))+1e-6);
      float key=max(dot(n,normalize(vec3(-.45,.55,.70))),0.);
      float back=max(dot(n,normalize(vec3(.8,-.2,.35))),0.);
      float rim=pow(1.-clamp(n.z,0.,1.),3.);
      lit=.10+key*.66+back*.20+rim*.16+(z+.05)*.45;
      if(uShape>2.5&&uShape<3.5){
        vec3 land=pose(h)*vec3(9.,11.,9.);
        float mass=sin(land.x+sin(land.y*.7))*cos(land.z+1.3)+.55*sin(land.y+land.z*1.4);
        lit*=mix(.42,1.12,smoothstep(-.05,.18,mass));
      }
      /* no two characters hold still for long */
      lit+=(hash(cell+floor(uTime*.004+hash(cell+3.)*9.)*5.)-.5)*.13;
    }
  }

  /* loose characters the light throws off, thinning with distance */
  float step_=floor(uTime*.0022+hash(cell)*7.);
  float dust=hash(cell+step_*17.)*exp(-d*d*9.);
  float air=smoothstep(.34,.95,dust)*.42;

  gl_FragColor=vec4(clamp(max(lit*inside,air),0.,1.),clamp(1.-d*2.1,0.,1.),0.,inside);
}`;

/** Second pass: ground, dark bodies, glow, the printed form, and the shine on top. */
export const PRINT = `
precision highp float;
uniform sampler2D uForm,uGlyphs;
uniform vec2 uRes,uAt,uLens,uCell,uGrid;
uniform vec4 uCopy;
uniform float uScale,uUnit,uDark,uFocus,uTime,uLensOn,uSide,uBodies,uRamp;

float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){return noise(p)*.6+noise(p*2.1+3.7)*.28+noise(p*4.3+9.1)*.12;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float body(vec2 p,vec2 c,vec2 r,float a){return smoothstep(1.,0.,length(rot(a)*(p-c)/r));}
vec4 cellAt(vec2 px){return texture2D(uForm,px/(uCell*uGrid));}

/* a streak of light split by glass: each channel lands a little further along */
vec3 streak(vec2 p,vec2 c,vec2 r,float a,float split){
  vec2 q=rot(a)*(p-c);
  vec3 x=(vec3(q.x)-vec3(-split,0.,split))/r.x;
  return exp(-x*x-q.y*q.y/(r.y*r.y));
}

/* tiny four-point glints, each on its own clock */
vec3 sparkle(vec2 p,float size,float seed){
  vec2 g=p*size,i=floor(g);
  float h=hash(i+seed);
  if(h<.80)return vec3(0.);
  vec2 f=fract(g)-.5-(vec2(hash(i+seed+3.),hash(i+seed+7.))-.5)*.55;
  float on=pow(.5+.5*sin(uTime*.0011*(.6+h)+h*61.),7.);
  float s=exp(-abs(f.x)*30.)*exp(-abs(f.y)*7.)+exp(-abs(f.y)*30.)*exp(-abs(f.x)*7.)+exp(-dot(f,f)*260.);
  vec3 tint=mix(vec3(1.,.62,.30),vec3(.45,.78,1.),hash(i+seed+11.));
  return mix(tint,vec3(1.),smoothstep(.35,1.1,s))*s*on;
}

void main(){
  vec2 px=gl_FragCoord.xy;
  vec2 p=(px-uAt)/uUnit;
  float d=length(p);
  float spread=mix(1.9,1.,uFocus);

  vec2 n=vec2(fbm(p*2.3+uTime*.000035),fbm(p*2.3+vec2(8.2,-uTime*.000035)))-.5;
  vec2 q=(p+n*.17*smoothstep(.02,.34,d))/spread;

  vec2 box=max(uCopy.xy-px,px-uCopy.zw);
  float clear=smoothstep(0.,170.*uScale,length(max(box,0.)));
  float sky=smoothstep(56.,190.,(uRes.y-px.y)/uScale);

  /* bodies the light is caught behind */
  float dusk=clamp(body(q,vec2(uSide*.33,-.19),vec2(.40,.25),uSide*.62)*1.15
    +body(q,vec2(-uSide*.17,.29),vec2(.21,.19),.4)*.6
    +body(q,vec2(uSide*.08,-.40),vec2(.17,.31),-uSide*.35)*.9,0.,1.);
  dusk*=clear*sky*uBodies;

  float aura=exp(-dot(q*vec2(1.05,.8),q*vec2(1.05,.8))*6.);
  float flare=exp(-abs(p.x)*150.)*exp(-abs(p.y)*4.2)+exp(-abs(p.y)*150.)*exp(-abs(p.x)*4.2);

  /* the form, softened: its own glow */
  vec2 o=uUnit*vec2(.022,0.)*mix(3.,1.,uFocus);
  float soft=(cellAt(px).a*2.+cellAt(px+o.xy).a+cellAt(px-o.xy).a+cellAt(px+o.yx).a+cellAt(px-o.yx).a
    +cellAt(px+o.xx*.8).a+cellAt(px-o.xx*.8).a+cellAt(px+o.xx*vec2(.8,-.8)).a+cellAt(px-o.xx*vec2(.8,-.8)).a)/10.;

  /* the lens: whatever it passes over resolves into the dots it is printed with */
  float lens=uLensOn*smoothstep(150.,40.,length(px-uLens)/uScale);
  float cellD=length(fract(rot(.32)*px/(5.25*uScale))-.5);
  float tone=clamp(dusk*1.25+soft*lens,0.,1.);
  float ink=smoothstep(.09,-.09,cellD-sqrt(tone)*.62);
  float edge=smoothstep(.02,.3,dusk)*(1.-smoothstep(.45,.95,dusk));
  dusk=mix(dusk,dusk*mix(.35,1.25,ink),clamp(edge*.62+(1.-uFocus)*.5,0.,1.));
  float sharp=smoothstep(.05,-.05,cellD-sqrt(tone)*.47);
  dusk=mix(dusk,dusk*mix(.16,1.1,sharp),lens);
  soft=mix(soft,soft*mix(.42,1.08,sharp),lens);

  vec3 ground=mix(vec3(.902,.882,.855),vec3(.043,.047,.063),uDark);
  vec3 ember=vec3(1.,.353,.122),amber=vec3(1.,.72,.38),cream=vec3(1.,.93,.80);
  vec3 ultra=vec3(.122,.247,.561),violet=vec3(.36,.22,.46),black=vec3(.043,.047,.063);

  vec3 col=mix(ground,amber,aura*mix(.80,.46,uDark)*mix(.55,1.,uFocus));
  vec3 shade=mix(violet,ultra,smoothstep(.12,.55,dusk));
  shade=mix(shade,mix(black,ultra*.42,uDark),smoothstep(.55,1.,dusk)*mix(.95,.7,uDark));
  col=mix(col,shade,smoothstep(0.,.62,dusk)*mix(.94,.86,uDark));

  float heat=clamp(1.-d*2.3,0.,1.);
  float body_=smoothstep(0.,.75,soft)*uFocus;
  col=mix(col,ember,body_*.92);
  col=mix(col,mix(amber,cream,.5),smoothstep(.25,1.,heat)*body_*.75);
  col=mix(col,mix(ember,cream,uDark),clamp(flare*.8,0.,1.)*uFocus);

  /* print it */
  vec2 id=floor(px/uCell);
  vec4 form=texture2D(uForm,(id+.5)/uGrid);
  float level=floor(clamp(form.r,0.,.999)*uRamp);
  vec2 g=fract(px/uCell);
  float glyph=texture2D(uGlyphs,vec2((level+g.x)/uRamp,g.y)).r;
  vec3 dense=mix(vec3(.50,.07,.03),cream,smoothstep(.34,.80,form.r));
  vec3 loose=mix(vec3(.76,.24,.07),amber,uDark);
  col=mix(col,mix(loose,dense,form.a),glyph*mix(.85,.95,form.a)*uFocus*(1.-lens*.85)*mix(clear,1.,form.a));

  /* shine */
  float t=uTime*.00021;
  vec2 axis=vec2(uSide*.80,-.60);
  float slant=.30*uSide;
  vec3 s=streak(p,axis*.44+vec2(.02,.05),vec2(.070,.013),slant,.046)*(.85+.35*sin(t*3.1));
  s+=streak(p,axis*.52+vec2(-.05,-.01),vec2(.095,.019),slant,.064)*(.95+.30*sin(t*2.3+1.));
  s+=streak(p,axis*.60+vec2(.04,.03),vec2(.048,.010),slant,.034)*(.75+.45*sin(t*3.7+2.));
  s+=streak(p,-axis*.50+vec2(.06,.02),vec2(.080,.015),slant,.052)*(.60+.35*sin(t*2.7+4.));
  s+=streak(p,-axis*.66,vec2(.045,.022),slant,.020)*(.40+.30*sin(t*2.1+5.));

  vec2 rim=p-vec2(-uSide*.06,-.12);
  float ang=atan(rim.y,rim.x)-(1.75+.18*sin(t));
  /* the rim of the glass: warm where the light hits it, barely split at its edges */
  vec3 arc=(vec3(length(rim))-vec3(.622,.618,.613))/vec3(.0075,.0065,.0075);
  s+=exp(-arc*arc)*vec3(1.,.80,.62)*pow(max(cos(ang),0.),4.)*.62;

  float near=smoothstep(.95,.12,d);
  s+=(sparkle(p+.3,8.,1.)+sparkle(p*1.02,15.,5.)*.75)*near;
  s*=uFocus*mix(clear,1.,.12);

  /* on paper, colour is what glass takes away; on black, it is what it adds */
  float hi=max(s.r,max(s.g,s.b)),lo=min(s.r,min(s.g,s.b));
  col=mix(col*(1.-clamp(hi-s,0.,1.)*.62)+lo*.34,col+s*.95,uDark);

  col+=(hash(px+.5)-.5)*mix(.062,.05,uDark);
  gl_FragColor=vec4(col,1.);
}`;
