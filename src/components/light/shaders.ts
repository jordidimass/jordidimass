export const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

/**
 * First pass. One texel per character cell: a solid turning on its own axis,
 * marched at the resolution of the type that will print it.
 * r: how dense the glyph is, a: inside the solid.
 */
export const FORM = `
precision highp float;
uniform sampler2D uBefore;
uniform vec2 uCell,uAt,uGrid;
uniform float uUnit,uSpin,uShape,uTime,uEase;

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float star(vec3 p,vec3 r){p=pow(abs(p)/r+1e-4,vec3(.5));return (p.x+p.y+p.z-1.)*.10;}
float frame(vec3 p,float s,float w){
  p=abs(p);
  float hole=min(max(p.x,p.y),min(max(p.y,p.z),max(p.x,p.z)));
  return max(max(p.x,max(p.y,p.z))-s,(s-w)-hole);
}
float form(vec3 p){return uShape<.5?star(p,vec3(.56,.68,.56)):frame(p,.24,.036);}

vec3 pose(vec3 p){
  p.yz=rot(uShape<.5?.10:.42)*p.yz;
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
    }
  }

  /* loose characters around the light, breathing rather than blinking */
  float own=hash(cell);
  float air=smoothstep(.34,.95,own*exp(-d*d*9.))*(.32+.10*sin(uTime*.00015+own*40.));

  /* no character switches: each one eases out of what it was */
  vec4 now=vec4(clamp(max(lit*inside,air),0.,1.),0.,0.,inside);
  gl_FragColor=mix(texture2D(uBefore,gl_FragCoord.xy/uGrid),now,uEase);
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

/* a dark spectrum, from 0 to 1: dried blood, plum, bruised violet, ultramarine, ink */
vec3 spectrum(float x){
  vec3 c=mix(vec3(.36,.055,.045),vec3(.27,.045,.13),smoothstep(0.,.28,x));
  c=mix(c,vec3(.17,.07,.29),smoothstep(.22,.50,x));
  c=mix(c,vec3(.075,.115,.36),smoothstep(.45,.75,x));
  return mix(c,vec3(.03,.045,.12),smoothstep(.72,1.,x));
}

/* a streak of light split by glass; a is how much of it there is */
vec4 streak(vec2 p,vec2 c,vec2 r,float a,float split){
  vec2 q=rot(a)*(p-c);
  float reach=r.x+split;
  float there=exp(-q.x*q.x/(reach*reach)-q.y*q.y/(r.y*r.y));
  return vec4(spectrum(q.x/reach*.5+.5),1.)*there;
}

/* a few four-point glints that hold still and slowly breathe */
vec3 sparkle(vec2 p){
  vec2 g=p*7.,i=floor(g);
  float h=hash(i+1.);
  if(h<.88)return vec3(0.);
  vec2 f=fract(g)-.5-(vec2(hash(i+4.),hash(i+8.))-.5)*.55;
  float s=exp(-abs(f.x)*34.)*exp(-abs(f.y)*9.)+exp(-abs(f.y)*34.)*exp(-abs(f.x)*9.)+exp(-dot(f,f)*320.);
  vec3 tint=mix(vec3(1.,.62,.30),vec3(.45,.78,1.),hash(i+12.));
  return mix(tint,vec3(1.),smoothstep(.35,1.1,s))*s*(.42+.16*sin(uTime*.00012+h*61.));
}

void main(){
  vec2 px=gl_FragCoord.xy;
  vec2 p=(px-uAt)/uUnit;
  float d=length(p);
  float spread=mix(1.9,1.,uFocus);

  vec2 n=vec2(fbm(p*2.3+uTime*.000008),fbm(p*2.3+vec2(8.2,-uTime*.000008)))-.5;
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
  col=mix(col,mix(ember,cream,uDark),clamp(flare*.45,0.,1.)*uFocus);

  /* print it */
  vec2 id=floor(px/uCell);
  vec4 form=texture2D(uForm,(id+.5)/uGrid);
  float level=clamp(form.r,0.,1.)*(uRamp-1.);
  vec2 g=fract(px/uCell);
  float glyph=mix(
    texture2D(uGlyphs,vec2((floor(level)+g.x)/uRamp,g.y)).r,
    texture2D(uGlyphs,vec2((min(floor(level)+1.,uRamp-1.)+g.x)/uRamp,g.y)).r,
    smoothstep(.2,.8,fract(level)));
  vec3 dense=mix(vec3(.50,.07,.03),cream,smoothstep(.34,.80,form.r));
  vec3 loose=mix(vec3(.76,.24,.07),amber,uDark);
  col=mix(col,mix(loose,dense,form.a),glyph*mix(.85,.95,form.a)*uFocus*(1.-lens*.85)*mix(clear,1.,form.a));

  /* shine */
  float t=uTime*.00003;
  vec2 axis=vec2(uSide*.80,-.60);
  float slant=.30*uSide;
  vec4 s=streak(p,axis*.44+vec2(.02,.05),vec2(.070,.013),slant,.046)*(.62+.12*sin(t*3.1));
  s+=streak(p,axis*.52+vec2(-.05,-.01),vec2(.095,.019),slant,.064)*(.68+.12*sin(t*2.3+1.));
  s+=streak(p,axis*.60+vec2(.04,.03),vec2(.048,.010),slant,.034)*(.50+.12*sin(t*3.7+2.));
  s+=streak(p,-axis*.50+vec2(.06,.02),vec2(.080,.015),slant,.052)*(.42+.10*sin(t*2.7+4.));
  s+=streak(p,-axis*.66,vec2(.045,.022),slant,.020)*(.30+.08*sin(t*2.1+5.));

  vec2 rim=p-vec2(-uSide*.06,-.12);
  float ang=atan(rim.y,rim.x)-(1.75+.18*sin(t));
  /* the rim of the glass */
  s*=mix(.38,1.,uDark);
  float across=(.618-length(rim))/mix(.022,.034,uDark)+.5;
  s+=vec4(spectrum(across),1.)*smoothstep(0.,.22,across)*smoothstep(1.,.70,across)*pow(max(cos(ang),0.),mix(6.,4.,uDark))*mix(.72,.95,uDark);

  /* laid on like pigment: it covers the glow, it doesn't add to it */
  col=mix(col,s.rgb/max(s.a,.001),clamp(s.a*1.1,0.,.9)*uFocus*mix(clear,1.,.12));

  col+=sparkle(p+.3)*smoothstep(.95,.12,d)*uFocus*mix(clear,1.,.12)*mix(.6,.95,uDark);

  col+=(hash(px+.5)-.5)*mix(.062,.05,uDark);
  gl_FragColor=vec4(col,1.);
}`;
