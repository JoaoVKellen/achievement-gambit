/**
 * A luz das cenas do cartão e das molduras que mexem. As cenas foram desenhadas num cartão de 298 por 438:
 * V diz que parte dele se vê (x, y, largura, altura) e `card` é a fotografia do cartão verdadeiro.
 */
export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform vec4 V; uniform float t; uniform sampler2D card, nz; out vec4 o;
const vec2 CT = vec2(298., 438.);
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(nz,(i+f+.5)/256.).r; }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s/.9375; }
vec2 h2(vec2 p){ return texture(nz,(floor(p)+.5)/256.).gb; }
vec4 carta(vec2 p, float lod){ vec2 u=(p-V.xy)/V.zw; vec2 b=step(vec2(0),u)*step(u,vec2(1)); return vec4(textureLod(card,clamp(u,0.,1.),lod).rgb, b.x*b.y); }
vec3 borra(vec2 p, float raio){ vec3 s=vec3(0); float lod=log2(max(1.,raio*R.x/V.z*.55)); for(int i=0;i<9;i++){ float a=float(i)*2.4, d=sqrt(float(i)/9.)*raio; s+=textureLod(card,clamp((p+vec2(cos(a),sin(a))*d-V.xy)/V.zw,.004,.996),lod).rgb; } return s/9.; }
`

export const BURACO = `
uniform vec2 c; uniform float S, sorve, disco, escuro, rev, clarao, incl, rola, giro, ceu, perto, luzes, jato;
const float D=20., FOV=.487, Zp=12.;
vec3 U,N,Q; float estica=0.;
vec3 brasa(float x){ x=max(x,0.); return vec3(1.7*x, 1.22*pow(x,2.25), 1.05*pow(x,4.2)); }
// disco de acreção: riscos finos que rodam mais depressa por dentro, com o lado que vem para nós mais claro
vec4 materia(vec3 h, vec3 rd){
  float r=length(h), ri=2.15, ro=mix(ri+.1,8.8,disco); if(r<ri||r>ro) return vec4(0);
  float x=dot(h,U), y=dot(h,Q), f=atan(y,x), bordo=smoothstep(ri,ri+.55,r)*(1.-smoothstep(mix(ri,ro,.38),ro,r));
  float w=1.35*pow(r/2.6,-1.5), g=0.;
  for(int i=0;i<2;i++){ float ph=fract(giro/7.+.5*float(i)), k=1.-abs(2.*ph-1.), a=f-(ph-.5)*7.*w*2.; vec2 d=vec2(cos(a),sin(a));
    float fino=n(vec2(r*9.5+d.y*1.4, d.x*2.6+float(i)*31.))*.55+n(vec2(r*21.+d.x*2., d.y*3.1+9.))*.45;
    fino=mix(.47,fino,smoothstep(.25,.85,S)); float nuvem=fbm(vec2(d*r*.62)+float(i)*17.); g+=k*(fino*.62+nuvem*.75); }
  g=clamp(g-.28,0.,2.); vec3 tg=normalize(cross(N,h)); float be=.62*pow(r/2.2,-.5), dop=1./(1.+be*dot(tg,rd)); dop*=sqrt(1.-be*be)*1.16;
  float temp=1.0*pow(r/2.5,-.66)*mix(1.,dop,.55), I=pow(r/2.4,-1.15)*pow(dop,1.9)*(.05+2.7*g*g*g);
  return vec4(brasa(temp)*I*bordo*1.55, clamp(g*1.7,0.,.96)*bordo);
}
vec3 espaco(vec2 p){
  vec3 s=vec3(.012,.006,.012); float a=fbm(p*.011+3.), b=fbm(p*.02+vec2(40.,9.)); s+=vec3(.34,.05,.06)*pow(a,3.)*b*1.5+vec3(.05,.03,.12)*pow(b,3.);
  for(int i=0;i<2;i++){ float q=i==0?7.:15.; vec2 g=p/q, id=floor(g)+float(i)*50., h=h2(id); float d=length((fract(g)-.2-.6*h)*q), z=fract(h.x*17.3+h.y*5.1); s+=mix(vec3(1.,.72,.5),vec3(.8,.9,1.),h.y)*smoothstep(.9,.0,d)*pow(z,9.)*(.7+.3*sin(t*3.+h.x*40.))*1.5*smoothstep(7.,1.5,estica)*smoothstep(8.,22.,length(p-c)); }
  return s;
}
// o cartão a ser puxado: cada ponto vem de mais longe e chega torcido e esticado
vec3 fundo(vec2 p){
  vec3 e=espaco(p); if(ceu>=1.) return e; vec2 d=p-c; float r=length(d)+.001, k=sorve*640., rs=sqrt(r*r+k*k*.55+k*22.), a=-(k*1.15)/(r+26.)*(.25+.75*smoothstep(260.,0.,r)); vec3 s=vec3(0); float m=0., gr=h2(gl_FragCoord.xy).x;
  for(int i=0;i<7;i++){ float z=((float(i)+gr)/7.-.5)*min(1.,sorve*5.), q=rs*(1.+z*.16*smoothstep(280.,20.,r)), b=a*(1.+z*.22); vec2 w=mat2(cos(b),sin(b),-sin(b),cos(b))*(d/r)*q; vec4 x=carta(c+w,0.); s+=x.rgb*x.a; m+=x.a; }
  if(sorve<=0.){ return mix(carta(p,0.).rgb,e,ceu); }
  float come=smoothstep(.0,.35, m/7.-(fbm(p*.05)-.35)*sorve*2.2); vec3 f=m>0.?s/m:vec3(0); f=mix(f,f*vec3(1.5,.62,.4)+vec3(.20,.03,.0)*smoothstep(120.,20.,r),clamp(sorve*2.5,0.,.85)); return mix(e*min(1.,sorve*6.+ceu),f*(1.-escuro),come*(1.-ceu));
}
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw, q=(p-c)/150.; float dc=length(p-c); q.y=-q.y;
  float cr=cos(rola), sr=sin(rola), ci=cos(incl), si=sin(incl); N=normalize(vec3(-sr*ci, cr*ci, -si)); U=normalize(cross(N,vec3(0,0,1))); Q=cross(N,U);
  vec3 x=vec3(0,0,-D), v=normalize(vec3(q*FOV,1.)), L=cross(x,v), luz=vec3(0); float hh=dot(L,L), a=0., lado=dot(x,N), halo=0.; bool cai=false, foge=false; int cruza=0; float bi=sqrt(hh)/max(S,.001); vec2 alvo=p;
  if(S>.004){
    float z0=tan(0.); 
    for(int i=0;i<120;i++){
      float r2=dot(x,x), r=sqrt(r2); if(r<S*1.01){ cai=true; break; } if(x.z>Zp) break; if(r>26.&&dot(x,v)>0.){ foge=true; break; }
      float dt=max(.085*r,.035*S); v+=-1.5*S*hh*x/(r2*r2*r)*dt; vec3 y=x+v*dt; float l=dot(y,N);
      if(l*lado<0.&&disco>0.&&cruza<2){ cruza++; vec3 h=mix(x,y,lado/(lado-l))/S; vec4 m=materia(h,normalize(v)); luz+=(1.-a)*m.rgb; a+=(1.-a)*m.a; }
      float rr=length(y)/S; halo+=exp(-abs(l)/S*2.6)*smoothstep(1.6,2.6,rr)*exp(-rr*.42)*dt/S*(1.-a); x=y; lado=l;
    }
    if(!cai&&!foge){ x-=v*((x.z-Zp)/v.z); vec2 w=x.xy/(FOV*(D+Zp)); alvo=c+vec2(w.x,-w.y)*150.; if(v.z<=.02) foge=true; }
    float px=V.z/R.x/(57.*S); luz+=(1.-a)*vec3(1.5,1.15,.85)*disco*(exp(-pow((bi-2.66)/max(.045,px),2.))*1.1+exp(-max(bi-2.6,0.)*5.)*step(2.6,bi)*.25);
    luz+=vec3(1.,.34,.10)*halo*.22*disco;
  }
  if(jato>0.){ // os dois jatos saem pelos polos
    vec2 ax=normalize(vec2(N.x,-N.y)), d=p-c; float u=dot(d,ax), w=dot(d,vec2(-ax.y,ax.x)), au=abs(u), lg=1.1+au*.026, no=n(vec2(au*.045-t*9.,w*.16+sign(u)*7.))*.65+n(vec2(au*.13-t*17.,w*.4))*.35, corre=smoothstep(jato*420.,jato*420.-90.,au), sombra=u>0.?1.:smoothstep(38.*S,52.*S,au);
    luz+=jato*corre*sombra*smoothstep(2.,30.,au)*(vec3(.72,.86,1.35)*exp(-w*w/(lg*lg))*(.35+1.5*no*no)+vec3(.95,.36,.13)*exp(-abs(w)/(lg*2.4))*(.06+1.1*no*no*no)+vec3(.30,.34,.62)*exp(-abs(w)/(lg*1.3))*.35)*mix(1.,.45,smoothstep(60.,300.,au)); }
  if(perto>0.) alvo=mix(p,alvo,smoothstep(perto,perto*.3,dc));
  estica=min(length(fwidth(alvo))*.7,40.);
  vec3 bg=cai?vec3(0):(foge?espaco(p*1.7+90.):fundo(alvo)); float alfa=1.;
  if(perto>0.){ float m=smoothstep(perto,perto*.55,dc); alfa=m; bg=cai?vec3(0):carta(alvo,log2(max(1.,estica*R.x/V.z))).rgb; luz*=smoothstep(perto*1.05,perto*.7,dc); }
  vec3 brilho=1.-exp(-luz*luzes*1.35);
  if(rev>0.){ // a onda de choque passa e deixa o cartão inteiro atrás dela
    vec2 u=(p-c)/max(dc,.01); float an=n(u*2.6+4.)*.62+n(u*6.+t*1.5)*.26+n(u*15.-t*2.)*.12, Rr=rev*560.+(an-.5)*46.*min(1.,rev*4.), z=dc-Rr, forca=(1.-smoothstep(.45,1.,rev));
    float fx=exp(-z*z/700.); vec4 cc=carta(p-u*fx*46.*forca,fx*1.5); bg=mix(bg*(1.-.0),cc.rgb,step(z,0.)); alfa=1.-smoothstep(-34.,-110.,z);
    float fil=pow(n(u*22.+vec2(z*.03,t*2.)),2.)*1.4+.35; brilho=mix(brilho,vec3(0),step(z,0.)); brilho+=forca*(vec3(1.,.93,.82)*exp(-abs(z)/2.6)*1.3+vec3(1.,.42,.14)*exp(-abs(z)/(z<0.?26.:9.))*fil*.95+vec3(.75,.08,.05)*exp(-abs(z)/(z<0.?70.:16.))*.45);
  }
  if(clarao>0.){ vec2 d=abs(p-c); brilho+=clarao*(vec3(1.,.9,.78)*exp(-d.y/1.7)*exp(-d.x/95.)*1.5+vec3(1.,.5,.2)*exp(-d.y/9.)*exp(-d.x/70.)*.55+vec3(1.,.85,.7)*exp(-dc*dc/(90.+900.*clarao))*1.7+vec3(1.,.4,.15)*exp(-dc/46.)*.6); }
  bg*=(1.-a); o=vec4(bg*alfa+brilho*max(alfa,rev>0.?1.:0.), alfa);
}`

export const VAPOR = `
uniform float bafo, risco, limpa1, limpa2, seca, molha; uniform sampler2D traco; uniform vec4 pingo[12];
// gotas: devolve a inclinação da superfície e a máscara
vec3 gotas(vec2 p, float q){
  vec3 g=vec3(0);
  for(int k=0;k<3;k++){ float cel=k==0?25.:(k==1?13.:6.5); vec2 z=p/cel+float(k)*13.7, id=floor(z), h=h2(id+float(k)*70.), h3=h2(id+vec2(91.,17.)); float viva=step(h3.x, (k==0?.40:(k==1?.34:.13))*q); vec2 d=(fract(z)-.25-.5*h)*cel; d.y*=.86; d.x+=(n(p*.32)-.5)*1.6; float r=cel*mix(.11,.25,h3.y), l=length(d); if(viva>0.&&l<r) g=vec3(d/r, smoothstep(r,r*.82,l)); }
  // as que escorrem aos soluços, com um rasto de pérolas
  for(int k=0;k<2;k++){ float larg=k==0?47.:31.; float col=floor(p.x/larg)+float(k)*20.; vec2 h=h2(vec2(col,5.)); float vel=mix(.035,.075,h.y), f=t*vel+h.x*9., ciclo=floor(f), u=fract(f); vec2 hh=h2(vec2(col,ciclo+11.)); if(hh.x>q*.8) continue; u=u+.028*sin(u*48.)*(1.-u); float y=u*1.25*CT.y-24., xx=(col-float(k)*20.+.28+.44*hh.y)*larg+sin(y*.045+hh.x*20.)*3.2+(n(vec2(y*.09,col))-.5)*4.; vec2 d=vec2(p.x-xx,p.y-y); float r=mix(2.9,4.6,hh.x/.8); d.y*=d.y<0.?.62:.95; float l=length(d); if(l<r) g=vec3(d/r,smoothstep(r,r*.84,l));
    else if(d.y<0.&&d.y>-95.){ float cy=floor(p.y/7.); vec2 b=h2(vec2(col+3.,cy)); vec2 e=vec2(p.x-xx-(b.x-.5)*2.4,(fract(p.y/7.)-.3-.4*b.y)*7.); float rr=(.5+b.y*1.15)*(1.+d.y/95.); float le=length(e); if(le<rr&&g.z<.1) g=vec3(e/rr,smoothstep(rr,rr*.6,le)); } }
  return g;
}
vec3 agua(vec2 p, vec3 g, float brilha){ float z=sqrt(max(0.,1.-dot(g.xy,g.xy))); vec3 c=borra(p-g.xy*34.*(1.-z*.45),3.); c=c*(.72+.62*smoothstep(-.6,.95,g.y))+.035; c*=mix(.42,1.,smoothstep(1.,.7,length(g.xy))); c+=vec3(.95,.98,1.)*smoothstep(.30,.05,length(g.xy-vec2(-.36,-.44)))*brilha+vec3(.6,.72,.85)*smoothstep(.5,.95,g.y)*smoothstep(1.,.8,length(g.xy))*.28; return c; }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw; float a=fbm(p*.021), fino=n(p*1.7), grao=n(p*4.3);
  float lon=length((p-vec2(149.,236.))/vec2(215.,300.)), f=smoothstep(.0,.42, bafo*1.75-lon*.72-a*.62); f*=1.-smoothstep(.0,.55, seca*1.7-a*.75-(1.-min(lon,1.2)/1.2)*-.45-.12);
  float antes=f, agua0=0.;
  // o dedo no vapor
  vec2 T=texture(traco,p/CT).rg; float dd=T.r*40.+(fino-.5)*1.7, feito=smoothstep(risco+.004,risco-.004,T.g)*step(.0001,risco), d1=smoothstep(6.6,4.9,dd)*feito; f*=1.-d1*.965; agua0+=exp(-pow((dd-6.9)/1.15,2.))*feito*(.45+.75*n(p*.42));
  // pingos que nascem no fundo do desenho
  vec3 g=vec3(0);
  for(int i=0;i<12;i++){ vec4 k=pingo[i]; if(k.z<=0.) continue; float y=p.y-k.y, x=p.x-k.x-(n(vec2(p.y*.07,float(i)*9.))-.5)*5.; float w=k.w*(.62+.25*n(vec2(p.y*.22,float(i)))); float tr=smoothstep(w+.8,w-.5,abs(x))*step(0.,y)*step(y,k.z); f*=1.-tr*.93; agua0+=exp(-pow((abs(x)-w-.4)/.6,2.))*step(2.,y)*step(y,k.z)*.35; vec2 d=vec2(x,(y-k.z)*(y<k.z?.6:.95)); float r=k.w*1.45, l=length(d); if(l<r) g=vec3(d/r,smoothstep(r,r*.84,l)); }
  // a manga passa duas vezes, em arco
  for(int i=0;i<2;i++){ float L=i==0?limpa1:limpa2; if(L<=0.) continue; vec2 d=p-(i==0?vec2(118.,470.):vec2(180.,560.)); float r=length(d), th=atan(d.x,-d.y); if(i==1) th=-th; float s0=i==0?272.:246., s1=i==0?395.:372.; float dente=(n(vec2(r*.06,float(i)*9.+2.))-.5)*1.5+(n(vec2(r*.17,float(i)*5.))-.5)*.35, ed=smoothstep(s0-9.,s0+3.,r+dente*12.)*smoothstep(s1+9.,s1-3.,r+dente*12.), frente=mix(-.95,1.05,L)+dente*.10, w=ed*smoothstep(frente+.05,frente-.03,th); float lista=smoothstep(.45,1.,n(vec2(r*.21+3.,th*2.3+float(i)*5.))*.75+n(vec2(r*.6,th*5.))*.25); f*=1.-w*(1.-lista*.20); agua0*=1.-w; agua0+=ed*exp(-pow((th-frente-.03)/.022,2.))*step(L,.995)*.8*(.4+.9*n(p*.25)); agua0+=w*(exp(-pow((r-s1)/2.2,2.))+exp(-pow((r-s0+3.)/2.2,2.)))*.5*n(p*.3); g*=1.-w; }
  float vapor=clamp(f,0.,1.);
  vec3 b=borra(p,15.), cv=mix(b*1.12,vec3(.70,.77,.84),.44+.14*a); cv+=(grao-.5)*.055+(fino-.5)*.05; cv*=1.05-.24*p.y/CT.y; float al=vapor*.965; vec3 cor=cv*al;
  agua0*=antes; float bl=clamp(agua0,0.,1.)*.55; cor=cor*(1.-bl)+vec3(.90,.95,1.)*bl*.85; al=al+(1.-al)*bl*.7;
  if(molha>0.){ vec3 g2=gotas(p,molha); if(g2.z*(1.-vapor)>g.z) g=vec3(g2.xy,g2.z*(1.-vapor*.9)); }
  if(g.z>0.){ vec3 ag=agua(p,g,mix(.8,.42,smoothstep(3.6,5.,t))); cor=mix(cor,ag,g.z); al=mix(al,1.,g.z); }
  o=vec4(cor,al);
}`

export const ABISMO = `
uniform float nivel, onda, fundura, boca, ang, trinca, luzes, limpa, goela, vira; uniform vec3 bp; uniform vec2 cam;
float cau(vec2 p){ vec2 q=p*.034; q+=vec2(n(q*1.3+t*.35),n(q*1.3+19.-t*.3))*1.5; float a=1.-abs(2.*n(q*1.5+t*.22)-1.), b=1.-abs(2.*n(q*2.3-t*.27+31.)-1.); return pow(a*b,3.2)*1.9; }
float ell(vec3 p,vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float sm(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float sM(float a,float b,float k){ return -sm(-a,-b,k); }
mat2 ro(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float brilho;
float raioC(float z){ return .98*mix(1.,.08,pow(clamp((z-1.6)/13.,0.,1.),1.15)); }
// dentes: uma fila de cones ao longo da borda de uma maxila
float dentes(vec3 q,vec2 el,float zc,float da,float al,float seed){ float a=atan(q.x/el.x,-(q.z-zc)/el.y); if(abs(a)>1.62) a=sign(a)*1.62; float d=1e3; float i0=floor(a/da); for(int k=0;k<2;k++){ float i=i0+float(k); float b=(i+.5*0.)*da; if(abs(b)>1.55) continue; float h=fract(sin(i*12.98+seed)*43758.5); float len=al*(.55+.75*h)*(1.-.35*abs(b)/1.55); vec3 c=vec3(sin(b)*el.x,0.,zc-cos(b)*el.y); vec3 r=q-c; float y=clamp(r.y/len,0.,1.); r.xz+=vec2(sin(b),-cos(b))*y*y*len*.32; float ra=.085*(1.-y)*(.7+.5*h)+.004; d=min(d,max(length(vec2(length(r.xz),r.y-clamp(r.y,0.,len)))-ra,-1e3)); } return d; }
// o leviatã: olha para -z e o corpo segue por +z
vec2 mapa(vec3 p){
  float onz=max(p.z-1.2,0.); p.x-=sin(p.z*.62-t*2.6)*.075*onz; p.y-=sin(p.z*.41-t*1.7+1.)*.045*onz;
  vec2 m=vec2(1e3,1.); float rc=raioC(p.z);
  // corpo, com cristas ao comprido
  float an=atan(p.x,p.y), cr=abs(fract(an*1.592+.5)-.5); float cp=length(p.xy*vec2(1.,.92+.2*step(0.,-p.y)))-rc*(1.+.035*cos(an*10.))-.02*rc*sin(p.z*9.)*smoothstep(1.4,2.4,p.z); cp=max(cp,1.55-p.z); cp=max(cp,p.z-14.6); cp=max(cp,-(length(p.xy)-.60+.12*max(p.z-1.8,0.))); m.x=cp*.8;
  // barbatana do dorso e do ventre, e leme
  float ba=max(abs(p.x)-.028,max(abs(p.y)-rc-(.42+.16*sin(p.z*7.))*smoothstep(2.,4.5,p.z)*smoothstep(15.,9.,p.z)-1.25*smoothstep(12.3,14.4,p.z)*smoothstep(15.2,14.5,p.z),max(1.9-p.z,p.z-15.))); ba=max(ba,-(length(p.xy)-rc*.9)); if(ba*.6<m.x) m=vec2(ba*.6,5.);
  // lanternas ao longo do flanco
  if(p.z>1.7&&p.z<14.){ float zi=clamp(round(p.z/.62),3.,22.)*.62; vec3 l=vec3(abs(p.x)-raioC(zi)*.985,p.y-.06*raioC(zi),p.z-zi); float dl=length(l)-.052*(.45+raioC(zi)*.55); brilho+=exp(-max(dl,0.)*9.)*.030; if(dl<m.x) m=vec2(dl,4.); }
  float lim=length(p-vec3(0.,0.,.9))-2.75; if(lim>.6) return m.x<lim?m:vec2(lim,1.);
  vec3 g=vec3(0.,0.,1.72), u=p-g, w=p-g; u.yz=ro(boca*.42)*u.yz; w.yz=ro(-boca*.78)*w.yz;
  // maxila de cima: elmo de osso com quilha
  float qu=.10*exp(-abs(u.x)*7.)*smoothstep(.2,-1.2,u.z); float s1=ell(u-vec3(0.,-.03,.10),vec3(1.10,.90+qu,1.86)); s1=sM(s1,-u.y,.05); s1=max(s1,-ell(u-vec3(0.,-.08,.05),vec3(.89,.62,1.60)));
  // sobrolho
  vec3 b=vec3(abs(u.x),u.yz)-vec3(.78,.50,-.66); b.xy=ro(.55)*b.xy; b.yz=ro(-.22)*b.yz; s1=sm(s1,ell(b,vec3(.25,.075,.46)),.16); if(s1*.75<m.x) m=vec2(s1*.75,2.);
  // maxila de baixo
  float s2=ell(w-vec3(0.,.02,.06),vec3(1.05,.62,1.78)); s2=sM(s2,w.y,.05); s2=max(s2,-ell(w-vec3(0.,.06,.05),vec3(.86,.40,1.52))); float qx=ell(w-vec3(0.,-.34,-1.45),vec3(.30,.26,.36)); s2=sm(s2,qx,.2); if(s2*.75<m.x) m=vec2(s2*.75,2.);
  // pele que liga as maxilas atrás
  float mb=max(ell(p-vec3(0.,0.,1.62),vec3(1.02,.86,.62)),-ell(p-vec3(0.,0.,1.3),vec3(.80,.70,1.1))); if(mb*.75<m.x) m=vec2(mb*.75,3.);
  vec3 ui=u; ui.y=-ui.y; float d1=dentes(ui,vec2(.985,1.70),.10,.165,.46,1.), d2=dentes(w,vec2(.94,1.62),.06,.18,.42,7.), d3=dentes(ui+vec3(0.,.02,0.),vec2(.86,1.50),.14,.21,.26,4.); float dd=min(d1,min(d2,d3))*.62; if(dd<m.x) m=vec2(dd,6.);
  // olhos
  float oy=length(vec3(abs(u.x),u.yz)-vec3(.86,.36,-.70))-.125; brilho+=exp(-max(oy,0.)*8.)*.045; if(oy<m.x) m=vec2(oy,7.);
  // leques de espinhos atrás da cabeça
  vec3 f=vec3(abs(p.x),p.y,p.z)-vec3(.95,.12,1.75); f.xz=ro(.85)*f.xz; float af=atan(f.y,f.x), rf=length(f.xy), le=1.25*(.72+.28*abs(cos(af*4.5))); float fa=max(max(abs(f.z)-.022-.02*(1.-smoothstep(0.,.12,abs(fract(af*1.432)-.5))),rf-le),-(f.x+.1)); fa=max(fa,abs(af)-1.25); if(fa*.55<m.x) m=vec2(fa*.55,5.);
  return m;
}
vec3 cena(vec2 p){
  vec3 rd=normalize(vec3((p-CT*.5)/219.*vec2(1.,-1.)*.70,1.)); rd.xy+=cam*.02; rd=normalize(rd); vec3 r0=vec3(cam*.08,0.); mat2 mr=ro(ang); vec3 lo=r0-bp, ld=rd; lo.xz=mr*lo.xz; ld.xz=mr*ld.xz; lo.xy=ro(vira)*lo.xy; ld.xy=ro(vira)*ld.xy;
  float d=.02, mt=0.; brilho=0.; bool ok=false; for(int i=0;i<92;i++){ vec2 h=mapa(lo+ld*d); if(h.x<.0016*d+.0012){ ok=true; mt=h.y; break; } d+=max(h.x,.004); if(d>24.) break; }
  float br=brilho; vec3 mar=mix(vec3(.004,.040,.066),vec3(.018,.17,.22),smoothstep(-.45,.75,rd.y)); mar+=vec3(.02,.12,.15)*pow(n(vec2(atan(rd.x,rd.y+.9)*7.+t*.1,2.)),3.)*smoothstep(-.1,.8,rd.y); vec3 c=mar;
  if(ok){ vec3 q=lo+ld*d; vec2 e=vec2(1.,-1.)*(.0012*d+.0012); vec3 N=normalize(e.xyy*mapa(q+e.xyy).x+e.yyx*mapa(q+e.yyx).x+e.yxy*mapa(q+e.yxy).x+e.xxx*mapa(q+e.xxx).x);
    vec3 cima=normalize(vec3(0.,1.,-.18)); cima.xy=ro(vira)*cima.xy; float lu=max(0.,dot(N,cima)), fr=pow(1.-max(0.,dot(N,-ld)),3.), fo=max(0.,dot(N,-ld)); float tx=fbm(vec2(atan(q.x,q.y)*3.,q.z*2.3)*1.1), t2=n(vec2(q.x*9.+q.y*7.,q.z*11.)); vec3 a, em=vec3(0.); float esp=0., dentro=0.; { float oz=max(q.z-1.2,0.); q.x-=sin(q.z*.62-t*2.6)*.075*oz; q.y-=sin(q.z*.41-t*1.7+1.)*.045*oz; }
    vec3 u=q-vec3(0.,0.,1.72), w=u; u.yz=ro(boca*.42)*u.yz; w.yz=ro(-boca*.78)*w.yz;
    if(mt<1.5){ float es=smoothstep(.35,.0,abs(fract(q.z*1.61)-.5)); a=mix(vec3(.035,.115,.135),vec3(.10,.25,.25),tx)*(.55+.45*es+.2*t2); a=mix(a,vec3(.36,.40,.34),smoothstep(-.2,-.95,q.y/raioC(q.z))*.5); esp=.5; if(q.z<3.2&&length(q.xy)<raioC(q.z)*.8) mt=3.; }
    if(mt>1.5&&mt<2.5){ bool de=u.y>-.02?ell(u-vec3(0.,-.08,.05),vec3(.93,.66,1.64))<0.:ell(w-vec3(0.,.06,.05),vec3(.90,.44,1.56))<0.; if(de) mt=3.; else { float ru=smoothstep(.10,.0,abs(fract(tx*3.4+u.z*.9)-.5)); a=mix(vec3(.20,.26,.24),vec3(.56,.55,.44),tx*.8+.2*t2)*(1.-.62*ru); float bo=min(abs(u.y),abs(w.y)); a=mix(a,vec3(.70,.64,.48),smoothstep(.13,.02,bo)*.7); a=mix(a,vec3(.05,.16,.18),smoothstep(-1.1,.5,u.z)*.72); esp=.7; } }
    if(mt>2.5&&mt<3.5){ float z=clamp((q.z+.2)/2.6,0.,1.), rib=.5+.5*sin(q.z*17.+sin(atan(q.x,q.y)*3.)*.7); a=mix(vec3(.17,.05,.10),vec3(.46,.11,.10),rib*.7+.3*tx); float vei=smoothstep(.10,.0,abs(fbm(q.xy*2.3+vec2(q.z*1.3,-q.z*.8))-.5)); a*=1.-.5*vei; em=mix(vec3(.07,.006,.02),vec3(1.35,.42,.07),pow(z,2.4))*(.10+.90*rib*rib)*goela*(1.-.45*vei); { float fd=smoothstep(3.7,2.3,q.z); em*=fd; a*=fd; } dentro=1.; esp=1.; }
    if(mt>3.5&&mt<4.5){ a=vec3(.2); em=vec3(1.9,1.02,.30)*luzes; }
    if(mt>4.5&&mt<5.5){ float rr=.5+.5*cos(atan(q.y-.12,abs(q.x)-.95)*18.); a=mix(vec3(.03,.15,.17),vec3(.10,.42,.40),rr*.6); em=vec3(.02,.16,.17)*rr*.7; esp=.3; }
    if(mt>5.5&&mt<6.5){ a=mix(vec3(.62,.55,.40),vec3(.98,.95,.84),.6*t2+.4*smoothstep(1.72,.6,length(q-vec3(0.,0.,1.7)))); esp=1.2; }
    if(mt>6.5){ vec3 o=normalize(vec3(abs(u.x),u.yz)-vec3(.86,.36,-.70)); a=vec3(.1); vec3 ef=normalize(vec3(.74,.10,-.66)), ex=normalize(cross(vec3(0.,1.,0.),ef)); vec2 ev=vec2(dot(o,ex),o.y); float er=length(ev), sl=smoothstep(.07,.13,abs(ev.x)+.10*er*er), fib=n(vec2(atan(ev.y,ev.x)*9.,er*3.)); em=mix(vec3(.02,.0,.0),mix(vec3(2.4,1.5,.42),vec3(1.5,.32,.03),smoothstep(.12,.75,er))*(.45+.9*fib),sl)*smoothstep(.98,.72,er)*luzes; esp=2.; }
    vec3 lm=vec3(.24,.86,.94)*(lu*1.05+.12)*(1.-.86*dentro)+vec3(.62,.36,.13)*fo*exp(-d*.34)*(.35+.65*luzes)*(1.-.6*dentro); lm+=vec3(1.1,.42,.10)*goela*.55*max(0.,N.z)*exp(-length(q-vec3(0.,0.,2.))*.9);
    float ao=clamp(mapa(lo+ld*d+N*.22).x/.16,0.,1.)*.75+.25; c=a*lm*ao*2.2+em; c+=vec3(.45,.85,.85)*pow(max(0.,dot(reflect(ld,N),cima)),22.)*esp*.35*ao*(1.-.85*dentro); c+=vec3(.10,.42,.46)*fr*.32*ao*(1.-dentro); float nv=exp(-d*d*.0062)*exp(-d*.030); c=mix(mar*(1.-dentro),c,mt>6.5?sqrt(nv):nv); }
  c+=vec3(1.,.55,.16)*min(br,1.3)*luzes*exp(-min(d,20.)*.045)*.80;
  // neve do mar
  for(int k=0;k<3;k++){ float s=k==0?26.:(k==1?41.:67.); vec2 z=p/s+vec2(sin(t*.3+float(k))*.3+cam.x*.3,-t*.10*float(k+1)+float(k)*9.), id=floor(z), h=h2(id+float(k)*17.); vec2 v=(fract(z)-.2-.6*h)*s; float r=mix(.35,1.1,h.x)*(1.+float(k)*.4); c+=vec3(.35,.72,.72)*smoothstep(r,r*.2,length(v))*step(.45,h.y)*.42; }
  return c*(1.-.35*dot(p/CT-.5,p/CT-.5)*2.4);
}
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw;
  float wl=nivel+onda*(sin(p.x*.026+t*3.1)*8.+sin(p.x*.061-t*4.6)*3.6+(n(vec2(p.x*.09+t*1.6,t*.9))-.5)*9.)+sin(p.x*.05+t*1.7)*1.3, d=p.y-wl; vec3 cor=vec3(0); float al=0.;
  float esp=exp(-max(-d,0.)/3.5)*onda*n(vec2(p.x*.5,t*7.))*step(d,0.);
  if(d>0.){
    if(fundura<.995){ float f=smoothstep(0.,230.,d+40.*fundura)*fundura; vec2 w=vec2(n(p*.03+vec2(0.,t*.8))-.5,n(p*.03+vec2(30.,-t*.7))-.5)*2.; vec2 pr=(p-CT*.5)*(1.+.55*fundura*fundura)+CT*.5-vec2(0.,70.*fundura*fundura)+w*(5.+12.*fundura);
      vec3 b=mix(carta(pr,0.).rgb,borra(pr,3.+10.*fundura),min(1.,.30+fundura)); b=b*vec3(.40,.80,.92)+vec3(.0,.045,.065); vec3 mar=mix(vec3(.015,.20,.25),vec3(.002,.022,.045),clamp(p.y/430.*.75+.1+.25*fundura,0.,1.)); cor=mix(b,mar,clamp(.18+.90*fundura,0.,1.));
      vec2 s=p-vec2(190.,-150.); float an=atan(s.x,s.y); float ra=pow(n(vec2(an*17.+t*.24,3.))*.6+n(vec2(an*41.-t*.31,8.))*.4,3.)*2.6; cor+=vec3(.16,.60,.62)*ra*exp(-max(p.y,0.)/(190.-110.*fundura))*.34*(1.-fundura*.6); cor+=vec3(.35,.85,.85)*cau(p+w*8.)*(.32*(1.-fundura))*exp(-d/260.); }
    if(fundura>.3) cor=mix(cor,cena(p),smoothstep(.3,1.,fundura));
    // a dentada: as duas filas fecham-se à frente de tudo
    if(trinca>0.){ float x=p.x/298.; float cv=(x-.5)*(x-.5)*150.; vec2 q1=vec2(p.x/37.,p.x/41.+.37); float h1=h2(vec2(floor(q1.x),3.)).x, h3=h2(vec2(floor(q1.y),8.)).x; float dt1=pow(1.-abs(fract(q1.x)-.5)*2.,.62)*(48.+52.*h1), dt2=pow(1.-abs(fract(q1.y)-.5)*2.,.62)*(44.+50.*h3); float lt=mix(-190.,171.,trinca)-cv, lb=mix(628.,264.,trinca)+cv;
      float a1=lt+dt1-p.y, a2=p.y-(lb-dt2), g1=lt-p.y, g2=p.y-lb; float de=max(a1,a2), ge=max(g1,g2); if(de>0.){ float te=a1>a2?fract(q1.x):fract(q1.y), yy=a1>a2?clamp(a1/(dt1+.1),0.,1.):clamp(a2/(dt2+.1),0.,1.); vec3 k=mix(vec3(.40,.36,.27),vec3(.10,.10,.09),yy)*(.35+.9*smoothstep(.95,.25,te))*(.8+.3*n(p*vec2(.35,.09))); k+=vec3(1.,.45,.12)*(.12+goela*.3)*(1.-yy)*pow(1.-abs(te-.5)*1.2,2.); k*=1.-.35*smoothstep(.55,1.,trinca); if(ge>0.) k=mix(vec3(.10,.03,.045),vec3(.012,.006,.012),clamp(ge/38.,0.,1.))*(.7+.6*n(p*vec2(.05,.22))); cor=mix(cor,k,smoothstep(0.,1.6,de)); } }
    // bolhas
    for(int k=0;k<3;k++){ float cel=k==0?34.:(k==1?21.:12.), v=k==0?122.:(k==1?94.:57.); vec2 z=vec2(p.x/cel+float(k)*7.,(p.y+t*v)/cel), id=floor(z), h=h2(id+float(k)*40.); float fre=exp(-pow((p.y-limpa)/46.,2.)); if(fract(h.x*13.+h.y*7.)>(k==2?.6:1.)*(.02+.30*onda+.95*fre)) continue; vec2 b=(fract(z)-.3-.4*h)*cel; b.x+=sin(t*4.+h.x*30.)*1.5; float r=cel*mix(.07,.24,h.y), l=length(b)/r; if(l<1.){ float bo=smoothstep(.55,1.,l)*smoothstep(1.,.9,l); cor+=vec3(.5,.9,.95)*(bo*.6+.06+smoothstep(.36,.12,length(b/r-vec2(-.36,-.4)))*.8); } }
    al=mix(.86,1.,min(1.,fundura*3.+onda)); float me=exp(-d/1.5); cor=mix(cor,vec3(.72,.98,1.),me*.62*(1.-fundura)); cor+=vec3(.12,.42,.45)*exp(-d/13.)*.55*(1.-fundura);
    // a cortina de bolhas sobe e devolve o cartão
    float fz=p.y-limpa+(n(vec2(p.x*.045,t*2.2))-.5)*46.+(n(p*.13+vec2(0.,t*3.))-.5)*18.; float ab=1.-smoothstep(0.,16.,fz); cor+=vec3(.45,.92,.95)*exp(-abs(fz-3.)/5.)*.55*step(limpa,455.); al*=ab; cor*=ab>0.?1.:0.; cor*=al/max(ab*.0+1.,.001);
  }
  cor+=vec3(.75,.95,1.)*esp*.7; al=max(al,esp*.5);
  o=vec4(cor,al);
}`

export const ECLIPSE = `
uniform vec2 c; uniform float R0, fase, expo, coroa, fogo, dia, ceu, anel, anelA, faixas, volta, perto, lume, gt;
float relevo(vec2 p){ float h=0.; for(int k=0;k<3;k++){ float s=k==0?1.5:(k==1?3.4:8.), am=k==0?1.:(k==1?.55:.24); vec2 z=p*s+float(k)*9.3, id=floor(z); for(int j=0;j<9;j++){ vec2 g=vec2(j%3-1,j/3-1), e=h2(id+g+float(k)*31.); float l=length(z-id-g-.15-.7*e)/(.20+.38*e.x*e.y+.08); h+=am*(l<1.?(l*l-1.)*.55:0.)+am*exp(-pow((l-1.)/.17,2.))*.42; } } return h+(fbm(p*2.2)-.5)*1.3; }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw, d=p-c; float r=length(d)+.001, x=r/R0; vec2 u=d/r; vec3 luz=vec3(0);
  vec2 lm=c+vec2(fase,-fase*.30)*R0, dm=p-lm; float rm=length(dm)+.001; vec2 um=dm/rm; float Rm=R0*1.03+(n(um*8.)-.5)*R0*.022+(n(um*24.)-.5)*R0*.018, bd=max(.5,V.z/R.x), sol=smoothstep(R0+bd,R0-bd,r), lua=smoothstep(Rm+bd,Rm-bd,rm);
  // coroa: hastes largas, fios finos e, no auge, línguas de fogo a sair
  if(coroa>0.&&x>.8){ float lx=log(max(x,1.)), tor=lx*.28*sin(atan(u.y,u.x)*2.+1.); vec2 w=mat2(cos(tor),sin(tor),-sin(tor),cos(tor))*u; float fil=pow(n(w*25.+lx*1.3+gt*.05),1.7)*.62+pow(n(w*58.-lx*2.3),2.2)*.55, st=pow(n(w*1.9+5.3+gt*.05)*.62+n(w*4.6+11.-gt*.07)*.38,1.9)*2.7; float I=pow(x,-(7.2-4.3*min(st,1.35)))*(.22+1.5*fil)*(1.25+.5*fogo)+pow(max(x,1.),-15.)*1.5; vec3 cc=mix(vec3(1.25,1.08,.92),vec3(1.2,.40,.16),smoothstep(1.02,1.75,x)); cc=mix(cc,vec3(.62,.07,.17),smoothstep(1.6,3.1,x)); luz+=cc*I*coroa*lume;
    if(fogo>0.){ float ro=64.+r*.085*58./R0-gt*5.2, f=fbm(w*ro*.30)*.62+fbm(w*ro*.72+20.)*.38, lim=.30+(x-1.)/(.22+1.25*fogo)*.42, ch=smoothstep(lim,lim+.30,f), nuc=smoothstep(lim+.12,lim+.42,f); luz+=fogo*lume*(vec3(1.25,.30,.05)*ch*1.25+vec3(1.3,.80,.30)*nuc*1.25)*smoothstep(3.6,1.,x); }
    luz+=vec3(1.9,.20,.20)*exp(-abs(rm-Rm-bd)/(R0*.022+bd*.4))*coroa*1.15;
    for(int j=0;j<4;j++){ float fj=float(j), an=fj*1.72+.55, al=(.10+.11*fract(fj*.61+.2))*(1.+fogo*.8+.12*sin(gt*1.3+fj*2.)); vec2 e=(d-vec2(cos(an),sin(an))*R0*1.015)/R0; float l=length(e), g=(n(e*17.+vec2(gt*.9,fj*7.))-.5)*.07; luz+=vec3(1.9,.30,.26)*(exp(-abs(l-al+g)/.016)*1.1+exp(-abs(l-al*.62+g)/.012)*.5)*coroa*lume; } }
  luz*=1.-lua;
  if(sol*(1.-lua)>.001){ float mu=sqrt(max(0.,1.-x*x)), gr=n(d*.9+gt*.6)*.5+n(d*2.1-gt)*.5; luz+=sol*(1.-lua)*vec3(3.4,2.35,1.25)*(.42+.58*mu)*(.72+.5*gr); }
  // clarão do sol que ainda se vê
  if(expo>0.){ float ra=pow(n(u*7.+gt*.1)*.6+n(u*19.)*.4,2.5); luz+=expo*(vec3(1.4,.78,.36)*exp(-max(r-R0*.6,0.)/(R0*.62))*.55+vec3(1.2,.55,.22)*ra*exp(-r/(R0*2.1))*1.3)*(1.-lua*.97); }
  // o anel de diamante: o último raio a passar entre as montanhas da lua
  if(anel>0.){ vec2 q=c+vec2(cos(anelA),sin(anelA))*R0, e=p-q; float l=length(e), an=atan(e.y,e.x); luz+=anel*(vec3(2.6,2.4,2.1)*exp(-l*l/(R0*R0*.028*(.3+anel)))*1.6+vec3(1.5,.95,.6)*exp(-l/(R0*.36))*.95); float es=pow(abs(cos(an*3.+.35)),90.)*exp(-l/(R0*1.5))+pow(abs(cos(an*2.+1.2)),160.)*exp(-l/(R0*2.6)); luz+=anel*vec3(1.6,1.25,.95)*es*1.3; vec2 ax=CT*.5+vec2(0.,40.)-q; for(int j=0;j<5;j++){ float k=.55+float(j)*.42, tm=R0*(.10+.16*fract(float(j)*.37+.2)); float l2=length(p-q-ax*k); luz+=anel*(j%2==0?vec3(.55,.20,.10):vec3(.16,.22,.42))*(smoothstep(tm,tm*.86,l2)*.16+exp(-abs(l2-tm)/1.1)*.16); } }
  vec3 cor=1.-exp(-luz*1.25), face=vec3(.004,.004,.008);
  if(lua>0.&&R0>25.){ vec2 q=dm/Rm; float z=sqrt(max(0.,1.-dot(q,q))), h=relevo(q*(1.+.35*(1.-z))*1.6+4.); vec2 gd=vec2(dFdx(h),-dFdy(h))*R/V.zw*1.1; float li=clamp(.42+dot(gd,normalize(vec2(-.6,-.8)))*3.2/max(1.,R0*.045),0.,1.6); face=vec3(.040,.043,.066)*li*(.55+.5*z)*(.75+.35*h)+vec3(.22,.03,.03)*pow(1.-z,3.)*coroa*.55; face=max(face,0.); }
  if(perto>0.){ float m=smoothstep(perto,perto*.45,r); o=vec4(cor*m*(1.-lua)*coroa+face*lua*coroa,lua*coroa); return; }
  vec2 sb=vec2(0); if(faixas>0.) sb=vec2(0.,sin(p.y*.33+n(p*.03+gt)*7.+gt*11.)); vec3 k=carta(p,0.).rgb*(1.+faixas*sb.y*.20), tom=mix(vec3(.13,.07,.13),mix(vec3(1.04,.60,.34),vec3(1.),smoothstep(.45,1.,dia)),smoothstep(0.,.75,dia)); vec3 bg=k*tom;
  if(ceu>0.){ float y=p.y/CT.y; vec3 s=mix(vec3(.010,.006,.030),vec3(.10,.022,.045),smoothstep(.1,.9,y))+vec3(.95,.26,.07)*exp(-pow((y-1.09)/.17,2.))*.40; for(int i=0;i<2;i++){ float q=i==0?9.:19.; vec2 g=p/q, id=floor(g)+float(i)*50.+7., h=h2(id); float l=length((fract(g)-.2-.6*h)*q); s+=vec3(.9,.92,1.)*smoothstep(.95,0.,l)*pow(fract(h.x*17.3+h.y*5.1),8.)*(.65+.35*sin(gt*4.+h.x*40.))*1.3*(1.-y*.7); } bg=mix(bg,s,ceu); }
  float ap=smoothstep(2.6,1.7,abs(fase))*(1.-volta); bg=mix(bg,face,lua*max(ap*.97,0.)); vec3 fim=bg*(1.-cor*.55)+cor; float alfa=1.;
  if(volta>0.){ float fr=length(p-c-vec2(cos(anelA),sin(anelA))*R0)-volta*560., z=smoothstep(60.,-60.,fr); alfa=1.-z; fim=bg*alfa+cor*(1.-volta)*max(alfa,exp(-volta*13.))+vec3(1.,.62,.30)*exp(-abs(fr)/42.)*.55*(1.-volta); }
  o=vec4(fim,alfa);
}`

export const SELO = `
uniform sampler2D selo; uniform float risca, coluna, giro, raio, vira, nucleo, carga, dispara, noite, clarao, onda, ondaF, rev; uniform vec2 treme, cb;
vec3 aro(vec2 p, vec2 c, float S, float til, float ang, float dentro, float persp){ vec2 d=(p-c)/vec2(S,S*til); d.x*=1.+d.y*persp; float l=length(d); if(l>1.) return vec3(0); d=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*d; vec4 x=texture(selo,d*.5+.5); return x.rgb*x.a*smoothstep(dentro,dentro+.03,l); }
float faisca(vec2 p, vec2 a, vec2 b, float s, float amp){ vec2 d=b-a; float L=length(d); d/=L; vec2 r=p-a; float u=dot(r,d), w=dot(r,vec2(-d.y,d.x)), k=clamp(u/L,0.,1.), e=sin(k*3.14159); w+=((n(vec2(u*.045+s*3.1,s))-.5)*amp+(n(vec2(u*.17,s*1.7+4.))-.5)*amp*.38+(n(vec2(u*.6,s+9.))-.5)*amp*.10)*min(1.,e*2.5); return (exp(-abs(w)/.62)*1.5+exp(-abs(w)/5.)*.26)*step(0.,u)*step(u,L); }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw+treme; vec3 luz=vec3(0); float q=floor(t*16.); vec2 dc=p-cb; float lc=length(dc)+.001; vec2 uc=dc/lc;
  vec3 bg=carta(p,0.).rgb; bg=mix(bg,bg*vec3(.30,.17,.09)*.5,noite); bg*=1.-noite*.6*smoothstep(80.,300.,length(p-vec2(149.,250.))); bg*=1.-.7*carga;
  // cinco círculos: o do chão risca-se, os outros sobem dele, e no fim viram-se todos de frente e encaixam
  for(int k=0;k<5;k++){ float fk=float(k), sobe=clamp(coluna*5.-fk+1.,0.,1.); if(k>0&&sobe<=0.) continue; sobe=1.-pow(1.-sobe,3.);
    float vk=clamp(vira*1.6-fk*.15,0.,1.); vk=vk*vk*(3.-2.*vk); float ov=vk+sin(vk*3.14159)*.16*vk, dk=clamp(dispara*1.65-fk*.13,0.,1.);
    float y=388.-(k==0?0.:fk*66.*sobe+(1.-sobe)*-8.), S=k==0?158.:mix(150.,136.-fk*13.+(k==3?16.:0.),sobe), til=.27+fk*.018; y=mix(y,cb.y,ov); S=mix(S,205.*pow(.715,fk),ov)*(1.-carga*(.16+.05*fk)); til=mix(til,1.,vk);
    float an0=giro*(k%2==0?1.:-1.35)*(1.+fk*.16)+fk; vec3 a=vec3(0); if(dk>0.){ for(int j=0;j<4;j++){ float z=1.+dk*dk*(7.+float(j)*.9); a+=aro(p,vec2(149.,y),S*z,til,an0,.735,0.); } a*=.34*(1.-dk); } else a=aro(p,vec2(149.,y),S,til,an0,mix(k==0?0.:.52,.735,vk),.13*(1.-vk));
    if(k==0&&risca<1.){ vec2 d=(p-vec2(149.,y))/vec2(S,S*til); float an=atan(d.x,-d.y)/6.28318+.5, f=risca*1.04; a*=smoothstep(f,f-.03,an); luz+=vec3(1.8,1.2,.5)*exp(-abs(an-f)*70.)*smoothstep(1.08,.9,length(d))*smoothstep(.2,.7,length(d))*step(risca,.995)*step(.001,risca)*1.2; }
    luz+=a*mix(vec3(1.35,1.,.62),vec3(1.25,.66,.24),vk)*(k==0?1.15:.95*sobe)*(1.+1.6*exp(-pow((coluna*5.-fk-.1)/.22,2.))*step(.5,fk)+1.5*exp(-pow((vira*1.6-fk*.15-1.)/.09,2.))-.12*nucleo+.30*carga*float(k==4||k==2)); }
  // coluna de luz com riscos a subir
  float dx=abs(p.x-149.); if(coluna*(1.-vira)>0.){ float lg=mix(5.,44.,coluna*coluna)*(1.-.7*vira), ri=n(vec2(p.x*.13,p.y*.013+t*5.5))*.6+n(vec2(p.x*.31,p.y*.03+t*9.))*.4, pe=smoothstep(404.,372.,p.y), co=coluna*(1.-vira); luz+=co*pe*(vec3(1.35,.62,.16)*exp(-dx*dx/(lg*lg))*(.22+1.25*ri*ri)+vec3(1.5,1.15,.7)*exp(-dx/(lg*.22))*(.30+.6*ri)); luz+=co*vec3(1.2,.5,.12)*exp(-pow((p.y-388.)/26.,2.))*exp(-dx/95.)*.75; }
  // o núcleo: um redemoinho de ouro dentro do círculo mais pequeno, com raios de luz a varrer o cartão
  if(nucleo>0.){ float Rp=(40.+10.*nucleo)*(1.-carga*.62), lg=log(lc), gi=-lg*2.1-t*(5.+4.*nucleo); vec2 w=mat2(cos(gi),sin(gi),-sin(gi),cos(gi))*uc; float f=n(w*2.6+vec2(lg*1.5+t*2.,0.))*.55+n(w*6.5+vec2(0.,lg*3.+t*4.))*.45, po=smoothstep(Rp,Rp*.80,lc)*nucleo; luz*=1.-po*.75; luz+=po*(vec3(1.5,.60,.10)*pow(f,2.)*2.6+vec3(1.7,1.3,.8)*exp(-lc/(Rp*.30))*1.5)+vec3(1.6,.95,.35)*exp(-abs(lc-Rp)/2.2)*nucleo*1.1;
    float ra=pow(n(uc*5.+vec2(t*.5,0.))*.55+n(uc*13.-vec2(0.,t*.7))*.45,3.4)*3.4; luz+=nucleo*(vec3(1.3,.62,.16)*ra*exp(-lc/130.)*(.42+.75*carga)*smoothstep(Rp*.6,Rp*1.6,lc)+vec3(1.2,.42,.07)*exp(-lc/42.)*.42);
    luz+=carga*(vec3(2.6,2.3,1.8)*exp(-lc*lc/(50.+260.*carga))*1.3+vec3(1.9,1.3,.6)*(exp(-abs(dc.y)/1.1)*exp(-abs(dc.x)/(40.+130.*carga))+exp(-abs(dc.x)/.9)*exp(-abs(dc.y)/(30.+70.*carga))*.7)); }
  if(raio>0.) for(int i=0;i<9;i++){ float fi=float(i), s=n(vec2(q*1.31+fi*3.7,fi*7.9)); if(s>raio*.62) continue; float la=i%2==0?1.:-1., h=n(vec2(q*2.1,fi*4.4)); vec2 a, b; if(vira<.6){ float y0=388.-66.*floor(s*61.-4.*floor(s*15.25)); a=vec2(149.+la*(40.+30.*h),y0); b=vec2(149.+la*(150.+60.*s),y0-120.+260.*h); } else { float an=fi*.698+h*1.6+s*9.; a=cb+vec2(cos(an),sin(an))*(52.+40.*s); an+=(h-.5)*1.1; b=cb+vec2(cos(an),sin(an))*(190.+90.*h); } luz+=(vec3(1.4,1.1,.62)*faisca(p,a,b,q+fi*13.,46.))*1.15; }
  // o disparo na tua direção
  if(dispara>0.){ float Rb=pow(dispara,1.5)*620.+8., gi=n(uc*3.)*.2, st=pow(n(uc*21.+gi)*.55+n(uc*55.)*.45,2.4)*3.2, co=n(vec2(lc*.022-t*16.,n(uc*9.)*20.)); float de=smoothstep(Rb+26.,Rb-50.,lc), fo=1.-smoothstep(.55,1.,dispara); luz+=fo*(vec3(1.9,.92,.26)*st*st*(.35+1.1*co)*de*1.05+vec3(2.3,1.8,1.1)*exp(-lc/(20.+74.*dispara))*1.5*(1.-dispara*.6)+vec3(1.9,1.3,.6)*exp(-abs(lc-Rb)/(4.+30.*dispara))*1.2); }
  if(onda>0.){ float z=lc-onda; luz+=ondaF*(vec3(1.7,1.2,.6)*exp(-abs(z)/3.)+vec3(1.2,.5,.12)*exp(-abs(z)/(z<0.?34.:9.))*.6); }
  vec3 cor=1.-exp(-luz*1.2); float alfa=1.; bg*=1.-min(max(cor.r,cor.g),1.)*.6;
  if(rev>0.){ float an=n(uc*3.)*.6+n(uc*9.)*.4, z=lc-rev*560.-(an-.5)*50., fo=1.-smoothstep(.4,1.,rev); alfa=smoothstep(-90.,-10.,z); cor=cor*alfa*(1.-rev)+fo*(vec3(1.,.90,.66)*exp(-abs(z)/3.)*1.2+vec3(1.,.55,.14)*exp(-abs(z)/(z<0.?40.:14.))*.85); }
  cor+=vec3(1.,.70,.32)*clarao*alfa*exp(-lc*lc/26000.); o=vec4(bg*alfa+cor,alfa);
}`

export const DRAGAO = `
uniform sampler2D cima, baixo; uniform float hs, abre, olhos, vulto, lava, goela, noite, fogo, frente, volta, inc, rola, calor; uniform vec2 hp, boca, treme;
vec4 peca(sampler2D s, vec2 u){ vec2 b=step(vec2(0),u)*step(u,vec2(1)); return texture(s,clamp(u,0.,1.),-.4)*b.x*b.y; }
float brasa(vec3 c){ return smoothstep(.42,.74,c.r-c.b); }
// fogo visto de frente: camadas de ruído que crescem na tua direção
float chama(vec2 d){ float s=0.; for(int j=0;j<3;j++){ float f=fract(t*1.25+float(j)/3.), z=exp(mix(1.35,-1.25,f)); vec2 q=d*.021*z+float(j)*17.3; vec2 w=vec2(n(q*1.4+vec2(t*.9,0.)),n(q*1.4+vec2(5.2,-t*.8)))-.5; s+=fbm(q*1.15+w*1.9)*sin(f*3.14159); } return s/1.93; }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw+treme;
  // o ar treme com o calor
  vec2 on=(vec2(n(p*.05+vec2(0.,t*2.6)),n(p*.05+vec2(9.,t*2.9)))-.5)*7.*calor*smoothstep(60.,420.,p.y);
  vec3 bg=carta(p+on,0.).rgb; bg=mix(bg,vec3(dot(bg,vec3(.3,.5,.2)))*vec3(.34,.20,.15),noite*.7); bg*=1.-.93*noite;
  float fu=fbm(p*.011+vec2(t*.10,t*.24))*.6+fbm(p*.026+vec2(-t*.16,t*.42))*.4;
  bg+=noite*vec3(.20,.105,.075)*pow(fu,2.1)*(.55+1.3*goela+.7*lava);
  // cabeça e maxilar, no espaço do desenho (1000 px de largura)
  vec2 d=(p-hp); d=mat2(cos(rola),sin(rola),-sin(rola),cos(rola))*d; d*=1.+inc*d.y/300.; vec2 h=d/hs*1000.+vec2(500.,560.);
  float y0=590.+45.*abre, sy=.80+.52*abre; vec4 a=peca(baixo,vec2((h.x-97.)/807.,(h.y-y0)/(567.*sy))), b=peca(cima,h/vec2(1000.,1037.)); a.rgb/=max(a.a,.004); b.rgb/=max(b.a,.004); a.b=min(a.b,a.g*1.10+.01); b.b=min(b.b,b.g*1.10+.01);
  vec2 bo=(h-vec2(500.,830.+110.*abre))/vec2(210.,150.+90.*abre); float gl=exp(-dot(bo,bo));
  vec2 e1=(h-vec2(343.,494.))/vec2(62.,44.), e2=(h-vec2(661.,494.))/vec2(62.,44.); float ol=exp(-pow(dot(e1,e1),1.3))+exp(-pow(dot(e2,e2),1.3));
  // sai do fumo: aparece primeiro o focinho e só depois os chifres
  float vis=smoothstep(0.,.28,vulto*1.5-length((h-vec2(500.,600.))/vec2(760.,720.))*.75-(fu-.5)*1.1), pul=.78+.22*sin(t*5.+h.y*.012);
  vec3 cj=a.rgb*(.16+.62*vis)*vec3(1.,.93,.9)+a.rgb*brasa(a.rgb)*lava*pul*.7; cj+=vec3(1.7,.62,.12)*goela*gl*(.35+a.rgb)*1.5;
  vec3 cb=b.rgb*(.10+.72*vis)*vec3(1.,.95,.93)+b.rgb*brasa(b.rgb)*lava*pul*.75; cb+=b.rgb*vec3(1.6,.62,.18)*goela*exp(-length((h-vec2(500.,880.))/vec2(420.,300.)))*2.1; cb+=b.rgb*ol*olhos*1.2*smoothstep(.2,.5,b.r-b.b);
  vec3 c=bg; float aj=a.a*vis, ab=b.a*vis; c=mix(c,cj,aj); c=mix(c,cb,ab);
  // no escuro só se veem os olhos
  float so=ol*olhos*smoothstep(.22,.55,b.r-b.b)*b.a; c=mix(c,b.rgb*1.35,so*(1.-vis)); c+=vec3(1.3,.42,.06)*olhos*(exp(-length(e1)*1.5)+exp(-length(e2)*1.5))*.34;
  // fumo que passa à frente
  float ff=fbm(p*.014+vec2(-t*.13,t*.33)+4.); c=mix(c,vec3(.105,.062,.05)*(1.+2.2*goela),noite*smoothstep(.50,.82,ff)*(.62-.36*vis)*(1.-fogo));
  // a goela acende antes do sopro
  c+=vec3(1.9,1.05,.34)*goela*goela*exp(-length((p-boca)/vec2(1.,.8))/(13.+15.*goela))*1.1+vec3(1.2,.36,.06)*goela*exp(-length(p-boca)/72.)*.42;
  float alfa=1.;
  if(fogo>0.||volta>0.){
    vec2 dm=p-boca; float l=length(dm), rz=(n(dm/(l+.01)*3.1+t*1.5)-.5); float s=chama(dm), env=smoothstep(frente*(1.+rz*.9)+46.,frente*(1.+rz*.9)-60.,l);
    float jorro=exp(-l/(22.+frente*.075)); float v=((s-.40)*2.75+.62*jorro+.05)*env*fogo;
    vec2 ud=dm/(l+.01); float ri=n(ud*7.+vec2(t*.6,0.))*.6+n(ud*17.-vec2(0.,t*.9))*.4, lin=n(vec2(ri*9.,l*.018-t*7.)); v+=env*fogo*(ri-.5)*.75*(.4+lin)*smoothstep(20.,120.,l);
    vec3 fg=vec3(.62,.07,.01)*smoothstep(0.,.22,v)+vec3(1.35,.40,.05)*smoothstep(.16,.52,v)+vec3(.75,.80,.22)*smoothstep(.48,.95,v)+vec3(.4,.9,1.1)*smoothstep(.92,1.5,v); float fa=smoothstep(0.,.24,v);
    // o fogo consome a cena e o cartão volta por entre as brasas
    float q=fbm(p*.017+3.)*.62+n(p*.09)*.10+(1.-p.y/438.)*-.34+.34, k=volta*1.32-q; float ab2=smoothstep(.0,.035,k);
    c=mix(c,fg,fa); 
    if(volta>0.){ float bo2=exp(-abs(k)/.020), br=exp(-max(k,0.)/.085)*step(0.,k), cz=exp(-max(k,0.)/.20)*step(0.,k), pi=n(p*.33+t*.8);
      c=c*(1.-ab2)+vec3(2.2,1.05,.28)*bo2+vec3(1.3,.32,.05)*br*(.35+pi)*(1.-.4*volta); alfa=max(1.-ab2,cz*.86); alfa=max(alfa,min(1.,bo2+br*.7)); }
  }
  c=1.-exp(-max(c,0.)*1.12); o=vec4(min(c,vec3(alfa)),alfa);
}
`

export const ASAS = `
uniform float noite, nucleo, pulso, aureola, raios, abre, nuvem, incl; uniform vec2 cb;
float anel(float l, float r, float w){ return exp(-abs(l-r)/w); }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw; vec2 d=p-cb; float l=length(d)+.001; vec2 u=d/l;
  vec3 bg=carta(p,0.).rgb; float y=p.y/438.;
  vec3 ceu=mix(vec3(.030,.040,.105),vec3(.20,.115,.060),smoothstep(.25,1.05,y+.10*sin(p.x*.012))); ceu+=vec3(.34,.20,.07)*nucleo*exp(-l/170.);
  vec2 g=floor(p/3.4); vec2 q=h2(g*1.7+3.); float es=step(.975,q.x)*exp(-dot(fract(p/3.4)-.5,fract(p/3.4)-.5)*22.)*(.4+.6*sin(t*(2.+q.y*3.)+q.y*40.))*(1.-smoothstep(.35,.75,y)); ceu+=vec3(.95,.88,.75)*max(es,0.)*.8;
  // raios de luz que rodam devagar
  float a=n(u*4.2+vec2(t*.16,-t*.11))*.55+n(u*11.-vec2(t*.10,t*.2))*.45; ceu+=raios*vec3(1.25,.78,.30)*pow(a,3.2)*2.6*exp(-l/190.)*smoothstep(8.,60.,l);
  // mar de nuvens por baixo, com a luz por cima
  float h=0., dz=0.; for(int i=0;i<4;i++){ float fi=float(i), yy=(p.y-(330.+fi*26.-18.*nuvem))/(30.+fi*7.); float f=fbm(vec2(p.x*(.017-.002*fi)+t*(.05+.03*fi)+fi*7.,fi*3.1+t*.05)); float k=smoothstep(-.25,.45,yy+(f-.5)*2.3); float topo=k*(1.-smoothstep(.0,1.1,yy+(f-.5)*2.3)); vec3 cn=mix(vec3(.10,.075,.12),vec3(1.05,.72,.40),topo*(.35+.85*nucleo)*exp(-abs(p.x-cb.x)/(150.-15.*fi)))*(.62+.13*fi); ceu=mix(ceu,cn,k*.85*nuvem); }
  vec3 c=mix(bg,ceu,noite);
  // a auréola: dois aros gravados, inclinados, a rodar um contra o outro
  vec2 e=d/vec2(1.,incl); float le=length(e)+.001, an=atan(e.y,e.x); float r0=46.+3.*pulso; float cr=0.;
  cr+=anel(le,r0,.75)*1.5+anel(le,r0,5.)*.35; cr+=anel(le,r0+9.,.5)*.9; float tr=smoothstep(.55,.9,sin(an*24.+t*1.3))*smoothstep(1.6,.6,abs(le-r0-4.5)/2.2); cr+=tr*1.1;
  float rai=pow(max(0.,cos(an*6.-t*.7)),26.); cr+=rai*smoothstep(r0+8.,r0+12.,le)*(1.-smoothstep(r0+12.,r0+30.,le))*1.3; float rab=pow(max(0.,cos(an*6.-t*.7+3.1416)),40.); cr+=rab*smoothstep(r0+8.,r0+12.,le)*(1.-smoothstep(r0+12.,r0+20.,le))*1.1;
  c+=aureola*vec3(1.55,1.12,.52)*cr;
  c+=nucleo*(vec3(1.9,1.55,1.05)*exp(-l*l/(90.+420.*pulso))*1.25+vec3(1.35,.80,.30)*exp(-l/(26.+18.*pulso))*.75);
  c+=pulso*vec3(1.6,1.15,.6)*(exp(-abs(d.x)/1.3)*exp(-abs(d.y)/150.)*.8+exp(-abs(d.y)/1.2)*exp(-abs(d.x)/90.)*.5);
  c=1.-exp(-c*1.15); o=vec4(c,1.);
}
`

export const COFRE = `
uniform float noite, luz, feixe, fresta, alt, po; uniform vec2 cb;
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw; vec3 bg=carta(p,0.).rgb; vec2 d=p-cb; float l=length(d)+.001;
  vec3 c; float hz=318.;
  if(p.y<hz){ // parede de pedra
    vec2 g=p/vec2(46.,25.); float li=floor(g.y); g.x+=.5*mod(li,2.); vec2 id=floor(g), f=fract(g); float jx=min(f.x,1.-f.x)*46., jy=min(f.y,1.-f.y)*25.; float junta=smoothstep(.4,2.4,min(jx,jy)+n(p*.35)*1.6-.6);
    float tom=.55+.45*h2(id+.5).x; float gr=n(p*.23)*.5+n(p*.71)*.5; float bis=smoothstep(3.6,1.6,min(jx,jy))*step(1.,junta)*step(f.y,.5);
    c=vec3(.060,.052,.066)*(tom*.8+.35*gr)*(.32+.68*junta)+vec3(.035,.028,.03)*bis;
    float lw=(.10+1.7*luz)*exp(-l/125.)+.65*fresta*exp(-l/70.); c+=vec3(1.0,.58,.20)*lw*(.16+.34*tom*gr)*(.3+.7*junta);
    c+=vec3(.045,.055,.10)*smoothstep(260.,0.,p.y)*(.5+.5*gr)*junta;
  } else { // chão, em perspetiva
    float y=p.y-hz+14.; vec2 q=vec2((p.x-149.)/y*3.2,96./y); vec2 f=fract(q), id=floor(q); float w=fwidth(q.y)+.02; float ju=smoothstep(.0,.05+w,min(min(f.x,1.-f.x),min(f.y,1.-f.y)*2.6)); float tom=.6+.4*h2(id+9.).x;
    c=vec3(.052,.043,.052)*(tom+.3*n(q*7.))*(.35+.65*ju); float lc=(.12+1.5*luz)*exp(-length((p-vec2(149.,372.))*vec2(.62,1.25))/95.); c+=vec3(1.0,.60,.22)*lc*(.14+.42*tom*n(q*5.))*(.3+.7*ju);
    c*=1.-.82*exp(-pow(length((p-vec2(149.,356.))*vec2(1./(128.-.12*alt),1./(17.+.02*alt))),4.))*clamp(1.-alt/260.,0.,1.);
  }
  c*=.55+.45*smoothstep(330.,120.,length((p-vec2(149.,235.))*vec2(1.25,.85)));
  // feixes a sair da boca do cofre
  vec2 e=p-vec2(149.,cb.y+82.); float a=atan(e.x,-e.y); float le=length(e); float bo=smoothstep(cb.y+16.,cb.y-26.,p.y);
  float ra=n(vec2(a*7.+t*.35,t*.25))*.6+n(vec2(a*19.-t*.5,4.+t*.3))*.4; float cone=smoothstep(.98,.30,abs(a)); vec3 fx=vec3(1.45,.92,.36)*pow(ra,2.4)*3.1*cone*exp(-max(0.,le-70.)/230.); fx+=vec3(1.2,.74,.28)*cone*.30*exp(-max(0.,le-70.)/150.); c+=fx*feixe*bo*(.75+.5*n(p*.02-vec2(0.,t*.4)));
  c+=vec3(1.7,1.15,.5)*feixe*exp(-length(d*vec2(.55,1.5))/34.)*1.1;
  // pó levantado pela queda
  if(po>.001){ float k=1.-po; float ro=30.+190.*sqrt(k); vec2 z=(p-vec2(149.,356.))*vec2(1.,2.3+1.2*k); float f=fbm(p*.030-vec2(0.,t*.5)); float an=exp(-pow((length(z)-ro)/(26.+58.*k),2.)); c+=vec3(.36,.28,.22)*an*po*(f*1.7-.35)*step(0.,f*1.7-.35)*1.4; }
  c=1.-exp(-c*1.35); o=vec4(mix(bg,c,noite),1.);
}
`

export const MOLDURA = `
uniform sampler2D fig; uniform vec2 tam, tela; uniform vec3 alto; uniform vec4 oco; uniform float modo, forma, folga, fase;
// a figura estica ou encolhe com a altura do cartão: quase só a meio dos lados, para os cantos ficarem como foram desenhados
float altura(float y){ float v=(y-alto.x)/alto.y, u=1.-alto.z, l=oco.w-oco.y, fora=alto.y/(l*u); return v<0.?oco.y+(y-alto.x)/fora:v>1.?oco.w+(y-alto.x-alto.y)/fora:oco.y+l*(v-alto.z*sin(6.28318*v)/6.28318); }
// distância à beira do buraco: 0 na beira, a crescer para fora
float beira(vec2 p){ if(forma>.5) return length(p-oco.xy)-oco.z; vec2 c=(oco.xy+oco.zw)*.5, m=(oco.zw-oco.xy)*.5-26.; vec2 q=abs(p-c)-m; return length(max(q,0.))+min(max(q.x,q.y),0.)-26.; }
vec4 f0(vec2 p, float lod){ vec2 u=p/tam; vec2 b=step(vec2(0),u)*step(u,vec2(1)); vec4 c=textureLod(fig,clamp(u,0.,1.),lod); c.a*=b.x*b.y; return c; }
vec4 fn(vec2 p){ vec2 u=p/tam; vec2 b=step(vec2(0),u)*step(u,vec2(1)); vec4 c=texture(fig,clamp(u,0.,1.),-.4); c.a*=b.x*b.y; return c; }
// pontos soltos que andam: cel = tamanho da malha, vel = velocidade
vec3 solto(vec2 p, float cel, vec2 vel, float tam0, float dens){ vec2 q=p/cel-vel*t; q.x+=.35*sin(q.y*2.1+t*.7); vec2 id=floor(q), f=fract(q)-.5; vec2 r=h2(id*1.31+fase*7.+cel); vec2 r2=h2(id*2.17+31.+fase); vec2 j=(r-.5)*.62+.10*vec2(sin(t*1.7+r2.x*30.),cos(t*1.3+r2.y*30.)); float l=length(f-j)*cel; float v=step(1.-dens,r2.x); float pisca=.55+.45*sin(t*(3.+4.*r.y)+r.x*40.); return vec3(v*exp(-l*l/(tam0*tam0*(.4+r.y)))*pisca, r2.y, l*v+(1.-v)*99.); }
void main(){
  float s=forma>.5?.62:1.; vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*tela; p=vec2(p.x-folga,altura(p.y)); float d=beira(p); vec2 q=p; vec2 cc=forma>.5?oco.xy:(oco.xy+oco.zw)*.5; float an=atan(p.y-cc.y,p.x-cc.x);
  vec4 c; vec3 ad=vec3(0.); float halo=0.; for(int i=0;i<8;i++){ float a=float(i)*.785+.4; halo+=f0(p+vec2(cos(a),sin(a))*34.*s,4.).a; } halo/=8.;
  if(modo<.5){ // chamas: a pedra fica quieta, o fogo sobe
    float k=smoothstep(8.*s,85.*s,abs(d-34.*s)); vec2 w=vec2(n(vec2(p.x*.018/s,p.y*.016/s+t*2.3))-.5,n(vec2(p.x*.022/s+9.,p.y*.020/s+t*2.9))-.5); q+=w*vec2(30.,38.)*s*(.18+k); q.y+=smoothstep(30.*s,170.*s,d)*13.*s*sin(t*2.1+p.x*.03/s);
    c=fn(q); float br=smoothstep(.25,.75,c.r-c.b); c.rgb*=1.+br*(.34*n(vec2(p.x*.03/s,p.y*.02/s+t*3.4))-.05); ad+=vec3(1.,.36,.07)*halo*(.30+.16*n(vec2(t*3.,fase*9.))); vec3 b=solto(p,120.*s,vec2(.0,-1.25),5.*s,.55); ad+=vec3(1.7,.85,.28)*b.x*smoothstep(-20.*s,20.*s,d); }
  else if(modo<1.5){ // chifres de ouro: um reflexo corre pelo metal
    c=fn(q); float x=dot(p/tam,normalize(vec2(.55,1.))); float z=fract(t*.19+fase)*2.6-.6; float fx=exp(-pow((x-z)/.055,2.))+.45*exp(-pow((x-z+.13)/.022,2.)); float lu=dot(c.rgb,vec3(.4,.5,.1)); c.rgb*=1.+.10*sin(t*1.1+x*7.); c.rgb+=vec3(1.25,1.0,.58)*fx*(.18+lu*1.15); vec3 b=solto(p,170.*s,vec2(.0,-.10),6.*s,.42); ad+=vec3(1.5,1.12,.5)*b.x*step(.35,halo)*.9; }
  else if(modo<2.5){ // dragão: respira, a cauda mexe e o fogo corre-lhe por dentro
    float k=smoothstep(30.*s,120.*s,d); vec2 fo=normalize(p-cc+.001); q-=fo*(3.4*s*sin(t*1.7+an*2.)+5.*k*s*sin(t*1.7-.6)); float cauda=smoothstep(oco.w+(forma>.5?0.:20.),tam.y,p.y)*(forma>.5?smoothstep(.62,.95,p.y/tam.y):1.); q+=vec2(9.*sin(t*1.5+p.y*.016),13.*sin(t*1.5+p.x*.014))*cauda*s;
    c=fn(q); float br=smoothstep(.16,.52,c.r-c.b)*smoothstep(.20,.5,c.r); float on=pow(.5+.5*sin(an*2.-t*2.2+fase),3.); c.rgb=mix(c.rgb,c.rgb*vec3(1.55,1.25,1.),br*on)+vec3(.95,.38,.08)*br*on*.55; ad+=vec3(1.,.34,.07)*halo*(.07+.17*on); vec3 b=solto(p,150.*s,vec2(.06,-.75),4.6*s,.40); ad+=vec3(1.7,.72,.22)*b.x*smoothstep(-10.*s,20.*s,d); }
  else if(modo<3.5){ // gelo: cintila, deita frio para baixo
    c=fn(q); float x=dot(p/tam,normalize(vec2(1.,.5))); float z=fract(t*.15+fase)*2.8-.7; float fx=exp(-pow((x-z)/.07,2.)); float lu=dot(c.rgb,vec3(.3,.5,.2)); c.rgb+=vec3(.75,.95,1.1)*fx*smoothstep(.45,.95,lu)*.75; vec3 b=solto(p,105.*s,vec2(0.),6.5*s,.6); float cin=pow(b.x,1.4)*smoothstep(.62,.95,lu)*c.a; ad+=vec3(1.3,1.5,1.7)*cin; vec2 g=p/s; float ne=fbm(vec2(g.x*.012,g.y*.016-t*.55))*smoothstep(oco.w-30.*s,oco.w+110.*s,p.y+(forma>.5?oco.z*.75+oco.y-oco.w:0.))*smoothstep(tam.y+folga,tam.y-120.*s,p.y); ne=max(ne-.40,0.)*1.3*smoothstep(-10.*s,50.*s,d)*smoothstep(-folga,60.*s,p.x)*smoothstep(tam.x+folga,tam.x-60.*s,p.x); ad+=vec3(.62,.80,.95)*ne*.9; vec3 fl=solto(p,140.*s,vec2(.08,.42),4.4*s,.5); ad+=vec3(.95,1.05,1.15)*fl.x*smoothstep(0.,20.*s,d); ad+=vec3(.30,.55,.80)*halo*.13; }
  else if(modo<4.5){ // ramos: o vento passa e as folhas mexem
    float ven=.45+.55*n(vec2(t*.35-p.x*.0016,fase*5.+p.y*.0013)); float k=smoothstep(12.*s,95.*s,abs(d-30.*s)); vec2 w=vec2(sin(t*2.3+p.y*.024/s+n(p*.012/s)*7.),cos(t*1.9+p.x*.026/s+n(p*.013/s+4.)*7.)); q+=w*vec2(8.,6.)*s*k*ven+vec2(5.*sin(t*.9+p.y*.004),0.)*k*s;
    c=fn(q); c.rgb*=1.+.10*sin(t*1.3+p.x*.012+p.y*.009); vec3 b=solto(p,190.*s,vec2(.05,-.06),8.*s,.46); ad+=vec3(1.25,1.35,.45)*b.x*smoothstep(-6.*s,24.*s,d)*.9; vec3 pe=solto(p+vec2(26.*sin(t*.8+p.y*.01),0.),230.*s,vec2(.12,.26),1.,.40); float pt=smoothstep(9.5*s,7.*s,pe.z*(1.+.6*sin(t*2.+pe.y*20.))); if(pt>c.a&&d>-10.*s){ c.rgb=mix(vec3(.98,.80,.72),vec3(1.,.93,.80),pe.y); c.a=max(c.a,pt*.92); } }
  else { // tentáculos: ondulam, com bolhas a subir
    float k=smoothstep(26.*s,105.*s,abs(d-22.*s)); vec2 w=vec2(sin(t*1.25+p.y*.017/s+fase*6.)+.5*sin(t*2.1+p.y*.031/s),cos(t*1.05+p.x*.016/s)+.5*sin(t*1.7+p.x*.029/s)); q+=w*vec2(15.,12.)*s*k; c=fn(q); float az=smoothstep(.02,.16,c.g-c.r); float lu=dot(c.rgb,vec3(.3,.5,.2)); float mo=pow(n(p*.022/s+vec2(t*.5,-t*.35))*.6+n(p*.045/s-vec2(t*.4,t*.6))*.4,3.); c.rgb+=vec3(.40,.85,.85)*mo*az*(.25+lu)*1.7;
    for(int i=0;i<2;i++){ float ce=(i==0?115.:170.)*s; vec3 b=solto(p+float(i)*61.,ce,vec2(.0,-.42-.16*float(i)),1.,.42); float ra=(5.+7.*b.y)*s; float an2=smoothstep(2.6*s,0.,abs(b.z-ra))*.85+smoothstep(ra,0.,b.z)*.13; ad+=vec3(.55,.92,.98)*an2*smoothstep(0.,25.*s,d)*.8; } ad+=vec3(.10,.45,.45)*halo*.10; }
  vec3 co=clamp(c.rgb,0.,1.)*c.a; ad=1.-exp(-ad*1.1); vec2 be=min(p+folga,tam+folga-p); ad*=smoothstep(0.,folga*1.25,min(be.x,be.y)); float la=max(ad.r,max(ad.g,ad.b)); o=vec4(co+ad*(1.-co*.55),min(1.,c.a+la*(1.-c.a)));
}
`
