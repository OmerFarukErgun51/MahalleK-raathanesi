Shader "Mahalle/KahveTakimi"
{
    Properties {
        _OccupantShadow ("Koltuk gölgesi",Vector)=(0,0,0,0)
        _Drink ("Doluluk",Float)=1
        _TeaColor ("Dem",Color)=(.67,.16,.046,1)
    }
    SubShader {
        Tags { "RenderType"="Opaque" }
        Pass {
            Cull Off
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"
            float4 _OccupantShadow, _TeaColor;
            float _Drink;
            struct v2f {
                float4 pos:SV_POSITION;
                float3 normal:TEXCOORD0;
                float3 local:TEXCOORD1;
                float3 tint:COLOR;
                float type:TEXCOORD2;
            };
            v2f vert(appdata_full v) {
                v2f o;
                o.pos=UnityObjectToClipPos(v.vertex);
                o.normal=UnityObjectToWorldNormal(v.normal);
                o.local=v.vertex.xyz;
                o.tint=v.color.rgb;
                o.type=v.texcoord.x;
                return o;
            }
            fixed4 frag(v2f i):SV_Target {
                float3 n=normalize(i.normal);
                float3 p=i.local;
                float3 col=i.tint;
                float3 view=normalize(UNITY_MATRIX_V[2].xyz);
                float3 sun=normalize(float3(-.35,.46,.92));
                float light=.78+.22*saturate(dot(n,sun))+.11*n.z;
                float facing=abs(dot(n,view));
                float gloss=pow(saturate(dot(n,normalize(sun+view))),12);
                int kind=(int)round(i.type);
                if(kind==1) { // fine, irregular wood grain
                    float2 uv=abs(n.z)>.6?p.xy:float2(p.z,p.x+p.y);
                    float v=uv.y*115+sin(uv.x*11+uv.y*21)*1.15+sin(uv.x*18)*.24;
                    float grain=1-smoothstep(.85,3,fwidth(v));
                    col*=1+.022*sin(v*.28)-grain*(.079*pow(.5+.5*sin(v),8)+.026*cos(v*1.7));
                    col+=.042*gloss;
                } else if(kind==2 || kind==3) {
                    float2 uv = p.xy;
                    if (abs(n.z)<.65) uv = float2(abs(n.x)>.55?p.y:p.x,.48+.8-p.z);
                    if(kind==2) {
                        float2 d=abs(frac(uv*6+.5)-.5);
                        float2 aa=clamp(fwidth(uv*6)*.55,.009,.18);
                        float2 check=1-smoothstep(.14-aa,.14+aa,d);
                        col=lerp(col,float3(.94,.94,.74),(check.x+check.y)*.24);
                    }
                    col*=1+.025*sin(uv.x*39)*sin(uv.y*21);
                } else if(kind==4) {
                    float2 uv=p.xy*32;
                    float fade=1-smoothstep(.26,1,max(fwidth(uv.x),fwidth(uv.y)));
                    col*=1+fade*(.13*cos(uv.x*3.14159)*cos(uv.y*3.14159)+.08*sin((uv.x+uv.y)*6.28));
                } else if(kind==5) {
                    float distanceToRim=.34-max(abs(p.x),abs(p.y));
                    col+=.10*gloss+.085*pow(saturate(1-facing),3);
                    col+=float3(.07,.046,.019)*(1-smoothstep(.01,.062,distanceToRim));
                } else if(kind==6) {
                    col*=.86+.27*sin(facing*10);
                    col+=.22*gloss;
                } else if(kind==7) {
                    // The glass keeps its silhouette as the tea recedes.
                    float h=saturate((p.z-.045)/.159);
                    float level=.035+.92*_Drink;
                    col=lerp(_TeaColor.rgb*float3(1.10,1.03,.98),float3(.78,.86,.86),smoothstep(level-.01,level+.01,h));
                    col+=.22*exp(-pow(abs(h-level)*40,2));
                    col=lerp(col,float3(1,.95,.83),.69*(1-smoothstep(.01,.09,abs(facing-.66))));
                    light=.87+.22*facing;
                }
                float2 contact=(p.xy-_OccupantShadow.xy)/float2(.28,.26);
                light*=1-.35*_OccupantShadow.w*(1-smoothstep(.15,1,dot(contact,contact)))*
                    (1-smoothstep(.02,.07,abs(p.z-_OccupantShadow.z)));
                light*=lerp(.61,1,smoothstep(.04,.30,facing));
                return float4(saturate(col*light),1);
            }
            ENDCG
        }
    }
}
