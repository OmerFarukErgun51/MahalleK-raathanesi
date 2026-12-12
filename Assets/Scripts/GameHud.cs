using System.Globalization;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Mahalle
{
    /// <summary>
    /// Ekran arayüzü: sol üstte gün sayısı ve para, sağ üstte dijital oyun saati.
    /// Oyun saati açılış saatinde başlar; kapanış saatine gelince gün biter ve yeni gün başlar.
    /// </summary>
    public sealed class GameHud : MonoBehaviour
    {
        [Tooltip("Oyuncunun başlangıç parası (TL).")]
        [SerializeField, Min(0)] private int startingMoney = 1000;

        [Tooltip("Günün başladığı saat.")]
        [SerializeField, Range(0, 23)] private int openingHour = 8;

        [Tooltip("Günün bittiği saat. 24 = gece yarısı.")]
        [SerializeField, Range(1, 24)] private int closingHour = 24;

        [Tooltip("Gerçek zamanda bir saniyede geçen oyun dakikası. 2 = bir gün (08:00-24:00) 8 dakika sürer.")]
        [SerializeField, Min(0.1f)] private float gameMinutesPerSecond = 2f;

        // Kaplama Dükkânı paneliyle aynı renkler.
        private static readonly Color Ink = new Color(0.14f, 0.12f, 0.10f);
        private static readonly Color Cream = new Color(0.97f, 0.91f, 0.81f);
        private static readonly Color Gold = new Color(0.90f, 0.70f, 0.39f);
        private static readonly Color Card = new Color(0.24f, 0.20f, 0.16f);
        private static readonly Color Shadow = new Color(0f, 0f, 0f, 0.3f);

        private const float Margin = 16f;
        private const float PanelHeight = 46f;
        private const float Padding = 16f;

        private GUIStyle textStyle;
        private GUIStyle clockStyle;

        public int Day { get; private set; } = 1;
        public int Money { get; private set; }
        /// <summary>Gece yarısından bu yana geçen oyun dakikası.</summary>
        public float MinuteOfDay { get; private set; }

        // Sahneye elle eklemeye gerek yok: Kaplama Dükkânı olan sahne açılınca arayüz kendini ekler.
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Install()
        {
            SceneManager.sceneLoaded -= OnSceneLoaded;
            SceneManager.sceneLoaded += OnSceneLoaded;
        }

        private static void OnSceneLoaded(Scene scene, LoadSceneMode mode)
        {
            if (FindAnyObjectByType<MapSurfaceSelection>() == null || FindAnyObjectByType<GameHud>() != null)
                return;
            new GameObject("Oyun Arayüzü").AddComponent<GameHud>();
        }

        private void Awake()
        {
            Money = startingMoney;
            MinuteOfDay = openingHour * 60f;
        }

        private void Update()
        {
            MinuteOfDay += Time.deltaTime * gameMinutesPerSecond;
            int closing = Mathf.Max(closingHour, openingHour + 1);
            if (MinuteOfDay >= closing * 60f)
            {
                Day++;
                MinuteOfDay = openingHour * 60f;
            }
        }

        private void OnGUI()
        {
            textStyle ??= MakeLabel(20);
            clockStyle ??= MakeLabel(26);

            // Kaplama Dükkânı ile aynı ölçek: her ekran boyunda aynı oranda görünür.
            float scale = Mathf.Min(Mathf.Max(0.75f, Screen.height / 900f), Screen.width / 590f);
            Rect safe = Screen.safeArea; // Telefon çentiği ve köşe yuvarlaklıklarından kaç.
            float left = safe.xMin / scale + Margin;
            float right = safe.xMax / scale - Margin;
            float top = (Screen.height - safe.yMax) / scale + Margin;

            Matrix4x4 previous = GUI.matrix;
            GUIUtility.ScaleAroundPivot(Vector2.one * scale, Vector2.zero);
            DrawDayAndMoney(left, top);
            DrawClock(right, top);
            GUI.matrix = previous;
        }

        private void DrawDayAndMoney(float x, float y)
        {
            string day = "Gün: " + Day;
            string money = FormatMoney(Money);
            float dayWidth = textStyle.CalcSize(new GUIContent(day)).x;
            float moneyWidth = textStyle.CalcSize(new GUIContent(money)).x;
            const float divider = 26f;

            Rect panel = new Rect(x, y, Padding + dayWidth + divider + moneyWidth + Padding, PanelHeight);
            DrawPanel(panel);
            DrawLabel(new Rect(panel.x + Padding, panel.y, dayWidth, PanelHeight), day, textStyle, Cream);
            Fill(new Rect(panel.x + Padding + dayWidth + divider * 0.5f - 1f, panel.y + 11f, 2f, PanelHeight - 22f), Card);
            DrawLabel(new Rect(panel.x + Padding + dayWidth + divider, panel.y, moneyWidth, PanelHeight),
                      money, textStyle, Gold);
        }

        private void DrawClock(float rightEdge, float y)
        {
            int minutes = Mathf.FloorToInt(MinuteOfDay);
            string hours = (minutes / 60 % 24).ToString("00");
            string mins = (minutes % 60).ToString("00");
            float digitWidth = clockStyle.CalcSize(new GUIContent("00")).x;
            float colonWidth = clockStyle.CalcSize(new GUIContent(":")).x + 4f;

            float width = Padding + digitWidth + colonWidth + digitWidth + Padding;
            Rect panel = new Rect(rightEdge - width, y, width, PanelHeight);
            DrawPanel(panel);

            float x = panel.x + Padding;
            DrawLabel(new Rect(x, panel.y, digitWidth, PanelHeight), hours, clockStyle, Cream);
            // Dijital saatlerdeki gibi iki nokta saniyede bir yanıp söner.
            Color colon = Mathf.FloorToInt(Time.unscaledTime * 2f) % 2 == 0 ? Gold : new Color(Gold.r, Gold.g, Gold.b, 0.25f);
            DrawLabel(new Rect(x + digitWidth, panel.y - 2f, colonWidth, PanelHeight), ":", clockStyle, colon);
            DrawLabel(new Rect(x + digitWidth + colonWidth, panel.y, digitWidth, PanelHeight), mins, clockStyle, Cream);
        }

        private static void DrawPanel(Rect panel)
        {
            Fill(new Rect(panel.x, panel.y + 3f, panel.width, panel.height), Shadow, 12f);
            Fill(panel, Ink, 12f);
        }

        // 1000 -> "1.000 TL" (Türkçe binlik ayıracı nokta).
        private static string FormatMoney(int amount) =>
            amount.ToString("#,0", CultureInfo.InvariantCulture).Replace(',', '.') + " TL";

        private static GUIStyle MakeLabel(int size) =>
            new GUIStyle(GUI.skin.label)
            {
                fontSize = size,
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter,
                padding = new RectOffset()
            };

        private static void Fill(Rect rect, Color color, float radius = 0f) =>
            GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0f, color, 0f, radius);

        private static void DrawLabel(Rect rect, string text, GUIStyle style, Color color)
        {
            style.normal.textColor = color;
            GUI.Label(rect, text, style);
        }
    }
}
