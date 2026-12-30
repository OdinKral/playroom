/* A shadow that breakdances. A 3D skeleton: each move says where hips, chest, hands and feet are at a given beat;
   elbows and knees are solved so bones never stretch. x right, y up, z toward us; one unit is a metre. One beat = one of his steps. */
(()=>{
const S=Math.sin,C=Math.cos,PI=Math.PI,TAU=2*PI,mix=(a,b,u)=>a+(b-a)*u,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ez=u=>{u=cl(u);return u*u*(3-2*u)};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),len=a=>Math.hypot(...a),nor=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],lp=(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u)],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const TH=.46,SH=.45,UA=.3,FA=.29,TOR=.5;
/* two bones from a to t, the joint pushed toward `pole` */
const bend=(a,t,l1,l2,pole)=>{let d=sub(t,a),L=len(d);const M=(l1+l2)*.995;if(L>M){t=add(a,nor(d),M);d=sub(t,a);L=M}L=Math.max(L,.12);const n=nor(d),x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));let p=add(pole,n,-dot(pole,n));if(len(p)<1e-3)p=[0,0,1];return[add(add(a,n,x),nor(p),h),t]};
const ring=(a,r,y=0)=>[C(a)*r,y,S(a)*r];
/* ---- the moves: u counts beats since the move began. P hips, K chest top, D head direction, sh/hp the line across shoulders and hips, h hands, f feet, kn/el which way joints point ---- */
const M={
top(u){const k=Math.floor(u),w=u-k,s=k%2?1:-1,out=S(PI*ez(w)),b=.035*C(TAU*u);const P=[-s*.09*out+.05*S(PI*u),.83+b,0],K=add(P,[s*.17*out,TOR,.1+.06*out]);
 const kick=[-s*.42*out+s*.13*(1-out),.03+.3*out,.12+.42*out],stay=[-s*.15,.03,-.05-.1*out];const arm=q=>q>0?[mix(.55,-.12,out),mix(1.12,1.1,out)-.08*b,mix(.12,.36,out)]:[mix(-.55,.12,out),mix(1.12,1.02,out),mix(.12,.34,out)];
 return{P,K,D:[s*.12*out,1,.18],sh:nor([1,0,-s*.5*out]),hp:nor([1,0,s*.35*out]),h:[add(arm(-1),[P[0],0,0]),add(arm(1),[P[0],0,0])],f:s>0?[kick,stay].map((q,i)=>i?[.15*1,q[1],q[2]]:q):[[-.15,stay[1],stay[2]],kick],kn:[[-.3,0,1],[.3,0,1]],el:[[-1,-.5,-.3],[1,-.5,-.3]]}},
six(u){const n=u*2,th=n/6*TAU-PI/2,c=ring(th,.16),P=[c[0],.4+.05*S(n*PI),c[2]],away=ring(th+PI,.36),K=[away[0],.55+.04*C(n*PI),away[2]];const belly=S(th);
 const ft=o=>{const m=(n+o)/2,k=Math.floor(m),w=ez((m-k)*1.5),a=((k+w)*2-o)/6*TAU-PI/2+(o?.36:-.36),lift=S(PI*w);return add(ring(a,mix(.86,.5,lift)),[0,.03+.13*lift,0])};
 const side=nor([-S(th),0,C(th)]),hv=o=>{const pass=Math.max(0,C(th-(o?0:PI))),b=add(ring(th+PI,.62),side,o?.26:-.26);return[b[0],.02+.75*pass*pass,b[2]]};
 return{P,K,D:nor([away[0]*.9,.75,away[2]*.9]),sh:side,hp:side,h:[hv(0),hv(1)],f:[ft(0),ft(1)],kn:[[0,1,.2*belly],[0,1,.2*belly]],el:[add(side,[0,.2,0],1).map(q=>-q),side]}},
mill(u){const a=-u*PI,ax=nor([C(a),.62+.12*S(2*a),S(a)]),K=add([0,.2,0],ring(a+PI,.13)),P=add(K,ax,TOR),fl=nor([-S(a),0,C(a)]),up=nor(cross(fl,ax)),r=a*1,pr=add(fl.map(q=>q*C(r)),up,S(r)),lg=s=>{const d=nor(add(ax,pr,s*.95)),q=add(P,d,.9);q[1]=Math.max(q[1],.06);return q};
 const sh=nor(add(fl.map(q=>q*C(r)),up,.6*S(r)));return{P,K,D:nor([-ax[0],.12,-ax[2]]),sh,hp:nor(pr),h:[add(add(K,ax,.2),sh,-.12),add(add(K,ax,.26),sh,.12)].map(q=>add(q,[0,.1,0])),f:[lg(-1),lg(1)],kn:[up,up],el:[sh.map(q=>-q),sh]}},
head(u){const a=u*TAU*.8*(1-.045*u),op=.5+.5*S(u*PI/2-1),lean=.05,x=[C(a),0,S(a)],z=[-S(a),0,C(a)],K=[lean*C(a*.5),.36,lean*S(a*.5)],P=[-K[0]*.6,.36+TOR,-K[2]*.6],free=ez(u-1.2)*ez(6.4-u);
 const ft=s=>add(add(P,x,s*mix(.16,.66,op)),add([0,mix(.42,.56,op),0],z,s*mix(.36,.1,op))),hd=s=>lp(add(x.map(q=>q*s*.4),z.map(q=>q*.26)),add([K[0],.42,K[2]],x,s*.56),free);
 return{P,K,D:[0,-1,0],sh:x,hp:x,h:[hd(-1),hd(1)],f:[ft(-1),ft(1)],kn:[add(z,x,-1),add(z,x,1)],el:[add(x.map(q=>-q),z,-.4),add(x,z,-.4)]}},
freeze(u){const s=1+.12*Math.exp(-u*3)*S(u*16),b=.012*S(u*3);return{P:[.14*s,.8+b,0],K:[-.13,.46+b,.05],D:nor([-.7,-.75,.25]),sh:nor([-.45,.55,.7]),hp:nor([.35,.7,.5]),h:[[-.1,.0,.16],[.36,.74,.3]],f:[[.62*s,.62,.36],[-.34*s,1.36+b,-.08]],kn:[[.6,.9,.3],[.9,.7,0]],el:[[-.6,.2,.9],[.2,-.5,.9]]}},
hollow(u){const s=1+.1*Math.exp(-u*3)*S(u*16),b=.012*S(u*3+1);return{P:[-.06,.98+b,-.02],K:[.02,.5+b,.02],D:nor([.12,-.9,.4]),sh:nor([1,.12,.1]),hp:nor([1,-.2,.2]),h:[[-.24,0,.16],[.26,0,.14]],f:[[-.72*s,1.12,.1],[.44*s,1.66,-.26]],kn:[[-.4,1,.5],[-.2,.6,1]],el:[[-1,.1,-.4],[1,.1,-.4]]}},
};
/* six, head and hollow were drawn with left and right swapped, so her face looked away from her knees */
for(const k of['six','head','hollow']){const f=M[k];M[k]=u=>{const p=f(u),r=q=>[q[1],q[0]];return{...p,sh:p.sh.map(v=>-v),hp:p.hp.map(v=>-v),h:r(p.h),f:r(p.f),kn:r(p.kn),el:r(p.el)}}}
/* the set: 32 beats, then round again. A second dancer starts elsewhere in it. */
const SET=[['top',8],['six',6],['freeze',2],['mill',6],['head',6],['hollow',2],['six',2]],ALL=SET.reduce((a,q)=>a+q[1],0),BL=.9;
const lerpPose=(a,b,u)=>{const o={};for(const k in a)o[k]=Array.isArray(a[k][0])?a[k].map((q,i)=>lp(q,b[k][i],u)):lp(a[k],b[k],u);return o};
const at=beat=>{let b=((beat%ALL)+ALL)%ALL,i=0;while(b>=SET[i][1])b-=SET[i++][1];const now=M[SET[i][0]](b);if(b<BL){const p=SET[(i+SET.length-1)%SET.length],old=M[p[0]](p[1]+b*.25);return[lerpPose(old,now,ez(b/BL)),SET[i][0]]}return[now,SET[i][0]]};
/* solve the skeleton into clothes: each part is a chain of round-ended pieces [from, to, thickness, thickness] */
const bones=(p,sway=[0,0,0])=>{const P=p.P,K=add(P,nor(sub(p.K,P)),TOR),sh=nor(p.sh),hp=nor(p.hp),D=nor(p.D),N=add(K,D,.05),H=add(K,D,.215),dn=nor(sub(P,K)),o=[];
 const S2=[-1,1].map(s=>add(add(K,sh,s*.142),dn,.045)),H2=[-1,1].map(s=>add(P,hp,s*.088));let face=cross(sh,D);face=len(face)<.1?[0,0,1]:nor(face);
 [0,1].forEach(i=>{const T=[p.f[i][0],Math.max(.05,p.f[i][1]),p.f[i][2]],[kn,ft]=bend(H2[i],T,TH,SH,p.kn[i]),s=nor(sub(ft,kn));let f=add(p.kn[i],s,-dot(p.kn[i],s));if(ft[1]<.14)f=[f[0],0,f[2]];if(len(f)<.05)f=[0,0,1];f=nor(f);
  const calf=add(lp(kn,ft,.55),sway,.05),cuff=lp(kn,ft,.86);
  o.push({k:'pants',b:[[H2[i],kn,.108,.104],[kn,calf,.104,.118],[calf,cuff,.118,.07]],leg:[H2[i],kn,ft]},{k:'shoe',b:[[add(ft,f,-.035),add(ft,f,.15),.054,.04]]});
  const[el,ha]=bend(S2[i],p.h[i],UA,FA,p.el[i]),w=lp(el,ha,.82);o.push({k:'skin',b:[[S2[i],el,.05,.041],[el,w,.043,.029],[ha,add(ha,nor(sub(ha,el)),.055),.036,.026]]},{k:'band',b:[[w,lp(el,ha,.93),.034,.034]]})});
 const waist=lp(K,P,.62),rib=lp(K,P,.24);
 o.push({k:'pants',b:[[H2[0],H2[1],.108,.108],[add(P,dn,-.05),P,.088,.1]]},{k:'top',b:[[S2[0],S2[1],.056,.056],[add(rib,sh,-.045),add(rib,sh,.045),.088,.088],[K,rib,.075,.1],[rib,waist,.106,.072],[waist,add(P,dn,-.06),.072,.088]]});
 o.push({k:'skin',b:[[N,H,.044,.05],[add(add(H,D,-.075),face,.012),add(H,D,.012),.05,.088]]});
 const cr=add(H,D,.07);o.push({k:'cap',b:[[add(cr,sh,-.036),add(cr,sh,.036),.05,.05],[add(cr,sh,-.02),add(cr,sh,.02),.058,.058],[add(cr,D,.012),add(cr,D,.028),.074,.068]]},{k:'brim',b:[-.05,0,.05].map(q=>[add(add(cr,face,-.08),sh,q),add(add(add(cr,face,-.215),sh,q*.8),D,-.035),.026,.017])});
 return[o,{sh,H,D,face,P,K,back:add(add(H,face,-.095),D,-.005)}]};
/* hair remembers where her head was a moment ago */
const pony=(beat,j)=>{const o=[];let a=j.back,hang=add([0,-1,0],j.face,-.35);for(let i=0;i<5;i++){const old=bones(at(beat-.09*(i+1))[0])[1],d=nor(add(nor(hang),sub(old.back,j.back),2.6)),b=add(a,d,.082);b[1]=Math.max(b[1],.03);o.push([a,b,[.036,.047,.045,.036,.024][i],[.047,.045,.036,.024,.008][i]]);a=b}return{k:'hair',b:o}};
const WEAR={pants:'#1c1538',shoe:'#e9e4d6',top:'#0c5660',skin:'#0c0a12',band:'#ff5a3c',cap:'#c9302c',brim:'#8e1f22',hair:'#07050a'};
const TILT=.3,CT=C(TILT),ST=S(TILT);
function draw(c,beat,x,y,size,o={}){const u=size/1.8,pr=q=>{const f=1+q[2]*.09;return[x+q[0]*u*f*(o.flip||1),y-(q[1]*CT-q[2]*ST)*u*f,q[2],f]};const[p,name]=at(beat),was=at(beat-.12)[0],[parts,j]=bones(p,sub(was.P,p.P).map(q=>q*4));if(!o.plain)parts.push(pony(beat,j));
 const cap=(a,b,r1,r2)=>{const A=pr(a),B=pr(b),R=r1*u*A[3],Q=r2*u*B[3],d=Math.hypot(B[0]-A[0],B[1]-A[1]);c.moveTo(A[0]+R,A[1]);c.arc(A[0],A[1],R,0,TAU);c.moveTo(B[0]+Q,B[1]);c.arc(B[0],B[1],Q,0,TAU);if(d>Math.abs(R-Q)){const g=Math.atan2(B[1]-A[1],B[0]-A[0]),h=Math.acos((R-Q)/d),e=[g-h,g+h];c.moveTo(A[0]+C(e[0])*R,A[1]+S(e[0])*R);c.lineTo(B[0]+C(e[0])*Q,B[1]+S(e[0])*Q);c.lineTo(B[0]+C(e[1])*Q,B[1]+S(e[1])*Q);c.lineTo(A[0]+C(e[1])*R,A[1]+S(e[1])*R);c.closePath()}};
 const z=q=>q.b.reduce((a,b)=>a+b[0][2]+b[1][2],0)/q.b.length;parts.sort((a,b)=>z(a)-z(b));c.save();c.lineJoin='round';
 if(o.paint&&!o.plain&&window.PAINTER){PAINTER.draw(c,parts,pr,u,{...o,frame:Math.floor(beat*7)});c.restore();return name}
 for(const q of parts){c.beginPath();for(const b of q.b)cap(...b);if(o.rim){c.strokeStyle=o.rim;c.lineWidth=Math.max(1.4,u*.022);c.stroke()}c.fillStyle=o.fill||(o.wear||WEAR)[q.k];c.fill('nonzero');if(!o.fill&&q.leg){const[h,k,f]=q.leg.map(pr);c.strokeStyle=o.fold||'rgba(170,150,255,.28)';c.lineWidth=u*.012;c.beginPath();for(const w of[.3,.62,.85]){const x0=mix(k[0],f[0],w),y0=mix(k[1],f[1],w),nx=-(f[1]-k[1]),ny=f[0]-k[0],m=u*.085/(Math.hypot(nx,ny)||1);c.moveTo(x0-nx*m,y0-ny*m);c.quadraticCurveTo(x0+(f[0]-k[0])*.12,y0+(f[1]-k[1])*.12,x0+nx*m*.5,y0+ny*m*.5)}c.stroke()}}
 c.restore();return name}
/* on the street: a pool of light, smears of where the limbs just were, then the shadow itself */
function street(c,beat,x,y,size,flip=1,far=1,wear={},paint=''){if(paint){const b=Math.floor(beat*7)/7;if(paint=='ink'){c.save();c.translate(x,y);c.scale(1,.2);const g=c.createRadialGradient(0,0,4,0,0,size*.42);g.addColorStop(0,'rgba(30,25,35,.42)');g.addColorStop(1,'rgba(30,25,35,0)');c.fillStyle=g;c.fillRect(-size,-size,size*2,size*2);c.restore()}c.save();c.globalAlpha=.16*far;draw(c,b-.3,x,y,size,{flip,paint});c.globalAlpha=.3*far;draw(c,b-.15,x,y,size,{flip,paint});c.restore();return draw(c,b,x,y,size,{flip,paint})}c.save();const u=size/1.8;const g=c.createRadialGradient(0,0,4,0,0,u*1.5);g.addColorStop(0,'rgba(255,214,150,.62)');g.addColorStop(.55,'rgba(255,170,90,.24)');g.addColorStop(1,'rgba(255,150,70,0)');c.save();c.translate(x,y);c.scale(1,.34);c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(-u*1.6,-u*1.6,u*3.2,u*3.2);c.restore();
 const b=c.createRadialGradient(x,y-u*.75,6,x,y-u*.75,u*1.35);b.addColorStop(0,'rgba(120,235,210,.30)');b.addColorStop(1,'rgba(90,160,255,0)');c.globalCompositeOperation='lighter';c.fillStyle=b;c.fillRect(x-u*1.4,y-u*2.2,u*2.8,u*2.9);
 for(const[k,a,h]of[[.34,.16,'255,120,60'],[.22,.22,'255,90,170'],[.11,.3,'90,220,255']]){c.globalAlpha=a*far;draw(c,beat-k,x,y,size,{flip,plain:1,fill:`rgb(${h})`})}
 c.globalCompositeOperation='source-over';c.globalAlpha=1;const n=draw(c,beat,x,y,size,{flip,rim:'rgba(150,255,225,.85)',wear:{...WEAR,...wear}});c.restore();return n}
const solid=beat=>{const[p]=at(beat),was=at(beat-.12)[0],[parts,j]=bones(p,sub(was.P,p.P).map(q=>q*4));parts.push(pony(beat,j));return{parts,j}};
window.DANCER={solid,draw,street,at,bones,SET,ALL,M};
})();
