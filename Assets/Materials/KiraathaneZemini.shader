Shader "Mahalle/Kiraathane Zemini"
{
    Properties
    {
        _WoodColor ("Parke Rengi", Color) = (0.66, 0.44, 0.28, 1)
        _GrainStrength ("Damar Belirginliği", Range(0, 1)) = 0.78
        [NoScaleOffset] _WoodTex ("Ahşap Damar Dokusu", 2D) = "gray" {}
        [HideInInspector] _SelectedParcelRect ("Seçili Parke Parseli", Vector) = (0, 0, 0, 0)
        [HideInInspector] _StoveOverlay ("Ocak alanı", Vector) = (0, 0, 0, 0)
        [HideInInspector] _FloorPaint ("Parsel Renkleri", 2D) = "black" {}
        [HideInInspector] _FloorPaintSize ("Boyalı Parsel Ölçüsü", Vector) = (0, 0, 0, 0)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" }
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex Vert
            #pragma fragment Frag
            #include "UnityCG.cginc"

            fixed4 _WoodColor;
            float _GrainStrength;
            sampler2D _WoodTex;
            float4 _SelectedParcelRect;
            sampler2D _FloorPaint;
            float4 _FloorPaintSize;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float3 localPosition : TEXCOORD0;
                float2 floorXY : TEXCOORD1;
                float2 worldXY : TEXCOORD2;
            };

            Varyings Vert(appdata_base vertex)
            {
                Varyings output;
                output.position = UnityObjectToClipPos(vertex.vertex);
                output.localPosition = vertex.vertex.xyz;
                output.floorXY = vertex.vertex.xy * float2(unity_ObjectToWorld._m00, unity_ObjectToWorld._m11);
                output.worldXY = mul(unity_ObjectToWorld, vertex.vertex).xy;
                return output;
            }

            float Hash(float2 cell)
            {
                return frac(sin(dot(cell, float2(17.41, 91.89))) * 43758.5453);
            }

            float ValueNoise(float2 p)
            {
                float2 cell = floor(p);
                float2 f = frac(p);
                f = f * f * (3.0 - 2.0 * f);
                return lerp(lerp(Hash(cell), Hash(cell + float2(1, 0)), f.x),
                            lerp(Hash(cell + float2(0, 1)), Hash(cell + 1.0), f.x), f.y);
            }

            float TileGrout(float2 uv, float aa)
            {
                float2 edge = min(uv, 1.0 - uv);
                return (1.0 - smoothstep(0.021, 0.021 + aa, min(edge.x, edge.y))) *
                       saturate(0.042 / aa);
            }

            float3 CeramicFloor(float2 position, float2 footprint, float3 enamel, float pattern)
            {
                float2 tile = position * 2.0;
                float2 cell = floor(tile);
                float2 uv = frac(tile);
                float aa = max(max(footprint.x, footprint.y) * 2.0, 0.003);
                float grout = TileGrout(uv, aa);
                float3 ivory = float3(0.84, 0.80, 0.66);
                float3 glaze;
                if (pattern == 5.0)
                {
                    float checker = fmod(cell.x + cell.y, 2.0);
                    glaze = lerp(enamel, ivory, checker);
                }
                else
                {
                    float2 center = abs(uv - 0.5);
                    float diamond = center.x + center.y;
                    float frame = (1.0 - smoothstep(0.41, 0.41 + aa, diamond)) *
                                  smoothstep(0.36 - aa, 0.36, diamond);
                    float petal = length(float2(min(center.x, center.y) * 1.65, max(center.x, center.y) - 0.15));
                    float flower = 1.0 - smoothstep(0.095, 0.095 + aa, petal);
                    float heart = 1.0 - smoothstep(0.04, 0.04 + aa, diamond);
                    glaze = lerp(ivory, enamel, max(frame, flower));
                    glaze = lerp(glaze, float3(0.68, 0.37, 0.23), heart);
                }

                glaze *= 0.94 + Hash(cell) * 0.08;
                return lerp(glaze, float3(0.40, 0.36, 0.29), grout);
            }

            float3 BasketParquet(float2 position, float2 footprint, float3 stain, float2 grainOffset)
            {
                float2 block = floor(position * 2.0);
                float2 uv = frac(position * 2.0);
                float rotation = fmod(block.x + block.y, 2.0);
                float2 board = lerp(uv, uv.yx, rotation) * float2(4.0, 1.0);
                float2 aa = max(lerp(footprint, footprint.yx, rotation) * float2(8.0, 2.0), 0.003);
                float2 edge = abs(frac(board + 0.5) - 0.5);
                float2 seams = (1.0 - smoothstep(0.022, 0.022 + aa, edge)) * saturate(0.044 / aa);
                float tone = Hash(block * 5.0 + floor(board));
                return stain * (0.84 + tone * 0.28 + lerp(grainOffset.x, grainOffset.y, rotation) -
                                0.28 * max(seams.x, seams.y));
            }

            float4 _MahalleLightCycle;
            float4 _StoveOverlay;
            fixed4 Frag(Varyings input) : SV_Target
            {
                float2 floorSize = abs(float2(unity_ObjectToWorld._m00, unity_ObjectToWorld._m11));
                float2 parcel = floor(input.floorXY + floorSize * 0.5);
                float2 inParcel = frac(input.floorXY + floorSize * 0.5);
                float row = floor(input.floorXY.y * 3.5);
                float2 plank = float2(input.floorXY.x / 2.15 + Hash(float2(row, 17)), input.floorXY.y * 3.5);
                float2 joint = frac(plank);
                float boardTone = Hash(floor(plank));
                float2 grainUV = input.floorXY * float2(0.28, 0.87);
                float2 grainDX = ddx(grainUV);
                float2 grainDY = ddy(grainUV);
                float grainImage = dot(tex2D(_WoodTex, grainUV).rgb,
                                      float3(0.25, 0.6, 0.15));
                float textureTone = (grainImage - 0.42) * 1.22 * _GrainStrength;
                float4 paint = tex2Dlod(_FloorPaint, float4((parcel + 0.5) / max(_FloorPaintSize.xy, 1.0), 0, 0));
                float painted = step(0.125, paint.a) * step(1.0, _FloorPaintSize.x);
                float pattern = floor(paint.a * 8.0 + 0.5) * painted;
                float3 baseWood = lerp(_WoodColor.rgb, paint.rgb, painted);
                float3 wood = baseWood * (0.94 + boardTone * 0.18 + textureTone);

                float2 footprint = fwidth(input.floorXY);
                float2 seamWidth = max(footprint * float2(1.0 / 2.15, 3.5), 0.001);
                float2 widths = float2(0.004, 0.018);
                float2 seams = (1.0 - smoothstep(widths, widths + seamWidth, min(joint, 1.0 - joint))) *
                               saturate(2.0 * widths / seamWidth);
                float bevel = smoothstep(0.86, 0.96, joint.y) * (1.0 - seams.y);
                wood = wood * (1.0 - max(seams.x, seams.y) * 0.34) + bevel * float3(0.07, 0.041, 0.02);

                float2 tileEdge = min(inParcel, 1.0 - inParcel);
                if (pattern == 2.0)
                {
                    float2 p = parcel + inParcel;
                    float cloud = ValueNoise(p * 1.65);
                    float fine = ValueNoise(p * 5.1 + 17.0);
                    float vein = p.x * 0.53 + p.y * 1.23 + cloud * 0.86 + fine * 0.23;
                    float distance = abs(frac(vein + 0.5) - 0.5);
                    float aa = max(dot(footprint, float2(2.4, 3.6)), 0.005);
                    float wisps = 1.0 - smoothstep(0.009 + fine * 0.018, 0.028 + fine * 0.018 + aa, distance);
                    float bloom = 1.0 - smoothstep(0.02, 0.14 + aa, distance);
                    wood = lerp(paint.rgb + (cloud - 0.5) * 0.085, float3(0.35, 0.42, 0.42),
                                bloom * 0.19 + wisps * (0.24 + fine * 0.43));
                    wood *= 1.0 - TileGrout(inParcel, max(footprint.x, footprint.y)) * 0.22;
                }
                else if (pattern == 3.0)
                {
                    float2 p = (parcel + inParcel) * 3.3;
                    float2 period = float2(1.0, 1.73205);
                    float2 a = (frac(p / period + 0.5) - 0.5) * period;
                    float2 b = (frac(p / period) - 0.5) * period;
                    float2 centerOffset = dot(a, a) < dot(b, b) ? a : b;
                    float2 hex = abs(centerOffset);
                    float edge = max(hex.x, dot(hex, float2(0.5, 0.8660254)));
                    float centerTone = Hash(floor((p - centerOffset) * 5.0 + 0.5));
                    float aa = max(max(footprint.x, footprint.y) * 3.3, 0.004);
                    float jointMask = smoothstep(0.47 - aa, 0.47 + aa, edge) * saturate(0.06 / aa);
                    float3 glaze = lerp(paint.rgb, float3(0.87, 0.78, 0.62), step(0.60, centerTone));
                    wood = lerp(glaze * (0.95 + centerTone * 0.12 - edge * 0.14),
                                float3(0.41, 0.41, 0.33), jointMask);
                }
                else if (pattern == 4.0)
                {
                    float2 terrazzo = inParcel * 11.0;
                    float2 terrazzoCell = floor(terrazzo);
                    float stone = Hash(terrazzoCell + parcel * 11.0);
                    float aa = max(max(footprint.x, footprint.y) * 11.0, 0.005);
                    float2 fragment = frac(terrazzo) - 0.5;
                    float chip = (1.0 - smoothstep(0.18, 0.18 + aa, abs(fragment.x) + abs(fragment.y))) *
                                 step(0.37, stone) * saturate(0.32 / aa);
                    float3 chipColor = lerp(float3(0.33, 0.43, 0.38), float3(0.63, 0.37, 0.26), step(0.78, stone));
                    float grout = 1.0 - smoothstep(0.012, 0.012 + aa / 11.0, min(tileEdge.x, tileEdge.y));
                    wood = lerp(lerp(baseWood, chipColor, chip), baseWood * 0.63, grout);
                }
                else if (pattern == 5.0 || pattern == 6.0)
                {
                    wood = CeramicFloor(parcel + inParcel, footprint, paint.rgb, pattern);
                }
                else if (pattern == 7.0)
                {
                    float turnedGrain = dot(tex2Dgrad(_WoodTex, grainUV.yx, grainDX.yx, grainDY.yx).rgb,
                                            float3(0.25, 0.6, 0.15));
                    wood = BasketParquet(parcel + inParcel, footprint, paint.rgb,
                                         float2(textureTone, (turnedGrain - 0.42) * _GrainStrength));
                }
                float2 parcelLines = 1.0 - smoothstep(float2(0.011, 0.011),
                                                      float2(0.011, 0.011) + footprint, tileEdge);
                float wallShade = 1.0 - smoothstep(0.008, 0.09, min(input.localPosition.x, input.localPosition.y) + 0.5);
                float broadLight = smoothstep(-0.4, 0.4, input.localPosition.x + input.localPosition.y);
                wood = wood * (0.96 + broadLight * 0.10 - 0.28 * wallShade);

                float2 tileOffset = input.worldXY - _SelectedParcelRect.xy;
                float2 inTile = step(0.0, tileOffset) * (1.0 - step(1.0, tileOffset));
                float selected = _SelectedParcelRect.w * inTile.x * inTile.y;
                float border = max(parcelLines.x, parcelLines.y);
                wood = lerp(wood, float3(1.0, 0.84, 0.40), selected * (0.26 + 0.72 * border));
                float2 lamp = abs(input.localPosition.xy) - float2(.23, .04);
                lamp *= float2(3.2, 2.3);
                float lightPool = exp2(-2.8 * dot(lamp,lamp));
                wood *= lerp(1.0, float3(1.10,.92,.80), _MahalleLightCycle.x);
                wood *= lerp(1.0, float3(.62,.64,.72) + lightPool * float3(.75,.53,.27), _MahalleLightCycle.y);
                float2 area = input.worldXY - _StoveOverlay.xy;
                float2 span = float2(_StoveOverlay.z, 3 - _StoveOverlay.z);
                if (all(area >= 0) && all(area < span))
                {
                    float3 tint = _StoveOverlay.w > 0 ? float3(.4,.95,.62) : float3(1,.25,.16);
                    wood = lerp(wood,tint,.35 + .5 * border);
                }
                return fixed4(wood, 1);
            }
            ENDCG
        }
    }
}
