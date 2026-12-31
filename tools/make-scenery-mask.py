# Outline of the scenery fish swim behind: statues, columns, pillars, corals and rocks in assets/temple.webp.
# Out: assets/temple-floor.png, white where fish show and clear where scenery hides them. Run again if the background changes.
import cv2, numpy as np
from PIL import Image
P = [  # rough outlines on a 1600 x 900 copy of the picture; the exact edge is found from the picture
 [(495,0),(580,0),(612,75),(590,120),(592,158),(648,165),(662,185),(674,254),(464,240),(470,178),(500,165),(492,110),(516,50)],                     # left statue
 [(1040,75),(1070,35),(1110,0),(1160,0),(1140,50),(1162,110),(1160,165),(1184,180),(1188,240),(975,254),(992,178),(1012,165),(1065,155),(1062,115)], # right statue
 [(632,30),(660,0),(705,0),(730,35),(718,62),(708,75),(712,228),(660,230),(655,75),(640,60)], [(920,35),(945,0),(1000,0),(1018,35),(1006,62),(998,75),(996,175),(988,228),(938,228),(945,75),(930,60)],  # fire bowls
 [(296,0),(385,0),(410,205),(450,225),(445,250),(345,245),(318,190)], [(1262,0),(1356,0),(1330,190),(1345,215),(1320,246),(1202,240),(1208,215),(1240,200)],  # carved pillars
 [(0,0),(132,0),(150,85),(216,232),(262,245),(258,280),(222,290),(215,312),(120,310),(118,335),(184,350),(172,370),(98,372),(85,392),(0,390)],       # left pillar, coral, rocks
 [(215,225),(270,205),(292,178),(372,178),(368,205),(335,215),(332,250),(262,262)], [(1345,205),(1400,190),(1462,200),(1458,220),(1420,235),(1440,250),(1400,262),(1412,275),(1330,288),(1300,275),(1330,250),(1385,235)],
 [(1548,20),(1600,20),(1600,300),(1500,300),(1470,298),(1400,290),(1400,262),(1458,240)],                                                           # right pillar
 [(1498,360),(1535,300),(1585,284),(1600,284),(1600,455),(1560,440),(1510,400)],                                                                    # red coral
 [(1600,455),(1600,900),(1055,900),(1062,868),(1115,790),(1160,820),(1180,850),(1212,768),(1292,775),(1290,755),(1400,715),(1425,735),(1490,700),(1420,690),(1418,650),(1395,625),(1480,605),(1500,590),(1462,535),(1450,510),(1480,460),(1560,450)],
 [(0,450),(40,440),(66,446),(68,468),(102,466),(106,492),(128,494),(124,522),(152,560),(150,600),(98,610),(96,650),(30,680),(0,682)],                 # left sponges
 [(0,695),(90,680),(128,690),(132,765),(210,755),(268,775),(300,795),(232,745),(240,738),(300,755),(296,712),(322,698),(368,745),(345,795),(385,765),(410,790),(494,782),(502,900),(0,900)],
 [(552,880),(575,842),(700,855),(742,900),(552,900)] ]
im = Image.open('assets/temple.webp').convert('RGB').resize((1600,900), Image.LANCZOS); a = np.array(im)[..., ::-1].copy()
rough = np.zeros((900,1600), np.uint8)
for p in P: cv2.fillPoly(rough, [np.array(p, np.int32)], 1)
cv2.fillPoly(rough, [np.array([(0,0),(12,0),(62,95),(108,205),(60,185),(0,215)], np.int32)], 0)   # open water left of the leaning pillar
k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
pad = cv2.copyMakeBorder(rough, 20,20,20,20, cv2.BORDER_REPLICATE)
sure = cv2.erode(pad, k(19))[20:-20,20:-20]; near = cv2.dilate(pad, k(13))[20:-20,20:-20]
g = np.where(sure==1, cv2.GC_FGD, np.where(near==0, cv2.GC_BGD, np.where(rough==1, cv2.GC_PR_FGD, cv2.GC_PR_BGD))).astype(np.uint8)
cv2.grabCut(a, g, None, np.zeros((1,65)), np.zeros((1,65)), 6, cv2.GC_INIT_WITH_MASK)
m = ((g==1)|(g==3)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k(5)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k(3))
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 500: m[lab==i] = 0
s = cv2.GaussianBlur(m.astype(np.float32), (0,0), 1.1); out = np.full((900,1600,4), 255, np.uint8); out[...,3] = ((1-s)*255).astype(np.uint8)
Image.fromarray(out).save('assets/temple-floor.png', optimize=True)
