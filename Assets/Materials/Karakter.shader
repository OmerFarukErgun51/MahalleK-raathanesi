Shader "Mahalle/Karakter"
{
    Properties
    {
        [PerRendererData] _MainTex ("Karakter Sprite", 2D) = "white" {}
        _Color ("Genel Ton", Color) = (1, 1, 1, 1)
        _ApronColor ("Önlük Rengi", Color) = (0.184314, 0.419608, 0.270588, 1)
        [HideInInspector] _ApronReference ("Kaynak Önlük Rengi", Color) = (0.184314, 0.419608, 0.270588, 1)
        _ShadowFill ("Gölge Işığı", Range(0, 0.25)) = 0
        _FillTint ("Işık Tonu", Color) = (1, 0.9, 0.78, 1)
        _SpriteWidth ("Karakter Genişliği", Range(0.75, 1)) = 1
        [HideInInspector] _ContactShadowTop ("Ayak Gölgesi Üst Sınırı", Float) = 0
        [Toggle] _UprightDepth ("Dik Karakter Derinliği", Float) = 0
        [HideInInspector] _InteriorDepth ("İç Mekân Derinliği", Float) = 0
        [HideInInspector] _RendererColor ("Renderer Color", Color) = (1, 1, 1, 1)
        [HideInInspector] _Flip ("Flip", Vector) = (1, 1, 1, 1)
        [PerRendererData] _AlphaTex ("External Alpha", 2D) = "white" {}
        [PerRendererData] _EnableExternalAlpha ("Enable External Alpha", Float) = 0
    }

    SubShader
    {
        Tags
        {
            "Queue" = "Transparent"
            "RenderType" = "Transparent"
            "IgnoreProjector" = "True"
            "PreviewType" = "Plane"
            "DisableBatching" = "True"
        }
        Cull Off
        Lighting Off
        ZWrite Off
        Blend One OneMinusSrcAlpha

        Pass
        {
            CGPROGRAM
            #pragma vertex CharacterVertex
            #pragma fragment CharacterFragment
            #pragma multi_compile_instancing
            #pragma multi_compile _ ETC1_EXTERNAL_ALPHA
            #include "UnitySprites.cginc"

            fixed4 _ApronColor;
            fixed4 _ApronReference;
            fixed4 _FillTint;
            float _ShadowFill;
            float _SpriteWidth;
            float _ContactShadowTop;
            float _UprightDepth;
            float _InteriorDepth;

            v2f CharacterVertex(appdata_t input)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                input.vertex.x *= _SpriteWidth;
                v2f output = SpriteVert(input);
                float3 offset = mul((float3x3)UNITY_MATRIX_MV, float3(input.vertex.xy * _Flip, input.vertex.z));
                float3 vertical = mul((float3x3)UNITY_MATRIX_V, float3(0, 0, 1));
                // Keep the billboard silhouette but give the body the depth of a sprite standing at its feet.
                float standingDepth = max(offset.y, 0) * vertical.z / max(vertical.y, 0.001);
                // From inside, keep the silhouette's lateral edges in front of the two back walls.
                standingDepth += abs(offset.x) * _InteriorDepth / max(vertical.y, 0.001);
                float depthDelta = standingDepth - offset.z;
                output.vertex.z += UNITY_MATRIX_P._m22 * depthDelta * _UprightDepth * unity_OrthoParams.w;
                return output;
            }

            fixed4 CharacterFragment(v2f input) : SV_Target
            {
                fixed4 sprite = SampleSpriteTexture(input.texcoord);
                // Yeşil önlük pikselleri yeniden renklenirken doku üzerindeki gölgeler korunur.
                float greenRatio = sprite.g / max(0.006, max(sprite.r, sprite.b));
                float apron = smoothstep(1.035, 1.16, greenRatio);
                apron *= step(0.018, sprite.g) * smoothstep(0.18, 0.78, sprite.a);
                float3 recolored = saturate(sprite.rgb * (_ApronColor.rgb / max(_ApronReference.rgb, 0.001)));
                sprite.rgb = lerp(sprite.rgb, recolored, apron);

                float shadow = step(input.texcoord.y, _ContactShadowTop) * step(0.001, _ContactShadowTop);
                shadow *= smoothstep(0.30, 0.42, min(sprite.r, sprite.g * 1.18));
                float brightness = dot(sprite.rgb, float3(0.2126, 0.7152, 0.0722));
                float lift = _ShadowFill * (1.0 - smoothstep(0.10, 0.68, brightness));
                sprite.rgb += (1.0 - sprite.rgb) * _FillTint.rgb * lift;
                sprite.rgb = lerp(sprite.rgb, float3(0.09, 0.08, 0.055), shadow);
                sprite.a *= lerp(1.0, 0.25, shadow);
                sprite *= input.color;
                sprite.rgb *= sprite.a;
                return sprite;
            }
            ENDCG
        }
    }
}
