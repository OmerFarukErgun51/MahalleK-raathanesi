Shader "Mahalle/MobilyaTemas"
{
    SubShader
    {
        Tags { "Queue"="Transparent-40" "RenderType"="Transparent" }
        Pass
        {
            Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 frag(v2f_img i):SV_Target
            {
                float2 d=abs(2*i.uv-1);
                float s=1-smoothstep(.46,1,length(d*d));
                return fixed4(.14,.055,.012,s*.29);
            }
            ENDCG
        }
    }
}
