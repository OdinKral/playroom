/* Our own music picture, on the idea MilkDrop made famous: keep the last picture, stretch and turn it a little, draw the sound into it, repeat.
   VIZ.make() -> {canvas, draw({t,dt,beat,wave,spec,kick,wild,hue})}. Nothing here flashes hard: brightness is eased on purpose. */
window.VIZ=(()=>{
const P={ // zoom: in or out per frame, rot: turn, swirl: turn more near the middle, warp: wobble, keep: memory, shape: how sound is drawn, sym: mirrors
 Tunnel:{zoom:.024,rot:.004,swirl:0,warp:.5,keep:.965,shape:0,sym:0},
 Flower:{zoom:.014,rot:-.006,swirl:.01,warp:.4,keep:.96,shape:1,sym:0},
 Ribbons:{zoom:.004,rot:0,swirl:0,warp:2.2,keep:.972,shape:2,sym:0},
 Whirl:{zoom:.012,rot:.003,swirl:.06,warp:.7,keep:.968,shape:0,sym:0},
 Cathedral:{zoom:.018,rot:.003,swirl:0,warp:.9,keep:.958,shape:2,sym:8},
 Skyline:{zoom:.008,rot:0,swirl:0,warp:.5,keep:.95,shape:3,sym:0},
 Snowflake:{zoom:-.014,rot:.004,swirl:.012,warp:.5,keep:.955,shape:1,sym:6}};
const V='attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const H=`precision highp float;varying vec2 u;uniform sampler2D prev,snd;uniform float t,asp,zoom,rot,swirl,warp,keep,sa,sb,sx,kick,bass,mid,hi,wild,hue,beat;
vec3 pal(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}float wv(float x){return texture2D(snd,vec2(x,.5)).r*2.-1.;}float sp(float x){return texture2D(snd,vec2(x,.5)).g;}
vec3 shape(float k,vec2 p){float r=length(p),a=atan(p.y,p.x),n=abs(a)/3.14159,g=.0045;vec3 o=vec3(0.);
 if(k<.5){float R=.17+.05*bass+.13*wv(n)*wild;o=pal(n*.6+t*.05+hue)*g/(abs(r-R)+g*.8);}
 else if(k<1.5){for(int i=0;i<3;i++){float f=float(i),R=.1+.07*f+.05*bass+(.05+.02*f)*sin(a*(5.+f*2.)+t*(.5-.4*f)+beat*.5)+.1*wv(fract(n+f*.3))*wild;o+=pal(f*.22+t*.06+hue)*g*.7/(abs(r-R)+g*.8);}}
 else if(k<2.5){for(int i=0;i<3;i++){float f=float(i),y=.2*sin(p.x*2.2+t*.45+f*2.1)*(.6+.8*mid)+.24*wv(fract(p.x*.4+.5+f*.07))*wild;o+=pal(p.x*.25+f*.2+t*.05+hue)*g*.75/(abs(p.y-y)+g*.8);}}
 else{float x=abs(p.x)/(.5*asp),b=floor(x*22.),h=sp((b+.5)/26.)*.62*wild,y=p.y+.36;o=pal(b/30.+t*.04+hue)*step(.14,fract(x*22.))*step(0.,y)*smoothstep(h+.01,h-.01,y)*.5;}
 return o;}`;
const WARP=H+`void main(){vec2 p=(u-.5)*vec2(asp,1.);float r=length(p),an=rot*(1.+kick)+swirl*exp(-r*4.)*(1.+mid),z=1.-zoom*(1.+1.4*kick);
 vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*p*z+warp*.0035*vec2(sin(p.y*9.+t*.9)+sin(p.y*4.-t*.6+p.x*5.),cos(p.x*8.-t*.8)+sin(p.x*5.+t*.5));
 vec2 s=q/vec2(asp,1.)+.5;vec3 c=texture2D(prev,s).rgb;c=max(c*keep-.0035,0.);float m=.012;c=mix(c,c.gbr,m);
 c+=(shape(sa,p)*(1.-sx)+shape(sb,p)*sx)*(.16+.3*kick+.16*mid);
 for(int i=0;i<5;i++){float f=float(i),w=t*(.23+.06*f)+f*1.7;vec2 d=vec2(sin(w*1.1+f),cos(w*.9+f*2.))*vec2(.42*asp,.36);c+=pal(f*.2+t*.07+hue)*hi*.0016/(dot(p-d,p-d)+.0006);}
 gl_FragColor=vec4(min(c,1.6)*.625,1.);}`.replace("texture2D(prev,s).rgb;","texture2D(prev,s).rgb*1.6;");
const SHOW=H+`uniform float sym;void main(){vec2 p=(u-.5)*vec2(asp,1.);vec2 q=p;if(sym>.5){float a=atan(p.y,p.x)+t*.05,k=6.2832/sym;a=abs(mod(a,k)-k*.5);q=length(p)*vec2(cos(a),sin(a));}
 vec3 c=texture2D(prev,q/vec2(asp,1.)+.5).rgb*1.6;c=mix(vec3(.03,.02,.07),c,.94);c=1.-exp(-c*1.5);c*=1.-.5*dot(p,p);gl_FragColor=vec4(c,1.);}`;
const make=(w=640,h=360)=>{const canvas=Object.assign(document.createElement('canvas'),{width:w,height:h}),g=canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});if(!g)return null;
 const pg=f=>{const p=g.createProgram();for(const[ty,s]of[[g.VERTEX_SHADER,V],[g.FRAGMENT_SHADER,f]]){const o=g.createShader(ty);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error('viz '+g.getShaderInfoLog(o));g.attachShader(p,o)}g.bindAttribLocation(p,0,'a');g.linkProgram(p);const c={};return{p,u:n=>c[n]??=g.getUniformLocation(p,n)}};
 const A=pg(WARP),B=pg(SHOW);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
 const tex=(w,h,d=null)=>{const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,d);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);return x};
 const F=[0,1].map(()=>{const x=tex(w,h),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,x,0);g.clear(g.COLOR_BUFFER_BIT);return{x,f}}),N=256,buf=new Uint8Array(N*4),snd=tex(N,1,buf);
 let k=0,now={...P.Tunnel},from=0,to=0,sx=1,name='Tunnel',e={b:0,m:0,h:0,k:0},smooth=new Float32Array(N);
 const pick=n=>{if(!P[n]||n==name)return;name=n;from=sx>.5?to:from;to=P[n].shape;sx=0};
 const draw=o=>{const a=Math.min(1,o.dt*2);for(const q of['zoom','rot','swirl','warp','keep'])now[q]+=(P[name][q]-now[q])*a;now.sym=P[name].sym;sx=Math.min(1,sx+o.dt*.8);
  const S=o.spec,W=o.wave,L=S.length;let b=0,m=0,hh=0;for(let i=0;i<N;i++){const v=S[Math.min(L-1,Math.floor((L*.7)**(i/N)))]/255;smooth[i]+=(v-smooth[i])*(v>smooth[i]?.5:.12);if(i<60)b+=v/60;else if(i<170)m+=v/110;else hh+=v/86;buf[i*4]=W[Math.floor(i*W.length/N/2)];buf[i*4+1]=smooth[i]*255}
  const ea=(n,v,up,dn)=>e[n]+=(v-e[n])*(v>e[n]?up:dn);ea('b',b,.4,.1);ea('m',m,.4,.1);ea('h',hh,.4,.1);ea('k',o.kick||0,.45,.12);
  g.viewport(0,0,w,h);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,snd);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,N,1,0,g.RGBA,g.UNSIGNED_BYTE,buf);g.activeTexture(g.TEXTURE0);
  const go=(p,src,dst,z)=>{g.useProgram(p.p);g.bindFramebuffer(g.FRAMEBUFFER,dst);g.bindTexture(g.TEXTURE_2D,src);g.uniform1i(p.u('snd'),1);const U={t:o.t%6000,asp:w/h,...now,zoom:now.zoom*z,rot:now.rot*z,swirl:now.swirl*z,warp:now.warp*z,keep:Math.pow(now.keep,z),sa:from,sb:to,sx,kick:e.k,bass:e.b,mid:e.m,hi:e.h,wild:o.wild??1,hue:o.hue||0,beat:o.beat||0};for(const n in U){const l=p.u(n);if(l)g.uniform1f(l,U[n])}g.drawArrays(g.TRIANGLES,0,3)};
  go(A,F[k].x,F[1-k].f,Math.min(3,o.dt*60));k=1-k;go(B,F[k].x,null,1)};
 return{canvas,draw,pick,get name(){return name},level:e}};
return{make,names:Object.keys(P)}})();
