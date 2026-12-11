Shader "Mahalle/Kıraathane Mobilyası"
{
    Properties
    {
        _Tint ("Malzeme Rengi", Color) = (0.58, 0.35, 0.19, 1)
        [NoScaleOffset] _WoodTex ("Ahşap Dokusu", 2D) = "gray" {}
        _Fabric ("Kumaş", Range(0, 1)) = 0
    }
    SubShader
    {
        Tags { "RenderType" = "Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma target 3.0
            #include "UnityCG.cginc"

            sampler2D _WoodTex;
            fixed4 _Tint;
            float _Fabric;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float3 local : TEXCOORD0;
                float3 normal : TEXCOORD1;
                float2 uv : TEXCOORD2;
            };

            Varyings Vert(appdata_base input)
            {
                Varyings o;
                o.position = UnityObjectToClipPos(input.vertex);
                o.local = input.vertex.xyz;
                o.normal = UnityObjectToWorldNormal(input.normal);
                o.uv = input.texcoord.xy;
                return o;
            }

            fixed4 Frag(Varyings input) : SV_Target
            {
                float3 normal = normalize(input.normal);
                float lighting = 0.65 + saturate(dot(normal, normalize(float3(-0.35, 0.47, 0.88)))) * 0.43;
                float grain = dot(tex2D(_WoodTex, input.uv * float2(0.74, 1.32)).rgb,
                                  float3(0.26, 0.61, 0.13));
                float2 weaveUV = input.uv * 57.0;
                float2 wave = cos(weaveUV * 6.2831853);
                float detail = 1.0 - smoothstep(0.30, 0.75, max(fwidth(weaveUV.x), fwidth(weaveUV.y)));
                float weave = (wave.x * 0.05 + wave.y * 0.05) * detail;
                float finish = lerp(0.81 + grain * 0.40, 1.0 + weave, _Fabric);
                float contact = lerp(0.84, 1.0, smoothstep(0.0, 0.22, input.local.z));
                return fixed4(_Tint.rgb * finish * lighting * contact, 1);
            }
            ENDCG
        }
    }
}
