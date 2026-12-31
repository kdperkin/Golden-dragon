# Depth maps for the reef fish: rounded bodies, flat rayed fins. Run after changing assets/sprites/reef_*.png, then tools/make-webp.py.
# Out: reef_<name>_n.png with the surface direction in red and green, and body thickness (0 = thin fin) in blue.
from PIL import Image
import numpy as np, scipy.ndimage as nd
BODY = {  # x along the picture (nose on the right) and half the body's width there, in pixels
 'trigger': [(100,7),(120,12),(150,32),(200,62),(250,77),(300,80),(330,78),(380,62),(430,38),(467,10)],
 'mandarin': [(118,15),(140,17),(180,25),(220,38),(260,50),(320,56),(370,56),(405,50),(440,38),(467,18)],
 'tang': [(108,9),(130,14),(160,32),(200,55),(250,70),(300,72),(340,66),(380,54),(420,33),(440,20),(467,10)],
 'idol': [(88,8),(130,25),(180,45),(230,54),(280,55),(320,48),(360,34),(390,18)],
 'striped': [(22,5),(60,18),(100,34),(150,40),(200,30),(240,12),(264,4)] }
for n in ['mandarin','tang','trigger','idol','striped','octopus']:
    m = np.array(Image.open(f'assets/sprites/reef_{n}.png').convert('RGBA')).astype(float); al = m[...,3]/255; H, W = al.shape; sol = al > .5; dt = nd.distance_transform_edt(sol)
    if n == 'octopus':
        r = nd.maximum_filter(dt, 31); t = np.clip(dt/np.maximum(r,1),0,1); h = np.sqrt(1-(1-t)**2)*nd.gaussian_filter(r,6)*.9; thick = np.clip(dt/10,0,1)
    else:
        x = np.arange(W); b = np.interp(x, [p[0] for p in BODY[n]], [p[1] for p in BODY[n]], left=0, right=0); b = nd.gaussian_filter1d(b,5)
        c = np.array([np.average(np.where(sol[:,i])[0]) if sol[:,i].any() and n!='idol' else H/2 for i in x]); c = nd.gaussian_filter1d(c,14)
        t = np.abs(np.arange(H)[:,None]-c[None,:])/np.maximum(b,.5)[None,:]; body = np.sqrt(np.clip(1-t**2,0,1))*b[None,:]
        fin = np.clip(dt/7,0,1)*3.2; h = np.maximum(body*.95, fin*(1-np.clip(body/6,0,1))); thick = np.clip(body/14,0,1)
    lum = m[...,:3]@[.3,.59,.11]/255; w = nd.gaussian_filter(sol.astype(float),3)+1e-3; fine = nd.gaussian_filter(lum-nd.gaussian_filter(lum*sol,3)/w,.6)*nd.binary_erosion(sol,iterations=3)
    h = nd.gaussian_filter(h,1.8)+fine*np.where(thick>.5,2.4,5.5); gy, gx = np.gradient(h); k = 1/np.sqrt(gx**2+gy**2+1)
    out = np.dstack([-gx*k*.5+.5, -gy*k*.5+.5, nd.gaussian_filter(thick,1.2)]).clip(0,1); Image.fromarray((out*255).astype('uint8')).save(f'assets/sprites/reef_{n}_n.png', optimize=True)
