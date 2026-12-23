
fvEdgeLoc=position;
fvEdgeNormal=normal;
fvRowStep=fvProjectRow();
if(abs(normal.y)>.9999 && normal.y*instanceMatrix[1].y>0.){
    float side=sign(normal.y);
    vec2 p=vec2(position.x,side*position.z);
    float z;
    if(side>0. || iC.w==30.){
        FVDie die=fvStrike(p,1.-step(0.,side),iD,3.1);
        z=iC.z-.023935-.0022+.0282*die.k.r;
        if(side>0.)z-=.00260*(1.-smoothstep(.925*.925,.97*.97,dot(p,p)));
    }else{
        float height=textureLod(uFaces,vec3(.5+.5*p,iB.w),1.).b;
        z=iC.z-.021+.045*(height-1./6.);
    }
    transformed.y=side*mix(z,iC.z,smoothstep(.954,.97799,length(p)));
    if(iC.w==30. && iC.x>.5)
        transformed.y=fvCirculatedY(transformed,side,iA,iB.x,iC.z);
}
fvPlane=iPlane;
fvCover=iCover.w;
fvRelative=mat3(instanceMatrix)*transformed/length(instanceMatrix[1].xyz)-iCover.xyz;
