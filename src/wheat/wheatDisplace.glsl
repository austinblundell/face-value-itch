
if(fvFull>.5){
    // Front and back each occupy 769² vertices in the inspection GLB.
    // The approved 1952-D uses the original XYZ positions everywhere.
    if(gl_VertexID<591361){
        vec2 p=position.xz;
        bool alt=any(notEqual(uD.xyz,vec3(5.,2.,1.)));
        if(uD.w!=0. || (alt && p.x>.345 && p.x<.802 && p.y>.27 && p.y<.561)){
            FVDie die=fvStrike(p,0.,uD,0.);
            float z=uC.z-.023935-.0022+.0282*die.k.r;
            z-=.00260*(1.-smoothstep(.925,.97,length(p)));
            transformed.y=mix(z,position.y,smoothstep(.94,.97799,length(p)));
        }
    }else if(gl_VertexID<1182722 && uC.w!=30.){
        vec2 p=vec2(position.x,-position.z);
        float height=textureLod(uFaceR,.5+.5*p,0.).b;
        float z=uC.z-.021+.045*(height-1./6.);
        transformed.y=-mix(z,uC.z,smoothstep(.95,.97799,length(p)));
    }
}else if((uC.w==30. || (uD.x>=0. && normal.y>0.)) && abs(normal.y)>.9999) {
    float side=sign(normal.y);
    vec2 p=vec2(position.x,side*position.z);
    FVDie die=fvStrike(p,1.-step(0.,side),uD,0.);
    float z=uC.z-.023935-.0022+.0282*die.k.r;
    if(side>0.)z-=.00260*(1.-smoothstep(.925*.925,.97*.97,dot(p,p)));
    transformed.y=side*mix(z,uC.z,smoothstep(.975,.97799,length(p)));
}
if(uC.w==30. && uC.x>.5){
    bool full=fvFull>.5;
    if(full?gl_VertexID<1182722:abs(normal.y)>.9999){
        float side=full?(gl_VertexID<591361?1.:-1.):sign(normal.y);
        transformed.y=fvCirculatedY(transformed,side,uA,uB.x,uC.z);
    }
}
