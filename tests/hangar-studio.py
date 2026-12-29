"""Rebake the hangar PMREM offline with the same Three.js, packaged losslessly.
Usage: python tests/hangar-studio.py /path/to/project studio-r160.bin
Dependencies: playwright + Chromium, numpy. Optionally set CHROMIUM to a binary.
"""
import base64,gzip,os,sys
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright

root, dest=map(Path,sys.argv[1:])
src=(root/'hangar/motorpool.js').read_text()
start=src.index('function environment(T)')
env=src[start:src.index('\n  }',start)+4]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
                              args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page()
    page.add_script_tag(path=str(root/'room/three.min.js'))
    page.add_script_tag(content=env)
    encoded=page.evaluate("""()=>{
      const T=THREE,r=new T.WebGLRenderer({alpha:true,antialias:true});
      const t=new T.PMREMGenerator(r).fromEquirectangular(environment(T)), gl=r.getContext();
      r.setRenderTarget(t);
      if(T.REVISION!=='160'||t.width!==336||t.height!==256||gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)!==gl.HALF_FLOAT)
        throw Error('Expected r160 CubeUV 336×256 RGBA16F');
      const buf=new Uint16Array(336*256*4);
      gl.readPixels(0,0,336,256,gl.RGBA,gl.HALF_FLOAT,buf);
      if(gl.getError()!==gl.NO_ERROR)throw Error('PMREM readback failed');
      const bytes=new Uint8Array(buf.buffer);let result='';
      for(let i=0;i<bytes.length;i+=32000)result+=String.fromCharCode(...bytes.subarray(i,i+32000));
      return btoa(result);
    }""")
    browser.close()
pixels=np.frombuffer(base64.b64decode(encoded),'<u2').reshape((256,336,4))
planes=[]
for y,h,w in [(0,128,192),(128,64,96),(192,32,336)]:
    region=pixels[y:y+h,:w]
    assert (region[:,:,3]==15360).all()
    v=region[:,:,:3].astype('int32')
    v[:,:,0]-=v[:,:,1]
    v[:,:,2]-=v[:,:,1]
    p=np.pad(v,((1,0),(1,0),(0,0)))
    l,u,d=p[1:,:-1],p[:-1,1:],p[:-1,:-1]
    diff=v-np.maximum(np.minimum(l,u),np.minimum(np.maximum(l,u),l+u-d))
    assert diff.max()<32768 and diff.min()>=-32768
    planes.append(((diff<<1)^(diff>>31)).astype('<u2').tobytes())
raw=b''.join(planes)
dest.write_bytes(gzip.compress(raw[::2]+raw[1::2],compresslevel=9,mtime=0))
