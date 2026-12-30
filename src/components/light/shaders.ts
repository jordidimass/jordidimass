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
uniform vec4 uCopy,uNav;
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

/* colour the way a thin film gives it: it depends on thickness, not on order */
vec3 film(float x){
  vec3 c=.5+.5*cos(6.2832*(x+vec3(.0,.30,.58)));
  return c*c*vec3(1.,.62,1.15);
}

/*
 * Clear dark glass seen side on. u runs -1 to 1 across it, along follows its
 * length. The body stays nearly empty; the edges catch light in broken pieces.
 * rgb: light it catches, a: how much glass is there.
 */
vec4 glass(float along,float u,float turn){
  float slow=uTime*.000012;
  float body=smoothstep(1.1,.82,abs(u));
  float side=smoothstep(-.7,.7,u)*3.;
  float edge=(abs(u)-.86)/.155;
  edge=exp(-edge*edge);
  float caught=smoothstep(.38,.80,noise(vec2(along*9.+side,side+slow)));
  float thick=noise(vec2(along*5.+side*.5,4.+slow))+turn;
  vec3 light=edge*(film(thick*1.7+u*.3)*caught*.95+vec3(.80,.90,1.)*(.07+.50*caught*caught*caught));
  float inner=noise(vec2(along*13.,u*1.1+along*4.+slow));
  light+=body*film(inner*2.1+.2)*smoothstep(.56,.86,inner)*.30;
  return vec4(light,body);
}

/* a few dark stars: a hole, the dusk around it, and the thin light bent past its edge */
vec4 darkStar(vec2 p){
  vec2 g=p*7.,i=floor(g);
  float h=hash(i+1.);
  if(h<.88)return vec4(0.);
  vec2 f=fract(g)-.5-(vec2(hash(i+4.),hash(i+8.))-.5)*.55;
  float r=length(f),px=7./uUnit,size=mix(.040,.078,hash(i+15.));
  float hole=smoothstep(size+px,size-px,r);
  float dusk=exp(-max(r-size,0.)*17.)*smoothstep(.42,.2,r)*(.52+.10*sin(uTime*.00012+h*61.));
  float ring=(r-size-px)/max(size*.13,px*.8);
  float turn=.5+.5*cos(atan(f.y,f.x)-h*61.);
  vec3 tint=mix(vec3(1.,.46,.20),vec3(.42,.40,.85),hash(i+12.));
  return vec4(tint*exp(-ring*ring)*(.06+.34*turn*turn),max(hole,dusk));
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

  vec3 col=mix(ground,amber,aura*mix(.80,.27,uDark)*mix(.55,1.,uFocus));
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
  float shown=uFocus*mix(clear,1.,.12);
  vec2 rim=p-vec2(-uSide*.06,-.12);
  float ang=atan(rim.y,rim.x);

  /* near the pointer the glass wakes: it leans over, turns its colours, breaks into dots */
  vec2 hand=(uLens-uAt)/uUnit,reach=p-hand;
  float near=uLensOn*exp(-dot(reach,reach)*34.);
  float lean=clamp(length(hand-vec2(-uSide*.06,-.12))-.612,-.05,.05)*near;
  vec4 glassy=glass(ang*.618,(length(rim)-.612-lean)/.017,near*.09)*pow(max(cos(ang-1.75),0.),2.2);

  /* and it stays out of the way of the words in the nav */
  vec2 word=max(max(uNav.xy-px,px-uNav.zw),0.)/uScale;
  float quiet=mix(.05,1.,smoothstep(0.,110.,length(word)));
  glassy*=shown*quiet*mix(.46,.80,near);
  float grain=smoothstep(.08,-.08,cellD-sqrt(clamp(max(glassy.r,max(glassy.g,glassy.b))*1.6,0.,1.))*.60);
  glassy.rgb*=mix(1.,mix(.25,1.25,grain),lens);

  /* on black it is light; on paper it is a shadow with the same colours in it */
  float solid=clamp(glassy.a,0.,1.),caught=max(glassy.r,max(glassy.g,glassy.b));
  vec3 night=mix(col,col*.45+vec3(.014,.018,.028),solid*.75)+glassy.rgb*.80;
  vec3 paper=mix(col*(1.-solid*.10),glassy.rgb/max(caught,.001)*.52,clamp(caught*.72,0.,.72));
  col=mix(paper,night,uDark);

  vec4 star=darkStar(p+.3)*max(smoothstep(.54,.46,d),smoothstep(.7,.85,dusk))*uFocus*clear*sky;
  col=mix(col,vec3(.018,.016,.024),star.a)+star.rgb;

  col+=(hash(px+.5)-.5)*mix(.062,.05,uDark);
  gl_FragColor=vec4(col,1.);
}`;
