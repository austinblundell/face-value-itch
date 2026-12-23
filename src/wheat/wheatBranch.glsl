
bool studioSurface=uC.w==30.;
if (studioSurface) {
#ifdef FV_DETAIL
    if(fvPrelit*vLNor.y>.99999){
        vec2 uv=.5+.5*mix(vLoc.xz,fvCovered,fvScreen.y);
        gl_FragColor=fvScreen.y==0. ? textureLod(fvLighting,uv,0.) :
            textureGrad(fvLighting,uv,fvFootprint.xy,fvFootprint.zw);
    }
    else
#endif
    gl_FragColor=vec4(fvPaint(),1.);
#ifdef FV_NEAR
    gl_FragColor.rgb*=fvVisibility();
#endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
}
