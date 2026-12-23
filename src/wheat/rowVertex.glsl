
#define FV_VERTEX
attribute vec4 iCover,iPlane;
uniform highp sampler2DArray uFaces;
varying vec3 fvRelative;
flat varying vec4 fvPlane;
flat varying float fvCover;
centroid varying vec3 fvEdgeLoc,fvEdgeNormal;
uniform vec2 fvNearViewport;
flat varying vec4 fvRowStep;
// Project the rim at the size and tilt of this instance.
vec4 fvProjectRow(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    float z=max(.0001,-mv[3].z);
    vec2 scale=.5*fvNearViewport*vec2(projectionMatrix[0][0],projectionMatrix[1][1])/z;
    vec2 a=scale*(mv[0].xy+mv[3].xy*(mv[0].z/z));
    vec2 b=scale*(mv[2].xy+mv[3].xy*(mv[2].z/z));
    float det=a.x*b.y-a.y*b.x;
    float limit=.125*dot(mv[1].xyz,mv[1].xyz)*scale.x*scale.y;
    return vec4(b.y,-a.y,-b.x,a.x)*(.5*sign(det)/max(.00001,max(limit,abs(det))));
}
// Shared by the GLB, the row grids and the relief shadows. Use the same
// physical coin under either finish. A tilted contact plane reaches the
// crest of the portrait before the lower devices and protected fields.

float fvContactPlane(vec2 p,float rev,float wear,float seed){
    float a=6.2831853*fract(17.89*seed+rev*.374);
    float lean=dot(p,vec2(cos(a),sin(a)));
    return .984-.835*wear-.048*rev
          -(.16*lean+.047*sin(7.*lean+seed*25.))*(.38+.62*(1.-wear));
}
float fvRubHeight(vec2 p,float rev,float h,float wear,float seed){
    float base=.078;
    float over=h-fvContactPlane(p,rev,wear,seed);
    // Soft approach to a burnished plateau, never cut below the field.
    float excess=max(0.,over+.12);
    float cut=excess*excess/(excess+.145);
    float rub=min(1.,wear*5.)*min(max(0.,h-base)*.89,cut);
    rub+=max(0.,h-base-rub)*.42*wear*wear;
    return h-rub*(1.-smoothstep(.91,.946,length(p)));
}
#ifdef FV_VERTEX
float fvCirculatedY(vec3 point,float side,vec4 profile,float seed,float halfThickness){
    float field=halfThickness-.023935-.0022-(side>0.?.0026:0.);
    float h=(side*point.y-field)/.0282;
    vec2 raw=vec2(point.x,side*point.z);
    float worn=fvRubHeight(raw,1.-step(0.,side),h,profile.x,seed);
    return point.y+side*.0282*(worn-h);
}
#endif
uniform highp sampler2DArray fvDies,fvPunches;
struct FVDie { vec4 s; vec4 h; vec4 k; };
#ifdef FV_DETAIL
uniform float fvQuality;
uniform highp sampler2D fvDetail;
uniform highp sampler2DArray fvDetails;
#ifndef FV_VERTEX

#endif
#endif
#ifdef FV_DETAIL
// Base 2K channels retain masks, hue and angular changes. Select sharper slope,
// relief and reflected energy from exactly the same digit window as the base.
void fvRefine(inout FVDie d,vec2 uv,float tile,float lod){
    if(fvQuality<3.)return;
    float m=clamp(lod+1.-.35,0.,tile<0.?9.:4.75);
    vec4 detail=tile<0.?textureLod(fvDetail,uv,m):textureLod(fvDetails,vec3(uv,tile),m);
    d.k.r=detail.a;
#ifndef FV_VERTEX
    d.s.xy=detail.xy;
    d.k.g=detail.z;

#endif
}
#endif

float fvWindow(vec2 uv,vec4 code,out vec2 base){
        vec2 pixel=uv*4096.;
        base=vec2(0.);
        float tile=-1.;
        float tens=mod(code.x,10.);
        if(code.x>=10. && pixel.x>=2770. && pixel.x<2992. && pixel.y>=2650. && pixel.y<2986.) {
            tile=24.; base=vec2(2736.,2592.);
        } else if(code.x>=10. && pixel.x>=2992. && pixel.x<3216. && pixel.y>=2650. && pixel.y<3000.) {
            tile=25.; base=vec2(2952.,2616.);
        } else if(pixel.y>=2640. && pixel.y<2986. && pixel.x>=3216. && pixel.x<3446. && tens!=5.) {
            tile=tens<6.?tens:19.+tens-6.; base=vec2(3184.,2592.);
        } else if(pixel.y>=2620. && pixel.y<2986. && pixel.x>=3446. && pixel.x<3672. && code.y!=2.) {
            tile=6.+code.y; base=vec2(3424.,2592.);
        } else if(pixel.y>=2990. && pixel.y<3184. && pixel.x>=3136. && pixel.x<3328. && code.z!=1.) {
            tile=code.z==3.?23.:16.+code.z; base=vec2(3088.,2864.);
        }
        return tile;
}
FVDie fvSample(vec2 raw, float rev, vec4 code, float lod) {
    vec2 uv=.5+.5*raw;
    if(rev<.5) {
        vec2 base;
        float tile=fvWindow(uv,code,base);
        if(tile>=0.) {
            vec2 p=(uv*4096.-base)/vec2(288.,416.);
            float m=clamp(lod,0.,3.75);
            FVDie d=FVDie(textureLod(fvPunches,vec3(p,3.*tile),m),
                         textureLod(fvPunches,vec3(p,3.*tile+1.),m),
                         textureLod(fvPunches,vec3(p,3.*tile+2.),m));
#ifdef FV_DETAIL
            fvRefine(d,p,tile,lod);
#endif
            return d;
        }
    }
    FVDie baseDie=FVDie(textureLod(fvDies,vec3(uv,3.*rev),lod),
                 textureLod(fvDies,vec3(uv,3.*rev+1.),lod),
                 textureLod(fvDies,vec3(uv,3.*rev+2.),lod));
#ifdef FV_DETAIL
    if(rev<.5)fvRefine(baseDie,uv,-1.,lod);
#endif
    return baseDie;
}
FVDie fvStrike(vec2 p,float rev,vec4 code,float lod){
    FVDie a=fvSample(p,rev,code,lod);
    if(rev<.5 && code.w!=0. && dot(p,p)<.884) {
        float c=cos(code.w),s=sin(code.w);
        vec2 q=mat2(c,-s,s,c)*p;
        FVDie b=fvSample(q,rev,code,lod);
        // The second impression is on the legends and date. Keep the hubbed
        // portrait and the separately applied mint mark single.
        float legend=smoothstep(.025,.60,1.-2.*b.s.z);
        float exposed=smoothstep(-.004,.021,b.k.r-a.k.r);
        float blend=.925*legend*exposed*(1.-smoothstep(.025,.45,2.*a.s.z-1.));
        b.s.xy=.5+mat2(c,s,-s,c)*(b.s.xy-.5);
        a=FVDie(mix(a.s,b.s,blend),mix(a.h,b.h,blend),mix(a.k,b.k,blend));
    }
    return a;
}
