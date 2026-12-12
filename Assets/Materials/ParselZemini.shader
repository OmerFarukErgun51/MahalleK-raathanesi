Shader "Mahalle/Parsel Zemini"
{
    Properties
    {
        _GroundColor ("Çim Rengi", Color) = (0.40, 0.57, 0.30, 1)
        _RoadColor ("Asfalt Rengi", Color) = (0.30, 0.29, 0.28, 1)
        _PavingColor ("Kaldırım Rengi", Color) = (0.78, 0.74, 0.67, 1)
        _GridColor ("Parsel Çizgisi Rengi", Color) = (0.23, 0.34, 0.17, 1)
        _GridWidth ("Parsel Çizgisi Genişliği", Range(0, 0.1)) = 0
        _ParcelOrigin ("Izgara Başlangıcı (XY)", Vector) = (-48, -38, 0, 0)
        _RoadCentersX ("Dikey Yol Merkezleri", Vector) = (14, 26, 70, 82)
        _RoadCentersY ("Yatay Yol Merkezleri", Vector) = (12, 21, 53, 64)
        _OuterRoadCenters ("Çevre Yolları (X, X, Y, Y)", Vector) = (2, 94, 2, 74)
        _RoadHalfWidth ("Yol Yarı Genişliği", Float) = 2
        _SidewalkWidth ("Kaldırım Genişliği", Float) = 1.35
        [HideInInspector] _HoverCell ("Üzerindeki Parsel", Vector) = (0, 0, 0, 0)
        [HideInInspector] _SelectedCell ("Seçili Parsel", Vector) = (0, 0, 0, 0)
        [HideInInspector] _ShopFloorRect ("Dükkân Zemini Sınırları", Vector) = (0, 0, 0, 0)
    }

    SubShader
    {
        Tags { "Queue" = "Background" "RenderType" = "Opaque" }
        Cull Off
        ZWrite Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            fixed4 _GroundColor;
            fixed4 _RoadColor;
            fixed4 _PavingColor;
            fixed4 _GridColor;
            float _GridWidth;
            float4 _ParcelOrigin;
            float4 _RoadCentersX;
            float4 _RoadCentersY;
            float4 _OuterRoadCenters;
            float _RoadHalfWidth;
            float _SidewalkWidth;
            float4 _HoverCell;
            float4 _SelectedCell;
            float4 _ShopFloorRect;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 worldXY : TEXCOORD0;
            };

            Varyings vert(float4 position : POSITION)
            {
                Varyings output;
                output.position = UnityObjectToClipPos(position);
                output.worldXY = mul(unity_ObjectToWorld, position).xy;
                return output;
            }

            float Hash(float2 cell)
            {
                return frac(sin(dot(cell, float2(127.1, 311.7))) * 43758.5453);
            }

            float DistanceToRoad(float coordinate, float4 centers, float2 outerCenters)
            {
                float4 distances = abs(coordinate - centers);
                float2 outerDistances = abs(coordinate - outerCenters);
                return min(min(outerDistances.x, outerDistances.y),
                           min(min(distances.x, distances.y), min(distances.z, distances.w)));
            }

            float ValueNoise(float2 position)
            {
                float2 cell = floor(position);
                float2 blend = smoothstep(float2(0, 0), float2(1, 1), frac(position));
                float rowA = lerp(Hash(cell), Hash(cell + float2(1, 0)), blend.x);
                float rowB = lerp(Hash(cell + float2(0, 1)), Hash(cell + float2(1, 1)), blend.x);
                return lerp(rowA, rowB, blend.y);
            }

            float3 Grass(float2 parcel, float2 pixel, float distanceFromPaving, float detail)
            {
                float area = ValueNoise(pixel / 96.0);
                float patch = ValueNoise(pixel / 24.0 + 14.0);
                float grain = Hash(pixel);
                float3 color = _GroundColor.rgb + (area - 0.5) * float3(0.15, 0.11, 0.045);
                color += (patch - 0.5) * float3(0.054, 0.045, 0.025) + (grain - 0.5) * 0.025 * detail;
                float edgeNoise = (patch - 0.5) * 0.14;
                color -= (1.0 - smoothstep(0.0, 0.25, distanceFromPaving + edgeNoise)) * float3(0.045, 0.048, 0.022);

                // Arsa sınırı yumuşak bir renk değişimiyle okunur.
                float plotInset = ceil(_RoadHalfWidth + _SidewalkWidth);
                float2 plotMin = float2(_RoadCentersX.y, _RoadCentersY.y) + plotInset;
                float2 plotMax = float2(_RoadCentersX.z, _RoadCentersY.z) - plotInset;
                float2 plotDistance = min(parcel - plotMin, plotMax - parcel);
                float plot = smoothstep(-0.3, 0.25, min(plotDistance.x, plotDistance.y) + (grain - 0.5) * 0.2 * detail);
                color = lerp(color, color * float3(1.11, 1.01, 1.09), plot);

                float2 tuftCell = floor(pixel / 8.0);
                float2 tuftPixel = fmod(pixel, 8.0) - floor(float2(Hash(tuftCell + 17.0), Hash(tuftCell + 41.0)) * 4.0);
                float tuft = step(0.74 + area * 0.10, Hash(tuftCell + 31.0)) * detail;
                float blade = 1.0 - step(0.5, abs(tuftPixel.x - 1) + max(abs(tuftPixel.y - 2) - 1, 0));
                float leaf = 1.0 - step(0.5, abs(tuftPixel.x - 2) + abs(tuftPixel.y - 1));
                color -= tuft * blade * float3(0.055, 0.060, 0.028);
                color += tuft * leaf * float3(0.090, 0.083, 0.040);

                float blossom = step(0.988, Hash(tuftCell + 93.0));
                float petals = 1.0 - step(1.5, abs(tuftPixel.x - 2) + abs(tuftPixel.y - 3));
                float heart = 1.0 - step(0.5, abs(tuftPixel.x - 2) + abs(tuftPixel.y - 3));
                color = lerp(color, lerp(float3(0.78, 0.75, 0.57), float3(0.88, 0.72, 0.39), heart),
                             blossom * petals * detail * (1.0 - plot * 0.65));
                return color;
            }

            float3 Asphalt(float2 parcel, float2 pixel, float2 roadDistance, float2 aa, float detail)
            {
                float grain = (Hash(pixel + 13.0) - 0.5) * detail;
                float edge = min(roadDistance.x, roadDistance.y);
                float3 color = _RoadColor.rgb + grain * 0.032;
                color -= 0.045 * smoothstep(_RoadHalfWidth - 0.12, _RoadHalfWidth, edge);
                color += (ValueNoise(pixel / 23.0 + 41.0) - 0.5) * 0.027;

                float2 dash = 1.0 - smoothstep(0.175 - aa * 0.5, 0.175 + aa * 0.5, abs(frac(parcel * 0.5) - 0.375));
                float2 centerLine = (1.0 - smoothstep(0.043 - aa, 0.043 + aa, roadDistance)) *
                                    min(1.0, 0.043 / aa);
                float lanePaint = max(centerLine.x * dash.y * step(_RoadHalfWidth + 0.35, roadDistance.y),
                                      centerLine.y * dash.x * step(_RoadHalfWidth + 0.35, roadDistance.x));
                float crossingX = parcel.x - (_RoadCentersX.z - 7.0);
                float crossing = smoothstep(-aa.x, aa.x, crossingX) *
                                 (1.0 - smoothstep(2.35 - aa.x, 2.35 + aa.x, crossingX));
                crossing *= 1.0 - smoothstep(_RoadHalfWidth - 0.22 - aa.y, _RoadHalfWidth - 0.22 + aa.y,
                                             abs(parcel.y - _RoadCentersY.z));
                float phase = abs(frac(crossingX * 3.0 + 0.215) - 0.5);
                float stripe = 1.0 - smoothstep(0.285 - aa.x * 3.0, 0.285 + aa.x * 3.0, phase);
                float paint = max(lanePaint * (1.0 - crossing), crossing * stripe);
                return lerp(color, float3(0.91, 0.88, 0.78) + grain * 0.036, paint);
            }

            float3 Paving(float2 parcel, float2 pixel, float roadDistance, float2 aa, float detail)
            {
                float2 brick = parcel * float2(2.0, 3.0);
                brick.x += fmod(floor(brick.y), 2.0) * 0.5;
                float2 joint = frac(brick);
                float2 brickAA = aa * float2(2.0, 3.0);
                float2 mortarMask = (1.0 - smoothstep(0.038 - brickAA, 0.038 + brickAA, min(joint, 1.0 - joint))) *
                                    min(1.0, 0.038 / brickAA);
                float mortar = max(mortarMask.x, mortarMask.y);
                float3 color = _PavingColor.rgb + (Hash(floor(brick)) - 0.5) * 0.085;
                color += (Hash(pixel) - 0.5) * 0.018 * detail - mortar * 0.065;

                float2 bevelMask = smoothstep(0.855 - brickAA, 0.855 + brickAA, joint);
                float bevel = max(bevelMask.x, bevelMask.y) * (1.0 - mortar);
                color += bevel * 0.022;
                float edgeAA = max(aa.x, aa.y);
                float curb = 1.0 - smoothstep(_RoadHalfWidth + 0.14 - edgeAA, _RoadHalfWidth + 0.14 + edgeAA, roadDistance);
                float curbShade = smoothstep(_RoadHalfWidth + 0.04 - edgeAA, _RoadHalfWidth + 0.04 + edgeAA, roadDistance) * 0.14;
                float3 curbColor = _PavingColor.rgb - 0.07 + curbShade;
                return lerp(color, curbColor, curb);
            }

            float4 _MahalleLightCycle;
            fixed4 frag(Varyings input) : SV_Target
            {
                float2 inShop = step(_ShopFloorRect.xy, input.worldXY) *
                                (1.0 - step(_ShopFloorRect.zw, input.worldXY));
                clip(0.5 - inShop.x * inShop.y);

                float2 parcel = input.worldXY - _ParcelOrigin.xy;
                float2 pixel = floor(parcel * 24.0);
                float2 roadDistance = float2(DistanceToRoad(parcel.x, _RoadCentersX, _OuterRoadCenters.xy),
                                             DistanceToRoad(parcel.y, _RoadCentersY, _OuterRoadCenters.zw));
                float edge = min(roadDistance.x, roadDistance.y);
                float grassEdge = _RoadHalfWidth + _SidewalkWidth;
                float2 plotRoadMin = float2(_RoadCentersX.y, _RoadCentersY.y);
                float2 plotRoadMax = float2(_RoadCentersX.z, _RoadCentersY.z);
                if (all(parcel >= plotRoadMin) && all(parcel < plotRoadMax))
                    grassEdge = ceil(grassEdge);

                float2 distanceToEdge = abs(frac(parcel + 0.5) - 0.5);
                float2 pixelSize = max(fwidth(parcel), 0.0001);
                float detail = 1.0 - smoothstep(0.65, 1.75, max(pixelSize.x, pixelSize.y) * 24.0);
                float2 aa = pixelSize * 0.5;
                float edgeAA = roadDistance.x < roadDistance.y ? aa.x : aa.y;
                float3 color;
                if (edge < _RoadHalfWidth + edgeAA)
                {
                    color = Asphalt(parcel, pixel, roadDistance, aa, detail);
                    if (edge > _RoadHalfWidth - edgeAA)
                        color = lerp(color, Paving(parcel, pixel, edge, aa, detail),
                                     smoothstep(_RoadHalfWidth - edgeAA, _RoadHalfWidth + edgeAA, edge));
                }
                else if (edge < grassEdge + edgeAA)
                {
                    color = Paving(parcel, pixel, edge, aa, detail);
                    if (edge > grassEdge - edgeAA)
                        color = lerp(color, Grass(parcel, pixel, edge - grassEdge, detail),
                                     smoothstep(grassEdge - edgeAA, grassEdge + edgeAA, edge));
                }
                else
                    color = Grass(parcel, pixel, edge - grassEdge, detail);

                float2 lines = 1.0 - smoothstep(float2(0.0, 0.0), pixelSize, distanceToEdge - _GridWidth * 0.5);
                float grid = step(0.0001, _GridWidth) * max(lines.x, lines.y);
                color = lerp(color, _GridColor.rgb, grid);

                if (edge >= grassEdge)
                {
                    float2 cell = floor(parcel);
                    float hovering = _HoverCell.w * (all(cell == _HoverCell.xy) ? 1.0 : 0.0);
                    float selected = _SelectedCell.w * (all(cell == _SelectedCell.xy) ? 1.0 : 0.0);
                    float borderDistance = min(distanceToEdge.x, distanceToEdge.y);
                    float border = 1.0 - smoothstep(0.022, 0.022 + max(pixelSize.x, pixelSize.y), borderDistance);
                    color = lerp(color, float3(0.88, 0.96, 0.71), hovering * (0.12 + 0.42 * border));
                    color = lerp(color, float3(1.0, 0.84, 0.40), selected * (0.25 + 0.72 * border));
                }

                color *= lerp(1.0, float3(1.08, .79, .61), _MahalleLightCycle.x);
                color *= lerp(1.0, float3(.33, .43, .68), _MahalleLightCycle.y);
                return fixed4(color, 1.0);
            }
            ENDCG
        }
    }
}
