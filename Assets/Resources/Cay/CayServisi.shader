Shader "Mahalle/CayServisi"
{
    Properties {
        _MainTex ("Tezgah", 2D) = "white" {}
        _Pot ("Demlik", 2D) = "white" {}
    }
    SubShader {
        Cull Off ZWrite Off ZTest Always
        Pass {
            CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment frag
            #pragma target 3.5
            #include "UnityCG.cginc"

            sampler2D _MainTex, _Pot;
            float4 _Pour; // level, tea fraction, brew flow, water flow
            float4 _Motion; // clock, pot angle progress, surface energy, selected pot
            float4 _Plate; // plate offset, glass offset, overflow, hover index
            float3 _BrewColor;
            static const float3 ink = float3(.19,.09,.06);
            static const float3 ivory = float3(1,.97,.85);
            static const float3 gold = float3(1,.72,.24);
            static const float glassScale = .62;
            static const float saucerY = 412;

            float edge(float d) { return 1-smoothstep(-.5,.5,d); }
            float band(float x,float width) { return edge(abs(x)-width); }
            float oval(float2 p,float2 r) { return edge((length(p/r)-1)*min(r.x,r.y)); }
            float2 rotate(float2 p,float a) {
                float s=sin(a),c=cos(a);
                return float2(c*p.x-s*p.y,s*p.x+c*p.y);
            }
            float3 scene(float2 p) {
                return tex2Dlod(_MainTex,float4(p.x/960,1-p.y/540,0,0)).rgb;
            }
            float steam(float2 p,float t,float h) {
                float y=-p.y/h;
                float x=p.x+sin(y*7-t*2)*6*y+sin(y*12-t*3)*2;
                return saturate(1-abs(x)/(2+6*saturate(y)))*
                    saturate(y*8)*saturate(1-y)*(.35+.3*sin(13*y-t*4));
            }

            // Keep the edges of shallow ellipses sharp even at their ends.
            float glassOval(float2 p,float2 radii) {
                float2 q=p/radii;
                return edge((dot(q,q)-1)/max(.001,2*length(q/radii)));
            }
            void saucer(inout float3 c,float2 p) {
                if(abs(p.x)>67 || abs(p.y)>26) return;
                float2 shade=(p-float2(5,11))/float2(55,12);
                c=lerp(c,ink,.42*(1-smoothstep(.42,1.07,length(shade))));
                // A raised foot, then the curved underside of the porcelain.
                c=lerp(c,ink,glassOval(p-float2(0,8),float2(29,6.7)));
                c=lerp(c,float3(.77,.57,.41),glassOval(p-float2(0,7),float2(28,6.4)));
                float2 dish=p+float2(0,4);
                float3 porcelain=lerp(float3(.66,.44,.31),ivory,saturate(.73-p.x*.007-p.y*.032));
                c=lerp(c,ink,glassOval(dish,float2(50,16.7)));
                c=lerp(c,porcelain,glassOval(dish,float2(49,15.6)));
                float2 uv=dish/float2(50,10.3);
                float r=length(uv);
                float sector=cos(atan2(uv.y,uv.x)*10);
                float3 ruby=lerp(float3(.52,.095,.085),float3(.92,.30,.25),saturate(.7-p.x*.008-p.y*.046));
                float petals=smoothstep(-.12,.13,sector-1.8*(r-1.07)*(r-1.07));
                float side=glassOval(dish,float2(48.6,15.1))*smoothstep(-6,-2,dish.y);
                c=lerp(c,ruby,side*petals);
                // Gilt lip and red scallops around a recessed white centre.
                c=lerp(c,ink,glassOval(dish,float2(50.6,11.4)));
                c=lerp(c,gold,glassOval(dish,float2(50,10.55)));
                c=lerp(c,float3(.98,.97,.93),glassOval(dish,float2(49,9.8)));
                float pattern=smoothstep(.56,.64,r)*smoothstep(-.12,.13,sector-7*(r-.88)*(r-.88));
                c=lerp(c,ruby,pattern*glassOval(dish,float2(48,9.1)));
                float accent=saturate(1-abs(r-.77)*7)*saturate(-sector*3-1.8);
                c=lerp(c,float3(.72,.46,.23),accent);
                float2 well=p-float2(0,.4);
                c=lerp(c,float3(.74,.48,.23),glassOval(well,float2(30,6.6)));
                c=lerp(c,ivory,glassOval(well,float2(28.7,5.85)));
                c=lerp(c,ink,.34*oval(well-float2(1,.9),float2(20,4.45)));
                c=lerp(c,ivory,side*band(r-.94,.041)*band(p.x+26,9)*.85);
                if (_Plate.z>0) {
                    float spill=oval(p-float2(7,1),float2(12+_Plate.z*16,4.4));
                    c=lerp(c,_BrewColor,spill*_Plate.z);
                    c+=.45*spill*band(p.y-3,.55)*band(p.x-23,3)*_Plate.z;
                }
            }

            void sugar(inout float3 c,float2 q) {
                float roof=abs(q.x)*.43;
                float hex=max(abs(q.x)-5.6,abs(q.y)+roof-7.3);
                c=lerp(c,ink,oval(q-float2(2,5),float2(7,3))*.42);
                c=lerp(c,float3(.27,.28,.30),edge(hex));
                float3 face=lerp(float3(.94,.94,.90),float3(.72,.78,.83),edge(-q.x));
                face=lerp(face,1,edge(q.y+2.5+roof));
                c=lerp(c,face,edge(hex+.88));
            }

            void teaTools(inout float3 c,float2 p) {
                if(abs(p.x)>60 || abs(p.y)>22) return;
                sugar(c,p-float2(-34,-2));
                sugar(c,p-float2(-23,2));
                float2 q=rotate(p-float2(24,4),.59);
                float3 silver=float3(.69,.74,.78);
                float3 dark=float3(.22,.24,.29);
                float handle=length(q-float2(clamp(q.x,3,32),0));
                c=lerp(c,dark,edge(handle-2.1));
                c=lerp(c,silver-.13*q.y,edge(handle-1.25));
                c=lerp(c,dark,glassOval(q,float2(8,4.15)));
                c=lerp(c,silver-.15*cos(q.y*.98),glassOval(q,float2(7.1,3.24)));
                c=lerp(c,1,glassOval(q-float2(-1,1.65),float2(3.9,.57)));
            }

            void tap(inout float3 c,float2 p) {
                float d=length(p);
                c=lerp(c,ink,edge(d-17));
                c=lerp(c,lerp(float3(.43,.23,.13),gold,saturate(.5-p.y*.08)),edge(d-15));
                float2 lever=rotate(p,-1.15*_Pour.w);
                float handle=length(lever-float2(clamp(lever.x,2,42),0));
                c=lerp(c,ink,edge(handle-6));
                c=lerp(c,float3(.25,.20,.19)+.35*band(lever.y+2,1),edge(handle-4.4));
                c=lerp(c,gold,edge(d-9));
                float2 q=p-float2(0,clamp(p.y,0,20));
                c=lerp(c,ink,edge(length(q)-8));
                float3 chrome=lerp(float3(.43,.43,.50),ivory,saturate(.75-p.x*.13));
                chrome+=.35*band(p.x+3,1.1);
                c=lerp(c,chrome,edge(length(q)-6.5));
                c=lerp(c,ink,band(p.x,10)*band(p.y-21,4));
                c=lerp(c,gold*chrome,band(p.x,8.5)*band(p.y-21,2.6));
                c=lerp(c,ink,oval(p-float2(0,25),float2(6,1.7)));
            }

            // One continuous stream, wider at the lip and narrowing as it falls.
            void stream(inout float3 c,float2 p,float2 start,float endX,float endY,float flow,bool water) {
                float h=endY-start.y;
                float u=saturate((p.y-start.y)/max(1,h));
                float t=_Motion.x;
                float x=lerp(start.x,endX,water ? u : sqrt(u));
                x+=sin(p.y*.19-t*14)*.45*u;
                float dx=p.x-x;
                float w=(water?5.8:4.3)*flow*(1-.38*u)+.34*sin(23*u-t*20);
                float mask=edge(start.y-p.y)*edge(p.y-endY)*saturate(flow*12);
                float3 tint=water ? float3(.56,.83,.94) : float3(.43,.085,.015);
                c=lerp(c,water?float3(.22,.43,.56):ink,mask*band(dx,w+.65)*.63);
                c=lerp(c,tint,mask*band(dx,w)*(water?.75:1));
                c=lerp(c,water?ivory:float3(1,.53,.09),mask*band(dx+.49*w,.81)*(.75+.23*sin(35*u-18*t)));
                c+=.19*mask*band(dx-.72*w,.54);
            }

            float widthAt(float y) {
                // Rounded bowl, continuous waist and a gently flared lip.
                return 26.5 + 9.4*smoothstep(-.045,.235,y)
                    - 13.1*smoothstep(.235,.555,y) + 16.2*smoothstep(.555,1.065,y);
            }
            void glass(inout float3 c,float2 p,float2 basePos,float levelY,float wave,float hit) {
                float2 baseP=(p-basePos)/glassScale;
                float y=saturate(-baseP.y/136);
                float x=baseP.x;
                if (abs(x)>42 || baseP.y< -145 || baseP.y>7) return;
                float w=widthAt(y);
                float u=x/w;
                float side=abs(x)-w;
                float2 rim=baseP+float2(0,136);
                float body=edge(side)*edge(-rim.y)*edge(baseP.y);
                float3 shadow=float3(.22,.17,.16);
                float3 cool=float3(.70,.90,.97);
                float3 shine=float3(1,.995,.94);

                // The back wall bends more near the sides and reverses at the waist.
                float bend=(widthAt(y+.02)-widthAt(y-.02))*5;
                float3 refracted=scene(basePos+glassScale*float2(-x*(.4+.86*u*u),baseP.y+bend*(1-.76*u*u)));
                float3 crystal=lerp(refracted,cool,.13+.15*u*u);
                crystal*=1-.25*smoothstep(.72,.98,abs(u));
                c=lerp(c,crystal,body*.89);

                // Thick clear heel with a curved inner floor and reflected amber light.
                float heel=glassOval(baseP,float2(27.45,5.6));
                float arch=sqrt(saturate(1-x*x/(27*27)));
                float3 heelTint=lerp(float3(.57,.66,.68),ivory,.54+.29*cos(.32*x));
                c=lerp(c,shadow,heel);
                c=lerp(c,heelTint,glassOval(baseP-float2(0,-.3),float2(26.1,4.7)));
                c=lerp(c,shine,heel*band(baseP.y-3.35*arch,.65)*.86);
                float inner=oval(baseP+float2(0,5),float2(24.6,3.8));
                float3 baseColor=lerp(crystal,_BrewColor,saturate(_Pour.x*40));
                c=lerp(c,shadow,inner*.86);
                c=lerp(c,baseColor,oval(baseP+float2(0,5.4),float2(23.6,3.1)));

                float liquid=body*edge(side+3)*edge(baseP.y+5)*edge(levelY-baseP.y)*saturate(_Pour.x*80);
                float3 tea=lerp(crystal*float3(.84,1,1.08),_BrewColor,saturate(_Pour.y*10));
                float light=saturate(.46-u*.32+.18*sin(y*7)+.30*cos(4*u));
                float3 glow=float3(1,.36,.02)*saturate(_Pour.y*8)*saturate(1-_Pour.y*.87);
                float3 lit=tea*(.73+.31*light) + glow*(.22*light+.27*pow(abs(u),3));
                lit*=lerp(1,float3(.73,.52,.58),(1-smoothstep(.10,.65,y))*saturate(_Pour.y*5));
                lit*=1-.48*smoothstep(.78,.96,abs(u));
                // The denser tea curls down into the water while pouring.
                float swirl=sin(u*6+sin(y*10+_Motion.x*3)*2+y*7-_Motion.x*4);
                lit+=wave*swirl*float3(.075,.035,.008)*saturate(_Pour.y*6);
                c=lerp(c,lit,liquid);
                float2 top=float2(x,baseP.y-levelY);
                float r=widthAt(saturate(-levelY/136))-3;
                float meniscus=oval(top,float2(r,4.6))*saturate(_Pour.x*60);
                c=lerp(c,tea*.68+float3(.09,.04,.02),meniscus);
                c=lerp(c,tea*1.17,meniscus*oval(top,float2(r-1.4,3.4)));
                c=lerp(c,ivory,meniscus*band(top.y-2.4,.55)*band(x+10,6)*.85);
                float ring=length((top-float2(hit,0))*float2(1,3));
                c+=meniscus*wave*.45*band(ring-frac(_Motion.x*2.4)*22,1.05);
                [unroll] for(int j=0;j<8;j++) {
                    float a=frac(.618*j+_Motion.x*.95);
                    float2 bubble=float2(hit+sin(j*19.3+a*5)*(3+14*a),a*28);
                    c+=wave*.45*liquid*(1-a)*band(length(top-bubble)-1.2,.46);
                }
                // Broken window reflections follow the glass contour, including over the tea.
                float lower=smoothstep(.055,.19,y)*(1-smoothstep(.31,.49,y));
                float upper=smoothstep(.58,.89,y);
                float flare=lower+.92*upper;
                float glint=u+.65-.06*sin(y*10);
                c=lerp(c,shadow,body*edge(-side-1.2)*.94);
                c=lerp(c,shine,body*band(side+2.2,.94)*(.55+.43*flare));
                c=lerp(c,cool,body*band(side+4,.65)*.46);
                c=lerp(c,ivory,body*exp(-42*glint*glint)*(.09+.26*flare));
                c=lerp(c,shine,body*band(glint*w,.34+1.32*flare)*(.26+.64*flare));
                c=lerp(c,shine,body*band((glint-.16)*w,.58)*flare*.72);
                c=lerp(c,cool,body*band((u-.73)*w,.82)*(.18+.62*flare));
                c=lerp(c,shine,oval(float2(glint*w,baseP.y+41),float2(2.1,4.4))*.88);

                // A fine gilded line under a rolled transparent rim.
                float arc=sqrt(saturate(1-x*x/(39*39)));
                float trimOffset=rim.y-4.3-5.25*arc;
                float3 gilding=lerp(float3(.62,.31,.08),float3(1,.83,.41),.54+.46*cos(.26*x));
                c=lerp(c,gilding,body*band(trimOffset,.72));
                c=lerp(c,ivory,body*band(trimOffset-1,.36)*.72);
                float lip=glassOval(rim,float2(39.8,6.75));
                c=lerp(c,shadow,lip);
                c=lerp(c,shine,glassOval(rim,float2(38.65,5.7)));
                c=lerp(c,float3(.42,.42,.40),glassOval(rim,float2(36.8,4.55)));
                float3 opening=lerp(lerp(crystal,ivory,.20),tea,smoothstep(.967,1,_Pour.x));
                c=lerp(c,opening,glassOval(rim-float2(0,.45),float2(35.8,3.72)));
                c=lerp(c,shine,lip*band(rim.y-4.8*arc,.9)*band(x+17,8));
                float mark=band(baseP.y+5+.86*131,.95);
                c=lerp(c,gold,mark*max(band(side+3,3),body*step(.5,frac(x/6))*.78));
            }

            float4 frag(v2f_img i) : SV_Target {
                float2 p=float2(i.uv.x,1-i.uv.y)*float2(960,540);
                float3 c=scene(p);
                float t=_Motion.x;
                float f=_Motion.y;
                float2 basePos=float2(480+_Plate.x,saucerY+_Plate.y);
                float2 mouth=basePos-float2(0,136*glassScale);
                float wave=_Motion.z;
                float hit=_Pour.z>_Pour.w?-9:0;
                float localLevel=-5-131*saturate(_Pour.x)+wave*sin((p.x-480)*.21/glassScale+t*15)*1.2;
                float levelY=basePos.y+glassScale*localLevel;
                float2 pivot=lerp(float2(282+132*_Motion.w,151),float2(561,192),f);
                pivot.y-=46*sin(f*3.14159);
                float angle=-.90*f;
                float2 tip=pivot+rotate(float2(-52,-21),angle);

                // The four individual kettles share the same sprite and burner spacing.
                float idx=clamp(floor((p.x-216)/132),0,3);
                float2 home=float2(282+132*idx,151);
                c=lerp(c,ink,.8*oval(p-home-float2(-2,41),float2(47,4)));
                if(idx!=_Motion.w) {
                    float2 uv=(p-home)/float2(128,-85)+.5;
                    float4 pot=tex2Dlod(_Pot,float4(saturate(uv),0,0));
                    c=lerp(c,pot.rgb+(_Plate.w==idx?.08:0),pot.a);
                    c+=steam(p-home-float2(-52,-20),t+idx,62)*.65;
                }
                tap(c,p-float2(480,225));
                saucer(c,p-float2(basePos.x,saucerY));
                glass(c,p,basePos,localLevel,wave,hit);
                teaTools(c,p-float2(basePos.x,saucerY));
                stream(c,p,tip,basePos.x-9*glassScale,levelY,_Pour.z,false);
                stream(c,p,float2(480,250),basePos.x,levelY,_Pour.w,true);
                if (max(_Pour.z,_Pour.w)>.08) {
                    [unroll] for(int k=0;k<5;k++) {
                        float s=frac(t*3.2+k*.38);
                        float2 drop=float2(basePos.x,levelY)+glassScale*float2(hit+cos(k*17)*(3+14*s),-(25+4*k)*s*(1-s));
                        float bead=length(p-drop);
                        c=lerp(c,_Pour.w>_Pour.z?ivory:float3(1,.56,.16),edge(bead-1.55+s)*wave);
                    }
                }
                if(_Plate.z>0) {
                    float dx=p.x-basePos.x-glassScale*widthAt(saturate((basePos.y-p.y)/(136*glassScale)));
                    c=lerp(c,_BrewColor,band(dx-.6,1.45)*edge(mouth.y-p.y)*edge(p.y-saucerY-2)*_Plate.z);
                }
                float2 movingUV=rotate(p-pivot,-angle)/float2(128,-85)+.5;
                float4 kettle=tex2Dlod(_Pot,float4(saturate(movingUV),0,0));
                c=lerp(c,kettle.rgb+(_Plate.w==_Motion.w?.08:0),kettle.a);
                c+=steam(p-tip,t,64)*.65*(1-f);
                c+=(steam(p-mouth+float2(8,0),t,58)+steam(p-mouth-float2(9,0),t+.75,68))
                    *saturate(_Pour.x*3)*.72;
                float2 v=i.uv-.5;
                return float4(c*(1-.48*dot(v,v)),1);
            }
            ENDCG
        }
    }
}
