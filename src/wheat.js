import * as THREE from "three";
import { DENOMS, rng } from "./odds.js";
import { METALS, metalOf } from "./faces.js";
import { centFinish } from "./finish.js";
import rowVertex from "./wheat/rowVertex.glsl";
import rowDisplace from "./wheat/rowDisplace.glsl";
import wheatVertex from "./wheat/wheatVertex.glsl";
import wheatDisplace from "./wheat/wheatDisplace.glsl";
import wheatFragment from "./wheat/wheatFragment.glsl";
import wheatBranch from "./wheat/wheatBranch.glsl";
import wheatColors from "./wheat/wheatColors.json";

export function createWheat(renderer, getDesk, stage, coinMaterial, GONE) {
  const issue = c => c?.den === 'cent' && (c.d === 'wheat' || c.d === 'steel');
  const Lo = ['iA','iB','iC','iD'];
  const wheatUniforms = {
    fvDies:{value:null}, fvPunches:{value:null}, fvCollar:{value:null},
    fvPalette:{value:null}, fvWearMap:{value:null}
  };
  const ultra = { uniforms: { fvQuality:{value:0}, fvDetail:{value:null}, fvDetails:{value:null} } };

  // The lab exports one closed indexed mesh in metres. Convert it once, in
  // place, to the game's radius units. No resampling of the sculpt or rim.
  const fullDie=(()=>{
    const faceIndices=768*768*6;
    let geometry=null;
    async function load(){
      const buf=(await readAsset('1952-D',63849628)).buffer,head=new Uint32Array(buf,0,5);
      const indices=new Uint32Array(buf,buf.byteLength-7981056*4,7981056);
      for(let i=1;i<indices.length;i++)indices[i]+=indices[i-1];
      if(head[0]!==0x46546c67||head[1]!==2||head[2]!==buf.byteLength)throw Error('Unexpected inspection mesh header');
      const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,head[3])));
      const chunk=28+head[3];
      function read(id,Type,expected){
        const view=doc.bufferViews[doc.accessors[id].bufferView];
        if(view.byteLength!==4*expected)throw Error('Unexpected inspection mesh layout');
        return new Type(buf,chunk+(view.byteOffset||0),expected);
      }
      const pos=read(0,Float32Array,1330178*3),normal=read(1,Float32Array,pos.length);
      const idx=read(2,Uint32Array,2660352*3);
      for(const data of [pos,normal]){
        const scale=data===pos?1/.009525:1;
        for(let j=0;j<data.length;j+=3){
          const y=data[j+1];
          data[j]*=scale;data[j+1]=data[j+2]*scale;data[j+2]=-y*scale;
        }
      }
      // Arrange front, edge, back contiguously. At ordinary viewing angles
      // the entire opposite face is behind the solid rim. Keep both at grazing.
      const edge=idx.slice(2*faceIndices);
      idx.copyWithin(faceIndices+edge.length,faceIndices,2*faceIndices);
      idx.set(edge,faceIndices);
      geometry=new THREE.BufferGeometry;
      geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));
      geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));
      geometry.setIndex(new THREE.BufferAttribute(idx,1));geometry.computeBoundingSphere();
      geometry.name='1952-D • full die';
    }
    // Evaluate the studio rig once per die-space sample, then draw the
    // actual relief. Subpixel triangles otherwise run the complete lighting
    // and shadow integrator repeatedly for the same pixel. The magnifier
    // still evaluates the original shader directly at its own resolution.
    const view=new THREE.Matrix4;
    let lighting;
    // Invert the projection of the die's two tangents at its center. The
    // derivatives of each tiny relief triangle would flicker near a silhouette.
    // These two vectors give the UV footprint of one horizontal and vertical
    // screen pixel, including the aspect and orientation of the foreshortening.
    function footprint(renderer,camera,mesh,uniforms,dot){
      const dst=renderer.getRenderTarget()||renderer.domElement;
      const m=view.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
      const p=camera.projectionMatrix.elements,z=Math.max(.0001,-m[14]);
      const sx=.5*dst.width*p[0]/z,sy=.5*dst.height*p[5]/z;
      const ax=sx*(m[0]+m[12]*m[2]/z),ay=sy*(m[1]+m[13]*m[2]/z);
      const bx=sx*(m[8]+m[12]*m[10]/z),by=sy*(m[9]+m[13]*m[10]/z);
      const det=ax*by-ay*bx;
      // Leave the approved face-on rendering at the original sampling rate.
      const t=Math.max(0,Math.min(1,(.93-Math.abs(dot))/.23));
      const strength=t*t*(3-2*t);
      uniforms.fvScreen.value.set(2*sy*Math.hypot(m[4],m[5],m[6]),strength);
      // Cap the long axis before the view reaches edge-on. At that point
      // the rolled rim hides most of the face.
      const grazing=Math.min(1,8*Math.abs(dot));
      const k=Math.abs(det)>1e-6 ? .5*strength*grazing/det : 0;
      uniforms.fvFootprint.value.set(by*k,-ay*k,-bx*k,ax*k);
    }
    function lightMap(renderer,camera,uniforms,side){
      if(!lighting){
        const scene=new THREE.Scene;
        const target=new THREE.WebGLRenderTarget(1024,1024,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,
          minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())});
        const material=new THREE.ShaderMaterial({
          uniforms:{...wheatUniforms,...ultra.uniforms,
            uA:{value:null},uB:{value:null},uC:{value:null},uD:{value:null},uSet:{value:null},
            fvScreen:{value:null},uKeyDir:{value:null},fvFull:{value:1},fvReliefShadow:{value:1},vLNor:{value:new THREE.Vector3},
            vAx:{value:new THREE.Vector3},vAy:{value:new THREE.Vector3},vAz:{value:new THREE.Vector3}},
          vertexShader:`varying vec3 vLoc;
          void main(){vLoc=vec3(position.x,0.,position.y);gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`#define FV_DETAIL
          uniform vec4 uA,uB,uC,uD,uSet;
          uniform vec3 uKeyDir,vAx,vAy,vAz;
          varying vec3 vLoc;
          uniform vec3 vLNor;
          float sat(float x){return clamp(x,0.,1.);}
          `+wheatFragment+`
          void main(){
            if(dot(vLoc.xz,vLoc.xz)>.975)discard;
            gl_FragColor=vec4(fvPaint(),1.);
          }`,
          depthTest:false,depthWrite:false
        });
        const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
        quad.frustumCulled=false;scene.add(quad);
        lighting={scene,target,material};
      }
      const {scene,target,material}=lighting;
      const u=material.uniforms;
      for(const k of ['uA','uB','uC','uD','uSet','uKeyDir','fvScreen','fvFull','fvReliefShadow'])u[k].value=uniforms[k].value;
      u.vLNor.value.set(0,side,0);
      // Keep the prepass at least as dense as the handheld image on larger
      // displays. Bucket sizes to avoid reallocating textures during a tilt.
      const height=renderer.getRenderTarget()?.height||renderer.domElement.height;
      const size=Math.min(4096,Math.max(1024,Math.ceil(height/512)*512));
      if(target.width!==size)target.setSize(size,size);
      u.vAx.value.setFromMatrixColumn(view,0).normalize();
      u.vAy.value.setFromMatrixColumn(view,1).normalize();
      u.vAz.value.setFromMatrixColumn(view,2).normalize();
      const saved=renderer.getRenderTarget(), shadows=renderer.shadowMap.autoUpdate;
      try{
        renderer.shadowMap.autoUpdate=false;
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
      }finally{
        renderer.setRenderTarget(saved);
        renderer.shadowMap.autoUpdate=shadows;
      }
      uniforms.fvLighting.value=target.texture;
      uniforms.fvPrelit.value=side;
    }
    function before(renderer,scene,camera,g){
      if(g!==geometry)return;
      const w=this.matrixWorld.elements,c=camera.matrixWorld.elements;
      const x=c[12]-w[12],y=c[13]-w[13],z=c[14]-w[14];
      const dot=(x*w[4]+y*w[5]+z*w[6])/(Math.hypot(x,y,z)*Math.hypot(w[4],w[5],w[6]));
      const uniforms=this.material.userData.u;
      uniforms.fvPrelit.value=0;
      footprint(renderer,camera,this,uniforms,dot);
      if(uniforms.uSet.value.w===0 && (dot>.01 || (dot<-.01 && uniforms.uC.value.w===30)))
        lightMap(renderer,camera,uniforms,Math.sign(dot));
      if(Math.abs(dot)>.16)g.setDrawRange(dot>0?0:faceIndices,g.index.count-faceIndices);
      else g.setDrawRange(0,g.index.count);
    }
    function after(renderer,scene,camera,g){
      if(g===geometry)g.setDrawRange(0,g.index.count);
    }
    function select(hero,coin){
      const mesh=hero.mesh,active=!!(geometry&&hero.size>=1024&&issue(coin));
      hero.u.fvFull.value=active?1:0;
      hero.u.fvPrelit.value=0;
      if(active){
        mesh.onBeforeRender=before;mesh.onAfterRender=after;
        // The lamp's distant shadow on the felt only needs the outline.
        // Relief self-shadowing on the coin is evaluated in die space.
        if(mesh.castShadow&&!hero.silhouette){
          const proxy=hero.silhouette=new THREE.Mesh(hero.mint.geo.cent,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
          proxy.castShadow=true;mesh.add(proxy);
        }
      }
      if(hero.silhouette){mesh.castShadow=!active;hero.silhouette.visible=active}
      if(active)return geometry;
      if(issue(coin))return hero.mint.wheatGeo??=wheatGeometry();
      return coin.den==='dollar'&&coin.d.startsWith('ike')?hero.mint.geo.ike:hero.mint.geo[coin.den];
    }
    return {load,select,get mesh(){return geometry}};
  })();

  function wheatMaterial(shader,hero,near) {
    const main=/void\s+main\s*\(\s*\)\s*\{/;
    shader.fragmentShader=shader.fragmentShader.replace(main,s=>(hero?'#define FV_DETAIL\n':'')+wheatFragment+"\n"+s+"\n"+wheatBranch+"\n");
    if(near){
      shader.vertexShader=shader.vertexShader.replace(main,s=>rowVertex+"\n"+s)
        .replace("#include <begin_vertex>",s=>s+"\n"+rowDisplace+"\n");
      shader.fragmentShader=shader.fragmentShader.replace(wheatFragment,"#define FV_NEAR\n"+wheatFragment)
        .replace("#include <opaque_fragment>","outgoingLight*=fvVisibility();\n#include <opaque_fragment>");
    }
    if(hero){
      // With MSAA many triangles only cover a fraction of a pixel. Keep a
      // coordinate inside the covered area for tilted highlights, alongside
      // the original center sample for straight-on viewing and the loupe.
      const vary='varying vec3 vLoc,vLNor,vAx,vAy,vAz;';
      const safe='centroid varying vec2 fvCovered; centroid varying vec3 vLNor; varying vec3 vLoc,vAx,vAy,vAz;';
      shader.vertexShader=shader.vertexShader.replace(vary,safe)
        .replace('vLoc=position;', 'vLoc=position;fvCovered=position.xz;');
      shader.fragmentShader=shader.fragmentShader.replace(vary,safe);
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',part=>part+'\nif(fvFull>.5 && gl_VertexID>=591361 && gl_VertexID<1182722 && uC.w!=30.)objectNormal=vec3(0.,-1.,0.);\n').replace('vLNor=normal;', 'vLNor=(fvFull>.5 && gl_VertexID<1182722)?vec3(0.,gl_VertexID<591361?1.:-1.,0.):normal;').replace(main,s=>wheatVertex+"\n"+s)
        .replace("#include <begin_vertex>",s=>s+"\n"+wheatDisplace+"\n");
    }
  }
  // Continuous face grid for the struck relief and twelve bands per rolled shoulder.
  // Same diameter and thickness as the other cents. No reeds on the collar.
  function wheatGeometry(M=192,B=12){
    const S=M+1,Z=DENOMS.cent.thick/DENOMS.cent.dia;
    const positions=[],normals=[],idx=[],perimeter=[];
    const add=(x,y,z,nx,ny,nz)=>{positions.push(x,y,z);normals.push(nx,ny,nz)};
    for(let j=0;j<M;j++)perimeter.push(j);
    for(let j=0;j<M;j++)perimeter.push(M+j*S);
    for(let j=M;j>0;j--)perimeter.push(j+M*S);
    for(let j=M;j>0;j--)perimeter.push(j*S);
    let previous;
    function join(loop){
      if(previous)for(let j=0;j<loop.length;j++){
        let k=(j+1)%loop.length;
        idx.push(previous[j],previous[k],loop[j],previous[k],loop[k],loop[j]);
      }
      previous=loop;
    }
    function square(j){
      const x=2*(j%S)/M-1,z=2*Math.floor(j/S)/M-1;
      return [x*Math.sqrt(1-.5*z*z),z*Math.sqrt(1-.5*x*x)];
    }
    const circle=perimeter.map(square);
    for(const side of [1,-1]){
      const base=positions.length/3;
      for(let j=0;j<S*S;j++){
        const [x,z]=square(j),a=j+base;
        add(.978*x,side*Z,.978*z,0,side,0);
        if(j%S<M&&j<M*S){
          if(side>0)idx.push(a,a+S,a+1,a+1,a+S,a+S+1);
          else idx.push(a,a+1,a+S,a+1,a+S+1,a+S);
        }
      }
      const edge=perimeter.map(j=>base+j);
      if(side>0)join(edge);
      for(let t=1;t<=B;t++){
        const a=(side>0?t:B+1-t)*Math.PI/(2*B),s=Math.sin(a),c=Math.cos(a);
        const r=.978+.022*s,y=side*(Z-.0176+.0176*c),length=Math.hypot(.0176*s,.022*c);
        const ring=circle.map(([x,z])=>{
          add(r*x,y,r*z,.0176*x*s/length,side*.022*c/length,.0176*z*s/length);
          return positions.length/3-1;
        });
        join(ring);
      }
      if(side<0)join(edge);
    }
    const geo=new THREE.BufferGeometry;
    geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    geo.setIndex(idx);geo.computeBoundingSphere();
    return geo;
  }

  // Only the live cent row needs relief. Other instanced draws (piles, tray,
  // stacks) stay cheap. Reuse the row's strike atlas and per-coin parameters.
  const rowCapacity=32, closeSlots=4;
  function createNearRow(row){
    const geo=wheatGeometry(80,6);
    for(const name of [...Lo,'iCover','iPlane'])
      geo.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(rowCapacity*4),4).setUsage(THREE.DynamicDrawUsage));
    const viewport={value:new THREE.Vector2};
    const mat=material(false,{...row.u,fvNearViewport:viewport},true);
    const near=new THREE.InstancedMesh(geo,mat,rowCapacity);
    near.castShadow=near.receiveShadow=true;
    near.frustumCulled=false;
    near.count=0;
    row.group.add(near);
    row.near=near;
    // The four closest positions get denser relief. The remainder share the
    // same CPU-side instance data starting after the close group.
    const lower=wheatGeometry(44,4);
    for(const name of [...Lo,'iCover','iPlane']){
      const data=geo.attributes[name].array.subarray(4*closeSlots);
      lower.setAttribute(name,new THREE.InstancedBufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage));
    }
    const outer=row.outer=new THREE.InstancedMesh(lower,mat,rowCapacity-closeSlots);
    outer.onBeforeRender=near.onBeforeRender=renderer=>{
      const target=renderer.getRenderTarget()||renderer.domElement;
      viewport.value.set(target.width,target.height);
    };
    outer.instanceMatrix=new THREE.InstancedBufferAttribute(near.instanceMatrix.array.subarray(16*closeSlots),16).setUsage(THREE.DynamicDrawUsage);
    outer.castShadow=outer.receiveShadow=true;
    outer.frustumCulled=false;outer.count=0;
    row.group.add(outer);
    // Short-range occlusion on the felt, in addition to the desk lamp's cast
    // shadow. The dark part stays under the low lip of a tilted penny.
    const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8,2.8),new THREE.RawShaderMaterial({
      glslVersion:THREE.GLSL3,transparent:true,depthWrite:false,
      uniforms:{felt:{value:stage.y+.006}},
      vertexShader:`in vec3 position;in mat4 instanceMatrix;
      uniform mat4 modelViewMatrix,projectionMatrix;uniform float felt;
      out vec2 uv;out float gap;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        float radius=length(instanceMatrix[1].xyz);
        vec3 axis=instanceMatrix[1].xyz*sign(instanceMatrix[1].y)/radius;
        vec2 offset=vec2(position.x,-position.y);
        float y=max(.25,axis.y);
        float drop=dot(offset,axis.xz)/y;
        uv=offset;
        gap=max(0.,(center.y-felt)/radius-.08/y-drop);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center.x+offset.x*radius,felt,center.z+offset.y*radius,1.);
      }`,
      fragmentShader:`precision highp float;in vec2 uv;in float gap;out vec4 color;
      void main(){
        float w=.056+.63*gap;
        float shadow=(1.-smoothstep(.88-w,1.02+w,length(uv)))*exp(-4.9*gap);
        color=vec4(.025,.011,.006,.59*shadow);
      }`
    }),rowCapacity);
    shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shade.frustumCulled=false;shade.renderOrder=1;
    row.group.add(shade);row.contact=shade;
  }
  function placeNearRow(desk,src,radius){
    const row=desk.row, order=desk.order;
    if(!row.near)createNearRow(row);
    const mesh=row.near, a=mesh.geometry.attributes,old=src.geometry.attributes;
    const matrices=src.instanceMatrix.array, target=mesh.instanceMatrix.array;
    const extent=Math.min(16,Math.ceil(desk.aspect()*6.0+1));
    // Taking the final penny leaves the camera just beyond the new end
    // for a few frames. Match the desk's clamped selection during that slide.
    const center=Math.max(0,Math.min(order.length-1,Math.round(desk.pos)));
    let count=0,close=0;
    // Submit the topmost coins first, so hidden fragments fail the depth test.
    for(let step=0;step<extent*2;step++){
      const j=center+(step%2===0?-1:1)*(1+(step>>1));
      if(j<0||j>=order.length)continue;
      const id=order[j],coin=desk.coins[id],k=id*16;
      if(!issue(coin)||Math.hypot(matrices[k],matrices[k+1],matrices[k+2])<radius*.5)continue;
      const slot=count++;
      if(step<closeSlots)close++;
      target.set(matrices.subarray(k,k+16),slot*16);
      for(const name of Lo)a[name].array.set(old[name].array.subarray(id*4,id*4+4),slot*4);
      // The adjacent coin toward the gap lies above this one. Derive its
      // cylinder directly from this frame's pose, including during a slide.
      const inner=j-Math.sign(j-center),q=16*order[inner];
      const x=(matrices[q+12]-matrices[k+12])/radius;
      const y=(matrices[q+13]-matrices[k+13])/radius;
      const z=(matrices[q+14]-matrices[k+14])/radius;
      const weight=Math.max(0,Math.min(1,(1.6-Math.hypot(x,y,z))*2.5,(Math.abs(inner-desk.pos)-.55)/.45));
      const sign=Math.sign(matrices[q+5])/radius;
      a.iCover.setXYZW(slot,x,y,z,weight);
      a.iPlane.setXYZW(slot,matrices[q+4]*sign,matrices[q+5]*sign,matrices[q+6]*sign,0);
    }
    // Read all neighbor transforms before hiding their low-detail instances.
    for(let k=0;k<count;k++)src.setMatrixAt(a.iB.getZ(k)/2,GONE);
    for(const name in a)if(a[name].isInstancedBufferAttribute)a[name].needsUpdate=true;
    mesh.instanceMatrix.needsUpdate=true;
    const outer=row.outer;
    row.contact.instanceMatrix.array.set(target.subarray(0,count*16));
    row.contact.instanceMatrix.needsUpdate=true;
    // Keep the threshold at two positions per side even at the end of a
    // roll, or when an Indian Head cent is present between two Lincolns.
    if(close<closeSlots && count>close){
      for(const name of [...Lo,'iCover','iPlane'])
        a[name].array.copyWithin(closeSlots*4,close*4,count*4);
      target.copyWithin(closeSlots*16,close*16,count*16);
    }
    mesh.count=close;outer.count=count-close;
    mesh.visible=close>0;outer.visible=outer.count>0;
    if(outer.visible){
      outer.instanceMatrix.needsUpdate=true;
      for(const name of [...Lo,'iCover','iPlane'])outer.geometry.attributes[name].needsUpdate=true;
    }
    row.contact.count=count;row.contact.visible=count>0;
  }
  function hideNearRow(row){
    if(row.near)row.near.visible=row.outer.visible=row.contact.visible=false;
  }

  const grades=[
    ['AG-3',1],['G-4',.91],['VG-8',.76],['F-12',.62],['VF-20',.46],
    ['EF-40',.25],['AU-55',.10],['MS-63',0]
  ];
  const limit=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
  function finish(random,grade){
    const wear=grades[grade][1];
    const storage=random.normal(); // tarnish and circulation are only partly correlated
    const tone=limit(.18+.68*Math.sqrt(wear)+.135*storage,.045+.78*wear,.98);
    const grime=limit(.025+.53*wear+.13*tone+.105*random.normal(),.01,.86);
    const luster=limit(Math.exp(-5.2*wear)*(.99-.12*tone+.12*random.normal()),.025,1);
    return [tone,grime,luster];
  }


  function params(c, front=0, back=0) {
    // The web game already derives a stable visual grade and a 24-bit
    // pattern from the saved coin. Give the finish its own random stream.
    const condition = centFinish(c);
    const random = rng(condition?.pattern ?? Math.floor((c.seed ?? 0)*1048576));
    const grade = condition ? ['G','VG','F','VF','XF','AU'].indexOf(condition.grade)+1 : 7;
    const profile = [grades[grade][1], ...finish(random,grade)];
    const stamp = [Math.floor(c.y/10)%10, c.y%10, c.m==='D'?1:c.m==='S'?2:0,
                   c.v==='ddo' && c.y===1955 ? -.06 : 0];
    return [profile, [random(), METALS.indexOf(metalOf(c)), front, back],
            [condition?1:0, 0, DENOMS.cent.thick/DENOMS.cent.dia, 30], stamp];
  }

  // The die and punch files are planar RGBA. Write the interleaved data
  // directly to the final buffer. The detail maps and GLB are interleaved.
  async function readAsset(name, size, plane=0, compressed=true) {
    const response = await fetch('assets/wheat/'+name+'.bin', {priority:'low'});
    if(!response.ok) throw Error('Missing Wheat asset '+name);
    // itch.io marks gzipped assets with Content-Encoding, so fetch has
    // already decoded them. A plain file host sends the packed bytes.
    const packed = compressed && response.headers.get('content-encoding') !== 'gzip';
    const stream = packed ? response.body.pipeThrough(new DecompressionStream('gzip')) : response.body;
    const data = new Uint8Array(size);
    const reader = stream.getReader();
    let offset = 0;
    for(;;) {
      const {value,done} = await reader.read();
      if(done)break;
      if(offset+value.length>size)throw Error('Invalid Wheat asset '+name);
      if(!plane) {
        data.set(value,offset);
        offset+=value.length;
        continue;
      }
      for(let i=0;i<value.length;) {
        const channel=Math.floor(offset/plane), j=offset%plane;
        const end=i+Math.min(plane-j,value.length-i);
        let target=(channel>>2)*4*plane+4*j+(channel&3);
        offset+=end-i;
        for(;i<end;i++,target+=4)data[target]=value[i];
      }
    }
    if(offset!==size)throw Error('Incomplete Wheat asset '+name);
    return data;
  }
  async function texture(name,w,h,layers=1,planar=false,repeat=false) {
    const bytes=await readAsset(name,4*w*h*layers,planar?w*h:0,!repeat);
    const tex=layers>1?new THREE.DataArrayTexture(bytes,w,h,layers):new THREE.DataTexture(bytes,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);
    if(repeat)tex.wrapS=1000;
    if(name==='wear')tex.wrapT=1000;
    tex.format=THREE.RGBAFormat; tex.type=THREE.UnsignedByteType; tex.colorSpace=THREE.NoColorSpace; tex.flipY=false;
    tex.generateMipmaps=true; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.magFilter=THREE.LinearFilter;
    tex.anisotropy=planar?4:repeat?1:2;
    tex.needsUpdate=true;
    return tex;
  }
  let loading, inspection, firstPhoto, ready=false;
  function prepare() {
    return loading ??= (async()=>{
      if(!window.DecompressionStream || renderer.capabilities.maxTextureSize<4096) return false;
      const [die,punch,collar,wear]=await Promise.all([
        texture('dies',2048,2048,6,true),texture('punches',144,208,78,true),
        texture('collar',4096,192,1,false,true),texture('wear',1024,1024,1,false,true)
      ]);
      const palette=new THREE.DataTexture(new Uint8Array(wheatColors),129,1,THREE.RGBAFormat,THREE.UnsignedByteType);
      palette.minFilter=palette.magFilter=THREE.LinearFilter;palette.colorSpace=THREE.NoColorSpace;palette.needsUpdate=true;
      for(const tex of [die,punch,collar,wear,palette])renderer.initTexture(tex);
      if(renderer.getContext().getError()!==0) {
        for(const tex of [die,punch,collar,wear,palette])tex.dispose();
        throw Error('Wheat texture limit');
      }
      wheatUniforms.fvDies.value=die;wheatUniforms.fvPunches.value=punch;
      wheatUniforms.fvCollar.value=collar;wheatUniforms.fvWearMap.value=wear;
      wheatUniforms.fvPalette.value=palette;
      return ready=true;
    })().catch(err=>{console.warn('Using standard cents',err);return false});
  }
  // Photos share a queue with the other designs. A stalled first request
  // must not hold up the album or a keeper landing on the page.
  function preparePhoto() {
    return firstPhoto ??= Promise.race([prepare(),new Promise(done=>setTimeout(done,2000))]);
  }
  function inspect() {
    // Loading the full mesh and 4K maps never holds up a roll. Use the
    // same lower-resolution geometry as the album until the mesh arrives.
    return inspection ??= (async()=>{
      await fullDie.load();
      const hero=getDesk()?.hero;
      if(hero && hero.mesh.material===hero.wheatMat && issue(hero.coin))
        hero.mesh.geometry=fullDie.select(hero,hero.coin);
      const [face,digits]=await Promise.all([
        texture('detail4',4096,4096),texture('digits4',288,416,26)
      ]);
      renderer.initTexture(face);renderer.initTexture(digits);
      if(renderer.getContext().getError()!==0) {
        face.dispose();digits.dispose();throw Error('4K texture limit');
      }
      ultra.uniforms.fvDetail.value=face;
      ultra.uniforms.fvDetails.value=digits;
      ultra.uniforms.fvQuality.value=4;
    })().catch(err=>console.warn('Using base Wheat detail',err));
  }
  function material(hero,uniforms,near=false) {
    Object.assign(uniforms,wheatUniforms,ultra.uniforms);
    const mat=coinMaterial(hero,uniforms),compile=mat.onBeforeCompile;
    mat.onBeforeCompile=shader=>{
      compile(shader);
      if(!hero) {
        shader.vertexShader=shader.vertexShader
          .replace('attribute vec4 iA,iB,iC; flat varying vec4 uA,uB,uC;',
                   'attribute vec4 iA,iB,iC,iD; flat varying vec4 uA,uB,uC,uD;')
          .replace('uC=iC;mat3 cm','uC=iC;uD=iD;mat3 cm');
      }
      shader.fragmentShader=shader.fragmentShader.replace('vec4 uA,uB,uC;', 'vec4 uA,uB,uC,uD;');
      wheatMaterial(shader,hero,near);
    };
    mat.customProgramCacheKey=()=>hero?'wheat-hand':near?'wheat-near':'wheat-batch';
    return mat;
  }
  function show(hero,c) {
    if(!hero.wheatMat) {
      hero.originalMat=hero.mesh.material;
      Object.assign(hero.u,{
        uD:{value:new THREE.Vector4},fvFull:{value:0},fvPrelit:{value:0},fvReliefShadow:{value:1},
        fvFootprint:{value:new THREE.Vector4},fvScreen:{value:new THREE.Vector2},fvLighting:{value:null}
      });
      hero.wheatMat=material(true,hero.u);
    }
    hero.mesh.material=hero.wheatMat;
    hero.mesh.geometry=fullDie.select(hero,c);
    const p=params(c);
    ['uA','uB','uC','uD'].forEach((k,i)=>hero.u[k].value.set(...p[i]));
    if(hero===getDesk()?.hero)inspect();
  }
  function select(hero,c,token) {
    if(issue(c)) {
      if(ready) {
        show(hero,c);
        hero.mesh.visible=true;
        return true;
      }
      prepare().then(ok=>{if(ok && hero.token===token)show(hero,c)});
    }
    if(hero.wheatMat && hero.mesh.material===hero.wheatMat) {
      hero.mesh.material=hero.originalMat;
      fullDie.select(hero,c);
    }
    return false;
  }
  function batch(row) {
    const mesh=row.cur;
    if(!mesh)return;
    if(!row.coins.some(issue)) {
      mesh.material=row.mat;
      return;
    }
    if(!ready) {
      const token=row.token;
      prepare().then(ok=>{if(ok && token===row.token && row.cur===mesh)batch(row)});
      return;
    }
    const geo=mesh.geometry;
    if(!geo.attributes.iD)
      geo.setAttribute('iD',new THREE.InstancedBufferAttribute(new Float32Array(row.shown*4),4).setUsage(THREE.DynamicDrawUsage));
    mesh.material=row.wheatMat??=material(false,row.u);
    const a=geo.attributes;
    for(let i=0;i<mesh.count;i++) {
      const slot=i%row.coins.length, c=row.coins[slot];
      if(!issue(c)) {a.iD.setXYZW(i,-1,0,0,0);continue}
      const p=params(c,2*slot,2*slot+1);
      Lo.forEach((key,j)=>a[key].setXYZW(i,...p[j]));
    }
    for(const key of Lo)a[key].needsUpdate=true;
  }
  function dispose(row) {
    row.wheatMat?.dispose();
    for(const mesh of [row.near,row.contact,row.outer])if(mesh) {
      if(mesh!==row.outer)mesh.material.dispose();
      mesh.geometry.dispose();mesh.dispose();
    }
  }
  return {issue,prepare,preparePhoto,select,batch,dispose,hideNearRow,
    waiting:()=>!ready,
    nearby(desk,src,radius) {
      if(src.material===desk.row.wheatMat)placeNearRow(desk,src,radius);
    }
  };
}
