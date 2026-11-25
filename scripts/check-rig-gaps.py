#!/usr/bin/env python3
"""Kiểm tra hở/rời bộ phận khi chạy clip UAL: với từng clip, đo khoảng cách đầu/tay/chân tới thân so với lúc nghỉ (lưới skin bằng LBS). >0.06 là đáng ngờ.
Dùng: python3 scripts/check-rig-gaps.py <UAL1_Standard.glb> [id]  (cần scipy)"""
import sys, importlib.util, numpy as np
UALP=sys.argv[1]; ANIMAL=sys.argv[2] if len(sys.argv)>2 else "rabbit"; sys.argv=["x",UALP]
spec=importlib.util.spec_from_file_location("br",__import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)),"build-rig.py")); br=importlib.util.module_from_spec(spec); spec.loader.exec_module(br)
import json
rig=json.load(open(__import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)),"..","apps","web","public","assets","animals","rig.json")))

P,N,U,I,W,JI=br.build(ANIMAL,rig)
tracks=br.clip_tracks()
B=br.BONES; BI=br.BI
wpos={b[0]:np.array(b[2],float) for b in B}
# which vertices belong to which part: by dominant bone
dom=JI[np.arange(len(P)),np.argmax(W,1)]
def qm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def pose(tr,k):
    loc={}
    for name,par,wp in B:
        rest=wpos[name]-(wpos[par] if par else 0)
        T=rest.copy(); R=np.eye(3)
        if name=="hips": T=wpos["hips"]+tr["hipsT"][k]; R=qm(tr["hipsR"][k])
        elif name=="spine": R=qm(tr["spineR"][k])
        elif name=="head": R=qm(tr["headR"][k])
        elif name=="shoulderR": R=qm(tr["shR"][k])
        elif name=="shoulderL": R=qm(tr["shL"][k])
        elif name=="footR": T=rest+tr["footR"][k]
        elif name=="footL": T=rest+tr["footL"][k]
        loc[name]=(T,R)
    wm={}
    for name,par,wp in B:
        T,R=loc[name]
        if par: pT,pR=wm[par]; wm[name]=(pT+pR@T,pR@R)
        else: wm[name]=(T,R)
    return wm
def skin(wm):
    out=np.zeros_like(P)
    for c in range(4):
        for b in range(len(B)):
            m=(JI[:,c]==b)&(W[:,c]>0)
            if not m.any(): continue
            T,R=wm[B[b][0]]; rel=P[m]-wpos[B[b][0]]
            out[m]+=W[m,c,None]*(T+rel@R.T)
    return out
body=np.where(dom<=BI["spine"])[0]
from scipy.spatial import cKDTree
def gaps(Pn):
    tree=cKDTree(Pn[body]); res={}
    for nm in ["head","shoulderR","shoulderL","footR","footL"]:
        idx=np.where(dom==BI[nm])[0]; d,_=tree.query(Pn[idx]); res[nm]=np.sort(d)[:20].mean()  # 20 điểm sát thân nhất
    return res
g0=gaps(P)
print("rest gap",{k:round(v,3) for k,v in g0.items()})
for name,tr in tracks.items():
    worst={k:0 for k in g0}
    for k in range(0,len(tr["t"]),2):
        g=gaps(skin(pose(tr,k)))
        for nm in g: worst[nm]=max(worst[nm],g[nm]-g0[nm])
    print(f"{name:18s}",{k:round(v,3) for k,v in worst.items()}, "!!" if max(worst.values())>0.06 else "")
