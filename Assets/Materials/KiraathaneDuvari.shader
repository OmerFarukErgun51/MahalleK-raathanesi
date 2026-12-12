Shader "Mahalle/Kiraathane Duvarı"
{
    Properties
    {
        _PlasterColor ("Sıva Rengi", Color) = (0.94, 0.87, 0.74, 1)
        _PanelColor ("Ahşap Panel Rengi", Color) = (0.46, 0.28, 0.16, 1)
        _TrimColor ("Süpürgelik ve Üst Çıta", Color) = (0.29, 0.16, 0.085, 1)
        [NoScaleOffset] _PlasterTex ("Sıva Dokusu", 2D) = "gray" {}
        [NoScaleOffset] _WoodTex ("Panel Ahşap Dokusu", 2D) = "gray" {}
        [HideInInspector] _SelectedWallSection ("Seçili Duvar Bölümü", Vector) = (0, 0, 0, 0)
        [HideInInspector] _WallPaint ("Bölüm Renkleri", 2D) = "white" {}
        [HideInInspector] _HasWallPaint ("Bölüm Rengi Var", Float) = 0
        [HideInInspector] _CornerJoin ("Köşe Birleşimi", Float) = 0
        [HideInInspector] _DoorSections ("Kapı Bölümleri", Float) = 0
        [HideInInspector] _WindowSections ("Pencere Bölümleri", Float) = 0
        _GlassColor ("Cam Rengi", Color) = (0.36, 0.52, 0.58, 1)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex Vert
            #pragma fragment Frag
            #include "UnityCG.cginc"

            fixed4 _PlasterColor;
            fixed4 _PanelColor;
            fixed4 _TrimColor;
            sampler2D _PlasterTex;
            sampler2D _WoodTex;
            float4 _SelectedWallSection;
            sampler2D _WallPaint;
            float _HasWallPaint;
            float _CornerJoin;
            float _DoorSections;
            float _WindowSections;
            fixed4 _GlassColor;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float3 face : TEXCOORD0;
                float height : TEXCOORD1;
                float along : TEXCOORD2;
                float wallCoord : TEXCOORD3;
                float sectionCount : TEXCOORD4;
                float across : TEXCOORD5;
                // x: duvarın dünya birimindeki yüksekliği, y: duvarın uzun yüzü mü (kapı/pencere yalnız orada)
                float2 opening : TEXCOORD6;
            };

            Varyings Vert(appdata_base vertex)
            {
                Varyings output;
                output.position = UnityObjectToClipPos(vertex.vertex);
                output.face = vertex.normal;
                output.height = vertex.vertex.z + 0.5;
                float2 worldXY = mul(unity_ObjectToWorld, vertex.vertex).xy;
                float2 footprint = abs(float2(unity_ObjectToWorld._m00, unity_ObjectToWorld._m11));
                bool alongX = footprint.x > footprint.y;
                output.along = alongX ? worldXY.x : worldXY.y;
                float wallLength = max(footprint.x, footprint.y);
                output.sectionCount = max(1.0, ceil(wallLength - 0.0001));
                float along = alongX ? vertex.vertex.x : vertex.vertex.y;
                output.wallCoord = output.sectionCount + (along - 0.5) * wallLength;
                output.across = (alongX ? vertex.vertex.y : vertex.vertex.x) + 0.5;
                output.opening = float2(abs(unity_ObjectToWorld._m22),
                                        alongX ? abs(vertex.normal.y) : abs(vertex.normal.x));
                return output;
            }

            // Bölüm numarası maskede işaretliyse 1, değilse 0 döner.
            float HasSection(float mask, float section)
            {
                if (section < 0.0)
                    return 0.0;
                return fmod(floor(mask / exp2(section) + 0.0001), 2.0);
            }

            float Hash(float2 cell)
            {
                return frac(sin(dot(cell, float2(54.47, 83.16))) * 43758.5453);
            }

            float JointMask(float coordinate, float aa, float width)
            {
                float edge = abs(frac(coordinate + 0.5) - 0.5);
                return (1.0 - smoothstep(width, width + aa, edge)) * saturate(2.0 * width / aa);
            }

            fixed4 Frag(Varyings input) : SV_Target
            {
                float coord = clamp(input.wallCoord, 0.0, input.sectionCount - 0.0001);
                float section = floor(coord);
                float relative = frac(coord);
                float widthAA = max(fwidth(input.wallCoord), 0.001);
                float heightAA = max(fwidth(input.height), 0.001);
                float sideEdge = 1.0 - smoothstep(0.012, 0.012 + widthAA,
                                                 min(relative, 1.0 - relative));
                float verticalEdge = 1.0 - smoothstep(0.009, 0.009 + heightAA,
                                                      min(input.height, 1.0 - input.height));
                float selected = _SelectedWallSection.w * (section == _SelectedWallSection.x ? 1.0 : 0.0);
                float4 paint = tex2Dlod(_WallPaint, float4((section + 0.5) / input.sectionCount, 0.5, 0, 0));
                paint.a *= _HasWallPaint;
                float pattern = floor(paint.a * 8.0 + 0.5);
                float tinted = step(7.5, pattern);
                float3 trim = lerp(_TrimColor.rgb, paint.rgb * float3(0.50, 0.44, 0.38), tinted);
                float3 crown = trim * 1.24;
                float3 plinth = trim;
                float3 railColor = trim;
                float2 edgeGrainUV = float2(input.along * 0.81, input.across * 0.46);
                float2 edgeGrainDX = ddx(edgeGrainUV);
                float2 edgeGrainDY = ddy(edgeGrainUV);

                if (pattern == 2.0 || pattern == 5.0)
                {
                    bool brick = pattern == 5.0;
                    float rate = brick ? 5.0 : 2.0;
                    float course = input.wallCoord * rate;
                    float seam = JointMask(course, widthAA * rate, brick ? 0.043 : 0.052);
                    float unitTone = Hash(float2(floor(course), 9.0));
                    float3 mortar = brick ? float3(0.71, 0.64, 0.54) : float3(0.37, 0.34, 0.28);
                    float3 blockColor = paint.rgb * (0.88 + unitTone * 0.18);
                    crown = lerp(blockColor * 1.12, mortar, seam);
                    plinth = lerp(blockColor * 0.79, mortar * 0.81, seam);
                }
                else if (pattern == 3.0)
                {
                    float seam = JointMask(input.wallCoord, widthAA, 0.021);
                    crown = lerp(paint.rgb * 0.94, paint.rgb * 0.68, seam);
                    plinth = lerp(paint.rgb * 0.68, paint.rgb * 0.52, seam);
                }
                else if (pattern == 4.0)
                {
                    float seam = JointMask(input.wallCoord * 3.0, widthAA * 3.0, 0.035);
                    float3 grout = float3(0.82, 0.81, 0.73);
                    crown = lerp(paint.rgb * 1.17, grout, seam);
                    plinth = lerp(paint.rgb * 0.77, grout * 0.84, seam);
                    railColor = lerp(paint.rgb * 0.83, grout, seam);
                }
                else if (pattern == 6.0)
                {
                    float grain = dot(tex2Dgrad(_WoodTex, edgeGrainUV, edgeGrainDX, edgeGrainDY).rgb,
                                      float3(0.25, 0.6, 0.15));
                    crown = paint.rgb * (0.93 + grain * 0.24);
                    plinth = crown * 0.70;
                    railColor = crown * 0.78;
                }
                else if (pattern == 7.0)
                {
                    crown = lerp(float3(0.90, 0.86, 0.74), paint.rgb, 0.56);
                    plinth = paint.rgb * 0.66;
                    railColor = paint.rgb * 0.72;
                }

                if (input.face.z > 0.5)
                {
                    float bevel = smoothstep(0.0, 0.14, min(input.across, 1.0 - input.across));
                    float3 cap = crown * lerp(0.91, 1.04, bevel);
                    return fixed4(lerp(cap, float3(1.0, 0.84, 0.40), selected * 0.74), 1);
                }

                float lime = dot(tex2D(_PlasterTex, float2(input.along * 0.43, input.height * 0.85)).rgb,
                                  float3(0.25, 0.6, 0.15));
                float trimShadow = 1.0 - smoothstep(0.0, 0.052,
                    min(abs(input.height - 0.418), abs(0.944 - input.height)));
                float3 plaster = lerp(_PlasterColor.rgb, paint.rgb, tinted) *
                                 (0.98 + (lime - 0.83) * 0.82 - trimShadow * 0.12);

                float2 panelUV = float2(relative, (input.height - 0.08) / 0.29);
                float2 clearance = min(panelUV, 1.0 - panelUV);
                float frameDistance = min(clearance.x, clearance.y);
                float panelAA = max(widthAA, heightAA / 0.29);
                float inset = smoothstep(0.14 - panelAA, 0.14 + panelAA, frameDistance);
                float carved = smoothstep(0.082 - panelAA, 0.082 + panelAA, frameDistance) - inset;
                float rimLight = step(panelUV.x + panelUV.y, 1.0);
                float panelTone = Hash(float2(section, 91.0));
                float panelGrain = dot(tex2D(_WoodTex, float2(input.height * 2.1, input.along * 0.82)).rgb,
                                         float3(0.25, 0.6, 0.15));
                float3 panel = lerp(_PanelColor.rgb, paint.rgb * float3(0.72, 0.63, 0.56), tinted) *
                               (0.92 + panelTone * 0.11 + (panelGrain - 0.42) * 0.48 - trimShadow * 0.11);
                panel = lerp(panel * 0.88, panel * 1.05, inset);
                panel += carved * lerp(-0.085, 0.13, rimLight) * float3(1.0, 0.68, 0.39);
                if (pattern == 2.0)
                {
                    float2 stone = float2(input.wallCoord * 2.0, input.height * 6.5);
                    float row = floor(stone.y);
                    stone.x += fmod(row, 2.0) * 0.5 + sin(row * 5.3) * 0.15;
                    float2 uv = frac(stone);
                    float2 edge = min(uv, 1.0 - uv);
                    float grit = (lime - 0.83) * 0.23;
                    float joint = min(edge.x * 1.2, edge.y) - grit;
                    float aa = max(widthAA * 2.0, heightAA * 6.5);
                    float mortar = 1.0 - smoothstep(0.055 - aa, 0.055 + aa, joint);
                    float lip = smoothstep(0.035, 0.11, uv.y) * (1.0 - smoothstep(0.11, 0.25, uv.y));
                    float tone = Hash(floor(stone));
                    plaster = lerp(paint.rgb * (0.72 + tone * 0.33 + grit + lip * 0.32),
                                   float3(0.37, 0.34, 0.28), mortar);
                    panel = plaster;
                }
                else if (pattern == 3.0)
                {
                    float atCorner = _CornerJoin * (1.0 - step(0.5, section));
                    float archX = (relative - lerp(0.50, 0.55, atCorner)) * lerp(0.74, 0.88, atCorner);
                    float2 archUV = float2(archX, input.height);
                    float archDistance = length(float2(archUV.x, max(archUV.y - 0.58, 0)));
                    float aa = max(widthAA * lerp(0.74, 0.88, atCorner), heightAA);
                    float insideArch = (1.0 - smoothstep(0.30 - aa, 0.30 + aa, archDistance)) *
                                       smoothstep(0.16 - aa, 0.16 + aa, archUV.y);
                    float rim = insideArch * smoothstep(0.243 - aa, 0.243 + aa, archDistance);
                    float rimStroke = 1.0 - smoothstep(0.009, 0.009 + aa, abs(archDistance - 0.268));
                    float3 insetColor = paint.rgb * (1.08 + (lime - 0.83) * 0.48);
                    plaster = lerp(plaster, insetColor, insideArch);
                    plaster = lerp(plaster, paint.rgb * (0.72 + rimStroke * 0.46), rim);
                    panel = plaster;
                }
                else if (pattern == 4.0)
                {
                    float2 tile = float2(relative * 3.0, input.height * 10.0);
                    float2 tileUV = frac(tile);
                    float2 tileEdge = min(tileUV, 1.0 - tileUV);
                    float tileAA = max(widthAA * 3.0, heightAA * 10.0);
                    float grout = (1.0 - smoothstep(0.035, 0.035 + tileAA, min(tileEdge.x, tileEdge.y))) *
                                  saturate(0.07 / tileAA);
                    float glaze = (1.0 - tileUV.y) * 0.16 + Hash(floor(tile) + section * 3.0) * 0.12;
                    panel = lerp(paint.rgb * (0.84 + glaze), float3(0.82, 0.81, 0.73), grout);
                }
                else if (pattern == 5.0)
                {
                    float2 brick = float2(input.wallCoord * 2.5, input.height * 10.0);
                    brick.x += fmod(floor(brick.y), 2.0) * 0.5;
                    float2 uv = frac(brick);
                    float2 edge = min(uv, 1.0 - uv);
                    float aa = max(widthAA * 2.5, heightAA * 10.0);
                    float mortar = (1.0 - smoothstep(0.038, 0.038 + aa, min(edge.x, edge.y))) *
                                   saturate(0.076 / aa);
                    float tint = Hash(floor(brick));
                    float relief = 0.92 + tint * 0.17 + (lime - 0.83) * 0.48 + (0.5 - uv.y) * 0.08;
                    plaster = lerp(paint.rgb * relief, float3(0.71, 0.64, 0.54), mortar);
                    panel = plaster;
                }
                else if (pattern == 6.0)
                {
                    float slat = frac(relative * 7.0);
                    float aa = widthAA * 7.0;
                    float groove = (1.0 - smoothstep(0.043, 0.043 + aa, min(slat, 1.0 - slat))) *
                                   saturate(0.086 / aa);
                    float litEdge = smoothstep(0.63, 0.92, slat) * (1.0 - groove);
                    float tone = Hash(float2(floor(input.wallCoord * 7.0), 2.0));
                    panel = paint.rgb * (0.80 + tone * 0.16 + panelGrain * 0.20 - groove * 0.42 + litEdge * 0.16);
                }
                else if (pattern == 7.0)
                {
                    float band = abs(frac(input.wallCoord * 6.0 + 0.5) - 0.5);
                    float aa = widthAA * 6.0;
                    float stripe = 1.0 - smoothstep(0.17 - aa, 0.17 + aa, band);
                    float pinstripe = (1.0 - smoothstep(0.018, 0.018 + aa, abs(band - 0.32))) *
                                      saturate(0.036 / aa);
                    plaster = lerp(float3(0.90, 0.86, 0.74), paint.rgb, saturate(stripe * 0.74 + pinstripe * 0.46)) *
                              (0.98 + (lime - 0.83) * 0.34 - trimShadow * 0.12);
                }
                float wainscot = 1.0 - smoothstep(0.39 - heightAA, 0.39 + heightAA, input.height);
                float3 color = lerp(plaster, panel, wainscot);

                float baseboard = 1.0 - smoothstep(0.08 - heightAA, 0.08 + heightAA, input.height);
                float rail = smoothstep(0.36 - heightAA, 0.36 + heightAA, input.height) *
                             (1.0 - smoothstep(0.426 - heightAA, 0.426 + heightAA, input.height)) *
                             (pattern == 2.0 || pattern == 3.0 || pattern == 5.0 ? 0.0 : 1.0);
                float topTrim = smoothstep(0.944 - heightAA, 0.944 + heightAA, input.height);
                float railGlint = smoothstep(0.39 - heightAA, 0.40 + heightAA, input.height);
                float baseLight = lerp(0.73, 1.03, smoothstep(0.0, 0.055, input.height));
                color = lerp(color, plinth * baseLight, baseboard);
                color = lerp(color, railColor * (1.0 + railGlint * 0.45), rail);
                color = lerp(color, crown * 0.91, topTrim);

                // ---- Kapı ve pencereler (ShopWallOpenings scripti ayarlar) ----
                float wallHeight = input.opening.x;
                float y = input.height * wallHeight; // Tabandan yükseklik, dünya biriminde.
                float openingAA = max(widthAA, heightAA * wallHeight);
                float onLongFace = step(0.5, input.opening.y);
                float3 frameWood = trim * 1.35;

                if (onLongFace * HasSection(_DoorSections, section) > 0.5)
                {
                    // Yan yana kapı bölümleri birleşip tek geniş kapı olur.
                    float left = HasSection(_DoorSections, section - 1.0) > 0.5 ? -1.0 : 0.12;
                    float right = HasSection(_DoorSections, section + 1.0) > 0.5 ? 2.0 : 0.88;
                    const float doorTop = 1.55;
                    const float frameWidth = 0.075;

                    // Kapı boşluğu: pikseli çizme, arkadaki kaldırım görünsün.
                    if (relative > left && relative < right && y < doorTop)
                        discard;

                    // Boşluğun çevresinde ahşap kasa.
                    float outside = max(max(left - relative, relative - right), y - doorTop);
                    float doorFrame = 1.0 - smoothstep(frameWidth - openingAA, frameWidth + openingAA, outside);
                    float bevel = lerp(1.18, 0.78, saturate(outside / frameWidth));
                    color = lerp(color, frameWood * bevel, doorFrame);
                }
                else if (onLongFace * HasSection(_WindowSections, section) > 0.5)
                {
                    bool joinLeft = HasSection(_WindowSections, section - 1.0) > 0.5;
                    bool joinRight = HasSection(_WindowSections, section + 1.0) > 0.5;
                    float left = joinLeft ? -1.0 : 0.16;
                    float right = joinRight ? 2.0 : 0.84;
                    const float sillTop = 1.0;
                    const float windowTop = 1.74;
                    const float frameWidth = 0.05;

                    float outside = max(max(left - relative, relative - right),
                                        max(sillTop - y, y - windowTop));
                    float inWindow = 1.0 - smoothstep(-openingAA, openingAA, outside);

                    // Kasa: dış kenar, birleşen bölümler arasındaki dikme ve ortadaki yatay kayıt.
                    float edge = smoothstep(-frameWidth - openingAA, -frameWidth + openingAA, outside);
                    float halfBar = frameWidth * 0.5;
                    float mullion = max(joinLeft ? 1.0 - smoothstep(halfBar - openingAA, halfBar + openingAA, relative) : 0.0,
                                        joinRight ? 1.0 - smoothstep(halfBar - openingAA, halfBar + openingAA, 1.0 - relative) : 0.0);
                    float transom = 1.0 - smoothstep(0.022 - openingAA, 0.022 + openingAA, abs(y - 1.50));
                    float windowFrame = saturate(max(max(edge, mullion), transom));

                    // Cam: yukarı doğru açılan renk, çapraz parlama ve üst kasanın gölgesi.
                    float glassHeight = saturate((y - sillTop) / (windowTop - sillTop));
                    float3 glass = _GlassColor.rgb * lerp(0.78, 1.32, glassHeight);
                    float shineCoord = frac((input.wallCoord + y * 0.55) * 0.9);
                    float shine = (1.0 - smoothstep(0.04 - openingAA, 0.04 + openingAA, abs(shineCoord - 0.42))) +
                                  0.5 * (1.0 - smoothstep(0.012 - openingAA, 0.012 + openingAA, abs(shineCoord - 0.52)));
                    glass += shine * 0.16;
                    glass *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.12, windowTop - frameWidth - y));
                    color = lerp(color, lerp(glass, frameWood * 1.1, windowFrame), inWindow);

                    // Denizlik (pervaz) ve altındaki gölge.
                    float sillLeft = left - 0.05;
                    float sillRight = right + 0.05;
                    float sillBottom = sillTop - 0.065;
                    float sillOutside = max(max(sillLeft - relative, relative - sillRight),
                                            max(sillBottom - y, y - sillTop));
                    float sill = 1.0 - smoothstep(-openingAA, openingAA, sillOutside);
                    float underSill = step(sillLeft, relative) * step(relative, sillRight) * step(y, sillBottom) *
                                      (1.0 - smoothstep(0.0, 0.07, sillBottom - y));
                    color *= 1.0 - 0.22 * underSill;
                    color = lerp(color, float3(0.86, 0.83, 0.76) * lerp(0.82, 1.0, saturate((y - sillBottom) / 0.065)), sill);
                }

                float faceLight = 0.87 + abs(input.face.y) * 0.13;
                color *= faceLight;
                color = lerp(color, float3(1.0, 0.84, 0.40), selected * (0.18 + max(sideEdge, verticalEdge) * 0.75));
                return fixed4(color, 1);
            }
            ENDCG
        }
    }
}
