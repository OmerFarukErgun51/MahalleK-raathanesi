using UnityEngine;

namespace Mahalle
{
    public sealed partial class MapSurfaceSelection
    {
        private TeaPour tea;
        private Texture2D teaBackground, teapot;
        private Material teaMaterial;
        private RenderTexture teaFrame;
        private float teaStart, wave, pourPose, overflow;
        private int potIndex = 2;
        private int heldPot = -1;
        private bool heldTap;
        private static readonly Rect DemKey = new Rect(793, 213, 139, 47);
        private static readonly Rect WaterKey = new Rect(793, 268, 139, 47);
        private static readonly Rect TapArea = new Rect(451, 201, 93, 58);
        private static readonly Color TeaGreen = new Color(.065f, .285f, .23f);
        private static float TeaScale => Mathf.Min(Screen.width / 960f, Screen.height / 540f);
        private static Vector2 TeaOrigin => (new Vector2(Screen.width, Screen.height) - new Vector2(960,540) * TeaScale) * .5f;
        private static Vector2 TeaPointer => (new Vector2(Input.mousePosition.x, Screen.height-Input.mousePosition.y)-TeaOrigin)/TeaScale;

        internal bool TeaOpen => tea != null;

        internal bool TryUseTea(Vector3 position)
        {
            if (TeaOpen || movingFurniture || contextCell.HasValue || furniture == null)
                return false;
            if (service != null && !service.HasOrder)
                return false;

            foreach (var item in furniture.Placed.Values)
            {
                if (ShopFurniturePlacement.ProductOf(item) != 2)
                    continue;
                Vector3 p = position;
                p.z = item.bounds.center.z;
                if (!IsOnFloor(p) || item.bounds.SqrDistance(p) > .75f * .75f)
                    continue;
                if (!teaMaterial)
                {
                    var shader = Resources.Load<Shader>("Cay/CayServisi");
                    teaBackground = Resources.Load<Texture2D>("Cay/Tezgah");
                    teapot = Resources.Load<Texture2D>("Cay/CelikDemlik");
                    if (!shader || !shader.isSupported || !teaBackground || !teapot)
                    {
                        Notify("Çay ocağı görselleri yüklenemedi.");
                        return false;
                    }
                    teaMaterial = new Material(shader) { hideFlags = HideFlags.HideAndDontSave };
                    teaMaterial.SetTexture("_Pot",teapot);
                }
                CloseShop();
                FreshGlass(service?.Recipe ?? Random.Range(0, TeaPour.Names.Length));
                return true;
            }
            return false;
        }

        private void FreshGlass(int recipe)
        {
            tea = new TeaPour(recipe);
            teaStart = Time.unscaledTime;
            wave = pourPose = overflow = 0;
            heldPot = -1;
            heldTap = false;
        }

        private void ReleaseTeaView()
        {
            tea = null;
            if (teaFrame) { teaFrame.Release(); Destroy(teaFrame); }
            if (teaMaterial) Destroy(teaMaterial);
        }

        private static int PotAt(Vector2 pointer) => new Rect(218,106,528,90).Contains(pointer)
            ? Mathf.FloorToInt((pointer.x-218)/132) : -1;

        private void UpdateTea()
        {
            if (!Application.isFocused) return;
            Vector2 pointer = TeaPointer;
            if (Input.GetMouseButtonDown(0))
            {
                heldPot = PotAt(pointer);
                heldTap = TapArea.Contains(pointer);
                if (heldPot >= 0 && pourPose < .1f) potIndex = heldPot;
            }
            bool held = Input.GetMouseButton(0);
            bool dem = Input.GetKey(KeyCode.D) || held && (heldPot >= 0 || DemKey.Contains(pointer));
            bool water = Input.GetKey(KeyCode.S) || held && (heldTap || WaterKey.Contains(pointer));
            bool ready = Time.unscaledTime - teaStart > .39f;
            AdvancePour(Time.deltaTime, ready && dem, ready && water);
            if (Input.GetKeyDown(KeyCode.Escape))
                tea = null;
            else if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.Space) ||
                     Input.GetKeyDown(KeyCode.KeypadEnter))
                AcceptTea();
        }

        private void AdvancePour(float dt, bool dem, bool water)
        {
            tea.Advance(dt,dem,water);
            // Keep the lip above the glass until the last of the brew has fallen.
            pourPose = Mathf.MoveTowards(pourPose, tea.TeaFlow > 0 ? 1 : tea.Pose, dt * 4.6f);
            wave = Mathf.MoveTowards(wave, Mathf.Max(tea.TeaFlow,tea.WaterFlow), dt*(dem || water ? 8 : 1.65f));
            if (tea.Spilled) overflow = Mathf.MoveTowards(overflow,1,dt*2.5f);
        }

        private void AcceptTea()
        {
            if (!tea.Scored)
            {
                tea.Score();
                return;
            }
            if (service == null)
                Notify($"Deneme   ·   {tea.Stars}/3   ·   {tea.Feedback}");
            else
                service.TakeTea(tea);
            tea = null;
        }

        private void RenderTea(float age)
        {
            int width = Mathf.Clamp(Mathf.RoundToInt(960*TeaScale),960,1920);
            if (!teaFrame || teaFrame.width != width)
            {
                if (teaFrame) { teaFrame.Release(); Destroy(teaFrame); }
                teaFrame = new RenderTexture(width,Mathf.RoundToInt(width*9f/16),0) {
                    hideFlags = HideFlags.HideAndDontSave, name = "Çay tezgâhı"
                };
            }
            float slide = Mathf.SmoothStep(1,0,age/.29f);
            float drop = Mathf.SmoothStep(1,0,(age-.12f)/.27f);
            float bounce = Mathf.Sin(Mathf.Clamp01((age-.39f)/.12f)*Mathf.PI);
            teaMaterial.SetVector("_Plate",new Vector4(-620*slide,-24*drop-4*bounce,overflow,
                tea.Scored ? -1 : PotAt(TeaPointer)));
            teaMaterial.SetVector("_Pour",new Vector4(tea.Total,tea.Ratio,tea.TeaFlow,tea.WaterFlow));
            teaMaterial.SetVector("_Motion",new Vector4(age,Mathf.SmoothStep(0,1,pourPose),wave,potIndex));
            teaMaterial.SetColor("_BrewColor", TeaPour.Tone(tea.Ratio));
            RenderTexture previous = RenderTexture.active;
            Graphics.Blit(teaBackground,teaFrame,teaMaterial);
            RenderTexture.active = previous;
        }

        private static void FramedPanel(Rect r, Color face)
        {
            Fill(new Rect(r.x+1,r.y+4,r.width,r.height), new Color(.08f,.04f,.015f,.37f),13);
            Fill(r,Ink,12);
            Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),Gold,10);
            Fill(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),face,9);
        }

        private void DrawTea()
        {
            Matrix4x4 before = GUI.matrix;
            Fill(new Rect(0,0,Screen.width,Screen.height), new Color(.075f,.045f,.032f));
            GUI.matrix = Matrix4x4.TRS(TeaOrigin, Quaternion.identity, Vector3.one * TeaScale);
            if (Event.current.type == EventType.Repaint) RenderTea(Time.unscaledTime-teaStart);
            if (teaFrame) GUI.DrawTexture(new Rect(0,0,960,540),teaFrame);
            DrawTicket();
            FramedPanel(new Rect(778,161,169,237), TeaGreen);
            if (!tea.Scored)
            {
                DrawLabel(new Rect(790,174,145,29), "BASILI TUT", cardStyle, Gold);
                FlowButton(DemKey,"D","Dem dök",new Color(.67f,.23f,.085f),tea.TeaFlow);
                FlowButton(WaterKey,"S","Su ekle",new Color(.13f,.39f,.52f),tea.WaterFlow);
                bool ready = tea.Total > .05f;
                bool finish = DrawControl(new Rect(793,328,139,33), "Bitir   ·   Enter",ready?Gold:Card,ready?Ink:Cream);
                bool cancel = DrawControl(new Rect(793,364,139,25),"Vazgeç   ·   Esc",TeaGreen,Cream);
                string hint = tea.Spilled ? "Bardak taştı!" : tea.Total == 0 ? "Demliğe veya musluğa basılı tut." :
                    tea.Total > .91f ? "Bardak doldu, akışı bırak." :
                    Mathf.Abs(tea.Target-tea.Ratio) <= .04f && Mathf.Abs(tea.Total-TeaPour.FillLine) <= .05f ?
                    "Tam kıvamında. Çayı bitir!" : "Rengi tuttur, altın çizgiye kadar doldur.";
                Fill(new Rect(331,467,298,36),Ink,16);
                DrawLabel(new Rect(331,467,298,36),hint,cardStyle,Cream);
                if (cancel) tea = null;
                else if (finish && ready) AcceptTea();
            }
            else
            {
                DrawLabel(new Rect(786,174,153,27),"ÇAY PUANI",cardStyle,Gold);
                for(int i=0;i<3;i++)
                {
                    Rect star = new Rect(808+i*39,210,31,31);
                    Fill(star,i<tea.Stars?Gold:Ink,16);
                    DrawLabel(star,(i+1).ToString(),cardStyle,i<tea.Stars?Ink:Cream);
                }
                DrawLabel(new Rect(781,248,163,44),tea.Feedback,cardStyle,Cream);
                bool take = DrawControl(new Rect(793,298,139,41),service == null ? "Denemeyi bitir" : "Tepsiye al",Gold,Ink);
                bool retry = DrawControl(new Rect(793,348,139,33),"Tekrar dene",Card,Cream);
                if (retry) FreshGlass(tea.Recipe);
                else if (take) AcceptTea();
            }
            GUI.matrix = before;
        }

        private void FlowButton(Rect r,string key,string action,Color tint,float flow)
        {
            bool over = r.Contains(TeaPointer);
            Fill(r,Color.Lerp(tint,Gold,.35f*flow+(over?.15f:0)),7);
            var cap = new Rect(r.x+9,r.y+9+2*flow,29,29);
            Fill(cap,Cream,5);
            DrawLabel(cap,key,cardStyle,Ink);
            DrawLabel(new Rect(r.x+42,r.y,92,r.height),action,cardStyle,Color.white);
        }

        private void DrawTicket()
        {
            FramedPanel(new Rect(13,161,169,237),Cream);
            Fill(new Rect(24,172,147,26),TeaGreen,5);
            DrawLabel(new Rect(24,172,147,26),service == null ? "DENEME" : "Sipariş  ·  "+service.Name,cardStyle,Cream);
            DrawLabel(new Rect(19,201,157,37),TeaPour.Names[tea.Recipe]+" çay",cardStyle,Ink);
            for (int i=0;i<2;i++)
            {
                float x=26+75*i;
                float ratio=i==0?tea.Target:tea.Ratio;
                Fill(new Rect(x,245,68,25),new Color(.66f,.50f,.31f),6);
                Fill(new Rect(x+1,246,66,23),TeaPour.Tone(ratio),5);
                DrawLabel(new Rect(x-2,272,72,23),(i==0?"Hedef":"Dem")+$" %{ratio*100:0}",cardStyle,Ink);
            }
            Fill(new Rect(27,304,141,1),Gold);
            DrawLabel(new Rect(20,312,155,24),$"Doluluk   %{tea.Total*100:0}",cardStyle,Ink);
            Fill(new Rect(27,342,141,10),new Color(.80f,.70f,.54f),5);
            if(tea.Total>0) Fill(new Rect(27,342,141*Mathf.Clamp01(tea.Total),10),TeaGreen,5);
            Fill(new Rect(26+141*TeaPour.FillLine,337,3,20),new Color(.91f,.44f,.08f));
            DrawLabel(new Rect(20,360,155,22),"Hedef   %86",cardStyle,TeaGreen);
        }
    }
}
