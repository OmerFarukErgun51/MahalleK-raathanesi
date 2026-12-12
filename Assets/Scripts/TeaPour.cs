using UnityEngine;

namespace Mahalle
{
    // Recipes, flow and tolerance bands match web/oyun/js/cay.js and salon.js.
    internal sealed class TeaPour
    {
        internal const float FillLine = .86f;
        internal static readonly string[] Names = { "Açık", "Tavşan kanı", "Demli" };
        private static readonly float[] Ratios = { .22f, .35f, .5f };
        internal readonly int Recipe;
        internal float Target => Ratios[Recipe];
        internal float Total => dem + water;
        internal float Ratio => Total > 0 ? dem / Total : 0;
        internal float Pose { get; private set; }
        internal float TeaFlow { get; private set; }
        internal float WaterFlow { get; private set; }
        internal bool Scored { get; private set; }
        internal bool Spilled => Total > 1;
        internal int Stars { get; private set; }
        private float dem;
        private float water;
        private float spillTime;

        internal TeaPour(int recipe) => Recipe = recipe;

        internal void Advance(float dt, bool pourTea, bool pourWater)
        {
            if (Scored || Spilled)
            {
                Pose = Mathf.MoveTowards(Pose, 0, 4 * dt);
                TeaFlow = WaterFlow = 0;
                if (!Scored && (spillTime += dt) >= .8f)
                    Score();
                return;
            }
            Pose = Mathf.MoveTowards(Pose, pourTea ? 1 : 0, 4.5f * dt);
            TeaFlow = Mathf.MoveTowards(TeaFlow, pourTea && Pose > .97f ? 1 : 0, 8 * dt);
            WaterFlow = Mathf.MoveTowards(WaterFlow, pourWater ? 1 : 0, 10 * dt);
            dem += TeaFlow * .20f * dt;
            water += WaterFlow * .30f * dt;
        }

        internal void Score()
        {
            if (Total <= .05f || Scored) return;
            Scored = true;
            float ratioError = Mathf.Abs(Ratio - Target);
            float levelError = Mathf.Abs(Total - FillLine);
            Stars = Spilled || Total < .5f ? 0 :
                ratioError <= .04f && levelError <= .05f ? 3 :
                ratioError <= .08f && levelError <= .10f ? 2 : 1;
        }

        internal string Feedback => Spilled ? "Bardak taştı" :
            Total < .5f ? "Bardak yarıdan az dolu" :
            Mathf.Abs(Ratio - Target) > .04f ? (Ratio > Target ? "Biraz koyu oldu" : "Biraz açık oldu") :
            Mathf.Abs(Total - FillLine) > .05f ? (Total > FillLine ? "Fazla dolu" : "Biraz eksik") :
            "Tam kıvamında!";

        internal static Color Tone(float ratio)
        {
            var stops = Palette;
            for (int i = 1; i < stops.Length; i++)
            {
                if (ratio <= stops[i].at)
                    return Color.Lerp(stops[i-1].color, stops[i].color, Mathf.InverseLerp(stops[i-1].at, stops[i].at, ratio));
            }
            return stops[stops.Length - 1].color;
        }

        private static readonly (float at, Color32 color)[] Palette =
        {
            (0, new Color32(241,230,200,255)), (.08f, new Color32(232,176,96,255)),
            (.2f, new Color32(210,122,44,255)), (.35f, new Color32(168,50,15,255)),
            (.5f, new Color32(110,28,8,255)), (.7f, new Color32(74,18,6,255)), (1, new Color32(51,10,3,255))
        };
    }
}
