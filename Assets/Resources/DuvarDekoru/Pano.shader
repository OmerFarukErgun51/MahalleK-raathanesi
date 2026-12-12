Shader "Mahalle/Pano"
{
    Properties { _MainTex ("Pano",2D)="white" {} }
    SubShader {
        Tags { "RenderType"="Opaque" }
        Pass {
            Cull Off
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            float4 _Rect;
            float _Rack;
            float4 _MahalleLightCycle;
            struct Output {float4 pos:SV_POSITION; float2 uv:TEXCOORD0;};
            Output vert(appdata_base i) {
                Output o;
                o.pos=UnityObjectToClipPos(i.vertex);
                o.uv=_Rect.xy+i.texcoord.xy*_Rect.zw;
                return o;
            }
            float4 frag(Output i):SV_Target {
                float3 color=tex2D(_MainTex,i.uv).rgb;
                if (_Rack>.5) {
                    float2 p=(i.uv-_Rect.xy)/_Rect.zw;
                    // Keep the printed sheets intact, key out the grid between the rails.
                    float y=p.y-.17*p.x;
                    bool paper=p.x>.235 && p.x<.862 && y>.016 && y<.769;
                    if(!paper) clip(.823-min(color.r,min(color.g,color.b)));
                }
                color*=lerp(1,float3(.91,.77,.62),_MahalleLightCycle.y);
                return float4(color,1);
            }
            ENDCG
        }
    }
}
