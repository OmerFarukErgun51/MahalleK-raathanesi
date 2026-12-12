Shader "Mahalle/Kıraathane Mobilyası"
{
    Properties
    {
        _Tint ("Yüzey Rengi", Color) = (0.47, 0.27, 0.15, 1)
        [Toggle] _WovenSeat ("Hasır Örgü", Float) = 0
        _Polish ("Cila", Range(0, 0.2)) = 0.09
        [PerRendererData] _Steel ("Paslanmaz çelik", Float) = 0
        [PerRendererData] _OccupantShadow ("Oturan Karakter Gölgesi", Vector) = (0, 0, 0, 0)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" }

        Pass
        {
            CGPROGRAM
            #pragma vertex FurnitureVertex
            #pragma fragment FurnitureFragment
            #pragma target 3.0
            #include "UnityCG.cginc"

            fixed4 _Tint;
            float _WovenSeat;
            float _Polish;
            float _Steel;
            float4 _OccupantShadow;

            struct FurnitureVaryings
            {
                float4 clip : SV_POSITION;
                float3 normal : TEXCOORD0;
                float3 world : TEXCOORD1;
                float2 uv : TEXCOORD2;
                float3 local : TEXCOORD3;
            };

            FurnitureVaryings FurnitureVertex(appdata_base input)
            {
                FurnitureVaryings output;
                output.clip = UnityObjectToClipPos(input.vertex);
                output.normal = UnityObjectToWorldNormal(input.normal);
                output.world = mul(unity_ObjectToWorld, input.vertex).xyz;
                output.uv = input.texcoord.xy;
                output.local = input.vertex.xyz;
                return output;
            }

            float Grain(float2 uv)
            {
                float sweep = sin(uv.y * 14.0) * 0.8 + sin(uv.y * 32.0 + uv.x * 7.0) * 0.25;
                float band = uv.x * 23.0 + sweep;
                float broad = cos(band * 2.3) * 0.028 + sin(band * 1.2) * 0.040;
                float detail = 1.0 - smoothstep(0.18, 0.68, fwidth(band));
                float pores = pow(0.5 + 0.5 * cos(band * 6.2831853), 5.0) * 0.11;
                return 1.0 + broad - pores * detail;
            }

            float Weave(float2 uv)
            {
                float2 strands = uv * 24.0;
                float2 tile = floor(strands);
                float2 crossSection = 1.0 - abs(2.0 * frac(strands) - 1.0);
                float alternating = fmod(tile.x + tile.y + 1000.0, 2.0);
                float upperStrand = lerp(crossSection.x, crossSection.y, alternating);
                float lowerStrand = min(crossSection.x, crossSection.y);
                float detail = 1.0 - smoothstep(0.2, 0.85, max(fwidth(strands.x), fwidth(strands.y)));
                return lerp(1.0, 0.81 + 0.19 * upperStrand + 0.09 * lowerStrand, detail);
            }

            fixed4 FurnitureFragment(FurnitureVaryings input) : SV_Target
            {
                float3 normal = normalize(input.normal);
                float3 key = normalize(float3(-0.47, 0.32, 0.82));
                float diffuse = saturate(dot(normal, key));
                float fill = saturate(normal.z * 0.5 + 0.5);
                float lighting = 0.62 + 0.38 * diffuse + 0.16 * fill;
                float footShade = lerp(0.72, 1.0, smoothstep(0.0, 0.21, input.local.z));
                float3 view = normalize(lerp(_WorldSpaceCameraPos - input.world, UNITY_MATRIX_V[2].xyz, unity_OrthoParams.w));
                float gloss = pow(saturate(dot(normal, normalize(key + view))), 18.0);
                float textureTone = lerp(Grain(input.uv), Weave(input.uv), _WovenSeat);
                float3 color = _Tint.rgb * textureTone * lighting * footShade;
                if (_Steel > .5)
                {
                    float3 ray = reflect(-view, normal);
                    float stripe = smoothstep(.86, .99, sin(ray.x * 7 + ray.z * 4 + input.local.x * 2));
                    float highlight = pow(saturate(normal.z * .5 + .5), 3);
                    float shade = .80 + .16 * highlight + .075 * sin(input.local.z * 5) - .25 * stripe;
                    color = _Tint.rgb * shade + .13 * smoothstep(.18,.25,abs(input.local.z));
                }
                color += float3(1.0, 0.76, 0.49) * gloss * _Polish * (1.0 - _WovenSeat);
                float2 shadow = (input.local.xy - _OccupantShadow.xy) / float2(0.22, 0.19);
                float seatContact = (1.0 - smoothstep(0.12, 1.0, dot(shadow, shadow))) *
                    (1.0 - smoothstep(0.02, 0.055, abs(input.local.z - _OccupantShadow.z)));
                color *= 1.0 - 0.33 * _OccupantShadow.w * _WovenSeat * seatContact;
                return fixed4(saturate(color), 1.0);
            }
            ENDCG
        }
    }
}
