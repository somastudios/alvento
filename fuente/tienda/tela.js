// Las prendas en 3D, dibujadas al momento por la tarjeta gráfica. La malla es la misma que se cosió y se
// simuló en Blender, y la luz del estudio viene horneada para cada ángulo de giro: por eso giran sin
// cuadros, cambian de color sin esperar nada y se mueven con el viento de la simulación.
import { arma as aqui } from './malla.js';
import ESTUDIO from './estudio.json';
const RAIZ = document.documentElement.dataset.raiz, anota = (d, e) => (window.alvFallas ||= []).push(`${d}: ${e?.message || e}`);

/* ── Archivos ── */
const foto = async ruta => { const r = await fetch(ruta); if (!r.ok) throw new Error(`foto ${r.status}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };

/* ── Sombreadores ── */
const V = '#version 300 es\nprecision highp float;precision highp int;';
const RUIDO = `uint rev(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
vec2 dir(ivec2 c,ivec2 p,uint s){c=((c%p)+p)%p;uint h=rev(uint(c.x)+rev(uint(c.y)+s*7919u));float a=float(h&65535u)/65535.*6.2831853;return vec2(cos(a),sin(a));}
float ru(vec2 x,ivec2 p,uint s){ivec2 i=ivec2(floor(x));vec2 f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);float a=dot(dir(i,p,s),f),b=dot(dir(i+ivec2(1,0),p,s),f-vec2(1,0)),c=dot(dir(i+ivec2(0,1),p,s),f-vec2(0,1)),d=dot(dir(i+ivec2(1,1),p,s),f-vec2(1,1));return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*1.4;}`;
const PLANO = `${V}in vec2 p;out vec2 u;uniform vec4 z;void main(){u=p*.5+.5;gl_Position=vec4(p*z.xy+z.zw,0.,1.);}`;
// La luz de este ángulo: serie de Fourier en el giro, una ficha por término.
const F_LUZ = `${V}in vec2 u;out vec4 o;uniform sampler2D t;uniform vec4 c,s;uniform vec2 ta;uniform float dentro;
float f(float i){vec2 g=(dentro>.5?vec2(2.+mod(i,4.)*.5,2.+floor(i*.25)*.5)+u*.5:vec2(mod(i,4.),floor(i*.25))+u);vec2 m=.5/ta,e=dentro>.5?vec2(.5):vec2(1.),b=g-u*e;g=clamp(g,b+m,b+e-m);return texture(t,g/vec2(4.,3.)).r;}
void main(){float a=f(0.);a=a*a;float r=1.;for(int i=0;i<4;i++){if(dentro>.5&&i>1)break;r+=(f(float(2*i+1))-.5)*c[i]+(f(float(2*i+2))-.5)*s[i];}float d=dentro>.5?f(5.):f(9.);o=vec4(sqrt(max(a*r,0.)),d,0.,1.);}`;
// Costuras y puntadas: cada una es un listón sobre el patrón que escribe la pendiente de su relieve.
const V_COS = `${V}in vec2 p;in vec3 d;out vec3 q;uniform vec2 wh;void main(){q=d;gl_Position=vec4(p/wh*2.-1.,0.,1.);}`;
const F_COS = `${V}in vec3 q;layout(location=0)out vec4 g;layout(location=1)out vec4 m;uniform float px;
void main(){float d=q.x,a=abs(d),h=0.,ao=0.,c=0.,v=0.;vec2 n=vec2(dFdx(d),dFdy(d))*px;vec2 G=vec2(0.);
if(q.z<.5){float w=max(.09,.8/px);h=.13*2.*d/(w*w)*exp(-d*d/(w*w));h+=sign(d)*.045*(smoothstep(0.,.03,a)*(1.-smoothstep(.12,.16,a))/.13-smoothstep(.9,.95,a)*(1.-smoothstep(1.05,1.1,a))/.15);ao=.55*exp(-a*a/(w*w*2.6));G=n*h;}
else if(q.z<1.5){float s=(fract(q.y/.36)-.5)*.36,e=max(abs(s)-.093,0.),r=max(.044,.62/px),l=length(vec2(e,d)),k=1.-smoothstep(r*.55,r*1.15,l);vec2 t=vec2(-n.y,n.x);G=(n*d+t*sign(s)*e)/(r*r)*-.055*step(l,r*1.15);c=k;ao=.34*exp(-d*d/(.02+r*r*2.))*(1.-k)+.16*exp(-d*d/.05);}
else if(q.z<2.5){float w=.23,x=clamp(a/w,0.,1.);G=-n*sign(d)*.085/w*x/sqrt(max(1.-x*x,.12))*step(a,w);v=(1.-smoothstep(w-.6/px,w+.3/px,a));ao=.5*exp(-pow(max(a-w,0.)/.10,2.))*(1.-v);}
else if(q.z<4.5){float r=length(vec2(d,q.y-.46));ao=.97*(1.-smoothstep(.36,.46,r));}
else{ao=.52*exp(-d*d/.34);}
g=vec4(max(G,0.),max(-G,0.))*.34;m=vec4(ao,c,v,1.);}`;
const F_JUNTA = `${V}in vec2 u;out vec4 o;uniform sampler2D a,b;void main(){vec4 g=texture(a,u),m=texture(b,u);o=vec4((g.xy-g.zw)*.5+.5,1.-min(m.r,.97),max(m.g*.5*(1.-m.b),m.b));}`;
// Fibra de la felpa: un pedazo de 12 cm que se repite. r: jaspe, gb: pendiente, a: arruga fina para el vinil.
const F_FIBRA = `${V}${RUIDO}in vec2 u;out vec4 o;float fi(vec2 x){float a=ru(x*vec2(18.,44.),ivec2(18,44),1u)*.55+ru(x*vec2(38.,92.),ivec2(38,92),2u)+ru(x*vec2(80.,190.),ivec2(80,190),3u)*.8;float b=ru(x*vec2(56.,128.),ivec2(56,128),4u);return a/2.35*.60+b*.40;}
void main(){float e=1./512.,f=fi(u);vec2 g=vec2(fi(u+vec2(e,0.))-fi(u-vec2(e,0.)),fi(u+vec2(0.,e))-fi(u-vec2(0.,e)));float v=ru(u*vec2(10.,5.),ivec2(10,5),7u)+ru(u*vec2(26.,14.),ivec2(26,14),8u)*.5+ru(u*vec2(60.,34.),ivec2(60,34),9u)*.25;o=vec4(clamp(f*1.5+.5,0.,1.),clamp(g*1.6+.5,0.,1.),clamp(v*.55+.5,0.,1.));}`;
const VS = `${V}layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 u;layout(location=3)in vec4 m0;layout(location=4)in vec3 m1;layout(location=5)in vec3 m2;layout(location=6)in vec3 m3;layout(location=7)in vec3 m4;layout(location=8)in vec3 m5;layout(location=9)in vec3 d0;layout(location=10)in vec3 d1;layout(location=11)in vec3 d2;layout(location=12)in vec3 d3;layout(location=13)in vec3 d4;layout(location=14)in vec3 d5;layout(location=15)in vec3 n0;
uniform float am[6],dm[6];uniform mat4 VP;uniform mat3 R;uniform float cara,infla;uniform vec3 arma;uniform vec4 mete;uniform vec3 ojo;uniform float bolsa;uniform vec4 pR[12],pQ[12],pC[12],pM[12],pL[12];out vec3 vP;centroid out vec3 vN,v0,vL;centroid out vec2 vC;out vec2 vU;flat out float vT,vE;
vec3 rota(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 q,k;vE=1.;
if(arma.x>.5){ // se arma: patrón tendido (a), a medio enrollar (b) y cosida (c), en el marco de su pieza
 int i=int(u.w/8.+.01);float e=pC[i].w,s=pL[i].z,a=u.x*.085+float(i)*1.7+arma.y,b=u.y*.07-float(i)+arma.y*.8,co=clamp(dot(normalize(n),normalize(n0)),-1.,1.);vec3 w=vec3(2.*(e-.5)*(e-1.),4.*e*(1.-e),2.*e*(e-.5));vE=e;
 vec3 f=rota(pQ[i],n-n0*co),z=normalize(normalize(vec3(.1275*cos(a)*s,-1.,.084*cos(b)))*w.x+d0*w.y+rota(pQ[i],n0)*w.z);k=z;if(co<.96){float o=m0.w*3.14159265;f=normalize(vec3(cos(o),0.,sin(o))*(1.-e)+normalize(f+vec3(1e-5))*e+vec3(1e-5));k=z*co+normalize(f-z*dot(f,z))*sqrt(1.-co*co);}
 q=rota(pR[i],vec3(s*u.x-pL[i].x,1.5*sin(a)+1.2*sin(b),u.y-pL[i].y)*w.x+m0.xyz*arma.z*w.y+rota(pQ[i],p-pM[i].xyz)*w.z)+pC[i].xyz;k=rota(pR[i],k);
}else{q=p+m0.xyz*am[0]+m1*am[1]+m2*am[2]+m3*am[3]+m4*am[4]+m5*am[5];k=normalize(n+(d0*dm[0]+d1*dm[1]+d2*dm[2]+d3*dm[3]+d4*dm[4]+d5*dm[5])*2.);}
q+=k*(u.z*cara+infla);float tu=smoothstep(mete.x,mete.y,q.z)*mete.z;q.xy=vec2(0.,.6)+(q.xy-vec2(0.,.6))*(1.-tu);vL=p;vP=R*q;vN=R*k*cara;v0=R*n0*cara;vU=u.xy;vC=u.xy;vT=mod(u.w,8.);gl_Position=VP*vec4(vP,1.);if(abs(u.w-bolsa)<4.){vec3 h=normalize(ojo-vP);vec4 a=VP*vec4(vP+h*(dot(v0,h)*cara>0.?1.6:-1.6),1.);gl_Position.z=a.z/a.w*gl_Position.w;}if(mete.z>0.){vec4 a=VP*vec4(vP+normalize(vP-ojo)*8.*smoothstep(mete.x+2.,mete.x+5.,q.z),1.);gl_Position.z=a.z/a.w*gl_Position.w;}}`;
const FS = `${V}in vec3 vP;centroid in vec3 vN,v0,vL;centroid in vec2 vC;in vec2 vU;flat in float vT,vE;out vec4 o;
uniform sampler2D tE,tD,tF,tM,tL;uniform vec2 wh;uniform vec3 ojo;uniform float dentro,Em,filo,relieve,px;uniform vec3 S[9];
uniform vec3 base[2],claro[2],brillo[2],hilo[2],tinta[2],vivo[2],cordon[2],metal[2];uniform vec4 par[2];uniform vec4 par2[2];uniform vec4 ma[2];uniform vec4 mu[2];uniform vec2 mr;uniform float mez;uniform vec4 noche,obra,mete;uniform vec3 clave;
float irr(vec3 n){return max(.02,S[0].x+S[0].y*n.y+S[0].z*n.z+S[1].x*n.x+S[1].y*n.x*n.y+S[1].z*n.y*n.z+S[2].x*(3.*n.z*n.z-1.)+S[2].y*n.x*n.z+S[2].z*(n.x*n.x-n.y*n.y));}
// el estudio de noche: una luz principal que se puede mover, un contraluz frío y casi nada de relleno
vec3 oscura(vec3 n){float a=max(dot(n,clave),0.),b=max(dot(n,vec3(.80,.52,.30)),0.),c=max(dot(n,vec3(-.84,.50,.22)),0.);return vec3(1.,.965,.92)*(a*sqrt(a)*1.45+.020+.018*n.z)+vec3(.80,.90,1.)*(b*b*b*2.1+c*c*c*1.1);}
vec3 curva(vec3 v){vec3 t=clamp((log2(max(v,1e-5))+12.)/15.,0.,1.);return vec3(texture(tL,vec2(t.r,.5)).r,texture(tL,vec2(t.g,.5)).r,texture(tL,vec2(t.b,.5)).r);}
void main(){
 vec3 N0=normalize(vN),Nr=normalize(v0);vec2 uv=vC/wh;vec2 G=vec2(0.);float ao=1.,co=0.;
 // de qué color va este punto: la ráfaga cruza la prenda en diagonal
 float onda=vL.x*.35+vL.z+sin(vL.x*.16+vL.z*.07)*3.+sin(vL.z*.3+vL.y*.2)*1.2,lado=smoothstep(filo-2.2,filo+2.2,onda);int A=mez<.5?0:(lado>.5?0:1);
 if(vT>2.5){vec4 e=texture(tE,vec2(uv.x,uv.y*2./3.));float E=e.r*e.r*Em*par[A].x*clamp(irr(N0)/irr(Nr),.35,2.2);vec3 ve=normalize(ojo-vP);float nv=clamp(dot(N0,ve),0.,1.);
  if(vT<3.5){float s=sin(vL.z*21.+atan(vN.x,-vN.y)*2.)*sin(vL.z*21.-atan(vN.x,-vN.y)*2.);o=vec4(curva(cordon[A]*E*(.86+.22*s)*(.72+.28*nv)),1.);}
  else{vec3 re=reflect(-ve,N0);float b=pow(clamp(dot(re,normalize(vec3(-.62,-.48,.62))),0.,1.),18.)*3.+irr(re)*.75;o=vec4(curva(metal[A]*b*par[A].x),1.);}return;}
 vec4 f=texture(tF,vU/12.);float an=fwidth(vU.x)+fwidth(vU.y);
 float cose=0.;if(dentro<.5){vec4 d=textureGrad(tD,uv,dFdx(vU)/wh,dFdy(vU)/wh);float h=smoothstep(obra.x+1.2,obra.x-1.2,vL.z),z=vL.z-obra.x;cose=(d.w*(3.4*exp(-z*z*.7)+1.5*exp(-z*z*.016)*h)+.03*exp(-z*z*.02))*obra.z;G+=(d.xy-.5)/.17*relieve*h;ao*=mix(1.,d.z,h);co=d.w*h;}
 if(vT>.5&&vT<1.5){float per=.38,x=vU.x/per*6.2831853,q=1.-smoothstep(.10,.34,fwidth(vU.x)/per),w=cos(x);G.x+=-.034*6.2831853/per*sin(x)*mix(.6,1.,abs(w))*q;ao*=mix(.93,.80+.20*smoothstep(-.9,.5,w),q);}
 if(vT>1.5&&vT<2.5){float b=floor(vU.y/1.32),x=vU.x*4.4+sin(vU.x*1.27+b*2.3)*1.5+b*1.1,q=1.-smoothstep(.25,.9,fwidth(vU.x));G.x+=cos(x)*.27*(.6+.4*sin(vU.x*.83+b*1.7))*q;ao*=1.-.13*(.5-.5*sin(x))*q;}
 if(mete.z>0.)ao*=1.-.62*smoothstep(mete.x-9.,mete.y,vL.z);
 float fi=1.-smoothstep(.05,.30,an);G+=(f.gb-.5)*par2[A].x*(.25+.75*fi);
 // estampados
 float es=0.,ru=0.;vec2 dq=vec2(0.);float pr=0.;
 if(dentro<.5)for(int i=0;i<2;i++){vec4 r=ma[i];if(r.z<=r.x)continue;vec2 k=(vC-r.xy)/(r.zw-r.xy);if(k.x<0.||k.y<0.||k.x>1.||k.y>1.)continue;float D=(texture(tM,mix(mu[i].xy,mu[i].zw,k)).r-.502)*mr[i]*2.,lle=i==0?clamp(obra.y*1.9-(1.-k.x)*.9,0.,1.):1.,aa=max(fwidth(D)*.7,.004),c=smoothstep(-aa,aa,D)*smoothstep(0.,.22,lle);if(c<=0.)continue; // se imprime de izquierda a derecha y luego se infla
  es=c;pr=float(i)+1.;float R=i==0?par2[A].y:.33,al=i==0?par2[A].z*smoothstep(.1,1.,lle):.085,t=clamp(D/R,0.,1.),pe=i==0?al/R*(1.-t)/sqrt(max(1.-(1.-t)*(1.-t),.05)):al/R*.75/sqrt(max(t,.08))*step(t,.995);dq=vec2(dFdx(D),dFdy(D))*pe*c*(1.-.85*smoothstep(.22,.85,fwidth(D)/R));} // de lejos el relieve se suaviza en vez de volverse puntitos
 vec3 sx=dFdx(vP),sy=dFdy(vP);
 if(es>0.){float vi=par2[A].w*(pr<1.5?1.:0.)*step(20.,ma[0].z-ma[0].x)*(1.-.8*smoothstep(.12,.45,an));vec4 a1=texture(tF,vU/vec2(9.,13.));vec2 z=vec2(dFdx(a1.a),dFdy(a1.a))*vi;G*=1.-es;ao=mix(ao,1.,es);co*=1.-es;dq+=z*es;}
 vec2 dh=(vec2(dot(G,dFdx(vU)),dot(G,dFdy(vU)))+dq)*smoothstep(.03,.30,abs(dot(N0,normalize(ojo-vP))));vec3 r1=cross(sy,N0),r2=cross(N0,sx);float de=dot(sx,r1);vec3 N=normalize(abs(de)*N0-sign(de)*(dh.x*r1+dh.y*r2));
 vec4 e=texture(tE,vec2(uv.x,dentro>.5?2./3.+uv.y/3.:uv.y*2./3.));float E=e.r*e.r*Em,E0=.05*Em;E=E+E0*exp(-E/E0);float ra=clamp(irr(N)/irr(Nr),.3,2.6);E*=ra;
 vec3 ve=normalize(ojo-vP);float nv=clamp(dot(N,ve),0.,1.),nv0=clamp(dot(N0,ve),0.,1.);
 vec4 pa=par[A];float Et=E*mix(1.,e.g,pa.w)*ao*pa.x;vec3 Ev=vec3(Et);if(noche.x>.5)Ev=oscura(N)*mix(1.,clamp(E/(ra*irr(Nr)),0.,1.5),vE)*(dentro>.5?mix(.8,1.,vE):1.)*ao*noche.w;
 float ja=clamp((f.r-.5)*1.9+.5,0.,1.);vec3 al=mix(base[A],claro[A],ja*pa.y*(dentro>.5?.8:1.));float vi=smoothstep(.55,.95,co),hi=smoothstep(.02,.46,co)*(1.-smoothstep(.5,.72,co));al=mix(al,hilo[A],hi*.85);al=mix(al,vivo[A],vi);
 vec3 re=reflect(-ve,N);float su=irr(normalize(mix(N,re,.5)));
 vec3 c=al*Ev+brillo[A]*pa.z*Ev*(pow(1.-nv,3.)*.9+.10)*(1.-es)+vec3(1.,.95,.86)*cose;
 if(es>0.){float F0=.05+.5*pow(1.-nv,5.);float b=pow(clamp(dot(re,normalize(vec3(-.62,-.48,.62))),0.,1.),pr<1.5?14.:20.)*2.6+pow(clamp(dot(re,normalize(vec3(.55,.62,.55))),0.,1.),10.)*1.2+.16*su;vec3 c2=tinta[A]*Ev+vec3(1.,.99,.97)*F0*b*Ev*(A==0?noche.y:noche.z);c=mix(c,c2,es);}
 if(dentro>.5)c*=.86;
 o=vec4(curva(c),1.);}`;
const V_SOM = `${V}in vec2 p;out vec2 u;uniform mat4 VP;uniform vec4 pi;uniform vec2 gi;void main(){u=p*.5+.5;vec2 q=p*pi.xy;q=vec2(q.x*gi.x-q.y*gi.y,q.x*gi.y+q.y*gi.x);gl_Position=VP*vec4(q,pi.z+q.y*pi.w,1.);}`;
const F_SOM = `${V}in vec2 u;out vec4 o;uniform sampler2D t;uniform float f;void main(){float a=texture(t,u).r*f;o=vec4(vec3(.27,.20,.15)*a,a);}`;
const V_TOP = `${V}layout(location=0)in vec3 p;uniform vec2 me;void main(){gl_Position=vec4(p.xy/me,0.,1.);}`;
const F_UNO = `${V}out vec4 o;void main(){o=vec4(1.);}`;
const F_BOR = `${V}in vec2 u;out vec4 o;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-14;i<=14;i++){float k=exp(-float(i*i)/72.);s+=texture(t,u+d*float(i)).r*k;w+=k;}o=vec4(s/w,0.,0.,1.);}`;

/* ── Un solo contexto para todas las prendas ── */
let taller = null, abriendo = null; const hechas = new Map();
const abreTaller = () => abriendo ||= arranca().catch(e => { abriendo = null; throw e; });
async function arranca() {
  const lienzo = document.createElement('canvas'), gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('sin WebGL2');
  const lista = [], prog = (vs, fs, us) => { const p = gl.createProgram(), q = { p, u: {} }; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); lista.push([q, us.split(' ')]); return q; };
  const P = { luz: prog(PLANO, F_LUZ, 't c s ta dentro z'), cos: prog(V_COS, F_COS, 'wh px'), junta: prog(PLANO, F_JUNTA, 'a b z'), fibra: prog(PLANO, F_FIBRA, 'z'), top: prog(V_TOP, F_UNO, 'me'), bor: prog(PLANO, F_BOR, 't d z'), som: prog(V_SOM, F_SOM, 'VP pi gi t f'), tela: prog(VS, FS, 'am dm VP R cara infla arma mete bolsa pR pQ pC pM pL tE tD tF tM tL wh ojo dentro Em filo relieve px S base claro brillo hilo tinta vivo cordon metal par par2 ma mu mr mez noche obra clave') };
  // Se compilan en paralelo; preguntar antes de tiempo congelaría la página.
  const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) for (let i = 0; i < 400 && !gl.isContextLost() && lista.some(([q]) => !gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 16));
  for (const [q, us] of lista) { if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(`sombreador ${(gl.getAttachedShaders(q.p) || []).map(x => gl.getShaderInfoLog(x)).join(' ') || gl.getProgramInfoLog(q.p)}`); for (const n of us) q.u[n] = gl.getUniformLocation(q.p, n); }
  const cuadro = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(cuadro); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); for (const q of [P.luz, P.junta, P.fibra, P.bor, P.som]) { const a = gl.getAttribLocation(q.p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); }
  const tex = (w, h, f = gl.RGBA8, mips = false, rep = false, dato = null) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (dato) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, dato); } else gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const ani = gl.getExtension('EXT_texture_filter_anisotropic'), nitida = t => { gl.bindTexture(gl.TEXTURE_2D, t); if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ani.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const meta = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const usa = (u, i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); }, lleno = q => { gl.useProgram(q.p); gl.bindVertexArray(cuadro); gl.uniform4f(q.u.z, 1, 1, 0, 0); };
  gl.disable(gl.DITHER); const fibra = tex(512, 512, gl.RGBA8, true, true), ff = meta(fibra); gl.viewport(0, 0, 512, 512); lleno(P.fibra); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(ff); nitida(fibra);
  const lut = new Uint8Array(ESTUDIO.curva.length / 2).map((_, i) => parseInt(ESTUDIO.curva.substr(i * 2, 2), 16)) /* curva de color de Blender (AgX), de 2^-12 a 2^3 */, tl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tl); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, lut.length, 1, 0, gl.RED, gl.UNSIGNED_BYTE, lut); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  taller = { lienzo, gl, P, cuadro, tex, nitida, meta, usa, lleno, fibra, lut: tl, w: 0, h: 0, vivo: true };
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); taller = abriendo = null; hechas.clear(); anota('3D', 'se perdió el contexto'); dispatchEvent(new Event('alv:taller')); }); return taller;
}

/** Sube una prenda a la tarjeta gráfica: malla, costuras, luz y sombra. */
function corta(t, c, g, luz, marca, fino) {
  const { gl, P, tex, nitida, meta, usa, lleno } = t, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const bufs = [];
  const sube = (d, l, n, tipo, norma, paso = 0, ini = 0) => { let b = d; if (!(d instanceof WebGLBuffer)) { b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); } else gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, tipo, norma, paso, ini); return b; };
  const base = [[g.P, 0, 3, gl.FLOAT, false], [g.Q, 1, 3, gl.BYTE, true, 4], [g.U, 2, 4, gl.FLOAT, false], [g.Q0, 15, 3, gl.BYTE, true, 4]].map(([d, ...r]) => [sube(d, ...r), ...r]); let bm, bn; for (let m = 0; m < g.M; m++) { bm = sube(bm || g.D, 3 + m, 3, gl.SHORT, true, g.M * 8, m * 8); bn = sube(bn || g.DN, 9 + m, 3, gl.BYTE, true, g.M * 4, m * 4); }
  const bi = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.I, gl.STATIC_DRAW);
  let vaoA = null; if (g.H) { vaoA = gl.createVertexArray(); gl.bindVertexArray(vaoA); for (const r of base) sube(...r); sube(g.H, 3, 4, gl.SHORT, true, 8); sube(g.HN, 9, 3, gl.BYTE, true, 4); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); }
  for (const x of [gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.CULL_FACE, gl.BLEND]) gl.disable(x); // el dibujo anterior los deja prendidos
  // costuras
  const lado = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), fino), px = Math.min(lado / Math.max(c.W, c.H), 20), tw = Math.round(c.W * px), th = Math.round(c.H * px), v = g.cos;
  const vc = gl.createVertexArray(), bc = gl.createBuffer(); gl.bindVertexArray(vc); gl.bindBuffer(gl.ARRAY_BUFFER, bc); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); { const a = gl.getAttribLocation(P.cos.p, 'p'), b = gl.getAttribLocation(P.cos.p, 'd'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 3, gl.FLOAT, false, 20, 8); }
  const t1 = tex(tw, th), t2 = tex(tw, th), f1 = meta(t1, t2); gl.viewport(0, 0, tw, th); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.cos.p); gl.uniform2f(P.cos.u.wh, c.W, c.H); gl.uniform1f(P.cos.u.px, px); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); gl.disable(gl.BLEND);
  const det = tex(tw, th, gl.RGBA8, true), f2 = meta(det); lleno(P.junta); usa(P.junta.u.a, 0, t1); usa(P.junta.u.b, 1, t2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const f of [f1, f2]) gl.deleteFramebuffer(f); for (const x of [t1, t2]) gl.deleteTexture(x); gl.deleteBuffer(bc); gl.deleteVertexArray(vc); nitida(det);
  // luz: las fichas del archivo y la hoja donde se suma la de cada ángulo
  const tl = tex(0, 0, 0, false, false, luz), tm = tex(0, 0, 0, false, false, marca), [LW, LH] = c.lz, hoja = tex(LW, LH * 3 / 2 | 0), fl = meta(hoja);
  // sombra: la silueta vista desde arriba, difuminada
  const me = [80, 50], s1 = tex(128, 80), s2 = tex(128, 80), a1 = meta(s1), a2 = meta(s2); gl.bindFramebuffer(gl.FRAMEBUFFER, a1); gl.viewport(0, 0, 128, 80); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P.top.p); gl.uniform2f(P.top.u.me, ...me); gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, g.nI, gl.UNSIGNED_SHORT, 0); lleno(P.bor); for (const [de, a, dx, dy] of [[s1, a2, 1.7 / 128, 0], [s2, a1, 0, 1.7 / 80]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, a); usa(P.bor.u.t, 0, de); gl.uniform2f(P.bor.u.d, dx, dy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(a1); gl.deleteFramebuffer(a2); gl.deleteTexture(s2); gl.bindVertexArray(null); luz.close?.(); marca.close?.();
  const ib = c.pz.findIndex(q => q[0] === 'bolsa'); // la bolsa canguro siempre va encima del cuerpo, aunque el viento los junte
  return { bolsa: ib < 0 ? -99 : ib * 8, c, g, vao, vaoA, det, luz: tl, marca: tm, hoja, fl, sombra: s1, me, px, angulo: NaN };
}
/** Las mallas se preparan en un hilo aparte; si el navegador no deja, aquí mismo. */
let hilo = null; const pedidos = new Map();
function prepara(ruta) {
  const u = new URL(ruta, document.baseURI).href; try { if (hilo === null) { hilo = new Worker(new URL(`${RAIZ}${__MALLA__}`, document.baseURI), { type: 'module' }); hilo.onmessage = ({ data }) => { const p = pedidos.get(data.id); pedidos.delete(data.id); if (data.falla) p?.no(new Error(data.falla)); else p?.si(data); }; hilo.onerror = () => { hilo = false; for (const p of pedidos.values()) p.otra(); pedidos.clear(); }; } } catch { hilo = false; }
  if (!hilo) return aqui(u); return new Promise((si, no) => { const id = pedidos.size + Math.random(); pedidos.set(id, { si, no, otra: () => aqui(u).then(si, no) }); hilo.postMessage({ id, ruta: u }); });
}
/** Baja una prenda una sola vez, aunque la pidan varias tarjetas. */
export function prenda(tipo, fino = 2048) {
  if (hechas.has(tipo)) return hechas.get(tipo);
  const r = `${RAIZ}peli/${tipo}`, q = typeof __PRENDAS__ === 'object' ? `?v=${__PRENDAS__[tipo]}` : '', v = (async () => { const [t, { c, g }, luz, marca] = await Promise.all([abreTaller(), prepara(`${r}.malla${q}`), foto(`${r}-luz.webp${q}`), foto(`${r}-marca.webp${q}`)]); return corta(t, c, g, luz, marca, fino); })();
  hechas.set(tipo, v); v.catch(e => { hechas.delete(tipo); anota('3D', e); }); return v;
}

/* ── Dibujo ── */
// Cada color de tela: fondo y fibra en luz lineal, brillo del vello, hilo y estampado.
const TINTAS = {
  negro: { base: [.0178, .0182, .0222], claro: [.0315, .0322, .0392], brillo: [.50, .54, .66], hilo: [.030, .031, .038], tinta: [.085, .093, .110], vivo: [.150, .151, .158], cordon: [.135, .138, .146], metal: [.34, .34, .36], par: [.95, .55, .020, 1], par2: [.30, .14, .12, 1.1] },
  gris: { base: [.415, .410, .407], claro: [.665, .657, .652], brillo: [.95, .95, .95], hilo: [.36, .357, .355], tinta: [.235, .237, .256], vivo: [.74, .735, .73], cordon: [.40, .40, .40], metal: [.60, .60, .61], par: [1.36, 1, .02, 0], par2: [.36, .40, .30, 0] }
};
export const ponTintas = f => f(TINTAS);
const mira = (ojo, a, alto, asp) => { // cámara: cubre `alto` cm a la distancia de `a`
  const f = [a[0] - ojo[0], a[1] - ojo[1], a[2] - ojo[2]], D = Math.hypot(...f), z = f.map(v => -v / D), x = [-z[1], z[0], 0], lx = Math.hypot(...x), X = x.map(v => v / lx), Y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]], n = D - 160, l = D + 160, t = alto / 2 / D, p = [1 / (t * asp), 1 / t, -(l + n) / (l - n), -2 * l * n / (l - n)];
  const v = (r) => -(r[0] * ojo[0] + r[1] * ojo[1] + r[2] * ojo[2]), tx = v(X), ty = v(Y), tz = v(z); return new Float32Array([X[0] * p[0], Y[0] * p[1], z[0] * p[2], -z[0], X[1] * p[0], Y[1] * p[1], z[1] * p[2], -z[1], X[2] * p[0], Y[2] * p[1], z[2] * p[2], -z[2], tx * p[0], ty * p[1], tz * p[2] + p[3], -tz]);
};
/* ── El armado: cada pieza vuela de su lugar en el patrón a su lugar en la prenda ── */
// x y z en la mesa, cuándo sale, cuánto tarda y por qué lado entra a la prenda (cm). Tendidas ocupan lo mismo que el patrón de verdad.
const TENDIDO = { espalda: [34.5, 18, 0, .50, [0, 30, 0]], frente: [-34.5, 18, .05, .50, [0, -34, 0]], bolsa: [-34.5, 18, .05, .50, [0, -34, 0]], mangaD: [-31, -47, .20, .48, [-30, 0, 2]], mangaI: [31, -47, .24, .48, [30, 0, 2]], capuchaI: [24, 80, .34, .46, [14, 8, 26]], capuchaD: [-24, 80, .37, .46, [-14, 8, 26]], punoD: [-60, 66, .46, .42, [-15, -5, -12]], punoI: [60, 66, .49, .42, [15, -5, -12]], pretinaF: [-30, -87, .53, .42, [0, -16, -20]], pretinaE: [30, -87, .55, .42, [0, 16, -20]] };
const porQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], ejeQ = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const giraQ = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
const entreQ = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let u = 1 - k, v = k; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); u = Math.sin(u * o) / n; v = Math.sin(v * o) / n; } const r = a.map((q, i) => q * u + b[i] * v * s), l = Math.hypot(...r); return r.map(q => q / l); };
const azar = (k, j) => { const s = Math.sin(k * 12.9898 + j * 78.233) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const tramo = (T, a, d) => { const u = Math.min(1, Math.max(0, (T - a) / d)); return u * u * u * (u * (6 * u - 15) + 10); };
/** Dónde va cada pieza: T de 0 (patrón tendido) a 1 (en su lugar), t es el reloj para que floten. Primero toma su forma y al final entra derecha a su costura. */
function vuelo(c, { T, t = 0, mesa = 1, zc = 112 }, giro) {
  const r = { R: [], Q: [], C: [], M: [], L: [] }, G = ejeQ(0, 0, 1, -giro), G1 = Math.PI / 180, iF = c.pz.findIndex(p => p[0] === 'frente');
  c.ar.forEach(([a, b, s, mx, my, mz, ...q1], k) => {
    const nom = c.pz[k][0], [X, Z, de, dura, por] = TENDIDO[nom], j = nom === 'bolsa' ? iF : k, m = [mx, my, mz], f = tramo(T, de, dura * .84), e = tramo(T, de, dura), c0 = giraQ(G, [X * mesa, azar(j, 1) * 7.5 - 1.5, Z * mesa + Math.sin(t * .8 + j * 1.3) * 1.1]), v = 1 - e;
    const til = porQ(ejeQ(0, 0, 1, azar(j, 4) * 5 * G1), porQ(ejeQ(0, 1, 0, (azar(j, 3) * 9 + 6 * Math.cos(t * .7 + j * 2)) * G1), ejeQ(1, 0, 0, (azar(j, 2) * 7 + 5 * Math.sin(t * .9 + j)) * G1))), R = entreQ(porQ(G, til), q1, f), C = c0.map((x, i) => (x + (i === 2 ? zc : 0)) * v * v + (m[i] + por[i]) * 2 * v * e + m[i] * e * e);
    if (nom === 'bolsa') giraQ(R, [0, -15 * (1 - tramo(T, .40, .26)), 0]).forEach((x, i) => { C[i] += x; }); // la bolsa viaja sobre el frente y se le pega al final
    r.R.push(...R); r.Q.push(-q1[0], -q1[1], -q1[2], q1[3]); r.C.push(...C, f); r.M.push(...m, 0); r.L.push(a, b, s, 0);
  }); return r;
}
/** Dibuja un cuadro en el lienzo del taller. e: { w, h, camara:{alto,z,el,x,y,D}, piezas:[{ p, tinta, otra, filo, giro, am, mete }], suelo, sombra, noche, clave, obra:{ T, t, mesa, zc, cose, relieve, brilla } } */
export function dibuja(e) {
  const t = taller; if (!t || t.gl.isContextLost()) return null; const { gl, P, usa } = t;
  if (t.lienzo.width < e.w || t.lienzo.height < e.h) { t.lienzo.width = Math.max(t.lienzo.width, e.w); t.lienzo.height = Math.max(t.lienzo.height, e.h); }
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
  for (const { p, giro } of e.piezas) if (p.angulo !== giro) { // la luz de este ángulo, afuera y adentro
    p.angulo = giro; const [LW, LH] = p.c.lz, H = LH * 3 / 2 | 0, q = P.luz; gl.bindFramebuffer(gl.FRAMEBUFFER, p.fl); gl.viewport(0, 0, LW, H); t.lleno(q); usa(q.u.t, 0, p.luz); gl.uniform2f(q.u.ta, LW, LH); const onda = e => { for (const [n, f, k] of [['c', Math.cos, 0], ['s', Math.sin, 1]]) gl.uniform4f(q.u[n], ...[0, 1, 2, 3].map(i => 2 * (e[2 * i + k] || 0) * f((i + 1) * giro))); };
    onda(p.c.le); gl.uniform1f(q.u.dentro, 0); gl.uniform4f(q.u.z, 1, 2 / 3, 0, -1 / 3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); onda(p.c.ld); gl.uniform1f(q.u.dentro, 1); gl.uniform4f(q.u.z, 1, 1 / 3, 0, 2 / 3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.w, e.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, e.w, e.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const { alto, z, el = 0, x = 0, y = 0, D = 560 } = e.camara, r = el * Math.PI / 180, ojo = [x, y - D * Math.cos(r), z + D * Math.sin(r)], VP = mira(ojo, [x, y, z], alto, e.w / e.h);
  if (e.suelo != null) { const q = P.som; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(q.p); gl.bindVertexArray(t.cuadro); gl.uniformMatrix4fv(q.u.VP, false, VP); for (const { p, giro } of e.piezas.slice(-1)) { gl.uniform4f(q.u.pi, p.me[0], p.me[1] * 1.2, e.suelo, Math.max(0, .15 - (ojo[2] - e.suelo) / D)); gl.uniform2f(q.u.gi, Math.cos(giro), Math.sin(giro)); gl.uniform1f(q.u.f, e.sombra ?? .5); usa(q.u.t, 0, p.sombra); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND); }
  const q = P.tela, u = q.u; gl.useProgram(q.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3f(u.ojo, ...ojo); gl.uniform3fv(u.S, LUZ_S); usa(u.tF, 2, t.fibra); usa(u.tL, 4, t.lut); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.uniform4f(u.noche, e.noche ? 1 : 0, .5, .32, e.noche || 1); { const l = e.clave || [-.60, -.52, .61], q = Math.hypot(...l); gl.uniform3f(u.clave, l[0] / q, l[1] / q, l[2] / q); } const o = e.obra; gl.uniform4f(u.obra, o?.cose ?? 999, o?.relieve ?? 1, o?.brilla ?? 0, 0);
  for (const { p, tinta, otra, filo, giro, am, mete } of e.piezas) {
    const A = TINTAS[tinta], B = TINTAS[otra || tinta], M = p.g.M, c = Math.cos(giro), s = Math.sin(giro), dos = k => [...A[k], ...B[k]]; const arma = o && o.T < 1 && p.vaoA; gl.bindVertexArray(arma ? p.vaoA : p.vao); usa(u.tE, 0, p.hoja); usa(u.tD, 1, p.det); usa(u.tM, 3, p.marca);
    if (!arma) for (let m = 0; m < 6; m++) if (m >= M) { gl.disableVertexAttribArray(3 + m); gl.disableVertexAttribArray(9 + m); gl.vertexAttrib3f(3 + m, 0, 0, 0); gl.vertexAttrib3f(9 + m, 0, 0, 0); }
    gl.uniform1fv(u.am, Array.from({ length: 6 }, (_, m) => (am[m] || 0) * (p.g.top[m] || 0))); gl.uniform1fv(u.dm, Array.from({ length: 6 }, (_, m) => am[m] || 0)); gl.uniformMatrix3fv(u.R, false, [c, s, 0, -s, c, 0, 0, 0, 1]); gl.uniform2f(u.wh, p.c.W, p.c.H); gl.uniform1f(u.Em, p.c.em); gl.uniform1f(u.infla, 0); gl.uniform4f(u.mete, ...(mete || [0, 1, 0]), 0); gl.uniform1f(u.bolsa, p.bolsa); gl.uniform3f(u.arma, arma ? 1 : 0, o?.t || 0, p.g.ht || 1); if (arma) { const f = vuelo(p.c, o, giro); for (const k of 'RQCML') gl.uniform4fv(u[`p${k}`], f[k]); } gl.uniform1f(u.relieve, 1); gl.uniform1f(u.px, p.px); gl.uniform1f(u.mez, otra ? 1 : 0); gl.uniform1f(u.filo, filo ?? 999);
    for (const k of ['base', 'claro', 'brillo', 'hilo', 'tinta', 'vivo', 'cordon', 'metal']) gl.uniform3fv(u[k], dos(k)); for (const k of ['par', 'par2']) gl.uniform4fv(u[k], dos(k));
    const ma = [], mu = [], mr = []; for (let i = 0; i < 2; i++) { const x = p.c.ma[i]; if (x) { ma.push(x[1], x[2], x[3], x[4]); mu.push((x[6] + .5) / p.c.mw[0], (x[7] + .5) / p.c.mw[1], (x[6] + x[8] - .5) / p.c.mw[0], (x[7] + x[9] - .5) / p.c.mw[1]); mr.push(x[5]); } else { ma.push(0, 0, 0, 0); mu.push(0, 0, 0, 0); mr.push(1); } } gl.uniform4fv(u.ma, ma); gl.uniform4fv(u.mu, mu); gl.uniform2fv(u.mr, mr);
    // adentro primero, luego afuera y al último el canto
    gl.uniform1f(u.dentro, 1); gl.uniform1f(u.cara, -1); gl.cullFace(gl.FRONT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); /* visto de canto, el forro se asomaba en puntitos */ gl.drawElements(gl.TRIANGLES, p.g.nI, gl.UNSIGNED_SHORT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(u.dentro, 0); gl.uniform1f(u.cara, 1); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES, p.g.nI, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, p.g.nC, gl.UNSIGNED_SHORT, p.g.nI * 2); gl.enable(gl.CULL_FACE);
  }
  gl.bindVertexArray(null); return t.lienzo;
}
// Cuánta luz recibe una superficie libre según hacia dónde mira: el mismo estudio, en nueve números.
const LUZ_S = new Float32Array(ESTUDIO.luz);
