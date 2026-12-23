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
float sq(float v){return v*v;}
float gauss(float v){return exp(-.5*v*v);}

float film(float energy){return 1.095*sqrt(energy/(1.+energy));}
float unorm(float v){return v-.501960784;}
mat2 rotation(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
// The offline fit supplies positive elliptical radiance lobes, a low-order
// light falloff per finish, and low-frequency angular coefficients at the rim.
const vec4 frontFieldA[18]=vec4[](vec4(0.147671036,0.0508095994,-0.02,0.0321453709),
vec4(-0.0951465879,-0.00917687176,0.166600323,0.0264879738),
vec4(0.0814501231,-0.0872208446,0.251821659,0.0146079075),
vec4(0.171009758,-0.0786377773,0.0819807711,0.0380572113),
vec4(-0.201845546,0.0316619099,-0.02,0.258196534),
vec4(0.2644631,0.528152705,0.272267215,0.0436876389),
vec4(0.0328397011,-0.259164261,0.198593498,0.218095926),
vec4(-0.172585324,0.267680439,-0.02,0.172313033),
vec4(0.350552098,0.126615055,-0.02,0.844373769),
vec4(-0.037149466,-0.0228585852,0.0506258617,0.020835811),
vec4(0.0760246479,0.342760879,0.197198269,0.151640079),
vec4(0.340628301,-0.382140889,0.31,0.257876721),
vec4(-0.219477827,0.0970643673,-0.02,0.421670921),
vec4(0.217201299,0.150329892,0.0386150367,0.235705834),
vec4(-0.0211873206,-0.345473717,0.0921095561,0.0460962747),
vec4(0.123022439,0.182388266,0.044,1.02),
vec4(-0.192,0.122,0.068,0.34),
vec4(-0.022,-0.323,0.127,0.18));
const vec4 frontFieldB[18]=vec4[](vec4(3788.95394,3.07787011,1.,0.),
vec4(3906.25,73.0513551,1.,0.),
vec4(960.947297,22.9115185,1.,0.),
vec4(1377.01265,73.0513551,1.,0.),
vec4(395.451216,55.4349117,1.,0.),
vec4(755.803172,4.30272159,1.,0.),
vec4(2697.98934,73.0513551,1.,0.),
vec4(283.251139,46.0800721,1.,0.),
vec4(321.637825,30.7637917,1.,0.),
vec4(3906.25,30.0799819,1.,0.),
vec4(791.468343,30.0292057,1.,0.),
vec4(655.666899,20.2869867,1.,0.),
vec4(958.989877,7.38757562,1.,0.),
vec4(871.308376,3.07787011,1.,0.),
vec4(1219.6041,8.39174268,1.,0.),
vec4(657.462196,12.2255367,1.,0.),
vec4(692.520776,21.2363822,1.,0.),
vec4(472.589792,14.239943,1.,0.));
float frontField(vec2 xy,vec2 slope,vec2 dir){
    float E=0.0032797109;
    for(int i=0;i<18;i++){ vec4 l=frontFieldA[i],m=frontFieldB[i];
        vec2 d=slope-l.xy-l.z*xy;
        vec2 axis=dir;
        vec2 t=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
        E+=l.w*exp(-.5*dot(t*t,m.xy));
    }
    vec4 poly=vec4(xy,xy.x*xy.y,xy.x*xy.x-xy.y*xy.y);
    return film(E*exp(dot(poly,vec4(0.061,-0.14,0.235,0.05))+-0.23*(dot(xy,xy)-.55)));
}
const vec4 wheatFieldA[16]=vec4[](vec4(0.0105375168,0.0169117562,0.155833224,0.135411153),
vec4(-0.206966921,-0.100124974,0.31,0.273567975),
vec4(-0.101725353,0.0256584106,0.18766297,0.11628043),
vec4(0.124819224,0.0472682039,0.200595242,0.149399466),
vec4(-0.358874776,-0.306458608,0.134600824,0.0796971463),
vec4(0.174535839,0.235346416,0.31,0.333683928),
vec4(-0.188107816,-0.206533817,-0.0174526106,0.0345079852),
vec4(-0.0611600978,0.0804300072,0.0942809512,0.0753573099),
vec4(0.150342763,0.020460618,0.0667754526,0.167069729),
vec4(-0.0775692893,-0.21829414,0.31,0.151561888),
vec4(0.0400058233,0.555328087,0.0888856119,0.526551801),
vec4(0.0785809838,-0.163156747,0.104613874,0.143202049),
vec4(-0.194617234,0.135626939,0.0191577856,1.01913981),
vec4(0.280452349,0.197326721,0.0896707291,0.997418835),
vec4(0.131555159,-0.449003737,-0.02,3.1266597),
vec4(-0.217862663,0.061252665,0.0487955531,0.286724515));
const vec4 wheatFieldB[16]=vec4[](vec4(1820.52897,18.5692463,1.,0.),
vec4(583.926615,63.7902809,1.,0.),
vec4(3174.96797,73.0513551,1.,0.),
vec4(720.536102,3.07787011,1.,0.),
vec4(1180.28842,17.9274408,1.,0.),
vec4(841.644354,23.6258107,1.,0.),
vec4(3334.6245,12.9468271,1.,0.),
vec4(3906.25,13.0201359,1.,0.),
vec4(997.96178,11.2549548,1.,0.),
vec4(619.083375,3.07787011,1.,0.),
vec4(486.431258,14.2123367,1.,0.),
vec4(2950.62363,73.0513551,1.,0.),
vec4(1187.32582,73.0513551,1.,0.),
vec4(536.483905,33.9077772,1.,0.),
vec4(36.8759948,73.0513551,1.,0.),
vec4(1400.60251,50.3707767,1.,0.));
float wheatField(vec2 xy,vec2 slope,vec2 dir){
    float E=0.00080245613;
    for(int i=0;i<16;i++){ vec4 l=wheatFieldA[i],m=wheatFieldB[i];
        vec2 d=slope-l.xy-l.z*xy;
        vec2 axis=dir;
        vec2 t=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
        E+=l.w*exp(-.5*dot(t*t,m.xy));
    }
    vec4 poly=vec4(xy,xy.x*xy.y,xy.x*xy.x-xy.y*xy.y);
    return film(E*exp(dot(poly,vec4(0.40063321,-0.167396952,0.871820297,0.345639472))+-0.263697857*(dot(xy,xy)-.55)));
}
const vec4 bustA[16]=vec4[](vec4(0.0490943574,0.234836781,0.233750942,0.387400086),
vec4(0.0154835574,-0.126036391,0.31,0.0827593851),
vec4(0.0108390402,0.0450716216,0.0347243477,0.179005195),
vec4(0.179130149,0.00757296517,0.31,0.0425089516),
vec4(-0.203026191,0.119789559,0.211576624,0.699311588),
vec4(0.129647328,0.0910043386,-0.02,1.13153331),
vec4(-0.0502863888,-0.405128165,0.122875273,0.00369786372),
vec4(-0.111338179,0.0545609493,0.0355923103,1.75219984),
vec4(0.201182504,0.117666203,0.0626119319,1.05680733),
vec4(-0.36043653,-0.191639181,0.31,0.0399934632),
vec4(-0.0153293801,0.407661756,-0.02,1.04081231),
vec4(0.369000888,-0.259691496,0.0587614041,0.0169358912),
vec4(-0.23546924,0.0408041284,0.0670345571,0.364677189),
vec4(0.47194862,0.206248664,0.157938489,0.502463523),
vec4(0.035,-0.111,0.033,0.014),
vec4(-0.16,-0.106,0.035,0.022));
const vec4 bustB[16]=vec4[](vec4(214.973524,731.233053,0.973776135,0.227508327),
vec4(1111.11111,1111.11111,0.979420938,0.20182821),
vec4(570.057855,1111.11111,0.908544876,0.417787277),
vec4(438.374074,84.2834153,0.440045512,0.897975472),
vec4(555.288964,161.341667,0.966459072,0.256820682),
vec4(173.320381,1008.26719,0.98404583,-0.177915163),
vec4(132.885946,322.871829,0.962194262,-0.2723641),
vec4(569.347732,887.161915,0.994143304,0.10806984),
vec4(258.698995,321.587422,0.0415316663,0.999137188),
vec4(112.358626,16.9502376,0.155553107,-0.987827531),
vec4(40.0835324,76.3309017,0.966617391,0.25622416),
vec4(183.919079,94.629705,0.987883133,0.155199598),
vec4(84.1095545,232.944379,0.995170152,-0.098165007),
vec4(58.1964279,109.255745,0.941189977,0.337877828),
vec4(135.208221,51.0204082,1.,0.),
vec4(129.132231,177.777778,1.,0.));
float bust(vec2 xy,vec2 slope,vec2 dir){
    float E=0.00183630478;
    for(int i=0;i<16;i++){ vec4 l=bustA[i],m=bustB[i];
        vec2 d=slope-l.xy-l.z*xy;
        vec2 axis=m.zw;
        vec2 t=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
        E+=l.w*exp(-.5*dot(t*t,m.xy));
    }
    vec4 poly=vec4(xy,xy.x*xy.y,xy.x*xy.x-xy.y*xy.y);
    return film(E*exp(dot(poly,vec4(-0.460519306,-0.0331709774,-0.387505546,-0.0202461606))+0.0645216618*(dot(xy,xy)-.55)));
}
const vec4 letteringA[11]=vec4[](vec4(-0.135730618,0.149103553,0.0415894504,0.123190882),
vec4(-0.208700223,-0.201946571,0.31,0.0859422065),
vec4(-0.0291146818,0.401015347,-0.0180195528,0.442871658),
vec4(0.440306713,0.00773596019,0.31,0.0278574004),
vec4(-0.140872576,-0.0568586476,-0.02,0.0649219665),
vec4(0.286014929,0.184444393,0.00947699362,0.56551857),
vec4(-0.307735617,-0.399312772,0.309638885,0.0110569774),
vec4(-0.523170001,0.381254847,0.0730491552,0.10563713),
vec4(0.188849176,0.891901836,0.0161639474,0.400976675),
vec4(-0.427525544,-0.588211847,0.115948682,0.00479941581),
vec4(-0.09,0.15,0.046,0.3));
const vec4 letteringB[11]=vec4[](vec4(24.8783461,214.495792,0.999997471,0.00224882696),
vec4(222.766763,118.9233,0.995678875,-0.0928632173),
vec4(144.048014,34.7582251,0.95176909,0.306815253),
vec4(107.735722,6.45906299,0.592428278,0.805623197),
vec4(141.687948,78.6240903,0.792160933,-0.610312261),
vec4(49.6090304,222.766763,0.923326272,0.384016399),
vec4(1.64365549,26.8702964,0.998645235,0.0520355184),
vec4(5.23184209,25.9152214,0.989526072,0.144354259),
vec4(2.48151153,11.6389175,0.840786007,-0.541367612),
vec4(12.1235193,38.7347538,0.518627614,-0.855000233),
vec4(90.7029478,168.662506,1.,0.));
float lettering(vec2 xy,vec2 slope,vec2 dir){
    float E=0.00469225882;
    for(int i=0;i<11;i++){ vec4 l=letteringA[i],m=letteringB[i];
        vec2 d=slope-l.xy-l.z*xy;
        vec2 axis=m.zw;
        vec2 t=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
        E+=l.w*exp(-.5*dot(t*t,m.xy));
    }
    vec4 poly=vec4(xy,xy.x*xy.y,xy.x*xy.x-xy.y*xy.y);
    return film(E*exp(dot(poly,vec4(-0.19230536,0.241861005,-0.124604498,0.595898878))+0.0536811822*(dot(xy,xy)-.55)));
}
const vec4 rollA[33]=vec4[](vec4(0.4106304,0.051758,0.1893544,0.0944195),
vec4(0.3771946,0.1171967,0.1909662,0.0760416),
vec4(0.34981,0.1542111,0.1992743,0.0532941),
vec4(0.3276893,0.1642381,0.2066413,0.027647),
vec4(0.3030894,0.1431045,0.2126899,-0.0125671),
vec4(0.2491076,0.0971773,0.191188,-0.0551607),
vec4(0.1809594,0.0606766,0.138741,-0.0537379),
vec4(0.1302098,0.0343616,0.0851698,-0.0238114),
vec4(0.1162493,0.0201285,0.0698505,-0.0125335),
vec4(0.1257964,0.005064,0.0795844,-0.0274426),
vec4(0.1350934,-0.0123925,0.0782015,-0.0330215),
vec4(0.1579337,-0.0245506,0.0697329,-0.0113288),
vec4(0.2328725,-0.0394827,0.1023218,0.0064635),
vec4(0.3176562,-0.0456242,0.1476329,0.0105872),
vec4(0.3576504,-0.037268,0.1524259,0.0014942),
vec4(0.3539826,-0.0385952,0.0988765,-0.0002596),
vec4(0.3410342,-0.0445258,0.0316314,0.0045032),
vec4(0.3411856,-0.0431705,-0.0097922,0.0077337),
vec4(0.3474459,-0.0300819,-0.0286985,0.0030458),
vec4(0.3442372,-0.006306,-0.0365305,-0.0052824),
vec4(0.32514,0.0212381,-0.0409064,-0.0158324),
vec4(0.2994534,0.0490306,-0.0491321,-0.0264869),
vec4(0.2790229,0.077499,-0.0570162,-0.0314782),
vec4(0.2690904,0.103707,-0.0577697,-0.0306164),
vec4(0.2663001,0.129013,-0.0581639,-0.0179063),
vec4(0.2694127,0.1503869,-0.0652339,0.0102965),
vec4(0.2769466,0.1575754,-0.0634715,0.032752),
vec4(0.2851953,0.147571,-0.0433862,0.0363825),
vec4(0.2832887,0.1191197,-0.0269513,0.0380559),
vec4(0.2700215,0.0907772,-0.025504,0.0448846),
vec4(0.2688528,0.0733745,-0.0355944,0.0594323),
vec4(0.2727218,0.0447824,-0.0436337,0.070896),
vec4(0.2789288,-0.0053867,-0.0406056,0.068399));
const vec3 rollB[33]=vec3[](vec3(0.016707,0.0098074,0.0241321),
vec3(0.0405272,0.0332493,0.02998),
vec3(0.056316,0.042253,0.0316778),
vec3(0.0598952,0.0535232,0.0292174),
vec3(0.047185,0.0604582,0.0134696),
vec3(0.0353177,0.0336699,-0.0106436),
vec3(0.0391472,-0.00427,-0.0119167),
vec3(0.0332748,-0.013578,-0.0054671),
vec3(0.0244881,-0.0082813,-0.0073277),
vec3(0.0165678,-0.0022291,-0.0205313),
vec3(0.0134589,-0.0028839,-0.0235164),
vec3(0.029333,-0.0122367,-0.0056894),
vec3(0.0626092,-0.0287306,0.0047212),
vec3(0.0919875,-0.0229818,0.0163723),
vec3(0.0987941,0.0098456,0.0209964),
vec3(0.0913393,0.0304699,0.009724),
vec3(0.0921408,0.030122,-0.011744),
vec3(0.0934273,0.0232378,-0.0248514),
vec3(0.0886503,0.0135793,-0.0296661),
vec3(0.0741395,0.0018982,-0.0235349),
vec3(0.0541894,-0.0080186,-0.0066639),
vec3(0.0405256,-0.0120039,0.0090443),
vec3(0.0317885,-0.0123532,0.0168052),
vec3(0.0211158,-0.0129791,0.0221815),
vec3(0.0048595,-0.0084201,0.0240173),
vec3(-0.0205348,0.0027144,0.0105339),
vec3(-0.0298646,0.000332,-0.0022595),
vec3(-0.0097549,-0.0164512,-0.0005844),
vec3(0.0100295,-0.0173805,0.004737),
vec3(-0.0003034,-0.0042417,0.0063334),
vec3(-0.01807,0.0258709,-0.0077353),
vec3(-0.0353848,0.0506705,-0.0248161),
vec3(-0.0399156,0.0613246,-0.0261264));

float fvField(float rev,vec2 xy, vec2 slope, vec2 dir) {
    if(rev>.5)return wheatField(xy,slope,dir);
    return frontField(xy,slope,dir);
}
float harmonic(int j,vec4 m,vec3 b) {return dot(rollA[j],m)+dot(rollB[j],b);}
float rimLight(float r,vec2 d,float jitter) {
    vec2 b=vec2(d.x*d.x-d.y*d.y,2.*d.x*d.y);
    vec4 m=vec4(1.,d,b.x);
    vec3 t=vec3(b.y,d.x*b.x-d.y*b.y,d.x*b.y+d.y*b.x);
    float k=clamp((r-.926)*500.+.5*jitter,0.,31.999);
    int j=int(k);
    float room=max(.045,mix(harmonic(j,m,t),harmonic(j+1,m,t),fract(k)));
    float f=dot(d,vec2(.2,.98)),p=dot(d,vec2(.98,-.2)),z=(r-.94)*1000.+jitter;
    float strip=.065*(.79+.12*p+.25*f)
       +.29*gauss((z-25.)/14.)*(.7+.28*p+.16*(p*p-f*f))
       +.52*gauss((z-14.-3.*f)/6.)*(.21+sq(.5+.5*f))
       +.66*gauss((z-43.-4.*f)/4.1)*(.13+sq(.5-.5*f))
       +.16*gauss((z-52.)/2.7)*(.36+.74*p*p)+.065*gauss((z-7.)/1.9)*(.4+.6*f);
    strip*=1.-smoothstep(54.,60.5,z);
    float K=mix(room,strip,.16+.84*smoothstep(.981,.995,r));
    float ax=dot(d,vec2(.36,.93));
    K+=gauss((r-.955-jitter*.0017)/.0043)*(.058+.056*ax)+gauss((r-.982+ax*.003-jitter*.0013)/.0019)*(.065-.05*ax)
      +.07*gauss((r-.966-jitter*.0012)/.014)+.039;
    K+=.13*gauss((r-.96)/.0046)*sq((ax+1.)*.5)+.135*gauss((r-.980)/.0027)*sq((1.-ax)*.5);
    return K+(K-.32)*.135;
}
float fvLight(vec2 raw,vec4 s,vec4 h,float rev,float angle,vec2 incoming,float glancing){float r=length(raw);
    float mask=2.*s.z-1.;
    if(abs(mask)<.006)mask=0.;
    float pm=max(mask,0.),lm=max(-mask,0.),rm=smoothstep(.9265,.936,r);
    float fm=(1.-pm-lm)*(1.-rm);
    float sl=h.x*h.x*2.;
    float twist=unorm(s.w)/.65;
    mat2 rot=rotation(-angle);
    vec2 rawSlope=.026*sinh((s.xy-.5)*10.);
    vec2 slope=rot*(rawSlope+incoming);
    float nl=length(slope);
    float ndv=sat((1.-glancing-dot(incoming,rawSlope))/sqrt(1.+dot(rawSlope,rawSlope)));
    vec2 pos=rot*raw,axis=pos/max(.001,r);
    vec2 dir=rotation(twist)*axis;
    float I=0.;
    float regional=0.;
    if(rev>.5&&(pm>.001||lm>.001)) {
        vec2 lift=rot*incoming;
        regional=mix(wheatField(pos,lift,dir),.515,.91*gauss(r/.198));
    }
    if(fm>.001) {
        float F=fvField(rev,pos,slope,dir);
        float bend=smoothstep(.07,.39,abs(twist));
        if(bend>.001) F=mix(F,.5*(fvField(rev,pos,slope,rotation(.17)*dir)+fvField(rev,pos,slope,rotation(-.17)*dir)),.54*bend);
        if(rev>.5){
            float scatter=.052+.695*gauss(r/.18);
            float sky=.48+.163*gauss((pos.x+.136)/.158)*gauss((pos.y+.086)/.173)-.125*gauss((pos.x-.147)/.129)*gauss((pos.y-.09)/.198);
            F=mix(F,sky,scatter);
        }else F=mix(F,.545,.55*exp(-sq(r/.19))+.45*exp(-sq(r/.082)));
        F=mix(F,.405+.146*gauss((pos.y-.51)/.37)+.147*gauss((pos.x+.48)/.41),.65*glancing);
        F+=.085*(F-.40)+.033*(F-.30);
        if(rev>.5)F=.475+1.46*(F-.517)-.013*smoothstep(.803,.932,r);
        I+=fm*F;
    }
    if(pm>.001){
        float B=bust(pos,slope,axis);
        B+=smoothstep(.31,.85,sl)*(.066-.114*B+.03*(slope.x+slope.y)/(nl+.01));
        B+=.085*(B-.424)*(1.-smoothstep(.17,.39,sl));
        B=mix(B,.135+.25*B,.83*h.z);
        if(rev>.5){
            float W=.50*gauss((slope.x-.39)/.15)*gauss((slope.y-.055)/.31)+.26*gauss((slope.y+.27)/.09)*gauss((slope.x+.20)/.27);
            B=mix(B,.474,.137)+.014+.403*W+.10*gauss((nl-.54)/.145)*(1.-.34*slope.y/(sl+.02))-.075*smoothstep(.67,1.23,sl);
            B=mix(B,regional,.372*gauss(sl/.31)+.051);
            B=.478+(B-.474)*1.135+.028-.086*smoothstep(.54,1.03,sl);
        }
        I+=pm*(1.-rm)*B;
    }
    if(lm>.001){
        float L=lettering(pos,slope,axis);
        float gleam=dot(slope,vec2(.83,.56))/(nl+.005);
        L=.29+(L-.29)*1.24-.015;
        L+=.087*gleam*smoothstep(.025,.15,sl)*(1.-smoothstep(.26,.78,sl));
        L+=.061*sat((L-.40)*3.)*smoothstep(.1,.74,h.z)+.040*gauss((sl-.115)/.08)*(gleam+.6);
        L+=.096*gauss((sl-.14)/.12)*h.z+.018+.03*smoothstep(.7,1.2,sl);
        if(rev>.5) {
            float rx=slope.x,ry=slope.y;
            float strip=.34*gauss((rx+.38)/.27)*gauss((ry+.24)/.115)
              +.42*gauss((rx-.29)/.105)*gauss((ry-.24)/.27)+.26*gauss((ry-.38)/.175)*gauss((rx-.01)/.19);
            float env=.516+.181*gauss((rx-.034)/.032)*gauss((ry-.018)/.09)
              +.137*gauss((ry+.08)/.043)*gauss((rx-.012)/.135)+.09*gauss((rx+.086)/.042)*gauss((ry-.05)/.21);
            float wall=.223+.237*gauss(nl/.51)+strip+.089*gleam
              +.088*gauss((sl-.37)/.115)+.224*gauss((sl-.73)/.125)*sq(.5-.5*gleam)
              +.166*gauss((nl-.93)/.22)*sq(.5+.5*gleam)+.058*gauss((nl-.70)/.215);
            float table=mix(env,L,.24)+.029*(pos.x+pos.y);
            table=mix(table,regional,.61);
            table=mix(table,bust(pos,slope,axis),.28)+.011;
            table=.496+1.34*(table-.491);
            wall+=.245*gauss((nl-.493)/.148)*gleam-.072*gauss((nl-.96)/.22);
            L=mix(table,wall,smoothstep(.076,.325,sl))+.087*gauss((sl-.22)/.09)*smoothstep(0.,.5,h.z);
        }
        I+=lm*(1.-rm)*L;
    }
    if(rm>.001)I+=rm*rimLight(r,axis,unorm(h.w)/.09);
    I+=unorm(h.y)/1.65;
    I*=1.+glancing*(.33*ndv-.23);
    I=clamp(I+glancing*(.043-.017*rm+.052*gauss((ndv-.25)/.153)),.02,1.05);
return I;
}
float g(float x,float s){return exp(-.5*x*x/(s*s));}
  float rand2(vec2 xy){
    vec3 v=fract(vec3(xy.xyx)*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
  }
  float grain(vec2 x){
    vec2 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return (mix(mix(rand2(p),rand2(p+vec2(1,0)),f.x),
       mix(rand2(p+vec2(0,1)),rand2(p+vec2(1,1)),f.x),f.y)-.5)*3.46;
  }
float fvWall(vec3 local,vec3 n,float orient,float angle,float arc,float detail){vec2 xy=local.xy;vec3 m=normalize(n);
    float u=atan(orient*xy.y,xy.x)*651.89865,v=local.z*orient*2048.;
    vec2 dp=vec2(u,v);
    float speck=grain(dp*vec2(1.04,.91)),fleck=grain(dp*vec2(.61,.19)),flow=grain(dp*vec2(1.48,.074)),slow=grain(dp*vec2(.054,.036));

        // Fade only unresolved grain. The large reflections and slow
        // variations around the rolled collar remain in the original fit.
        speck*=detail;
        flow*=detail;
        fleck*=min(1.,detail*1.7);
        float w=.55*speck+.29*fleck+.19*flow+.073*slow;
    float a=m.x+.0035*w,b=m.y+.006*w,s=.21*sin(angle+.12);
    float value=.193+.052*(1.-a)+.047*b+.053*w;
    value+=.455*g(a+.39-s,.182)*g(b+.16,.49)+.319*g(a+.335-s,.059)*g(b+.045,.46)
        +.433*g(a-.56-s,.103)*g(b-.17,.48)+.12*g(a-.067-s,.238)*g(b,.37)
        +.34*g(a+.83-s*.31,.067)*g(b+.015,.29)+.38*g(a-.916-s*.18,.034)*g(b-.067,.31)
        +.165*g(b+.54,.135)*(.98-.64*a)+.28*g(b-.47,.12)*(.92+.66*a)
        +.125*g(m.z-.21,.083)+.045*g(m.z-.53,.136)+.011*slow;
    float t=sin(arc),cyl=smoothstep(1.17,1.57,arc),f=orient*local.z/(1.52/19.05-.0176);
    value*=mix(1.,1.-.12*f*f+.075*g(f-.67,.163),cyl);
    value+=cyl*(.038*g(f-.81,.1)+.033*g(f+.84,.09)+.011*flow+.008*speck+.015*fleck)
        +.105*g(a-.19-s,.068)*g(b+.032,.29)+.18*g(t-.78,.055)*(.8+.34*xy.x)
        +.129*g(t-.29,.079)*(.7-.33*xy.x)-(1.-smoothstep(.014,.105,m.z))*.12;
    if(value>.81)value=.81+.185*(1.-exp((.81-value)/.185));
return value;
}

#ifdef FV_NEAR
centroid varying vec3 fvEdgeLoc,fvEdgeNormal;
flat varying vec4 fvRowStep;
// Distances are in coin radii. The cover is a cylinder, with the normal
// pointing up even if its reverse is showing. Keep the light in desk space.
varying vec3 fvRelative;
flat varying vec4 fvPlane;
flat varying float fvCover;
float fvVisibility(){
    if(fvCover<=0.)return 1.;
    vec3 n=fvPlane.xyz;
    float axial=dot(fvRelative,n);
    float radius=length(fvRelative-n*axial);
    float gap=max(0.,-axial-uC.z);
    float rim=max(0.,radius-.995);
    float distanceToLip=length(vec2(rim,gap));
    float contact=.54*exp(-distanceToLip*17.)+.19*exp(-distanceToLip*5.3);
    // Project both ends of the overlying rim toward the actual desk lamp.
    vec3 light=normalize(uKeyDir);
    vec3 ray=light/max(dot(n,light),.18);
    vec3 base=fvRelative+ray*gap;
    vec3 top=fvRelative+ray*max(0.,uC.z-axial);
    vec3 b=base-n*dot(base,n),t=top-n*dot(top,n),v=t-b;
    float reach=length(b+v*clamp(-dot(b,v)/max(dot(v,v),.0001),0.,1.));
    float soft=.03+.4*gap;
    float occlusion=(1.-smoothstep(.978-soft,1.+soft,reach))*exp(-1.6*gap);
    return mix(1.,(1.-contact)*(1.-.56*occlusion),fvCover);
}
float fvRowLight(FVDie die,vec2 raw,float lod,float orient,float delta,float phase,float glancing){
    // Integrate broad reflections over the screen pixel at grazing angles.
    // Keep detail in the engraved portrait when the coin is upside down.
    vec2 slope=.026*sinh((die.s.xy-.5)*10.);
    vec3 axis=orient*vAy;
    vec3 n=normalize(axis-vAx*slope.x-vAz*(orient*slope.y));
    vec3 l=normalize(mat3(viewMatrix)*uKeyDir);
    vec3 eye=normalize(vViewPosition);
    vec3 halfVec=normalize(l+eye);
    float device=smoothstep(.02,.62,abs(2.*die.s.z-1.));
    float wear=clamp(fvPlane.w,0.,1.);
    float key=dot(axis,l);
    float turn=clamp(dot(n,l)-key,-.6,.6);
    float gloss=exp(-max(0.,1.-dot(n,halfVec))*25.);
    float spec=gloss-exp(-max(0.,1.-dot(axis,halfVec))*25.);
    float falloff=1.-.45*glancing;
    float y=die.k.g+delta*mix(.79,.46,device)*falloff;
    y+=.18*turn+.13*spec+.042*(key-.65)+.027*glancing;
    // Roll off narrow highlights on circulated pieces. The same wear and
    // pattern travel with the coin across the row.
    float grain=die.k.a-.5;
    y+=.10*sin(phase*3.)*grain+.025*(hash1(uB.x+1.3)-.5);
    y=mix(y,.36+.73*(y-.44),.65*wear);
    y+=.026*device*(1.-wear)+.08*(y-.48);
    // A wider footprint supplies local adaptation on the portrait. Leave
    // the interchangeable date windows out of this lookup.
    if(orient>0. && die.s.z>.53 && length(raw)<.91){
        float mean=textureLod(fvDies,vec3(.5+.5*raw,2.),lod+1.45).g;
        y+=.33*smoothstep(.53,.95,die.s.z)*(die.k.g-mean);
    }
    return y;
}

#endif
#ifdef FV_DETAIL
uniform float fvFull,fvReliefShadow,fvPrelit;
uniform sampler2D fvLighting;
uniform vec4 fvFootprint;
uniform vec2 fvScreen;  // projected diameter in pixels, tilt filter strength
// Height-only taps keep the loop independent of the expensive optical layers.
float fvHeightTap(vec2 p,float rev,vec4 code){
    vec2 uv=.5+.5*p;
    if(rev>.5)return textureLod(fvDies,vec3(uv,5.),0.).r;
    if(code.w!=0.)return fvStrike(p,rev,code,0.).k.r;
    if(p.x>.345 && p.x<.802 && p.y>.27 && p.y<.561){
        vec2 base;
        float tile=fvWindow(uv,code,base);
        if(tile>=0.){
            vec2 q=(uv*4096.-base)/vec2(288.,416.);
            if(fvQuality>3.)return textureLod(fvDetails,vec3(q,tile),0.).a;
            return textureLod(fvPunches,vec3(q,3.*tile+2.),0.).r;
        }
    }
    if(fvQuality>3.)return textureLod(fvDetail,uv,0.).a;
    return textureLod(fvDies,vec3(uv,2.),0.).r;
}
// Trace toward the desk lamp over the same punched height field that
// supplies the face. Heights, ray distances and the rim are in coin radii.
float fvHorizon(vec2 p,float rev,vec4 code,float h, float orient){
    if(fvFull<.5||fvReliefShadow<=0.)return 1.;
    vec3 L=normalize(mat3(viewMatrix)*uKeyDir);
    vec2 plane=vec2(dot(vAx,L),orient*dot(vAz,L));
    float cosine=orient*dot(vAy,L),tangent=length(plane);
    if(cosine<=0.||tangent<.1)return 1.;
    vec2 dir=plane/tangent;
    float slope=cosine/tangent;
    bool worn=uC.w==30. && uC.x>.5;
    float base=.0282*(worn?fvRubHeight(p,rev,h,uA.x,uB.x):h);
    if(rev<.5)base-=.0026*(1.-smoothstep(.925,.97,length(p)));
    float occ=0.,distanceAlong=.0013;
    for(int i=0;i<9;++i){
        vec2 q=p+distanceAlong*dir;
        if(dot(q,q)>.978*.978||base+distanceAlong*slope>.0282)break;
        float tap=fvHeightTap(q,rev,code);
        float other=.0282*(worn?fvRubHeight(q,rev,tap,uA.x,uB.x):tap);
        if(rev<.5)other-=.0026*(1.-smoothstep(.925,.97,length(q)));
        float rise=other-base-distanceAlong*slope;
        float penumbra=.00032+.155*distanceAlong;
        occ=max(occ,smoothstep(.00023,.00023+penumbra,rise));
        distanceAlong=distanceAlong*1.535+.0012;
    }
    // The broad studio fill remains visible in the shadow of the key.
    return 1.-.29*fvReliefShadow*occ*smoothstep(.015,.27,cosine);
}
#endif
uniform sampler2D fvPalette;
uniform highp sampler2D fvWearMap;
// The fit is in display space. Undo the game's ACES transform so the same
// response reaches the HDR desk, album thumbnails and direct loupe renderer.
vec3 fvRadiance(vec3 srgb) {
    vec3 q=mix(srgb/12.92,pow((srgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),srgb));
    const mat3 Ai=mat3(.59719,.076,.02840, .35458,.90834,.13383, .04823,.01566,.83777);
    const mat3 Ao=mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602);
    vec3 y=clamp(inverse(Ao)*q,0.,.997);
    vec3 a=1.-.983729*y,b=.0245786-.432951*y,ct=-.000090537-.238081*y;
    vec3 v=(-b+sqrt(b*b-4.*a*ct))/(2.*a);
    return max(.6*(inverse(Ai)*v),vec3(0.));
}
vec3 fvMetal(float Y,float hue){
    if(uB.y==2.)return vec3(.962,.989,1.02)*clamp(.048+Y*1.05,0.,.976);
    vec3 c=texture2D(fvPalette,vec2((clamp(Y,0.,1.)*128.+.5)/129.,.5)).rgb;
    if(uB.y==9.)return vec3(c.r,.58*c.r+.42*c.g,c.b);
    return c+vec3(.024,-.007,-.024)*hue;
}
// The fine ridges at the two wheat tips converge into hot yellow lines
// when their highlights are averaged. Compress the very brightest part of
// their response before the HDR pass. Coordinates follow the reverse die.
float fvWheatTip(vec2 p,float height){
    float outer=1.-smoothstep(.879,.917,length(p));
    float tips=smoothstep(.56,.615,abs(p.x))*outer
              *smoothstep(-.54,-.478,p.y)*(1.-smoothstep(-.19,.015,p.y));
    return tips*smoothstep(.083,.205,height);
}
// A plain cent edge burnished by the collar: a polished mirror that is not
// quite flat. Slow ripples bend the reflected lamps, so their edges wander,
// split and rejoin as the coin turns. Each lamp is seen in two lobes at once,
// a crisp burnished image and the satin glow around it. Hairlines follow the
// circumference, as an upset mill leaves them, so nothing reads as reeding.
//
// Filter every term by its pixel footprint on steep tilts and in the row.
uniform highp sampler2D fvCollar;
float fvOMHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
// Fade detail as one cycle approaches the size of a pixel.
float fvOMKeep(float cycles){return 1.-smoothstep(.12,.42,cycles);}
// One rectangular lamp. x is the burnished lobe and y the satin lobe.
vec2 fvOMLamp(vec3 r,vec3 c,vec3 t,vec2 size,vec3 da,vec3 dc,vec2 rough){
    vec3 b=cross(c,t);
    vec2 p=vec2(dot(r,t),dot(r,b));
    vec2 e=abs(vec2(dot(da,t),dot(da,b)))+abs(vec2(dot(dc,t),dot(dc,b)));
    vec4 w=vec4(e+rough.x,e+rough.y),s=size.xyxy,q=p.xyxy;
    vec4 k=smoothstep(-s-w,-s+w,q)-smoothstep(s-w,s+w,q);
    return vec2(k.x*k.y,k.z*k.w)*smoothstep(-.12,.30,dot(r,c));
}
// View-space room. sa and sc are the spread of the normal around the edge and
// across it, carried into the reflected ray.
vec2 fvOMRoom(vec3 n,vec3 around,vec3 across,float sa,float sc,vec2 rough){
    vec3 r=2.*n.z*n-vec3(0.,0.,1.);
    vec3 da=2.*sa*(n.z*around+around.z*n),dc=2.*sc*(n.z*across+across.z*n);
    vec2 haze=rough+length(da)+length(dc);
    // Dark felt below, a dim ceiling above, and a soft horizon between them.
    vec2 Y=.185+.16*smoothstep(-.42-haze,.42+haze,vec2(r.y));
    // The lamp also lights a pool on the desk, for a wall which leans away.
    Y+=.25*sqrt(.10/(.10+haze))*exp((dot(r,vec3(-.3600,-.8700,.3366))-1.)/(.10+haze));
    // The desk lamp, then a low panel with a thin strip beside it, a tall
    // window, and two kickers behind the coin which turn the ends of the edge.
    Y+=.66*fvOMLamp(r,vec3(-.4490,.5588,.6972),vec3(.8407,0.,.5414),vec2(.34,.19),da,dc,rough);
    Y+=.50*fvOMLamp(r,vec3(-.6018,-.3410,.7222),vec3(.7682,0.,.6401),vec2(.19,.50),da,dc,rough);
    Y+=.33*fvOMLamp(r,vec3(-.1700,-.2800,.9448),vec3(.9842,0.,.1771),vec2(.038,.52),da,dc,rough);
    Y+=.47*fvOMLamp(r,vec3(.7998,-.0200,.5999),vec3(.6000,0.,-.8000),vec2(.10,.60),da,dc,rough);
    Y+=.36*fvOMLamp(r,vec3(.6217,-.5014,-.6017),vec3(-.6955,0.,-.7186),vec2(.16,.42),da,dc,rough);
    Y+=.32*fvOMLamp(r,vec3(-.8997,-.1200,-.4198),vec3(-.4229,0.,.9062),vec2(.13,.50),da,dc,rough);
    return Y;
}
vec3 fvOpusMaxRim(vec3 col,vec3 loc,vec3 surface,float shoulder,float pixels){
    float radius=max(length(loc.xz),.0001);
    vec2 dir=loc.xz/radius;
    vec3 radial=vAx*dir.x+vAz*dir.y,around=vAz*dir.x-vAx*dir.y;
    // The prelit face has no depth, and the wall has no axial normal.
    float side=(abs(surface.y)>.3?surface.y:loc.y)<0.?-1.:1.;
    float size=max(pixels,60.),near=smoothstep(140.,640.,size);
    float wall=smoothstep(0.,.42,shoulder),flank=smoothstep(1.02,1.5,shoulder);
    float bend=smoothstep(.02,.30,shoulder)*(1.-flank);

    // Unroll the wall, both shoulders and the raised land into one strip.
    float arc=shoulder<1.5707?side*(.0622+.020*(1.570796-shoulder)+max(.978-radius,0.))
                             :clamp(loc.y,-.0622,.0622);
    float roll=clamp(arc/.0622,-1.,1.),h=arc*16.08;

    // Barrelled wall, rolled shoulders and a softly crowned land.
    float crown=clamp((radius-.9585)/.0195,-1.,1.);
    crown*=(.17+.11*crown*crown)*(1.-wall);
    vec3 n=normalize(radial*(length(surface.xz)+crown)
                    +vAy*(surface.y+flank*roll*(.045+.075*roll*roll)));
    vec3 across=normalize(cross(around,n));
    float px=2./(size*max(.12,length(around.xy)));
    float py=2./(size*max(.12,length(across.xy)));

    // Contact marks at true shape, circumferential hairlines from the same
    // strip squeezed across the edge, and its slow patches of polish. The slant
    // keeps the squeezed strip's mirrored repeats from lining up.
    float a=atan(dir.y,dir.x),turn=a*.15915494+fract(2.713*uB.x),v=arc/.29452;
    float lx=log2(px*651.9),ly=log2(py*651.9);
    vec4 mark=textureLod(fvCollar,vec2(turn,.5+v),clamp(max(lx,ly-.7),0.,7.));
    vec4 line=textureLod(fvCollar,vec2(turn*2.+.37+.1*v,abs(2.*fract(.155+2.6*v)-1.)),
                         clamp(max(lx+1.,ly+1.45),0.,7.));
    vec4 skin=textureLod(fvCollar,vec2(turn+.53,.5-.62*v),clamp(lx+1.,4.4,7.));
    float patina=clamp(.5+2.6*(.553-skin.a),0.,1.);
    float wear=.6*(mark.b-.528)+.8*(line.b-.528)+.8*(skin.b-.528);

    // Ripples in the metal. Whole counts around the coin keep the seam closed.
    float seed=6.2831853*fract(.61803*uB.x);
    float q1=9.*a+1.9*h+seed+.9*sin(4.*a-1.1*h+2.*seed);
    float q2=26.*a-2.7*h+3.*seed+1.2*sin(7.*a+1.7*h+seed);
    float q3=61.*a+3.9*h+1.5*sin(17.*a-2.2*h+seed);
    float k2=fvOMKeep(4.14*px),k3=fvOMKeep(9.71*px)*(.45+1.1*patina);
    vec2 bent=vec2(.022*cos(q1)+.021*k2*cos(q2)+.0125*k3*cos(q3),
                   .016*sin(q1+.7)+.018*k2*sin(q2)+.011*k3*sin(q3));

    // A few glancing knocks on each lip from other coins. Each one is a short
    // gouge that tips the metal a single way, with a ragged outline.
    float half_=arc<0.?-1.:1.,g=(a*.15915494+.5)*13.,id=mod(floor(g),13.);
    vec2 key=vec2(id+19.*fract(.377*uB.x),half_*5.+9.);
    float wide=mix(.007,.017,fvOMHash(key+3.1)),lean=2.6*fvOMHash(key+31.7)-1.3;
    vec2 q=vec2((g-floor(g)-.25-.5*fvOMHash(key+7.7))*.4833,
                arc-half_*(.064+.024*fvOMHash(key+13.3)))/wide+2.2*(mark.rg-.5);
    vec2 cut=vec2(-sin(lean),cos(lean));
    float deep=dot(q,cut),along=dot(q,vec2(cut.y,-cut.x))*.42;
    float ding=max(0.,1.-deep*deep-along*along);
    ding*=ding*step(.40,fvOMHash(key+23.9))*fvOMKeep(.35*px/wide);
    vec2 pushed=cut*deep*ding*.62;

    // Resolved marks steer the reflection. Unresolved ones spread it.
    // Keep the struck marks only: the strip's vertical grain would weave with
    // the hairlines and suggest reeds.
    vec2 dent=mark.rg-.5;
    dent*=smoothstep(.075,.21,length(dent)*exp2(.4*clamp(max(lx,ly-.7),0.,4.)));
    vec2 tilt=bent*mix(.6,1.,wall)+dent*vec2(.50,.55)*mix(.6,1.,wall)
             +vec2(.10,.62)*(line.rg-.5)-pushed;
    n=normalize(n+around*tilt.x+across*tilt.y);
    float lost=clamp((max(lx,ly)+1.)*.25,0.,1.);
    float sa=.012+.030*lost+.75*px;
    float sc=.040+.035*lost+.5*py*mix(mix(12.,2.,flank),50.,bend);
    float polish=clamp(.62-.55*(patina-.5)+.55*(mark.a-.553)+.22*bend+.3*ding,0.,1.);
    vec2 rough=vec2(mix(.105,.028,polish),.32)+.10*(1.-near);
    vec2 image=fvOMRoom(n,around,across,sa,sc,rough);
    float Y=mix(image.y,image.x,mix(.40,.80,polish));

    // Metal brightens toward grazing.
    float graze=1.-clamp(n.z,0.,1.);
    graze*=graze;
    Y+=.17*graze*graze*(1.-Y);

    if(wall<.999){
        // Relight the struck land by the ratio its crown makes. Grooves and
        // their shading stay exactly where the die put them.
        float land=smoothstep(.935,.953,radius)*(1.-wall);
        vec2 plain=fvOMRoom(vAy*side,around,radial,.06,.06,vec2(.24,.42));
        float change=(Y-mix(plain.y,plain.x,.5))*.82+.55*wear;
        change=clamp(change,-.34,.46)*mix(.6,1.,near);
        float was=clamp(dot(col,vec3(.30,.59,.11)),.06,.92);
        vec3 lit=col*fvMetal(min(was+change*(.35+was),.95),0.)/max(fvMetal(was,0.),vec3(.03));
        col=mix(col,lit,land);
    }
    if(wall>.001){
        // Broken burnish on the lips, toning held in the sheltered middle.
        float lip=smoothstep(.15,.60,shoulder)*(1.-smoothstep(.75,1.32,shoulder));
        float rub=smoothstep(.026,.062,abs(arc));
        Y+=lip*(.065+.55*wear+.16*(.5-patina))*mix(.5,1.,near);
        Y*=1.+flank*(.09*rub-.05-.13*(patina-.5)+.85*(line.g-.5))+1.25*wear;
        // The lower half faces the felt.
        Y*=1.-.15*flank*smoothstep(-.6,1.,-roll*clamp(vAy.y*2.5,-1.,1.));
        Y=mix(.36+.74*(Y-.36),Y,near);
        Y=max(Y,.07);
        if(Y>.77)Y=.77+.19*(1.-exp((.77-Y)/.19));
        vec3 metal=fvMetal(Y,clamp(.8*(patina-.5)-2.2*wear-.2*lip,-.6,.6)*flank);
        // A breath of green from the felt, and browner toning where the
        // polish never reached. Steel only picks up the felt.
        float felt=flank*(1.-smoothstep(-.55,.10,2.*n.z*n.y));
        metal*=mix(vec3(1.),vec3(.975,1.004,.976),felt);
        if(uB.y!=2.)metal*=mix(vec3(1.),vec3(.985,.95,.90),patina*flank);
        col=mix(col,metal,wall);
    }
    return clamp(col,0.,1.);
}

bool fvRimActive(vec3 loc){
    return uD.x>=0. && dot(loc.xz,loc.xz)>.9265*.9265;
}
vec3 fvFinishRim(vec3 col,vec3 loc,vec3 surface,float shoulder){
    float pixels=180.;
#ifdef FV_DETAIL
    pixels=uSet.w>.5?4096.:max(180.,fvScreen.x);
#elif defined(FV_NEAR)
    pixels=1./max(.0001,max(length(fvRowStep.xy),length(fvRowStep.zw)));
#endif
    return fvOpusMaxRim(col,loc,surface,shoulder,pixels);
}
// Later reverse designs use the stock material. Bring only their raised
// outer band into the same display space as the studio copper palette.
vec3 fvStockRim(vec3 lit){
    if(!fvRimActive(vLoc) || length(vLoc.xz)<.95)return lit;
    float shoulder=atan(length(vLNor.xz)*.022,abs(vLNor.y)*.0176);
    vec3 d=vec3(.59719,.076,.02840)*lit.r+vec3(.35458,.90834,.13383)*lit.g+vec3(.04823,.01566,.83777)*lit.b;
    d/=.6;
    d=(d*(d+.0245786)-.000090537)/(d*(.983729*d+.432951)+.238081);
    vec3 q=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*d,0.,1.);
    vec3 rgb=mix(12.92*q,1.055*pow(q,vec3(1./2.4))-.055,step(vec3(.0031308),q));
    vec3 finish=fvFinishRim(rgb,vLoc,vLNor,shoulder);
    return mix(lit,fvRadiance(clamp(finish,0.,1.)),smoothstep(.95,.968,length(vLoc.xz)));
}

// Astra. Use lower-frequency parts of the struck die for burnished metal.
// Always follow the active date and mint punch, even on badly worn pieces.
vec2 fvBenchDie(vec2 p,float rev,float mip){
    vec2 uv=.5+.5*p;
    if(rev<.5){
        vec2 corner;
        float tile=fvWindow(uv,uD,corner);
        if(tile>=0.){
            vec2 q=(4096.*uv-corner)/vec2(288.,416.);
            return textureLod(fvPunches,vec3(q,3.*tile+2.),min(mip,3.70)).rg;
        }
    }
    return textureLod(fvDies,vec3(uv,3.*rev+2.),mip).rg;
}
// Tiny nonparallel contact cuts. A narrow paired lip catches the light on
// one side of a dark trough. Both disappear below the projected pixel size.
float fvScuffs(vec2 p,vec2 offset,float lod,float chance,float direction){
    vec2 uv=p*vec2(.061,1.15)+offset;
    vec2 d=vec2(0.,.0019);
    vec2 a=textureLod(fvWearMap,uv,lod).bg;
    float b=textureLod(fvWearMap,uv+d,lod).b;
    float threshold=.94-.105*chance;
    float gate=smoothstep(.44,.64,a.y)*(1.-smoothstep(.5,2.2,lod));
    return gate*(direction*(smoothstep(threshold,1.,b)-smoothstep(threshold,1.,a.x))
                -.46*smoothstep(threshold,1.,a.x));
}
vec3 fvAstraWear(vec3 col,vec3 loc,vec3 surface,float shoulder,vec2 raw,
                 float rev,float lod,vec4 profile,float seed,vec4 k,vec4 s){
    float wear=profile.x,tone=profile.y,dirt=profile.z,shine=profile.w;
    bool steel=uB.y==2.;
    float radius=length(raw);
    float edge=smoothstep(.925,.943,radius);
    float barrel=smoothstep(.10,1.38,shoulder);
    // Anchor the patina to the planchet, never to a pixel or light. Around
    // the collar blend to a continuous coordinate through the thickness.
    vec2 offset=fract(vec2(53.37,94.21)*seed);
    float phi=seed*52.67+rev*1.37*(1.-edge);
    vec2 axis=vec2(cos(phi),sin(phi));
    mat2 turn=mat2(axis,vec2(-axis.y,axis.x));
    vec2 xy=turn*mix(raw,loc.xz*(1.+.83*loc.y*barrel),edge);
    vec2 uv=xy*.73+offset;
    float mip=max(0.,lod-.42);
    vec4 cloud=textureLod(fvWearMap,uv,mip)-.5;
    vec4 fine=textureLod(fvWearMap,2.47*uv.yx+.037*cloud.rg,mip+1.28)-.5;
    float blot=cloud.r+.42*cloud.g+.43*fine.r+.21*fine.g;
    float grain=cloud.b+.42*cloud.a+.33*fine.b;
    float slope=dot(raw,axis);
    float sideLight=.5+.5*dot(normalize(vAx+vAz*.45),vec3(-.36,.68,.63));
    float light=dot(col,vec3(.296,.590,.114));
    float worn=0.,recess=0.,exposed=0.,metal=0.,outline=0.,weak=0.;
    // Lose frost and cartwheel contrast on open fields before the
    // shadowed lines. Preserve the light that moves across the devices.
    float damp=.29+.71*sqrt(shine);
    if(edge<1.){
        float h=k.r;
        float plane=fvContactPlane(raw,rev,wear,seed);
        float relief=max(0.,h-.078);
        float device=smoothstep(.02,.24,abs(2.*s.z-1.));
        float legend=smoothstep(.08,.68,1.-2.*s.z);
        vec2 mid=fvBenchDie(raw,rev,max(lod,1.48+2.23*wear));
        vec2 wide=fvBenchDie(raw,rev,max(lod,4.45));
        // Concave protected areas and convex exposed contours occur both
        // in the portrait and around each letter, on both dies.
        float ridge=h-wide.x;
        float hollow=smoothstep(.009,.127,-ridge);
        float crest=smoothstep(.012,.14,ridge);
        float local=h+.075*blot+.11*crest;
        float peak=smoothstep(plane-.14,plane+.075,local);
        float shoulderRub=smoothstep(.21,.91,wear)*smoothstep(.12,.45,local);
        float contact=max(peak,shoulderRub);
        float pressure=smoothstep(0.,.22,wear)*contact;
        float strong=smoothstep(.43,1.,wear);
        // Steep transitions such as the ear, collar and bow tie sit
        // below the areas taking the load. Keep them until later grades.
        float steep=smoothstep(.08,.30,length(s.xy-.5));
        float shelter=(.42*steep+.40*hollow)*(1.-smoothstep(.59,.94,wear));
        worn=sat(pressure*(.30+.56*wear)+strong*.28*device)*(1.-shelter);
        exposed=sat((.64*pressure+.39*crest+.19*strong)*smoothstep(.012,.155,relief));
        recess=sat(.96*hollow+.77*smoothstep(.008,.064,mid.x-h)+.16*device*(1.-exposed));
        // Replace relief-scale sparkle with broad diffuse reflection in
        // proportion to contact. A high-grade field still flashes when tilted.
        float spread=sat(.14*wear+.48*worn+.34*strong);
        float smoothLight=mix(light,mid.y+.04,spread);
        float d=mix(.34+.66*shine,.74+.26*shine,device);
        d=mix(d,1.,recess*.53);
        float broad=.437+.047*(sideLight-.5)+.018*slope;
        float retained=mix(smoothLight,broad,(.76-.22*legend)*worn);
        // Even at G the wear should leave a readable outline. The thin
        // ridges within the wheat and hair disappear much sooner.
        if(rev>.5)retained=mix(retained,broad,.66*strong*device*(1.-legend));
        metal=(retained-.44)*d+.032*crest-.051*hollow+.022*device;
        metal+=exposed*(.053+.041*wear)*(1.-.74*recess);
        if(rev>.5 && wear>.43 && abs(raw.x)>.49){
            // A single grain head survives after its internal parallel
            // lines flatten. Work from the stalk outline, including grooves.
            float stalk=textureLod(fvDies,vec3(.5+.5*raw,3.),max(lod,3.58)).z;
            float grooves=smoothstep(.67,.99,stalk);
            float tips=1.-smoothstep(-.23,-.018,raw.y);
            float merge=grooves*smoothstep(.53,.91,wear+.078*blot+.059*slope+.016*tips);
            merge=mix(merge,grooves,smoothstep(.83,.98,wear));
            metal=mix(metal,.03+.115*(wide.y-.43)+.035*wide.x,merge);
            exposed=mix(exposed,.53,merge);
            recess*=1.-merge;
        }
        if(wear>.62){
            // Faint peripheral legends approach the adjacent rim. Avoid the
            // appearance of crisp black type floating on a smooth field.
            float outer=smoothstep(.69,.94,radius);
            weak=smoothstep(.72,1.07,wear+.043*slope+.065*blot)*(.30+.55*outer);
            metal=mix(metal,.15*(wide.y-.44)+.01,weak);
            recess*=1.-weak;exposed*=1.-weak;
        }
        outline=smoothstep(.01,.6,abs(2.*s.z-1.))*(1.-weak);
        metal=mix(metal,(light-.44)*damp+.02,edge);
    }else{
        metal=(light-.44)*damp+.02;
    }
    exposed=mix(exposed,.40*(1.-barrel),edge);
    recess=mix(recess,.31*barrel,edge);
    float age=sat(.19+tone*.69+wear*.24);
    // Unequal air exposure leaves islands of red under a brown film.
    // Partial edge toning varies in depth with the storage history.
    float storage=fract(seed*4.80);
    float edgeOxide=smoothstep(.57,1.12,radius+.21*slope+.18*blot);
    float island=smoothstep(.015,.41,cloud.r-.48*fine.r+.16*slope);
    float patina=(.5-storage)*(.24*edgeOxide-.18*island);
    float tide=patina+(.041*slope+.215*blot+.102*cloud.g+.059*grain)
               *(1.-.42*wear-.21*exposed);
    float oxide=sat(tone+age*tide-(.066+.084*storage)*exposed+.078*recess-.030*outline);
    // Dark brown oxide pools around the raised devices. The warmer,
    // freshly rubbed lands are not simply a brighter version of the field.
    vec3 base=mix(vec3(.776,.444,.243),vec3(.561,.352,.223),smoothstep(.025,.60,oxide));
    base=mix(base,vec3(.307,.222,.17),smoothstep(.50,1.,oxide));
    float tint=(fract(seed*12.79)-.5)*smoothstep(.22,.57,tone);
    base+=tint*vec3(.097,-.004,-.060);
    base+=vec3(.054,.002,-.019)*island*(1.-tone);
    base=mix(base,vec3(.47,.378,.27),sat((cloud.r+.38*cloud.g-.17)*1.22)*dirt);
    if(steel)base=mix(vec3(.686,.705,.716),vec3(.311,.325,.342),oxide);
    float stain=(.34+.70*recess)*smoothstep(-.29,.43,blot+.24*grain);
    // Occasional flecks of oxidation with a softer halo. Vary the
    // number, size and location independently of the wear grade.
    float spot=cloud.g+.23*cloud.b+.19*fine.b+.31*cloud.r;
    float flecks=smoothstep(.465,.62,spot)+.35*smoothstep(.35,.57,spot);
    float carbon=smoothstep(.32,.54,cloud.b+.38*fine.g+.44*cloud.g);
    float deposits=dirt*(.08*stain+.129*recess+.14*carbon*(1.-exposed));
    deposits+=flecks*(.032+.135*dirt)*(1.-.61*exposed);
    // Gradually desaturate the strongest reflections. Give the rubbed flats
    // a restrained sheen without relighting the protected oxide as new metal.
    vec3 tintLight=steel?vec3(1.):mix(vec3(1.09,.89,.77),vec3(1.02,.98,.94),smoothstep(-.04,.34,metal));
    float glint=.14*max(0.,light-.63)*(.60+.40*shine);
    float marks=0.;
    if(lod<2.62 && wear>0. && edge<1.){
        marks=fvScuffs(xy,offset,mip,wear,sideLight);
        marks+=fvScuffs(vec2(.58*xy.x-.815*xy.y,.815*xy.x+.58*xy.y),offset.yx,mip,wear,1.-sideLight);
        marks*=.175*smoothstep(.0,.24,wear)*(1.-recess)*(1.-edge);
    }
    float scatter=age*(.101*grain+.039*fine.g-.038*cloud.g);
    vec3 result=base+metal*tintLight+vec3(scatter+marks+glint-deposits);
    return mix(col,clamp(result,.027,.983),sat(.14+1.7*tone+1.1*wear+.24*(1.-shine)));
}


vec3 fvPaint(){
    float rev=1.-step(0.,vLNor.y),orient=1.-2.*rev;
    vec2 raw=vec2(vLoc.x,orient*vLoc.z);
    vec3 loc=vLoc,surface=vLNor;
    float lod=clamp(log2(max(.125,1024.*max(length(dFdx(raw)),length(dFdy(raw))))),0.,7.);
#ifdef FV_NEAR
    // Use the studio die's own rim boundary. Keep center sampling and the
    // original detail level everywhere inside it, including the lettering.
    float rim=smoothstep(.9265,.936,length(fvEdgeLoc.xz));
    float widthUV=max(length(fvRowStep.xy),length(fvRowStep.zw));
    float rimLod=clamp(log2(max(1.,2048.*widthUV))-.23,0.,7.);
    lod=mix(max(0.,lod-.59),rimLod,rim);
    loc=mix(vLoc,fvEdgeLoc,rim);
    surface=mix(vLNor,fvEdgeNormal,rim);
    raw=vec2(loc.x,orient*loc.z);
#endif
    float ref=mix(-.27925268,0.,rev);
    vec2 tilt=vec2(-vAx.z,.25708055-orient*vAz.z);
    float phase=atan(vAx.y,vAx.x)+.88*tilt.x-.45*tilt.y;
    float angle=ref+phase;
    float shoulder=atan(length(surface.xz)*.022,abs(surface.y)*.0176);
    vec3 col=vec3(0.);
    vec4 wearK=vec4(0.),wearS=vec4(0.);
    if(shoulder<.42){
        FVDie die=fvStrike(raw,rev,uD,lod);
        wearK=die.k;wearS=die.s;
        // Reference energy was integrated at 4K before mip filtering. Evaluate
        // the change in response for the actual orientation, including tilt.
        float glancing=1.-min(1.,abs(vAy.z));
        vec2 incoming=vec2(.115,.13)*tanh(1.8*tilt);
        float delta=fvLight(raw,die.s,die.h,rev,angle,incoming,glancing)
                   -fvLight(raw,die.s,die.h,rev,ref,vec2(0.),0.);
        float atten=1.-.34*smoothstep(1.,5.,lod)*smoothstep(.05,.85,abs(2.*die.s.z-1.));
        float Y=die.k.g+delta*mix(1.02,1.08,rev)*atten+.062*sin(phase*3.)*(die.k.a-.5);
#ifdef FV_NEAR
        Y=fvRowLight(die,raw,lod,orient,delta,phase,glancing);
#endif
#ifdef FV_DETAIL
        Y*=fvHorizon(raw,rev,uD,die.k.r,orient);
#endif
        float tip=0.;
        if(rev>.5 && uC.w==30. && uB.y!=2.){
            tip=fvWheatTip(raw,die.k.r);
            float peak=max(Y-.785,0.);
            Y+=tip*(.175*(1.-exp(-peak/.175))-peak);
        }
        if(Y>.936)Y=.936+.064*(1.-exp((.936-Y)/.064));
        col=fvMetal(Y,(die.k.b-.5)/.235);
        // Preserve the red and blue glint while keeping green below
        // the yellow end of the studio palette.
        float copperGreen=mix(col.b,col.r,.53);
        col.g=mix(col.g,min(col.g,copperGreen),tip*smoothstep(.64,.84,Y));
    }
    if(shoulder>.0001){
        vec3 m=normalize(vAx*surface.x+vAy*surface.y+vAz*surface.z);
        float wallSide=orient,wallAngle=angle,detail=1.;
        bool smoothEdge=false;
        float edgePixels=0.;
#if defined(FV_DETAIL)
        smoothEdge=fvFull>.5;
        if(uSet.w<.5)edgePixels=fvScreen.x;
#elif defined(FV_NEAR)
        smoothEdge=rim>.5;
        edgePixels=1./max(.0001,widthUV);
#endif
        if(smoothEdge){
            // One continuous grain coordinate and reflection phase all
            // the way across the edge, including when turning the coin.
            wallSide=1.;
            float front=smoothstep(-.35,.35,vAy.z);
            wallAngle=atan(vAx.y,vAx.x)+.88*tilt.x-.45*(.25708055-mix(-vAz.z,vAz.z,front))-.27925268*front;
            if(edgePixels>0.)
                detail=min(1.,edgePixels/2950.)*smoothstep(.02,.55,m.z);
        }
        float edge=fvWall(loc.xzy,vec3(m.x,-m.y,m.z),wallSide,wallAngle,shoulder,detail);
        if(smoothEdge){
            // The lower lip of the collar reflects less of the overhead rig.
            float lower=smoothstep(-.05,.05,-loc.y*vAy.z);
            edge*=1.-(.05+.14*lower)*smoothstep(.4,1.4,shoulder);
        }
#ifdef FV_NEAR
        // A narrow rolled edge occupies only a few pixels from the desk.
        // Filter the wall glints and soften reflections facing the felt.
        float sky=dot(m,mat3(viewMatrix)*vec3(0.,1.,0.));
        edge=mix(.22,edge,.58+.22*sky)+.048*sky;
#endif
        col=mix(col,fvMetal(edge,0.),smoothstep(0.,.42,shoulder));
    }
#if defined(FV_DETAIL) || defined(FV_NEAR)
    if(fvRimActive(loc))col=fvFinishRim(col,loc,surface,shoulder);
#endif
    if(uC.w==30. && uC.x>.5){
        col=fvAstraWear(col,loc,surface,shoulder,raw,rev,lod,uA,uB.x,wearK,wearS);

    }
    return fvRadiance(clamp(col,0.,1.));
}
