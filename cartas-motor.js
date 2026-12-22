// Cartas en directo (22/12/2026): cada una es un shader que calcula luz, relieve y reflejos en cada punto. index.html lo carga al abrir la primera carta.
// Las imágenes de img/cartas salen de aquí con T = 3 y L = 0: al abrir, el primer fotograma coincide con la imagen.
// CartaViva(div.k, número) → función (ms, x, y de 0 a 1) que pinta, o null si el navegador no tiene WebGL 2.
(function (root) {
'use strict';
/* R: tamaño en píxeles · O: recorte · T: segundos · L: inclinación (-1 a 1) */
const COMUN=`#version 300 es
precision highp float;precision highp int;
uniform vec2 R,O,L;uniform float T;out vec4 sal;
#define PI 3.14159265
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+1.),f.x),f.y),f.z);}
const mat2 M=mat2(1.6,1.2,-1.2,1.6);
float fb(vec2 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*n2(p);p=M*p+7.3;a*=.5;}return s;}
float fb3(vec3 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*n3(p);p=p*2.03+vec3(3.1,7.7,1.9);p.xy=mat2(.8,.6,-.6,.8)*p.xy;a*=.5;}return s;}
vec3 luz(){return normalize(vec3(L.x*1.1-.25,L.y*1.1+.45,.85));}
/* plató de fotos que se refleja en los metales */
vec3 env(vec3 d){d.xy-=L*.55;
 vec3 c=mix(vec3(.012,.014,.02),vec3(.13,.15,.19),smoothstep(-.7,.9,d.y));
 c+=vec3(2.1,2.15,2.3)*smoothstep(.07,0.,abs(d.y-.42-d.x*.3)-.13)*smoothstep(1.,.55,abs(d.x));
 c+=vec3(2.,1.05,.5)*smoothstep(.12,0.,abs(d.x+.66)-.06);
 c+=vec3(.35,.8,2.)*smoothstep(.12,0.,abs(d.x-.7)-.07);
 c+=vec3(.7,.72,.8)*smoothstep(.05,0.,abs(d.y+.5+d.x*.15)-.035);
 return c;}
vec3 iris(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
float destello(vec2 p,float r){float d=length(p);return r*r/(d*d+r*r*.15)*.12*smoothstep(r*14.,0.,d)+smoothstep(r*9.,0.,abs(p.x))*smoothstep(r*.35,0.,abs(p.y))+smoothstep(r*9.,0.,abs(p.y))*smoothstep(r*.35,0.,abs(p.x));}
vec3 carta(vec2 p);
void main(){vec2 p=(gl_FragCoord.xy+O-.5*R)/R.x;vec3 c=carta(p);/*EX*/
 c*=1.-.55*smoothstep(.45,.95,length(p*vec2(1.05,.85)));
 c=pow(aces(c),vec3(1./2.2));sal=vec4(c+(h1(gl_FragCoord.xy)-.5)/200.,1.);}
`;
const DS={
duna:`
float du(vec2 p,int o){float s=0.;vec2 q=p*mat2(.9,.43,-.43,.9);q.x+=1.3*n2(p*.28+3.);
 float a=n2(q*vec2(.42,.2)+7.);float f=fract(q.x*.36+1.1*a);float d=f<.68?smoothstep(0.,1.,f/.68):1.-smoothstep(0.,1.,(f-.68)/.32);
 s=d*.72*(.35+.95*n2(p*.22+9.))+n2(p*.5)*.25;if(o>1){float b=fract(q.x*1.15+q.y*.35+1.4*n2(p*.7+2.));s+=.085*(b<.7?b/.7:(1.-b)/.3)*n2(p*.6+20.);}return s;}
vec3 cie(vec3 d,vec3 l){float y=max(d.y,0.);vec3 c=mix(vec3(1.,.42,.13),vec3(.62,.12,.2),smoothstep(0.,.2,y));c=mix(c,vec3(.1,.03,.15),smoothstep(.12,.62,y));float s=max(dot(d,l),0.);c+=vec3(1.,.5,.15)*pow(s,14.)*.55+vec3(1.,.75,.4)*pow(s,90.)*.7;
 c+=vec3(1.,.45,.25)*.22*smoothstep(.45,.75,fb(vec2(d.x*3.+T*.01,d.y*22.),4))*smoothstep(.55,.05,y);return c;}
vec3 carta(vec2 p){vec3 l=normalize(vec3(.17+L.x*.2,.2+L.y*.06,-1.));vec3 ro=vec3(L.x*.12,1.42,4.+T*.02),d=normalize(vec3(p.x,p.y-.1,-1.02));
 float t=.4,h=0.;bool g=false;for(int i=0;i<90;i++){vec3 x=ro+d*t;h=x.y-du(x.xz,1);if(h<.002*t){g=true;break;}t+=h*.55;if(t>26.)break;}
 vec3 c=cie(d,l);float so=length((d.xy/-d.z)-(l.xy/-l.z));c=mix(c,vec3(1.,.93,.7)*3.2,smoothstep(.088,.083,so));
 vec2 sq=p*70.;vec2 si=floor(sq);c+=vec3(1.,.9,.85)*pow(h1(si),50.)*smoothstep(.35,.0,length(fract(sq)-.5))*smoothstep(.25,.6,p.y)*1.5;
 if(g){vec3 x=ro+d*t;float e=.004+.002*t;vec2 E=vec2(e,0);float h0=du(x.xz,2);vec2 gr=vec2(du(x.xz+E.xy,2)-h0,du(x.xz+E.yx,2)-h0)/e;
  /* rizos del viento */
  float ri=x.x*21.+x.z*36.+5.*n2(x.xz*2.3)+2.*n2(x.xz*7.);float am=exp(-t*.22)*(1.-smoothstep(.5,1.4,length(gr)));gr+=vec2(21.,36.)*.0105*cos(ri)*am;
  gr+=(h2(floor(x.xz*420.))-.5)*.14*exp(-t*.5);
  vec3 n=normalize(vec3(-gr.x,1.,-gr.y));vec3 ls=normalize(vec3(.75+L.x*.5,.34+L.y*.12,-.62));float df=max(dot(n,ls),0.),sh=1.;for(int i=1;i<15;i++){vec3 y=x+ls*(.05*float(i)*(1.+float(i)*.12));sh=min(sh,.5+14.*(y.y-du(y.xz,1)));}sh=clamp(sh,0.,1.);
  vec3 ar=mix(vec3(.92,.36,.13),vec3(1.,.55,.25),n2(x.xz*1.3));vec3 k=ar*(vec3(1.7,1.,.55)*df*sh+vec3(.3,.1,.26)*(.3+.5*n.y)*.6+vec3(1.,.4,.2)*.13*max(dot(n,-l*vec3(1,0,1)),0.));
  k+=vec3(1.,.55,.25)*pow(max(dot(reflect(d,n),l),0.),7.)*.28*sh;float gl=h1(floor(x.xz*260.));k+=vec3(1.,.85,.6)*step(.9965,gl)*sh*(.5+.5*sin(T*3.+gl*9e3+L.x*9.))*exp(-t*.25)*1.6;
  float fo=1.-exp(-t*t*.0036);c=mix(k*.85,cie(normalize(vec3(d.x,.02,d.z)),l)*.92,fo);
  c+=vec3(1.,.5,.25)*.09*smoothstep(.45,.8,fb(vec2(x.x*1.2-T*.35,x.y*4.+x.z*.4),3))*smoothstep(2.,7.,t);}
 return c;}`,
marea:`
float ola(vec2 p,int o){float s=0.,a=1.,f=.62,w=0.,r=.4;p.y+=T*.12;for(int i=0;i<o;i++){vec2 d=vec2(sin(r),cos(r));float x=dot(p,d)*f+T*(.55+.12*float(i))*(.6+.1*f);float e=exp(sin(x)-1.);p-=d*e*cos(x)*a*.26;s+=e*a;w+=a;a*=.74;f*=1.32;r+=2.39;}return s/w*1.25;}
vec3 cie(vec3 d,vec3 l){float y=max(d.y,0.);vec3 c=mix(vec3(.05,.34,.36),vec3(.008,.07,.1),smoothstep(0.,.28,y));c=mix(c,vec3(.002,.012,.03),smoothstep(.2,.8,y));float s=max(dot(d,l),0.);c+=vec3(.25,.7,.7)*pow(s,24.)*.4+vec3(.6,.95,.9)*pow(s,240.)*.5;
 c+=vec3(.12,.32,.35)*smoothstep(.42,.8,fb(vec2(d.x*3.5-T*.012,d.y*13.),5))*smoothstep(.7,.05,y)*(.35+1.8*pow(s,10.));return c;}
vec3 carta(vec2 p){vec3 l=normalize(vec3(-.17+L.x*.1,.37+L.y*.05,-1.));vec3 ro=vec3(L.x*.1,1.75,0.),d=normalize(vec3(p.x,p.y-.13,-1.));vec3 c;
 if(d.y>-.012||ro.y+d.y*60.>.9){c=cie(d,l);}
 float t=max((1.3-ro.y)/min(d.y,-.001),.0);bool g=false;if(d.y<.03){t=min(t,.9);for(int i=0;i<80;i++){vec3 x=ro+d*t;float h=x.y-ola(x.xz,6);if(h<.0015*t){g=true;break;}t+=h*.62;if(t>45.)break;}}
 if(g){vec3 x=ro+d*t;float e=.006+.0022*t*t*.3;float h0=ola(x.xz,15);vec2 gr=vec2(ola(x.xz+vec2(e,0),15)-h0,ola(x.xz+vec2(0,e),15)-h0)/e;gr*=1./(1.+t*.05);vec3 n=normalize(vec3(-gr.x,1.,-gr.y));
  float f=.03+.97*pow(1.-max(dot(n,-d),0.),5.);vec3 r=reflect(d,n);r.y=abs(r.y);
  float al=smoothstep(.35,.95,h0);vec3 ag=mix(vec3(.0,.02,.04),vec3(.0,.13,.15),al*al);ag+=vec3(.05,.62,.52)*pow(al,2.6)*pow(max(dot(d,l)*.5+.5,0.),3.)*.75;
  c=mix(ag,cie(r,l)*1.15,clamp(f,0.,1.));float s=max(dot(r,l),0.);c+=vec3(.75,1.,.95)*(pow(s,420.)*7.+pow(s,60.)*.35);
  float es=smoothstep(.66,.98,h0+.32*(fb(x.xz*7.+T*.1,4)-.5))*smoothstep(.3,.65,fb(x.xz*18.,3));c=mix(c,vec3(.72,.95,.95)*(.35+.5*max(n.y,0.)),es*.75*exp(-t*.07));
  c=mix(c,cie(normalize(vec3(d.x,.015,d.z)),l),1.-exp(-t*t*.0011));
 }else{c=cie(d,l);vec2 m=(d.xy/-d.z-l.xy/-l.z)/.075;float r=length(m);if(r<1.){vec3 n=vec3(m,sqrt(1.-r*r));float k=fb(m*1.9+4.,3);c=vec3(.86,1.,.96)*(1.25-.75*smoothstep(.42,.62,k)-.25*smoothstep(.45,.75,n2(m*4.)))*(.55+.45*n.z)*1.5;}
  for(int k=0;k<2;k++){vec2 q=p*(34.+30.*float(k)),i=floor(q),h=h2(i+float(k)*7.);float m1=pow(h1(i+3.),16.);c+=vec3(.7,.95,1.)*m1*smoothstep(.16,0.,length(fract(q)-.5-(h-.5)*.6))*(.6+.4*sin(T*1.7+m1*50.))*smoothstep(.16,.35,p.y)*step(1.,r)*2.2;}}
 return c;}`,
cumbre:`
float mo(vec2 p,int o){float s=0.,a=.5;vec2 q=p*.3+vec2(3.7,1.2);float pr=1.;for(int i=0;i<o;i++){float n=1.-abs(2.*n2(q)-1.);n=n*n*(1.5-.5*n);s+=n*a*pr;pr=clamp(n*1.4+.1,0.,1.);q=M*q*1.03+4.1;a*=.43;}vec2 k=p-vec2(1.35,-1.4);k.x*=.8;float pk=exp(-dot(k,k)*.26),k2=exp(-dot(p-vec2(-1.6,-4.5),p-vec2(-1.6,-4.5))*.2);return s*(1.25+1.15*pk+.7*k2)+1.75*pk+.85*k2-1.05;}
vec3 cie(vec3 d,vec3 l){float y=max(d.y,0.);vec3 c=mix(vec3(1.,.5,.33),vec3(.72,.24,.42),smoothstep(0.,.17,y));c=mix(c,vec3(.13,.1,.34),smoothstep(.1,.42,y));c=mix(c,vec3(.02,.025,.1),smoothstep(.35,.8,y));float s=max(dot(d,l),0.);c+=vec3(1.,.55,.3)*pow(s,9.)*.45+vec3(1.,.8,.55)*pow(s,120.)*.8;
 c=mix(c,vec3(1.,.55,.5)*.9,.45*smoothstep(.5,.78,fb(vec2(d.x*2.6+T*.008,d.y*15.+1.),5))*smoothstep(.5,.06,y));return c;}
vec3 carta(vec2 p){vec3 l=normalize(vec3(-.38+L.x*.25,.13+L.y*.06,-1.)),ls=normalize(vec3(-.9+L.x*.5,.3+L.y*.15,.12));vec3 ro=vec3(1.05+L.x*.12,1.15,5.4),d=normalize(vec3(p.x,p.y+.02,-1.3));
 float t=.6;bool g=false;for(int i=0;i<110;i++){vec3 x=ro+d*t;float h=x.y-mo(x.xz,5);if(h<.0015*t){g=true;break;}t+=h*.42;if(t>24.)break;}
 vec3 c=cie(d,l);
 for(int k=0;k<2;k++){vec2 q=p*(36.+28.*float(k)),i=floor(q);float m1=pow(h1(i+3.),18.);c+=vec3(1.,.95,1.)*m1*smoothstep(.15,0.,length(fract(q)-.5-(h2(i)-.5)*.6))*smoothstep(.2,.5,p.y)*2.2*(.6+.4*sin(T*1.6+m1*60.));}
 vec3 x=ro+d*t;
 if(g){float e=.0025+.0013*t;float h0=mo(x.xz,8);vec2 gr=vec2(mo(x.xz+vec2(e,0),8)-h0,mo(x.xz+vec2(0,e),8)-h0)/e;vec3 n=normalize(vec3(-gr.x,1.,-gr.y));
  float sh=1.;for(int i=1;i<18;i++){float f=float(i);vec3 y=x+ls*(.035*f*(1.+f*.13));sh=min(sh,.4+10.*(y.y-mo(y.xz,4))/(.3+f*.12));}sh=clamp(sh,0.,1.);
  float ro1=fb(x.xz*9.+x.y*7.,4);vec3 rc=mix(vec3(.025,.02,.04),vec3(.13,.09,.11),ro1)*(.7+.5*sin(x.y*46.+ro1*9.)*.4);
  float ni=smoothstep(.5,.62,n.y+.16*(ro1-.5)+.09*(x.y-.5));vec3 al=mix(rc,vec3(.86,.9,1.),ni);
  c=al*(vec3(2.5,1.05,.62)*max(dot(n,ls),0.)*sh+vec3(.1,.12,.36)*(.3+.4*n.y)+vec3(.8,.3,.35)*.13*max(-n.z*0.+n.x*.4+.3,0.));
  c+=ni*vec3(1.,.8,.7)*pow(max(dot(reflect(d,n),ls),0.),18.)*.3*sh;float gl=h1(floor(x.xz*190.));c+=ni*sh*step(.996,gl)*(.5+.5*sin(T*2.5+gl*7e3+L.x*8.))*.9*exp(-t*.14);
  c=mix(c,cie(normalize(vec3(d.x,.03,d.z)),l)*.85,1.-exp(-t*t*.0032));}
 /* mar de nubes en los valles */
 float al2=1.;vec3 nb=vec3(0);for(int i=0;i<12;i++){float hh=.12-float(i)*.04;float tt=(hh-ro.y)/d.y;if(d.y>-.002||tt>(g?t:24.)||tt<0.)continue;vec2 q=ro.xz+d.xz*tt;float dn=smoothstep(.42,.78,fb(q*.9+vec2(T*.03,0)+float(i)*.03,5)+float(i)*.022-.04);float a=dn*.3*smoothstep(24.,14.,tt);
  nb+=al2*a*mix(vec3(.2,.14,.36),vec3(.85,.42,.42),1.-float(i)/12.);al2*=1.-a;}
 return c*al2+nb*.85;}`,
tormenta:`
float cam(float y,float k){return (fb(vec2(y*3.2+k*7.,k),5)-.48)*.5*smoothstep(.62,.2,y)+(n2(vec2(y*38.,k+4.))-.5)*.022+(n2(vec2(y*95.,k+8.))-.5)*.008;}
float eje(float y,float k){return .07-(.5-y)*.06+cam(y,k);}
vec2 rayo(vec2 p,float k){/* brillo, halo */float y=p.y,g=0.,h=0.;if(y>-.36){float d=abs(p.x-eje(y,k))*.8;g+=.0011/(d+.0005)*(.75+.35*n2(vec2(y*30.,k)));h+=.018/(d+.03);}
 for(int i=0;i<7;i++){float f=float(i),y0=.4-f*.1+.05*h1(vec2(f,k)),s=mod(f+k,2.)<1.?1.:-1.,ln=.14+.2*h1(vec2(f,k+3.));float v=(y0-y)/ln;if(v>0.&&v<1.){float x=eje(y0,k)+s*(y0-y)*(.55+.7*h1(vec2(f,k+5.)))+(cam(y,k+f+2.)-cam(y0,k+f+2.))*.8;float d=abs(p.x-x)*.8;g+=.00042/(d+.0005)*(1.-v);h+=.004/(d+.03)*(1.-v);}}
 return vec2(g,h)*smoothstep(.68,.42,y);}
float nub(vec2 p){vec2 q=p*vec2(2.1,2.9)+vec2(T*.02,0);float w=fb(q+vec2(0,T*.015),4);return fb(q*1.3+w*2.4+3.,7);}
vec3 esc(vec2 p,float fl,float k){float d=nub(p);vec2 cr=vec2(eje(clamp(p.y,-.3,.5),k),clamp(p.y,-.3,.5)),v=cr-p;float r=length(v);
 float o=nub(p+normalize(v+1e-4)*.03),o2=nub(p+vec2(.012,.03));float lu=clamp((d-o)*7.+.35,0.,1.6),am=clamp((d-o2)*6.+.4,0.,1.4);
 float te=smoothstep(.25,.75,d);vec3 c=mix(vec3(.006,.008,.018),vec3(.05,.06,.1),am*te);c+=vec3(.05,.03,.09)*smoothstep(-.1,.5,p.y)*am*.5;
 c+=vec3(.36,.42,1.)*lu*te*fl*(.11/(r*r*3.+.09));c+=vec3(.55,.35,1.)*fl*.05/(r+.12)*(1.-te*.6);
 vec2 b=rayo(p,k);c+=(vec3(.75,.8,1.)*b.x*1.5+vec3(.3,.32,1.)*b.y*.5)*fl;return c;}
vec3 carta(vec2 p){p.x+=L.x*.015;float ci=T/3.4,k=floor(ci)+2.,f=fract(ci);float fl=.42+.9*exp(-f*5.)*(.6+.4*step(.3,fract(f*14.)))+.35*exp(-pow((f-.3)*16.,2.));
 float H=-.33;vec3 c;if(p.y>H)c=esc(p,fl,k);else{float z=.12/(H-p.y+.012);vec2 q=vec2(p.x*z*2.4,z*3.);float w=fb(q*vec2(1.6,2.4)+vec2(T*.12,-T*.3),5)-.47,w2=n2(q*vec2(9.,16.)+T)-.5;vec2 r=vec2(p.x+w*.2/(z*.3+.6)+w2*.03,2.*H-p.y+abs(w)*.3+.015);
  c=esc(r,fl,k)*mix(.85,.42,smoothstep(H,-.7,p.y));c+=vec3(.42,.48,1.)*fl*smoothstep(.06,.24,w)*.3*exp(-abs(p.x-eje(H,k))*3.5);c+=vec3(.004,.007,.02);}
 float ho=exp(-abs(p.y-H)*55.);c+=vec3(.25,.27,.6)*ho*.14*fl;c+=vec3(.7,.75,1.)*fl*.0025/(length((p-vec2(eje(H,k),H))*vec2(.6,1.6))+.012);
 for(int i=0;i<3;i++){float K=float(i);vec2 q=p*mat2(.985,.17,-.17,.985)*vec2(70.+K*45.,3.5+K*1.2)+vec2(K*9.,T*(5.5+K));float h=h1(floor(q)+K);vec2 g=fract(q)-.5;c+=vec3(.5,.58,1.)*smoothstep(.16,0.,abs(g.x))*smoothstep(.5,.1,abs(g.y))*step(.72,h)*(.012+.035*fl);}
 return c;}`,
ciudad:`
float alt(vec2 c){float h=h1(c+11.);float r=length(c-vec2(1.,-16.));float a=.5+2.*h*h+3.6*pow(h1(c+31.),3.)*exp(-r*r*.012);return (c.y>-7.||h1(c+77.)<.09)?0.:a;}
vec3 cie(vec3 d,vec3 l){float y=max(d.y,0.);vec3 c=mix(vec3(1.,.27,.2),vec3(.72,.05,.33),smoothstep(0.,.16,y));c=mix(c,vec3(.17,.015,.27),smoothstep(.1,.4,y));c=mix(c,vec3(.02,.006,.07),smoothstep(.35,.85,y));float s=max(dot(d,l),0.);c+=vec3(1.,.3,.25)*pow(s,10.)*.35;
 vec2 m=d.xy/-d.z-l.xy/-l.z;float r=length(m);vec3 so=mix(vec3(1.,.14,.3),vec3(1.,.78,.25),smoothstep(-.2,.2,m.y))*2.2;c=mix(c,so,smoothstep(.232,.227,r));c+=vec3(1.,.3,.3)*.06/(abs(r-.23)+.09)*step(.23,r)*.6;
 c=mix(c,vec3(.32,.03,.28),.75*smoothstep(.52,.68,fb(vec2(d.x*2.2+T*.01,d.y*26.),5))*smoothstep(.55,.02,y));return c;}
vec3 trz(vec3 ro,vec3 d,vec3 l,out float t){vec2 c=floor(ro.xz),s=sign(d.xz),iv=1./max(abs(d.xz),1e-4),tm=(s*(c-ro.xz)+max(s,0.))*iv;t=0.;vec3 col=cie(d,l);
 for(int i=0;i<64;i++){float h=alt(c);vec2 h4=h2(c+5.);
  if(h>0.){float mg=.09+.1*h4.x;vec3 a=vec3(c.x+mg,0,c.y+mg),b=vec3(c.x+1.-mg,h,c.y+1.-mg);
   for(int k=0;k<2;k++){if(k==1){if(h<1.6)break;b.y=h*1.16;a.xz+=.16;b.xz-=.16;}
   vec3 q1=(a-ro)/d,q2=(b-ro)/d,mi=min(q1,q2),ma=max(q1,q2);float tn=max(max(mi.x,mi.y),mi.z),tf=min(min(ma.x,ma.y),ma.z);
   if(tn<tf&&tn>0.){vec3 x=ro+d*tn;vec3 n=-sign(d)*step(mi.yzx,mi.xyz)*step(mi.zxy,mi.xyz);float u=abs(n.x)>.5?x.z:x.x;
    vec3 m=mix(vec3(.022,.008,.045),vec3(.05,.015,.07),h4.y);vec3 rr=reflect(d,n);
    if(abs(n.y)<.5){vec2 W=vec2(13.+floor(h4.x*5.),9.+floor(h4.y*5.)),w=vec2(u*W.x,x.y*W.y),wi=floor(w),wf=fract(w);float on=step(.52+.2*h4.x,h1(wi+c*17.+n.x*3.));float bl=step(.985,h1(wi+floor(T*.5)+c));on=abs(on-bl);
     float fw=smoothstep(60.,14.,tn);float ma2=smoothstep(.12,.2,wf.x)*smoothstep(.88,.8,wf.x)*smoothstep(.18,.28,wf.y)*smoothstep(.85,.75,wf.y);ma2=mix(.4,ma2,fw);
     vec3 lz=h1(c+9.)<.6?vec3(1.,.55,.2):h1(c+9.)<.8?vec3(.25,.75,1.):vec3(1.,.2,.6);lz=mix(lz,vec3(1.,.8,.5),h1(wi+3.)*.6);
     m+=cie(vec3(rr.x,abs(rr.y),-abs(rr.z)),l)*(.05+.3*pow(1.-abs(dot(d,n)),3.))*(1.-.5*ma2);m+=lz*on*ma2*(.35+1.1*pow(h1(wi+c),2.));
     m+=vec3(1.,.25,.25)*.35*pow(max(-n.x*sign(x.x-1.)*.0+abs(n.x),0.),2.)*smoothstep(6.,0.,abs(x.x-1.5))*.5;
     float ne=step(.8,h1(c+41.));m+=ne*(h4.x<.5?vec3(1.,.1,.55):vec3(.1,.85,1.))*(smoothstep(.02,.0,abs(fract(u)-(.5+.32*sign(h4.y-.5))))*1.6);m+=vec3(1.,.2,.5)*.3*exp(-x.y*3.);
     m+=(h4.y<.4?vec3(.1,.9,1.):vec3(1.,.3,.6))*smoothstep(.03,.012,abs(x.y-b.y+.03))*.9*step(.5,h4.x);
    }else m=vec3(.05,.015,.07)+vec3(.4,.08,.18)*.12;
    t=tn;float fo=1.-exp(-tn*tn*.00115);return mix(m,vec3(.78,.1,.28),fo*.8);}
   }
   /* antena con baliza */
   if(h>3.){vec2 ce=c+.5;float ta=dot(ce-ro.xz,d.xz)/dot(d.xz,d.xz);vec3 x=ro+d*ta;float dd=length(x.xz-ce);if(x.y>h*1.1&&x.y<h*1.32&&dd<.022){t=ta;return vec3(.03,.01,.05);}float bb=length(x-vec3(ce.x,h*1.33,ce.y));col+=vec3(1.,.1,.12)*.0035/(bb*bb+.002)*(.5+.5*sin(T*2.5+h*9.))*.6;}}
  if(tm.x<tm.y){t=tm.x;tm.x+=iv.x;c.x+=s.x;}else{t=tm.y;tm.y+=iv.y;c.y+=s.y;}
  if(c.y<-40.||ro.y+d.y*t>7.)break;}
 t=99.;return col;}
vec3 carta(vec2 p){vec3 l=normalize(vec3(.0+L.x*.05,.215,-1.));vec3 ro=vec3(1.+L.x*.5,1.25+L.y*.1,1.),d=normalize(vec3(p.x,p.y+.12,-1.12));float t;
 float tw=-ro.y/d.y;vec3 c;if(d.y<0.&&ro.z+d.z*tw>-7.2){vec3 x=ro+d*tw;vec2 q=x.xz*vec2(1.6,4.5);float e=.03;float a=fb(q+vec2(0,T*.4),4),ax=fb(q+vec2(e,T*.4),4),ay=fb(q+vec2(0,T*.4+e),4);vec3 n=normalize(vec3(-(ax-a)/e*.05,1.,-(ay-a)/e*.085));vec3 r=reflect(d,n);r.y=abs(r.y)+.001;float f=.25+.75*pow(1.-max(dot(n,-d),0.),3.);
  c=trz(x,r,l,t)*f*.95+vec3(.02,.002,.035);float o=smoothstep(-6.8,-7.2,x.z);c=mix(c,vec3(.9,.25,.35)*.6,o*.5);}
 else c=trz(ro,d,l,t);
 for(int k=0;k<2;k++){vec2 q=p*(40.+30.*float(k)),i=floor(q);float m=pow(h1(i+3.),20.);c+=vec3(1.,.85,1.)*m*smoothstep(.15,0.,length(fract(q)-.5-(h2(i)-.5)*.6))*smoothstep(.3,.6,p.y)*2.*step(90.,t);}
 return c;}`,
aurora:`
float cres(float x,float k,float s){return fb(vec2(x*s+k*7.3,k),6);}
float cor(vec2 q,float t){vec2 w=vec2(fb(q*.32+vec2(t*.05,3.),3),fb(q*.32+vec2(7.,-t*.04),3))-.45;q+=w*5.5;float v=sin(q.x*.55+q.y*.95+t*.08);return exp(-abs(v)*7.)*(.4+.9*smoothstep(.3,.65,n2(q*.35+t*.06)));}
vec3 aur(vec3 d,float j){vec3 c=vec3(0);if(d.y<.02)return c;for(int i=0;i<34;i++){float f=(float(i)+j)/34.;float h=2.1+pow(f,1.35)*3.4;float t=h/(d.y+.12);if(t>26.)continue;vec2 q=d.xz*t;float ra=.55+.75*n2(vec2(q.x*5.+q.y*2.5,T*.35));
  float a=cor(q,T)*mix(1.,ra,smoothstep(0.,.35,f));a*=smoothstep(0.,.05,f)*exp(-f*2.7)*smoothstep(26.,12.,t);
  vec3 k=mix(vec3(.05,1.,.42),vec3(.05,.55,.75),smoothstep(.12,.45,f));k=mix(k,vec3(.62,.12,.95),smoothstep(.35,.8,f));k=mix(k,vec3(.9,1.,.55),.35*smoothstep(.09,0.,f));c+=k*a;}return c*.6;}
vec3 esc(vec2 p,float j,bool rf){vec3 d=normalize(vec3(p.x+L.x*.05,p.y+.36,-1.05));vec3 c=mix(vec3(.01,.05,.07),vec3(.004,.008,.03),smoothstep(0.,.6,d.y));
 vec3 st=vec3(0);if(!rf)for(int k=0;k<3;k++){vec2 q=p*(30.+26.*float(k)),i=floor(q);float m=pow(h1(i+3.),16.);st+=mix(vec3(.7,.85,1.),vec3(1.,.9,.75),h1(i+8.))*m*smoothstep(.14,0.,length(fract(q)-.5-(h2(i)-.5)*.6))*1.6*(.6+.4*sin(T*1.8+m*70.));}
 vec3 a=aur(d,j);c+=st*exp(-dot(a,vec3(1.))*.8)+a;c+=vec3(.02,.2,.13)*exp(-d.y*5.)*.5;
 /* sierras nevadas iluminadas por la aurora */
 for(int k=0;k<3;k++){float K=float(k),s=2.4+K*.6,px=p.x+L.x*(.01+.012*K)+K*3.1;float h=-.33+(.36-.1*K)*pow(cres(px,K+1.,s),1.15)*1.25-.035*K-.05;if(p.y<h){float e=.006;float dl=h+.0-p.y;
   float r=fb(vec2(px*13.+p.y*9.,p.y*17.-px*4.)+K*5.,5),r2=fb(vec2((px+e)*13.+(p.y+e)*9.,(p.y+e)*17.-(px+e)*4.)+K*5.,5);float hs=(cres(px+.012,K+1.,s)-cres(px-.012,K+1.,s))*14.;float lu=clamp(.45-hs*.35+(r-r2)*7.,0.,1.3);
   float ni=smoothstep(.36,.56,r+.22-dl*1.7);vec3 m=mix(vec3(.002,.006,.011),vec3(.07,.27,.25)*(.04+lu*lu*.75),ni);m+=vec3(.0,.05,.04)*lu*.3;c=mix(m*(1.-K*.12),vec3(.01,.1,.09),.4-.17*K);c+=vec3(.05,.5,.3)*exp(-dl*60.)*.08;}}
 /* abetos */
 for(int k=0;k<2;k++){float K=float(k),w=.034+.022*K,x=(p.x+L.x*(.03+.02*K))/w+K*.4;float id=floor(x);float hh=0.;for(int o=-1;o<=1;o++){float i2=id+float(o);vec2 h=h2(vec2(i2,K+60.));float al=(.05+.075*h.x)*(1.+.5*K);float bx=(x-i2-.5-(h.y-.5)*.6)*w,by=p.y+.4+.028*K-.012*sin(i2*.7);float v=by/al;if(v<1.){float an=al*.24*(1.-v)*(.55+.45*fract(v*7.+h.x*.0))+.002;if(abs(bx)<an*(.86+.28*n2(vec2(bx*420.,by*420.))))hh=max(hh,.3+.7*step(.72,fract(v*7.))*h.x);}}
  if(p.y<-.4-.01*K+.006*n2(vec2(p.x*30.,K)))hh=max(hh,.2);if(hh>0.)c=mix(vec3(.001,.005,.007),vec3(.008,.06,.045),hh*.35);}
 return c;}
vec3 carta(vec2 p){float j=h1(gl_FragCoord.xy);float H=-.43;if(p.y>H)return esc(p,j,false);
 float z=.1/(H-p.y+.02);float w=fb(vec2(p.x*z*5.,z*7.-T*.18),4)-.47;vec2 r=vec2(p.x+w*.028,2.*H-p.y+w*.07);vec3 c=esc(r,j,true)*vec3(.55,.68,.72)*(.9-.6*smoothstep(H,-.72,p.y));c+=vec3(.03,.25,.18)*smoothstep(.1,.22,w)*.12;c+=vec3(.05,.35,.25)*exp(-(H-p.y)*130.)*.25;return c;}`,
eclipse:`
float RL(){return .195;}
vec3 cielo(vec2 p,bool rf){vec2 c0=vec2(0,.115);vec2 q=p-c0;float r=length(q),R0=RL(),a=atan(q.y,q.x);vec2 u=q/max(r,1e-4);vec3 c=mix(vec3(.028,.013,.03),vec3(.004,.004,.012),smoothstep(.1,.75,r));
 if(!rf)for(int k=0;k<3;k++){vec2 g=p*(30.+27.*float(k)),i=floor(g);float m=pow(h1(i+3.),17.);c+=mix(vec3(1.,.8,.6),vec3(.7,.8,1.),h1(i+8.))*m*smoothstep(.16,0.,length(fract(g)-.5-(h2(i)-.5)*.6))*2.*(.6+.4*sin(T*1.7+m*70.));}
 float x=max(r-R0,0.);/* corona: filamentos que siguen el campo */
 float cu=.55*sin(a*2.+.6)*x*3.;vec2 v=vec2(cos(a+cu),sin(a+cu));float f=0.,am=.5,fr=2.6;for(int i=0;i<6;i++){f+=am*(1.-abs(2.*n3(vec3(v*fr,x*(1.2+fr*.09)-T*.035+float(i)*5.))-1.));fr*=2.05;am*=.56;}
 float pe=.5+.5*pow(abs(cos(a-.35)),2.2)+.45*pow(max(0.,cos(a*3.+.9)),4.);float s=pow(max(f-.18,0.),2.7);
 vec3 co=mix(vec3(1.,.83,.6),vec3(.95,.36,.12),smoothstep(0.,.36,x));c+=co*s*(3.1*exp(-x*(12.-4.6*pe))+.07*exp(-x*3.4)*pe);c+=vec3(1.,.72,.42)*exp(-x*30.)*1.5+vec3(1.,.93,.8)*exp(-x*120.)*2.3;
 /* protuberancias */
 for(int i=0;i<6;i++){float A=float(i)*1.13+.35+.3*sin(float(i)*4.),w=.05+.06*h1(vec2(float(i),4.));float da=(mod(a-A+PI,6.28318)-PI);float hh=(.013+.022*h1(vec2(float(i),9.)))*(.8+.2*sin(T*.5+float(i)));float ar=length(vec2(da/w,(x-.0)/hh));float n=n2(vec2(da*60.,x*260.-T*.4));c+=vec3(1.,.13,.16)*(smoothstep(.38,.0,abs(ar-.78))+.35*smoothstep(1.,.3,ar))*(.4+1.1*n)*1.7*step(R0,r);}
 if(rf)c=min(c,vec3(.8,.5,.26));else if(r<R0){vec2 m=q/R0;vec3 n=vec3(m,sqrt(max(1.-r*r/(R0*R0),0.)));float k=fb(m*3.+9.,6),kx=fb((m+vec2(.012,0))*3.+9.,6),ky=fb((m+vec2(0,.012))*3.+9.,6);vec3 nn=normalize(n+vec3(k-kx,k-ky,0.)*9.);
  c=vec3(.021,.024,.034)*(.25+.9*smoothstep(.3,.68,k))*(.35+.9*max(dot(nn,luz()),0.));c+=vec3(1.,.6,.3)*.09*pow(1.-n.z,5.);}
 c*=mix(1.,smoothstep(R0-.0022,R0+.0012,r),step(r,R0+.0012)*step(R0-.0022,r)*.0);
 float an=.72+L.x*.6;vec2 dp=q-R0*vec2(cos(an),sin(an))*1.004;float dd=length(dp),pu=.9+.1*sin(T*1.3);
 c+=vec3(1.,.9,.72)*pu*(.00055/(dd*dd+.00006)+.012/(dd+.03));float ra=atan(dp.y,dp.x);c+=vec3(1.,.8,.5)*.35*pow(max(0.,cos(ra*4.+.3)),60.)*exp(-dd*15.)*pu+vec3(1.,.8,.6)*exp(-abs(dp.y)*420.)*exp(-abs(dp.x)*6.)*.55*pu;
 if(!rf){vec2 g=c0+q*0.-(R0*vec2(cos(an),sin(an)))*.0;for(int i=1;i<4;i++){vec2 e=p-c0-R0*vec2(cos(an),sin(an))*(1.-.95*float(i));c+=iris(float(i)*.3)*.018*smoothstep(.016*float(i),.014*float(i),length(e));}}
 return c;}
vec3 carta(vec2 p){float H=-.37;if(p.y>H){vec3 c=cielo(p,false);float y=p.y-H;c=mix(c,vec3(.42,.16,.07)*.4,exp(-y*17.)*.65);float n=smoothstep(.45,.75,fb(vec2(p.x*3.+T*.01,y*26.),5))*exp(-y*9.);c=mix(c,vec3(.02,.008,.014),n*.75);return c;}
 float z=.1/(H-p.y+.014);vec2 q=vec2(p.x*z*4.,z*6.);float w=fb(q*vec2(1.,1.7)+vec2(T*.08,-T*.25),5)-.47,w2=fb(q*vec2(4.,8.)+vec2(0,-T*.5),3)-.45;vec2 r=vec2(p.x+(w*.16+w2*.05)/(z*.25+.7),2.*H-p.y+w*.34+w2*.1);r.y=max(r.y,H+.01);
 vec3 c=cielo(r,true)*vec3(.95,.78,.68)*(.85-.35*smoothstep(H,-.7,p.y));float br=smoothstep(.02,.2,w+w2*.6);c+=vec3(1.,.58,.26)*br*exp(-p.x*p.x*(18.+20.*(p.y-H)))*.6;c+=vec3(.6,.26,.12)*exp(-(H-p.y)*70.)*.4;return c+vec3(.004,.003,.007);}`,
nebulosa:`
/* cavidad excavada en la nube por un cúmulo de estrellas jóvenes */
float den(vec3 p){vec3 q=p*2.3+vec3(9.,T*.02,T*.03);float w=fb3(q+3.,2);float d=fb3(q*1.2+w*2.1,6);vec2 u=p.xy-vec2(-.04,.1);u=mat2(.86,.5,-.5,.86)*u;float r=length(u*vec2(1.,.72))+(w-.45)*.22;
 return clamp((d-.6+.2*smoothstep(.13,.3,r)-.13*smoothstep(.34,.62,r))*6.5,0.,1.5);}
vec3 est(vec2 p,float s,float k){vec2 q=p*s,i=floor(q),f=fract(q)-.5;vec2 h=h2(i+k)-.5;float m=h1(i+k*3.1),r=length(f-h*.5),b=pow(m,12.)*smoothstep(.25,.04,r);return mix(vec3(1.,.75,.55),vec3(.6,.8,1.),h1(i+k+5.))*(smoothstep(.09,0.,r)*1.7+.004/(r*r+.004))*b*(.7+.3*sin(T*1.6+m*90.));}
vec3 carta(vec2 p){vec3 c=vec3(0);float tr=1.;vec3 lp=vec3(-.04,.1,.6);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.05;
 for(int i=0;i<28;i++){float z=float(i)*.05+j;vec3 x=vec3(p*(.8+z*.5)-L*z*.24,z);float d=den(x);if(d>.01){vec3 v=lp-x;float r2=dot(v,v),o=clamp(d-den(x+normalize(v)*.06),-.6,.9);
  vec3 k=mix(vec3(.1,.16,1.),vec3(.95,.07,.62),smoothstep(.35,.75,n3(x*3.1+vec3(2.,5.,1.))+.25*(z-.5)));k=mix(k,vec3(.12,.8,1.),exp(-r2*9.)*.75);k=mix(k,vec3(1.,.3,.2),smoothstep(.62,.8,n3(x*4.3+7.))*.6);
  vec3 l=k*(.05+2.3*max(o+.04,0.))*(.5+.75*exp(-r2*4.));float a=1.-exp(-d*.5);c+=l*a*tr*1.7;tr*=1.-a*.95;if(tr<.03)break;}}
 c+=(est(p-L*.05,17.,1.)+est(p-L*.035,32.,7.)*.8+est(p-L*.02,60.,13.)*.6)*(tr*1.1+.05);vec2 u=p-lp.xy;c+=vec3(.25,.6,1.)*.13*exp(-dot(u,u)*22.);
 for(int i=0;i<7;i++){float f=float(i);vec2 q=lp.xy+(h2(vec2(f,33.))-.5)*(i<4?vec2(.17,.2):vec2(.9,1.2))-L*.05;c+=mix(vec3(.65,.85,1.),vec3(1.,.8,.6),step(3.5,f)*h1(vec2(f,7.)))*destello(p-q,i<4?.0062-.0008*f:.0042)*(.75+.25*sin(T*1.2+f*2.));}
 return c+vec3(.003,.003,.014);}`,
oro:`
/* oro fundido sobre laca negra */
float al(vec2 p,out float s){vec2 q=p*1.75+vec2(1.3,4.1);float t=T*.035;vec2 a=vec2(fb(q+t,3),fb(q+vec2(5.2,1.3)-t,3));vec2 b=vec2(fb(q+3.1*a+vec2(1.7,9.2),3),fb(q+3.1*a+vec2(8.3,2.8)+t,3));float v=fb(q+2.6*b,3)*7.5+a.x*1.5;s=sin(v*3.1416*1.35);float k=smoothstep(-.22,.95,s);return sqrt(k*(2.-k))*.62+.05*smoothstep(-.2,-1.,s);}
vec3 carta(vec2 p){float e=.0022,s,z;float h=al(p,s),hx=al(p+vec2(e,0),z),hy=al(p+vec2(0,e),z);vec2 g=-vec2(hx-h,hy-h)/e*.085;
 float or=smoothstep(-.25,-.17,s);/* martillado */vec2 q=p*46.+2.*vec2(n2(p*9.),n2(p*9.+5.)),i=floor(q);float md=9.;vec2 mr=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+h2(i+o)-fract(q);float d=dot(r,r);if(d<md){md=d;mr=r;}}
 vec2 g2=g+mr*.13*or*smoothstep(.1,.7,h)+(h2(gl_FragCoord.xy)-.5)*.02;vec3 n=normalize(vec3(mix(g,g2,or),1.));vec3 rd=vec3(p*.45,-1.),r=reflect(rd,n);vec3 H=normalize(luz()+vec3(0,0,1));
 float ao=.35+.65*smoothstep(.0,.42,h);vec3 en=env(r);en+=.55*env(normalize(r+vec3(.2,.35,.2)))*vec3(1.,.55,.25);
 vec3 co=mix(vec3(.95,.42,.07),vec3(1.,.68,.24),smoothstep(.1,.6,h));vec3 c=co*(en*.95+.09+.38*pow(max(dot(n,luz()),0.),2.))*ao+vec3(1.,.86,.52)*(pow(max(dot(n,H),0.),90.)*1.5);
 vec3 la=vec3(.006,.005,.007)+env(reflect(rd,normalize(vec3(g*.9,1.))))*.075;la+=vec3(1.,.55,.15)*.13*smoothstep(-.75,-.2,s);/* polvo de oro en la laca */
 float f=h1(floor(p*330.));la+=vec3(1.,.66,.25)*step(.988,f)*pow(max(0.,.5+.5*sin(f*8e3+T*1.6+L.x*7.+L.y*5.)),3.)*1.3*smoothstep(.2,.75,fb(p*4.+3.,3)*1.3);
 la*=.4+.6*smoothstep(-.2,-.55,s);c=mix(la,c,or);
 for(int k=0;k<6;k++){vec2 u=(h2(vec2(float(k),51.))-.5)*vec2(.9,1.3);c+=vec3(1.,.86,.5)*destello(p-u,.0055)*pow(max(0.,sin(T*.9+float(k)*2.1+L.x*3.)),12.);}
 return c;}`,
prisma:`
/* cristal ondulado: la luz se parte en doce longitudes de onda al cruzarlo */
float al(vec2 p){vec2 q=p*1.5+vec2(2.4,7.7);float t=T*.04;vec2 a=vec2(fb(q+t,3),fb(q+vec2(4.1,8.7)-t,3));float v=fb(q+2.9*a,3);return .5+.5*sin(v*21.+a.y*4.);}
vec3 pal(float t){t=fract(t)*6.;vec3 k[7]=vec3[7](vec3(.95,.12,.55),vec3(.45,.1,.95),vec3(.08,.3,1.),vec3(.05,.8,.9),vec3(.35,.95,.6),vec3(1.,.72,.25),vec3(.95,.12,.55));int i=int(t);return mix(k[i],k[min(i+1,6)],smoothstep(0.,1.,fract(t)));}
vec3 esp(float x){vec3 c=vec3(1.7*exp(-pow((x-.82)*4.2,2.))+.35*exp(-pow((x-.06)*9.,2.)),1.35*exp(-pow((x-.52)*4.6,2.)),1.6*exp(-pow((x-.17)*4.8,2.)));return c;}
float foc(vec2 p){float a=smoothstep(.055,.0,abs(p.x*.8+p.y*.6-.16)-.035),b=smoothstep(.05,0.,abs(p.x*.7-p.y*.7+.2)-.018),c=smoothstep(.04,0.,abs(length(p-vec2(-.1,-.25))-.2)-.012),d=smoothstep(.06,0.,abs(p.x*.8+p.y*.6+.42)-.02);return a*1.2+b+c+d;}
vec3 carta(vec2 p){float e=.0028;float h=al(p);vec2 g=vec2(al(p+vec2(e,0))-h,al(p+vec2(0,e))-h)/e;vec3 n=normalize(vec3(-g*.13,1.));vec3 rd=vec3(p*.35,-1.);
 vec3 c=vec3(0);for(int i=0;i<12;i++){float x=(float(i)+.5)/12.;vec2 o=n.xy*(.16+.15*x);c+=esp(x)*foc(p-o-L*.16);}c=pow(c*.075,vec3(1.5));
 float gr=(h*.85+.5*fb(p*2.+T*.02,3))*2.1+(1.-n.z)*1.6+L.x*.35+L.y*.25;vec3 pe=pal(gr*.55);
 vec3 r=reflect(rd,n);float f=.16+.84*pow(1.-max(n.z,0.),1.6);
 vec3 b=mix(vec3(.02,.012,.05),vec3(.07,.03,.14),h);c+=b+pe*pe*(.2+.75*f)*(.12+1.1*pow(max(dot(n,luz()),0.),2.));c+=env(r)*(pe*.85+.15)*(.05+.3*f);
 /* aristas de luz */
 vec3 H=normalize(luz()+vec3(0,0,1));for(int k=0;k<3;k++){vec3 n2_=normalize(n+vec3((float(k)-1.)*.035,(float(k)-1.)*.02,0.));c[k]+=pow(max(dot(n2_,H),0.),170.)*2.6;}
 c+=pal(gr*.55+.3)*smoothstep(.05,0.,abs(h-.5)-.004)*.09;
 for(int k=0;k<8;k++){vec2 u=(h2(vec2(float(k),63.))-.5)*vec2(.9,1.3);float z=pow(max(0.,sin(T*.95+float(k)*1.7+L.x*3.)),10.);c+=(iris(float(k)*.17)*.6+.5)*destello(p-u,.006)*z;}
 return c;}`,
/* bola de Navidad de cristal grabada en oro, entre ramas de abeto nevadas */
navidad:`
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
/* copo de seis brazos: distancia a sus líneas */
float copo(vec2 p){float a=atan(p.y,p.x),k=PI/3.;a=abs(mod(a+k*.5,k)-k*.5);p=length(p)*vec2(cos(a),sin(a));
 float d=sg(p,vec2(0),vec2(1,0));d=min(d,sg(p,vec2(.35,0),vec2(.56,.21)));d=min(d,sg(p,vec2(.58,0),vec2(.78,.2)));d=min(d,sg(p,vec2(.8,0),vec2(.92,.12)));
 d=min(d,abs(length(p-vec2(.2,0))-.06));d=min(d,abs(p.x*.866+p.y*.5-.27));return d;}
/* agujas: devuelve color y tapa */
void rama(inout vec3 c,vec2 p,vec2 A,vec2 B,float an,float k,float som){vec2 d=normalize(B-A),q=p-A;float L=length(B-A);vec2 u=vec2(dot(q,d),dot(q,vec2(-d.y,d.x)));
 u.y+=.05*u.x*(1.-u.x/L)*sin(k*7.);if(u.x<-.1||u.x>L+an||abs(u.y)>an*1.2)return;
 c*=1.-som*.5*smoothstep(an*1.1,0.,abs(u.y))*smoothstep(L+an,L*.8,u.x);
 float tj=smoothstep(.0045,.002,abs(u.y))*step(0.,u.x)*step(u.x,L);c=mix(c,vec3(.09,.045,.02)*(1.+u.y*200.),tj);
 for(int m=0;m<5;m++){float M=float(m),sd=mod(M,2.)<.5?1.:-1.;float th=.5+.11*M;float y=u.y*sd;if(M>3.5){y=abs(u.y)+.0;th=.3;}
  if(y<0.)continue;float sp=.0068,xb=(u.x-y/tan(th))/sp+M*.37;float id=floor(xb),r=h1(vec2(id,k*13.+M)),r2=h1(vec2(id,k*5.+M+40.));
  float bx=id*sp;if(bx<0.||bx>L)continue;float ln=an*(.62+.5*r)*mix(1.,.45,smoothstep(L*.45,L,bx)),v=y/sin(th)/ln;if(v>1.)continue;
  float w=.0019*(1.-v*v*.8),e=abs(fract(xb)-.5+(r2-.5)*.5)*sp*sin(th);float m1=smoothstep(w+.0009,w-.0006,e);if(m1<=0.)continue;
  float lu=.35+.65*r2+.5*(fract(xb)-.5)*sd;vec3 g=mix(vec3(.006,.05,.03),vec3(.05,.24,.1),lu*(.35+.75*v));
  float ni=smoothstep(.5,.95,v+r*.25)*smoothstep(.35,.7,n2(p*9.+k)+u.y*sign(d.x)*3.);g=mix(g,vec3(.75,.86,1.)*(.5+.5*lu),ni*.85);
  c=mix(c,g*(.7+.6*max(luz().y,0.)),m1);}
}
vec3 luces(vec2 p){return vec3(0);}
vec3 metalO(vec3 n){vec3 r=reflect(vec3(0,0,-1),n);return vec3(1.,.6,.18)*(env(r)*1.1+.12+.3*max(dot(n,luz()),0.))+vec3(1.,.85,.5)*pow(max(dot(n,normalize(luz()+vec3(0,0,1))),0.),60.)*1.5;}
void bola(inout vec3 c,vec2 p,vec2 o,float R,int ti){vec2 q=(p-o)/R;float r=length(q);
 /* hilo y casquillo */
 vec2 t=p-o-vec2(0,R);if(abs(t.x)<.0014&&t.y>0.&&t.y<.6)c=mix(c,vec3(.9,.65,.25),.8);
 float an=abs(length(t-vec2(0,R*.27))-R*.085);if(an<R*.022)c=metalO(normalize(vec3((t-vec2(0,R*.27))*3./R,.8)));
 if(abs(t.x)<R*.15&&t.y>-R*.06&&t.y<R*.17){float x=t.x/(R*.15);vec3 n=normalize(vec3(x+.35*sin(asin(x)*16.),.15,sqrt(1.-x*x)+.1));c=metalO(n)*(.6+.4*smoothstep(-.05*R,.04*R,t.y));}
 if(r>1.){c*=1.-.45*smoothstep(1.35,1.,length((p-o-vec2(-.012,.018)*-1.)/R));return;}
 vec3 n=vec3(q,sqrt(1.-r*r)),n0=n;float ro=T*.12+L.x*.7+float(ti),lon=atan(n.x,n.z)+ro,lat=asin(clamp(n.y,-1.,1.));vec3 ta=normalize(vec3(n.z,0,-n.x));vec3 bi=cross(n,ta);
 vec3 base=ti==0?vec3(.62,.008,.02):ti==1?vec3(.95,.5,.12):vec3(.0,.2,.1);float oro=0.;vec2 gr=vec2(0);
 if(ti==0){float N=5.,k=6.28318/N;float ci=floor(lon/k),x=(fract(lon/k)-.5)*k;vec2 s=vec2(x*cos(lat),lat);float e=.004;
  #define DB(s) min(min(copo((s)/.46)*.46-.0105,min(abs(abs((s).y)-.62)-.014,abs(abs((s).y)-.86)-.014)),length(vec2(mod((s).x+k*.0+.052,.104)-.052,abs((s).y)-.74))-.03)
  float d=DB(s);vec2 s2=vec2((abs(x)-k*.5)*cos(lat),lat);d=min(d,copo((s2-vec2(0,.36))/.13)*.13-.005);d=min(d,copo((s2+vec2(0,.36))/.13)*.13-.005);
  oro=smoothstep(.006,-.004,d);gr=vec2(DB(s+vec2(e,0))-DB(s-vec2(e,0)),DB(s+vec2(0,e))-DB(s-vec2(0,e)))/(2.*e)*smoothstep(-.016,.0,d)*oro;
 }else if(ti==1){gr=vec2(cos(lon*22.)*.55,0)*smoothstep(1.35,.9,abs(lat));oro=1.;}
 else{float d=abs(sin(lon*4.)*.32-lat);d=min(d,abs(-sin(lon*4.)*.32-lat));oro=smoothstep(.03,.018,d);gr=vec2(0);}
 n=normalize(n+(ta*gr.x+bi*gr.y)*.7);vec3 rr=reflect(vec3(p*.3,-1.),n);float f=pow(1.-n0.z,4.);
 vec3 H=normalize(luz()+vec3(0,0,1));vec3 a;
 a=base*(.07+.55*pow(max(dot(n0,luz()),0.),1.5)+.22*smoothstep(.5,1.,r)*smoothstep(.4,-.8,q.y));
 a+=env(rr)*mix(base*.6+.09,vec3(1.),f*.6)*.75;
 if(ti==2){a*=.6;float s=h1(floor(vec2(lon*46.,lat*46.)));a+=vec3(.5,1.,.7)*pow(s,24.)*(1.+2.*sin(T*2.+s*400.))*.9;}
 /* bombillas reflejadas */
 for(int i=0;i<9;i++){vec2 b=(h2(vec2(float(i),71.))-.5)*1.7;float e=length(rr.xy-b);a+=mix(vec3(1.,.55,.16),vec3(1.,.8,.45),h1(vec2(float(i),3.)))*.0016/(e*e+.0009)*.5;}
 a+=pow(max(dot(n0,H),0.),420.)*5.;
 if(oro>0.)a=mix(a,metalO(n)*(.55+.45*n0.z),oro);
 a*=.45+.55*smoothstep(1.,.86,r)+f*.35;c=mix(c,a,smoothstep(1.,1.-1.5/(R*400.),r));}
#undef DB
vec3 carta(vec2 p){vec3 c=mix(vec3(.004,.022,.02),vec3(.03,.07,.05),smoothstep(-.7,.5,p.y));c+=vec3(.12,.03,.008)*exp(-dot(p-vec2(0,.1),p-vec2(0,.1))*5.);
 /* luces desenfocadas */
 for(int i=0;i<26;i++){float f=float(i);vec2 h=h2(vec2(f,17.));vec2 b=(h-.5)*vec2(1.15,1.5)-L*(.02+.03*h.x);float r=.022+.035*h1(vec2(f,2.)),d=length(p-b);float k=.45+.55*sin(T*.8+f*2.3);
  vec3 q=h.y<.55?vec3(1.,.55,.15):h.y<.78?vec3(1.,.13,.07):vec3(.35,.9,.4);c+=q*smoothstep(r,r*.86,d)*(.35+.65*smoothstep(r*.3,r,d))*.17*k;}
 vec2 s=-L*.012;
 rama(c,p+s*.5,vec2(-.62,.5),vec2(.05,.34),.12,1.,.6);rama(c,p+s*.5,vec2(.62,.42),vec2(.02,.3),.12,2.,.6);
 rama(c,p+s*.5,vec2(-.6,-.5),vec2(-.1,-.42),.12,8.,.5);rama(c,p+s*.5,vec2(.6,-.42),vec2(.15,-.46),.12,9.,.5);
 bola(c,p+s*.7,vec2(-.31,.13),.115,1);bola(c,p+s*.7,vec2(.335,.09),.105,2);
 rama(c,p+s,vec2(-.6,.72),vec2(-.12,.42),.13,3.,.8);rama(c,p+s,vec2(.6,.68),vec2(.16,.4),.13,4.,.8);rama(c,p+s,vec2(-.12,.8),vec2(-.03,.36),.125,5.,.8);rama(c,p+s,vec2(.3,.8),vec2(.07,.4),.12,6.,.8);
 bola(c,p+s*1.6,vec2(0.,-.1),.265,0);
 rama(c,p+s*2.,vec2(-.62,.62),vec2(-.27,.36),.12,7.,.9);rama(c,p+s*2.,vec2(.64,.56),vec2(.3,.34),.11,10.,.9);rama(c,p+s*2.,vec2(-.02,.82),vec2(.02,.43),.11,11.,.9);
 rama(c,p+s*2.,vec2(-.64,-.66),vec2(-.2,-.5),.13,12.,.8);rama(c,p+s*2.,vec2(.64,-.62),vec2(.22,-.52),.13,13.,.8);rama(c,p+s*2.,vec2(-.3,-.8),vec2(.02,-.53),.12,14.,.8);rama(c,p+s*2.,vec2(.36,-.82),vec2(.08,-.56),.12,15.,.8);
 /* guirnalda de luces */
 for(int i=0;i<13;i++){float f=float(i);vec2 b=i<8?vec2(-.45+f*.13,.47+.07*sin(f*2.4)):vec2(-.42+(f-8.)*.21,-.52+.05*sin(f*2.1));b-=s*1.8;float k=.55+.45*sin(T*1.5+f*1.9),d=length((p-b)*vec2(1.,.8));
  vec3 q=vec3(1.,.55,.16);c+=q*k*(.00035/(d*d+.0006)+.00006/(d*d+.00003));c=mix(c,vec3(1.,.9,.6)*1.6,smoothstep(.0085,.005,d)*(.4+.6*k));}
 /* nieve en tres planos */
 for(int k=0;k<3;k++){float K=float(k),z=7.+K*6.;vec2 q=p*z+vec2(sin(T*.4+p.y*3.+K)*.3-L.x*(1.-K*.3),T*(.75-.1*K)+K*4.);vec2 i=floor(q),h=h2(i+K*9.),f=fract(q)-.5-(h-.5)*.6;float r=(.05+.07*h.x)*(1.2-K*.2);c+=vec3(.8,.9,1.)*smoothstep(r,r*(k==0?.0:.4),length(f))*step(.62,h.y)*(.35+.15*K);}
 return c;}`,
};
const EX={navidad:[.66,1.42],duna:[.5,1.25],marea:[.42,1.3],cumbre:[.55,1.4],tormenta:[.8,1.45],ciudad:[.5,1.3],aurora:[1.,1.1],eclipse:[.75,1.25],nebulosa:[.8,1.35],oro:[.66,1.25],prisma:[.95,1.25]};/* exposición y contraste */
const VS='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
const ORDEN=['','duna','marea','cumbre','tormenta','ciudad','aurora','eclipse','nebulosa','oro','prisma','navidad'];
let lz=null,gl=null,PR={},q=.85,lento=false;   // q: calidad; baja sola si el móvil no llega
// Compila sin parar la pantalla donde el navegador lo permite.
async function prepara(a){
  if(PR[a])return PR[a];
  const fs=COMUN.replace('/*EX*/',EX[a]?`c=pow(max(c,0.)*${EX[a][0].toFixed(3)},vec3(${EX[a][1].toFixed(3)}));`:'')+DS[a],p=gl.createProgram(),K=gl.getExtension('KHR_parallel_shader_compile');
  for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o)}
  gl.linkProgram(p);while(K&&!gl.isContextLost()&&!gl.getProgramParameter(p,K.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,16));
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('no compila: '+a);
  const P={p};for(const u of 'ROTL')P[u]=gl.getUniformLocation(p,u);return PR[a]=P;
}
root.CartaViva=async(k,n)=>{
  if(lento)return null;
  if(!gl||gl.isContextLost()){lz=document.createElement('canvas');lz.setAttribute('aria-hidden','true');gl=lz.getContext('webgl2',{antialias:false,alpha:false});PR={};if(!gl)return null}
  const P=await prepara(ORDEN[n]);let ini=0,antes=0,media=0;
  const pinta=(ms,x,y)=>{
    if(gl.isContextLost()){lz.remove();return}
    ini||=ms;const dt=ms-antes;antes=ms;if(dt<400){media=media*.92+dt*.08;if(media>30&&q>.55){q*=.88;media=18}else if(media>45)lento=true}
    if(lento){lz.remove();return}   // ni con la calidad mínima va fluida: mejor la imagen fija, que se ve nítida
    const w=Math.round(k.clientWidth*Math.min(2,devicePixelRatio||1)*q),h=Math.round(w*1.4);if(lz.width!==w||lz.height!==h){lz.width=w;lz.height=h}
    gl.viewport(0,0,w,h);gl.useProgram(P.p);gl.uniform2f(P.R,w,h);gl.uniform2f(P.O,0,0);gl.uniform1f(P.T,3+(ms-ini)/1000);gl.uniform2f(P.L,(x-.5)*2,(.5-y)*2);gl.drawArrays(gl.TRIANGLES,0,3);
  };
  if(k.isConnected){pinta(0,.5,.5);k.prepend(lz)}
  return pinta;
};
})(window);
