import json,subprocess,sys,numpy as np,wave
R=44100;FPS=24;ep=sys.argv[1];L=json.load(open('lines.json'))[ep];rng=np.random.default_rng(3)
FX={'N':(1,''),'M':(.97,''),'K':(1.06,',highpass=f=350,lowpass=f=3400,acrusher=bits=8:mode=log:aa=1'),'S':(1,',highpass=f=450,lowpass=f=2800,acrusher=bits=7:mode=log:aa=1'),'B':(.82,',bass=g=4:f=110'),'G':(.95,''),'W':(1.1,''),'A':(.9,''),'E':(1.02,''),'Z':(1.5,'')}
BOOM={'store':[5,9,16],'gym':[2,7,15],'drive':[1,6,17],'plane':[5,14,16],'dentist':[5,9,15],'sofa':[7,10,18],'zoo':[7,10,16,18]}.get(ep,[])
GAP={'store':{5:.5,8:.35,9:.35,16:1.5},'gym':{2:.45,7:.7,15:1.4},'drive':{1:.4,6:.7,7:.35,17:1.2},'plane':{2:.25,5:.35,9:.3,14:.4,16:1.4},'dentist':{4:.3,5:.7,9:.5,16:1.3},'sofa':{5:.3,7:.45,10:.7,18:1.5},'zoo':{3:.25,7:.5,10:.3,12:.4,16:.6,18:1.6}}.get(ep,{})
def rd(i,j,w):
    p,x=FX[w];f=f'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse,aresample={R},asetrate={int(R*p)},aresample={R},atempo={1/p:.4f}{x}'
    b=subprocess.run(['ffmpeg','-v','error','-i',f'v/{ep}_{i}_{j}.wav','-af',f,'-ac','1','-f','s16le','-'],capture_output=True,check=True).stdout
    a=np.frombuffer(b,'<i2')/32768;return a/np.sqrt(np.mean(a[abs(a)>.02]**2))*.16
T=[];A=[];t=0
for i,(w,s) in enumerate(L):
    bl=None
    if '[b]' in s:
        a,b=rd(i,0,w),rd(i,1,w);n=int(.34*R);q=np.arange(n)/R;be=.13*np.sin(6.283*1000*q)*np.minimum(1,np.minimum(q,q[::-1])/.01);bl=[len(a)/R+.03,len(a)/R+.37];z=np.zeros(int(.03*R));a=np.concatenate([a,z,be,z,b])
    else: a=rd(i,0,w)
    sp=len(a)/R;d=np.ceil((sp+.06+GAP.get(i,.1))*FPS)/FPS
    e=[float(np.sqrt(np.mean(a[int(k*R/FPS):int((k+1)*R/FPS)]**2))) for k in range(int(sp*FPS))];m=np.percentile(e,92)
    T.append(dict(v=w,t=s,s=t,d=d,sp=sp,bl=bl,env=[round(min(1,max(0,q/m-.12)*1.15),2) for q in e],boom=i in BOOM));A.append((t+.05,a));t+=d
N=int(t*R);v=np.zeros(N+2*R);m=v.copy();f=v.copy()
def put(b,at,x):
    i=int(at*R);x=x[:len(b)-i];b[i:i+len(x)]+=x
for o,a in A: put(v,o,a)
def tone(fr,d,g,k=6,h=.3):
    q=np.arange(int(d*R))/R;return g*(np.sin(6.283*fr*q)+h*np.sin(12.566*fr*q))*np.exp(-q*k)
def kick(): q=np.arange(int(.28*R))/R;return .2*np.sin(6.283*(48*q+4*(1-np.exp(-q*30))))*np.exp(-q*11)
def hat(g): q=np.arange(int(.05*R))/R;return g*np.diff(rng.normal(size=len(q)+1))*np.exp(-q*90)
def snare(): q=np.arange(int(.16*R))/R;return .045*rng.normal(size=len(q))*np.exp(-q*24)+tone(190,.16,.05,25)
bt=60/92/2;CH=[(110,[220,261.6,329.6,392]),(87.3,[174.6,220,261.6,329.6]),(130.8,[196,261.6,329.6,392]),(98,[196,246.9,293.7,349.2])]
mute=[(x['s'],x['s']+x['d']) for i,x in enumerate(T) if i in BOOM]
for i in range(int(t/bt)):
    a=i*bt;b,c=CH[(i//8)%4];k=i%8;sw=.04 if i%2 else 0
    if any(x<=a<y for x,y in mute): continue
    if k in(0,3,5): put(m,a+sw,kick());put(m,a+sw,tone(b/2 if b>90 else b,.35,.1,5,.5))
    if k in(2,6): put(m,a,snare())
    put(m,a+sw,hat(.018 if i%2 else .03))
    if k in(0,3): [put(m,a+sw,tone(z,.7,.022,4,.5)) for z in c]
    if k in(4,7): put(m,a+sw,tone(c[(i//3)%4]*2,.35,.02,8))
for i,x in enumerate(T):
    if x['boom']:
        q=np.arange(int(1.1*R))/R;put(f,x['s'],.38*np.sin(6.283*(42*q+7*(1-np.exp(-q*18))))*np.exp(-q*3.4)+.05*rng.normal(size=len(q))*np.exp(-q*30))
    elif i:
        q=np.arange(int(.16*R))/R;n=np.convolve(rng.normal(size=len(q)),np.ones(12)/12,'same');put(f,max(0,x['s']-.08),.07*n*np.sin(np.pi*q/.16))
def honk(a,g=.07,d=.3): q=np.arange(int(d*R))/R;put(f,a,g*(np.sign(np.sin(6.283*392*q))+np.sign(np.sin(6.283*494*q)))*.5*np.minimum(1,np.minimum(q,q[::-1])/.02))
if ep=='drive': honk(T[2]['s']+.75);honk(T[2]['s']+1.1)
if ep=='store': put(f,T[7]['s']+T[7]['d']-.15,tone(1200,.2,.12,10));put(f,T[10]['s'],tone(1500,.2,.12,10))
if ep=='plane': [put(f,T[8]['s']+.3*i,tone(1100,.12,.06,14)) for i in range(4)];put(f,T[2]['s']-.35,tone(880,.5,.08,5))
if ep=='sofa': put(f,T[14]['s']+.9,tone(1500,.2,.12,10))
x=v+m*1.0+f;x=np.tanh(x[:N]*1.25);x*=.9/abs(x).max();x[-int(.15*R):]*=np.linspace(1,0,int(.15*R))
w=wave.open(f'{ep}.wav','wb');w.setparams((1,2,R,0,'NONE',''));w.writeframes((x*32767).astype('<i2').tobytes());json.dump(T,open(f'{ep}.json','w'));print(ep,round(t,1),'s')
