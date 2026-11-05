import numpy as np
from kit import *
def M(c,m=0.0,r=0.5,a=1.0,e=0.0): return dict(c=list(c),m=m,r=r,a=a,e=e)
PCB=M((0.004,0.050,0.020),0,0.38);MOLD=M((0.010,0.010,0.012),0,0.5);SI=M((0.07,0.07,0.08),0.85,0.3)
STEEL=M((0.20,0.20,0.21),1,0.35);COPPER=M((0.55,0.20,0.09),1,0.28);AMBER=M((0.36,0.13,0.012),0,0.4)
ALU=M((0.16,0.16,0.18),1,0.4);BLACKP=M((0.012,0.012,0.014),0,0.55);GOLD=M((0.45,0.28,0.06),1,0.25)
LENSBLUE=M((0.03,0.04,0.09),0,0.08);FERR=M((0.025,0.025,0.028),0,0.7);MAG=M((0.06,0.06,0.07),1,0.38)
BAT=M((0.11,0.115,0.13),0.8,0.5);BAT['k']=0.5;BATB=M((0.09,0.09,0.10),0,0.6);OLED=M((0.008,0.008,0.011),0,0.28)
P=[]
def add(name,group,layer,mat,mesh): P.append(dict(name=name,group=group,layer=layer,mat=mat,mesh=mesh))
# ---------------- display stack (rear -> front) ----------------
SW,SH,SCY,SR=73.03,158.487,81.6345,11.2
CLEARF=M((0.012,0.014,0.02),0,0.08,0.04);CLEARF['k']=0.02;CLEARF['bm']=2
GRAPH=M((0.012,0.012,0.015),0,0.4);GRAPH['k']=0.35;POLY=M((0.34,0.16,0.03),0,0.35)
OLEDM=M((0.0,0.0,0.0012),0,0.12,1.0);OLEDM['k']=0.03
add('Display flex cable + driver IC','display','F3',AMBER,merge([box(0,13.2,15,17.5,2.55,2.85,0.8,0.05),box(0,6.6,9,5,2.5,2.9,0.5,0.1),box(0,3.9,12,1.6,2.55,2.85,0.4,0.05)]))
add('Display touch controller IC','display','F3',MOLD,box(0,16.8,5,4,2.2,2.55,0.4,0.06))
add('Ambient light + proximity sensor','display','F3',BLACKP,box(11.0,155.5,2.4,2.4,2.3,2.88,0.3,0.05))
add('Copper EMI shielding foil','display','F3',COPPER,rrect(0,SCY,SW-0.6,SH-0.6,SR,2.90,2.94,0.01,10))
add('Graphite heat-spreader sheet','display','F3',GRAPH,rrect(0,SCY,SW-0.6,SH-0.6,SR,2.945,3.015,0.02,10))
add('Flexible OLED substrate (polyimide + TFT backplane)','display','F3B',POLY,rrect(0,SCY,SW,SH,SR,3.025,3.115,0.02,10))
add('OLED emissive layer (active area)','display','F3B',OLEDM,rrect(0,SCY,SW,SH,SR,3.125,3.295,0.02,10))
add('Display perimeter seal gasket (waterproof adhesive)','display','F3B',M((0.01,0.01,0.012),0,0.7),rrect_ring(0,SCY,74.0,159.4,11.9,73.3,158.7,11.4,2.95,3.22,10))
add('Touch sensor + polarizer film','display','F3C',dict(c=[0.015,0.017,0.024],m=0,r=0.2,a=0.04,e=0,k=0.02,bm=2),rrect(0,SCY,SW,SH,SR,3.30,3.395,0.01,10))
add('Optically clear adhesive (OCA)','display','F3C',CLEARF,rrect(0,SCY,SW,SH,SR,3.40,3.462,0.01,10))
# ---------------- front modules (F2) ----------------
td=[box(-4.0,155.3,10.5,7.0,1.0,2.9,1.2,0.12)]
add('TrueDepth module (Face ID dot projector, flood illuminator, IR camera)','camera','F2',BLACKP,merge(td))
add('Front camera module (selfie)','camera','F2',M((0.02,0.02,0.024),0.6,0.4),box(5.0,155.5,6.4,6.4,1.1,2.9,1.2,0.1))
add('Earpiece speaker module','speaker','F2',M((0.02,0.02,0.024),0.7,0.4),box(0,160.2,24,2.2,1.0,2.9,0.6,0.1))
# ---------------- core (F1) ----------------
add('Battery (5,391 mAh lithium-ion)','power','F1',BAT,rrect(0,66.5,63.6,88,4.5,-2.40,2.40,0.3,8))
add('Battery label (regulatory markings)','power','F1',BATB,rrect(0,62,40,46,2.5,2.40,2.44,0.01,6))
add('Battery flex + connector tab','power','F1',AMBER,merge([box(0,113.4,14,5.6,-0.5,0.5,0.5,0.08),box(0,116.6,9,1.4,-0.4,0.4,0.2,0.04)]))
add('Logic board (PCB)','board','F1',PCB,rrect(0,138,66,40,5,-2.0,-0.4,0.1,8))
chips=[('A20 Pro SoC with stacked RAM',(14,140),14.5,12.5,1.05,SI),('NAND flash storage',(-3,148),11,8.5,0.85,MOLD),
 ('C2 5G modem',(-18.5,146),9.5,9.5,0.9,SI),('Apple N1 wireless chip (Wi-Fi / Bluetooth / Thread)',(-20,130),6.5,5,0.7,MOLD),
 ('RF transceiver',(-6,130.5),7.5,7.5,0.85,MOLD),('Power management IC (main)',(17,124),8,7,0.9,MOLD),
 ('Power management IC (secondary)',(4,122),6,5.5,0.8,MOLD),('Audio codec',(-27,123.5),4.5,4,0.6,MOLD),('NFC controller',(28,150),5,5,0.6,MOLD)]
for n,(x,y),w,h,t,mat in chips: add(n,'board','F1',mat,box(x,y,w,h,-0.4,-0.4+t,0.4,0.08))
backs=[('RF front-end module (mid / high band)',(-14,137),10,7,STEEL),('RF front-end module (low band)',(-28,150),7,6,STEEL),
 ('Power amplifier module',(0,125.5),9,6,STEEL),('Antenna switch module',(22,132),8,8,STEEL)]
for n,(x,y),w,h,mat in backs: add(n,'board','F1',mat,box(x,y,w,h,-2.65,-2.0,0.4,0.08))
add('Board-to-board connectors (display, battery, camera)','board','F1',GOLD,merge([box(x,119.8,8,2.2,-0.4,0.4,0.3,0.05) for x in (-24,-14,-4)]))
add('Vapor chamber (copper)','power','F1',COPPER,rrect(0,134.7,58,27,4,0.85,1.25,0.1,8))
add('Logic board screws','board','F1',STEEL,merge([cyl(x,y,0.85,-0.4,0.25,16,0.1) for x,y in [(-31,156),(31,156),(-31,120.5),(31,120.5),(-12,157),(14,157)]]))
add('Loudspeaker module','speaker','F1',M((0.02,0.02,0.024),0.4,0.45),rrect(-20.75,11.9,21.5,16.2,4.5,-1.8,1.8,0.2,8))
add('Taptic Engine (linear actuator)','speaker','F1',ALU,rrect(20.75,11.9,21.5,16.2,4.5,-1.8,1.8,0.2,8))
add('USB-C charging port flex','board','F1',AMBER,box(0,13.5,18,12.6,-1.95,-1.6,1.0,0.04))
add('Bottom microphone','speaker','F1',BLACKP,box(7,5.5,3,3,-0.5,0.5,0.4,0.08))
add('Camera Control sensor flex','buttons','F1',AMBER,box(34.6,51.5,1.6,17,-1.0,1.0,0.4,0.1))
# ---------------- back modules (B1) ----------------
cx,cy=0.0,65.8
add('Wireless charging coil (Qi2 windings)','power','B1',COPPER,merge([annulus(cx,cy,9+i*1.0,9+i*1.0+0.62,-3.10,-2.60,64) for i in range(14)]))
add('Qi2 magnet array','power','B1',MAG,merge([xf(box(0,0,7.2,2.6,-3.10,-2.60,0.3,0.06),np.degrees(t)+90,(26.2*np.cos(t)+cx,26.2*np.sin(t)+cy,0)) for t in np.radians(np.arange(16)*22.5)]))
add('Ferrite shielding sheet','power','B1',FERR,cyl(cx,cy,29.5,-2.58,-2.42,72,0.03))
def cam(cx_,cy_,front,barrel_r):
    return [box(cx_,cy_,13.5,13.5,-5.4,-3.1,2.5,0.25),cyl(cx_,cy_,barrel_r,front,-5.4,36,0.1)]
add('Main camera module (48 MP Fusion, sensor-shift OIS)','camera','B1',M((0.012,0.012,0.016),0.6,0.4),merge(cam(24.65,149.05,-7.1,5.3)))
add('Ultra Wide camera module (48 MP)','camera','B1',M((0.012,0.012,0.016),0.6,0.4),merge(cam(24.7,129.8,-6.4,5.4)))
add('Telephoto camera module (48 MP, tetraprism)','camera','B1',M((0.012,0.012,0.016),0.6,0.4),merge(cam(6.5,139.4,-7.8,5.6)+[box(2.2,139.4,22,10,-5.4,-3.1,1.5,0.2)]))
add('LiDAR scanner module','flash','B1',BLACKP,merge([box(-25.2,129.2,7.6,7.6,-5.6,-3.0,1.2,0.15),cyl(-26.6,129.2,0.9,-6.2,-5.6,16,0.0),cyl(-23.9,129.2,0.9,-6.2,-5.6,16,0.0)]))
add('Flash LED module','flash','B1',M((0.02,0.02,0.024),0.6,0.4),box(-25.2,149.6,6.4,6.4,-5.4,-3.0,1.0,0.12))
add('Rear microphone module','flash','B1',BLACKP,box(-25.2,139.4,3.2,3.2,-4.6,-3.0,0.5,0.1))
