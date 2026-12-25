// Average linear colour of the visible video aperture, measured offline three times per second.
// Values use square-root companding; the time lookup also works on seek and pause.
window.PPK_PHOSPHOR = (() => {
  const unpack=source=>Uint8Array.from(atob(source),c=>c.charCodeAt(0));
  const tapes={
    tape1:unpack('FxgYk52ntcLPtcHOtMHNs8DNsr/Msr7MXmVtFRcYU05TbG5zGhocExMYJiYwLy86ODhDQkNOiXCJh3CJim+IgmyGgW2If2yGg4uYk5uniZqwjJenipSjiJKhe6q5e6q4eqm4daCvdZ+vdZ+vbY+hbY+hbI6ha46gbI2gco2iaoSYY3yQYnuPYXmNi5mki5mkjJmkjZqljJmkjJmkmqq6n6++n6++oLC+oLC/oLC/kqGxeYSUeYOUeIOTeoWVeYSUeIKTd4GSd4GSd4GSeIKSeYKSeYKSbXWFUVxvcIOjf5e7f5e6fpe6aXubYnaWX3OSWm2LVWaBUmN+UWJ+UGF9TF16PUVWOUFUO0RWRFFjUGFyUmR2WGl7ZXeJdoiYe4+egJSkhJmncISTb4SUc4ucd5WohqW4kK/CqcPRqMPRqsTUpsPSpcLSh31+h31+iH5/h35+h35/iH5/iH6AiH+AiH+AkXBkkG9kj29jjm5jjW5ijW1iZWpoZWlnY2hmY2dlYmdkYWZkYWZjnqCroKOsn6Ksn6OuoKWwoaeym6CsnaSwoaq0XGVwLC01VVdmVVZlVFVkU1RjUVJhU1NiU1JhT2luT2ltT2ltT2htT2htJSw6d3N3i3h1hm1oeXp/c4SOVWd2cYeUfpajdIqWhpeidpOhhY+tjJeypbXJpbXJhY+rhpCsWG6MXnORYHOQYXOQYHKOYXKPkaKznKWsgpSpl6q7p73NtsrXwdLdv9Lex9nk3ebq6u7u8fHx/Pz8+fj37urr597c6d/a5NbR2cO60rqv07mu0rmu0LWq0rWoMENVL0JTLkFRLkBRLT9QLT5OLT5OKzxMKjtJKTlIKDhGKDdFpq66qrK9tsTTr77Or77OAAAAh5Knh5KmiJOniJOniZOmiJKkdnp9c3d6dWNJdWRKdmRKdmRKfoKEfYKDfYKDfYGDkXVZk3dcmHxgnYFlooZppopsgmhMOy4nMCgnLiYlLSUlLCMjY0o+5OPj09fln6fDlZ+8lZ+8lJ27kZu5kJq5kZu5k5y6lZ27lp+8mKC8nKi5nKa5n6i5m6W3oLfTrsTbrsXcpavDprDIoKrGoqfCl6XIor/QosDRo8HSo8HSpMLTpMLUpcPUpcTVpcTVpsXW5Ovq4urq09vb0tva0tvb0tvbMDM2MDM2MDM2MDM2MDM2Ky0wISMlGRscFxkaFxkaFhgZFRcYExUWEhMUEhMUEBERDQ4OCQoKBQUFAAAA'),
    tape2:unpack('AgICBwcICQsMDA4QDxETERQXFBcbFhofGR0iGyAmHSMpICYtIigwJCs0Ji02JzA6KTI9KzQ/LDZBLTdDLDZBKzQ+KTE8Jy44JCw1IigxHyUsHCEoGR0jFxogFRgdExYbEhQYERMXERIXEBEWDxAUFBUZExQYDg4SJyYqDxAUDQ0RDA0QDAwPIyImDQ0RGRkcDAwPCwsOCwoOCwoOCwoOQktVMDM3LjE2fWx3lHp9y7vAjXh7JCQpKSkvLy81OTg/QUFITExTNDc9NDY7fHx8V2J7VmF7VWF6VmF7V2J9WGN+WmV/WmV/W2aBg5CigIyei5WkkKG0jJmqiZWmhpKkgo2hhKSuhKSuhKSug6OufZqkfZqkdIyXdIuXdIuYc4uXc4qXcoqWc4qXdYyZeI6bkJidj5edjJSas7a6mJyghoqPd3yAcXV6cXV6mpeWmpaWmZaWmZWVamBXgnxwa2FYhneIh3aHhHSGhXWFhHSEhXSEf3CBf3GDfG+BeX2AdXh7cmJJc2NKc2NLdGNKfoKCfoKCfYGCfYGCfYGChZCih5GijJanuL3Ir7W/sbbAs7jBtrvEyc3V1dnf4eTo7O7x9vb47fDzxM7ZtsLPtcLOtMHNs8DNsr/Msr7MsL3Kr7zKaoWfaoWfbIehfJSrf5etlaq7lqq7l6u7lam5mKu7k6a3mau7mqy7mau7may7s8vgtczhtcvgrcLVmaq9fIiYW2NvUFZeUVhhVVxnS1FZSlBWYmp3i5qro7bLssnes8rftMrftsvftcrft83hfX6Ff4CHf4CIf4CIfn+Ifn+IfX6Ie32Ge32GfH2He32HeYWVeYSVeIOTeIOTeoSUeoWVeIKSd4KSd4GRd4GReIKSeIKSeIKSeoOSeoKSe4OSfISS3I5WHCA1t3dK6JVV951Y655e0pJV1ZRV4ZxY5J5Y6aJZ7qdY76hY8alZ86pY8apY6qdX46NX3qBXrIJ/oXhznH54clNPW0E/UDk7STM6UDk+SjI4SjE4gGxaY0xBWkc/VUU/UEM/RkFCRU1TPkVMO0JJOkFIbWttRUtRNjVCPz5GNTRBKyo3JyUyIiEuLSw4bm15iYiVh4aTiIaUeXiFZ2Z1NjY+NzhAPkJGQkdKRElMREpNRUpORktOf4mMkZmcOjM2PTQ3pq2zpKuxpq2zp661qrG4qrG4qbG3qbG3qLC2pKuxoqqvoaiupqyxoKarn6OnmqCjmJ6imZ6iZG10aHB3aXJ5dX+GiZOZiZKYho+VhY6UhY6TWGh2XGx6X298aHiEcX+Kb32Hb32HOkJIPkVLRUxSRk1TR05USE5UR01TS1FXRkxRUFVZcnh8f4SJjZOYoKassba9vcLKyM7V0tjg2d7m5Ojv8vT19fb40tPYoayzbnuHT1xpSldkQ1FfPkxaOklWPUtZRVNhVGNxU2JwTVxqUWBtdH+GUGdzeIuVhI+VUml1i5ykgI6WYHaCjp2ncoSPXHeHaX6LXneFXneHi6GwssDJrrvFrrzFrrzFr7zGr7zGr73GsL3HsL3HsL3HsL3IsL7IMzY4MjU3MjU3MTQ3MDM2MDM1MDM1MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM1MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2MDM2ODk7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')
  };
  // Meter just the glass aperture. The old tape profiles remain available
  // for cross-origin films, slow decoders and offline file playback.
  const W=16,H=10,linear=Float32Array.from({length:256},(_,c)=>{
    const x=c/255;
    return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  });
  const emitted=[0,0,0,0,0],target=[0,0,0,0,0,0];
  let meter=null,source=null,src='',at=-Infinity,pts=-Infinity,last=0;
  let disabled=false,slowReads=0,pendingFrame=false;
  function measure(video){
    if(disabled||video.readyState<2||!video.videoWidth||!video.videoHeight||video.seeking)return false;
    const before=performance.now();
    try{
      if(!meter){
        const bitmap=document.createElement('canvas');bitmap.width=W;bitmap.height=H;
        meter=bitmap.getContext('2d',{alpha:false,willReadFrequently:true});
      }
      const crop=window.PPK_CRT?.sourceRect(video)||[0,0,video.videoWidth,video.videoHeight];
      meter.drawImage(video,...crop,0,0,W,H);
      const data=meter.getImageData(0,0,W,H).data;
      // Avoid repeated GPU stalls on devices with expensive video readback.
      slowReads=performance.now()-before>8?slowReads+1:0;
      if(slowReads>=2)disabled=true;
      let r=0,g=0,b=0,x=0,y=0;
      for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k+=4){
        const R=linear[data[k]],G=linear[data[k+1]],B=linear[data[k+2]];
        const lum=.2126*R+.7152*G+.0722*B;
        r+=R;g+=G;b+=B;x+=lum*((i+.5)*2/W-1);y+=lum*(1-(j+.5)*2/H);
      }
      const sum=.2126*r+.7152*g+.0722*b+W*H*.035;
      emitted[0]=r/(W*H);emitted[1]=g/(W*H);emitted[2]=b/(W*H);
      emitted[3]=x/sum;emitted[4]=y/sum;
      return true;
    }catch{
      disabled=true;meter=null;
      return false;
    }
  }
  function sample(video,out,effects=true){
    if(!effects||!video||!Number.isFinite(video.currentTime)){
      out[0]=.49;out[1]=.90;out[2]=.84;out[3]=2.35;out[4]=out[5]=0;
      source=null;
      return out;
    }
    const now=performance.now(),time=video.currentTime,id=video.currentSrc||video.dataset?.tape;
    const changed=video!==source||id!==src;
    if(changed){source=video;src=id;disabled=false;slowReads=0;}
    const ready=video.readyState>=2&&!video.seeking;
    const jump=changed||(pendingFrame&&ready)||Math.abs(time-pts)>.48||(video.paused&&time!==pts);
    if(jump||time!==pts&&now-at>=110){
      at=now;pts=time;pendingFrame=!ready;
      const track=tapes[video.dataset?.tape];
      if(!measure(video)){
        emitted[3]=emitted[4]=0;
        if(track){
          const end=track.length/3-1,n=Math.max(0,Math.min(end,time*3));
          const a=Math.floor(n),b=Math.min(end,a+1),f=n-a;
          for(let k=0;k<3;k++){
            const v=(track[3*a+k]*(1-f)+track[3*b+k]*f)/255;
            emitted[k]=v*v;
          }
        }else emitted[0]=emitted[1]=emitted[2]=.16;
      }
      window.PPK_CRT?.applyTitleLight(video,emitted);
      const energy=.2126*emitted[0]+.7152*emitted[1]+.0722*emitted[2];
      const peak=Math.max(.015,emitted[0],emitted[1],emitted[2]);
      target[0]=.19+.66*emitted[0]/peak;
      target[1]=.23+.72*emitted[1]/peak;
      target[2]=.27+.70*emitted[2]/peak;
      target[3]=.095+6.65*energy**.59;
      target[4]=emitted[3]*.28;target[5]=emitted[4]*.16;
    }
    // A soft afterglow follows cuts. A seek or paused frame settles immediately.
    const blend=jump||video.paused?1:1-Math.exp(-(now-last)/(target[3]>out[3]?94:150));
    for(let i=0;i<6;i++)out[i]=Number.isFinite(out[i])?out[i]+(target[i]-out[i])*blend:target[i];
    last=now;return out;
  }
  return {sample};
})();
