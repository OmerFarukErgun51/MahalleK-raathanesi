Shader "Mahalle/FlatLit"
{
    Properties { _Color ("Renk", Color) = (1,1,1,1) }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 _Color;
            struct Vertex { float4 vertex : POSITION; float3 normal : NORMAL; };
            struct Varying { float4 position : SV_POSITION; half light : TEXCOORD0; };
            Varying vert(Vertex input)
            {
                Varying output;
                output.position = UnityObjectToClipPos(input.vertex);
                half3 normal = UnityObjectToWorldNormal(input.normal);
                output.light = 0.64h + saturate(dot(normal, half3(-0.47h, 0.81h, -0.35h))) * 0.41h;
                return output;
            }
            fixed4 frag(Varying input) : SV_Target
            {
                return fixed4(_Color.rgb * input.light, 1);
            }
            ENDCG
        }
    }
}
