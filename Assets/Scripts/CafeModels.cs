using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    // Geometry is shared per design. Local Z is up and chairs face +Y.
    internal sealed partial class CafeModels
    {
        internal const int Tray = 13, Tea = 14, Hooks = 15;
        internal static readonly string[] Names = {
            "Kare Masa","Kahveci","Çay Ocağı","Ekose","Sohbet","Yeşil Deri","Ahşap Tabure","Hasır Tabure",
            "Okey","İskambil","Tavla","Bilardo","Karambol"
        };
        internal static bool Seat(int id) => id is 1 or 5 or 6 or 7;
        private const int Wood=1, Check=2, Felt=3, Straw=4, Leather=5, Metal=6, Glass=7;
        private const int Edge=0x58301d, Oak=0xbf8050, Walnut=0x965834, Honey=0xd69c62;
        private const int Green=0x38704c, Cream=0xffedc7, Iron=0x393537, Brass=0xda9847;
        private readonly List<Vector3> positions = new();
        private readonly List<int> indices = new();
        private readonly List<Vector2> channels = new();
        private readonly List<Color32> colors = new();
        private static readonly Dictionary<int,Mesh> Cache = new();
        private static Material material,contact;

        private static void ContactShadow(Transform body,int id)
        {
            if (!contact)
                contact=new Material(Resources.Load<Shader>("Mobilyalar/Temas")){hideFlags=HideFlags.HideAndDontSave};
            var shadow=body.Find("Gölge");
            if (!shadow)
            {
                var quad=GameObject.CreatePrimitive(PrimitiveType.Quad);
                quad.name="Gölge";
                var collider=quad.GetComponent<Collider>();
                collider.enabled=false;
                Object.Destroy(collider);
                shadow=quad.transform;
                shadow.SetParent(body,false);
            }
            shadow.GetComponent<MeshRenderer>().sharedMaterial=contact;
            shadow.localPosition=new Vector3(.018f,-.025f,.009f);
            float size=id is 6 or 7?.77f:Seat(id)?.89f:1.16f;
            shadow.localScale=new Vector3(size,id is 11 or 12?.85f:size,1);
        }

        internal static void Apply(Transform body,int id)
        {
            if (!material)
                material = new Material(Resources.Load<Shader>("Mobilyalar/KahveTakimi"))
                    { name="Kahve takımı", hideFlags=HideFlags.HideAndDontSave };
            if (!Cache.TryGetValue(id,out var mesh) || !mesh)
            {
                var b=new CafeModels();
                if(id>=Tray) b.Accessory(id);
                else if(Seat(id)) b.Chair(id);
                else b.Table(id);
                mesh = new Mesh { name = id<Names.Length ? Names[id] : "Servis aksesuarı",
                    hideFlags = HideFlags.HideAndDontSave };
                mesh.SetVertices(b.positions);
                mesh.SetColors(b.colors);
                mesh.SetUVs(0,b.channels);
                mesh.SetTriangles(b.indices,0);
                mesh.RecalculateNormals();
                Cache[id]=mesh;
            }
            body.GetComponent<MeshFilter>().sharedMesh=mesh;
            body.GetComponent<MeshRenderer>().sharedMaterials=new[]{material};
            if(id<Tray && body.parent) ContactShadow(body,id);
        }

        internal static GameObject Create(Transform parent, int design, Vector3 localPosition)
        {
            var obj = new GameObject(design==Tray?"Askılı tepsi":design==Tea?"Çay takımı":"Askılık",
                typeof(MeshFilter),typeof(MeshRenderer));
            obj.transform.SetParent(parent,false);
            obj.transform.localPosition=localPosition;
            Apply(obj.transform,design);
            return obj;
        }

        private void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,int rgb,int type=0)
        {
            int start=positions.Count;
            positions.Add(a); positions.Add(b); positions.Add(c); positions.Add(d);
            var color=new Color32((byte)(rgb>>16),(byte)(rgb>>8),(byte)rgb,255);
            for(int i=0;i<4;i++) { colors.Add(color); channels.Add(new Vector2(type,0)); }
            indices.Add(start); indices.Add(start+1); indices.Add(start+2);
            if(d!=c) { indices.Add(start); indices.Add(start+2); indices.Add(start+3); }
        }

        private void Beam(Vector3 a,Vector3 b,float radius,int color,int type=Wood,int count=8,float tip=0)
        {
            Vector3 axis=(b-a).normalized;
            Vector3 u=Vector3.Cross(axis,Mathf.Abs(axis.z)>.95f?Vector3.up:Vector3.forward).normalized;
            Vector3 v=Vector3.Cross(axis,u);
            Vector3 Point(int i) {
                float angle=(i+(count==4?.5f:0))*2*Mathf.PI/count;
                return (u*Mathf.Cos(angle)+v*Mathf.Sin(angle))*(count==4?1.414214f:1);
            }
            if(tip==0) tip=radius;
            for(int i=0;i<count;i++)
            {
                var p=Point(i);var q=Point(i+1);
                Quad(a+p*radius,a+q*radius,b+q*tip,b+p*tip,color,type);
                Quad(b+p*tip,b+q*tip,b,b,color,type);
                Quad(a+q*radius,a+p*radius,a,a,color,type);
            }
        }

        private void Board(float x,float y,float z,float width,float depth,float height,int color,int type=Wood,float radius=.01f)
        {
            float a=width/2,b=depth/2;
            radius=Mathf.Min(radius,Mathf.Min(a,b));
            int slices=radius>.015f?5:2;
            Vector3 Rim(int k) {
                k%=4*slices;
                float t=(k/slices+(float)(k%slices)/(slices-1))*Mathf.PI*.5f;
                return new Vector3(x+(k/slices is 0 or 3?1:-1)*(a-radius)+radius*Mathf.Cos(t),
                    y+(k/slices<2?1:-1)*(b-radius)+radius*Mathf.Sin(t),z);
            }
            Vector3 mid=new Vector3(x,y,z), h=Vector3.forward*height;
            float bevel=Mathf.Min(.012f,height*.24f);
            for(int i=0;i<4*slices;i++)
            {
                var p=Rim(i); var q=Rim(i+1);
                var p1=p+h-Vector3.forward*bevel; var q1=q+h-Vector3.forward*bevel;
                var p2=p+h+(mid-p).normalized*bevel; var q2=q+h+(mid-q).normalized*bevel;
                Quad(p,q,q1,p1,color,type);
                Quad(p1,q1,q2,p2,color,type);
                Quad(p2,q2,mid+h,mid+h,color,type);
                Quad(q,p,mid,mid,color,type);
            }
        }

        private void Chair(int id)
        {
            bool stool=id==6 || id==7;
            float r=stool?.231f:.273f;
            for(int x=-1;x<=1;x+=2)
            for(int y=-1;y<=1;y+=2)
            {
                var top=new Vector3(x*r,y*r,.387f);
                var bottom=new Vector3(x*(r+.034f),y*(r+.036f),.002f);
                Beam(bottom,top,.029f,Walnut,Wood,id==1?9:4,.037f);
                if(y==1) Beam(new Vector3(x*r,-r,.175f),new Vector3(x*r,r,.175f),.018f,Oak,Wood,6);
                if(x==1) Beam(new Vector3(-r,y*r,.15f),new Vector3(r,y*r,.15f),.018f,Walnut,Wood,6);
                if(y==-1 && !stool)
                    Beam(top,new Vector3(x*r,-.359f,1.035f),.032f,Walnut,Wood,9);
            }
            float size=stool?.563f:.682f;
            Board(0,0,.36f,size-.016f,size-.016f,.048f,Edge,Wood,stool?.025f:.125f);
            Board(0,0,.388f,size,size,.063f,id==5?Green:id==7?0xe4b976:Oak,
                id==5?Leather:id==7?Straw:Wood,stool?.028f:.129f);
            if(stool) return;
            if(id==1)
            {
                for(int i=-2;i<=2;i++)
                    Beam(new Vector3(i*.09f,-.286f,.441f),new Vector3(i*.093f,-.37f,.922f),
                        .013f,Oak,Wood,8,.018f);
            }
            // Curved crest rail with a solid upholstered version.
            Vector3 Rail(float t,float height,float depth) => new Vector3(t*.314f,-.402f+.061f*t*t+depth,height-.022f*t*t);
            for(int i=0;i<14;i++)
            {
                float a=i/7f-1,b=(i+1)/7f-1;
                float low=id==5?.757f:.914f;
                float hi=1.051f-.017f*Mathf.Pow(Mathf.Abs(a),8);
                float hj=1.051f-.017f*Mathf.Pow(Mathf.Abs(b),8);
                int tint=id==5?Green:Oak;
                int surface=id==5?Leather:Wood;
                Quad(Rail(b,low,.032f),Rail(a,low,.032f),Rail(a,hi,.032f),Rail(b,hj,.032f),tint,surface);
                Quad(Rail(a,low,-.02f),Rail(b,low,-.02f),Rail(b,hj,-.02f),Rail(a,hi,-.02f),tint,surface);
                Quad(Rail(a,hi,-.02f),Rail(b,hj,-.02f),Rail(b,hj,.032f),Rail(a,hi,.032f),id==5?0x64916a:Honey,surface);
                if(i==0 || i==13) {
                    float t=i==0?a:b;
                    Quad(Rail(t,low,-.02f),Rail(t,low,.032f),Rail(t,i==0?hi:hj,.032f),Rail(t,i==0?hi:hj,-.02f),Walnut);
                }
            }
        }

        private void Table(int id)
        {
            bool pool=id==11 || id==12;
            float depth=pool?.654f:.976f;
            float yLeg=depth/2-.085f;
            for(int x=-1;x<=1;x+=2)
            for(int y=-1;y<=1;y+=2)
            {
                var foot=new Vector3(.406f*x,yLeg*y,0);
                Beam(foot,foot+Vector3.forward*.73f,pool?.066f:.039f,Walnut,Wood,4,pool?.067f:.047f);
                if(pool) Board(foot.x,foot.y,0,.138f,.138f,.056f,Iron,Metal);
            }
            Board(0,0,.607f,.87f,depth-.105f,.106f,Walnut);
            Board(0,0,.694f,.972f,depth-.01f,.022f,Edge);
            Board(0,0,.713f,.98f,depth,.066f,Oak,Wood,.019f);
            if(id==0) return;
            if(pool) { Pool(id==11); return; }
            int cloth=id==3?Check:Felt;
            if(id!=10)
            {
                Board(0,0,.78f,.989f,.989f,.02f,Green,cloth,.022f);
                for(int side=0;side<4;side++)
                {
                    var rot=Quaternion.AngleAxis(90*side,Vector3.forward);
                    Vector3 Hem(float t,float v) {
                        float fold=Mathf.Pow(Mathf.Abs(t),6);
                        float ripple=.009f*Mathf.Sin(t*17)*v;
                        return rot*new Vector3(.49f*t+v*(t*.014f+fold*ripple),-.49f-v*(.013f+ripple),
                            .798f-v*(.187f+.119f*fold+.011f*Mathf.Cos(t*12)));
                    }
                    for(int k=0;k<32;k++) {
                        float a=k/16f-1,b=(k+1)/16f-1;
                        Quad(Hem(a,1),Hem(b,1),Hem(b,0),Hem(a,0),Green,cloth);
                        Quad(Hem(a,1.04f),Hem(b,1.04f),Hem(b,1),Hem(a,1),0x234e37);
                    }
                }
            }
            if(id==8 || id==9 || id==10) GameTop(id);
        }

        private void GameTop(int id)
        {
            if(id==8)
            {
                for(int i=-1;i<=1;i+=2) {
                    Board(0,i*.33f,.801f,.55f,.07f,.075f,Honey);
                    Board(.33f*i,0,.801f,.07f,.55f,.075f,Honey);
                }
                for(int i=0;i<4;i++) Board((i%2)*.073f-.08f,(i/2)*.1f-.06f,.802f,.056f,.082f,.029f,Cream);
            }
            if(id==9)
            {
                for(int i=0;i<5;i++) {
                    float x=(i%3)*.13f-.13f,y=(i/3)*.208f-.11f;
                    Board(x,y,.801f,.106f,.155f,.009f,Cream);
                    Board(x,y,.811f,.045f,.057f,.004f,i%2==0?0xb32719:Iron);
                }
                Board(.30f,.16f,.801f,.124f,.16f,.049f,0x893329);
            }
            if(id==10)
            {
                Board(0,0,.78f,.866f,.827f,.036f,Edge);
                Board(0,0,.816f,.784f,.738f,.006f,Honey);
                for(int i=0;i<12;i++)
                for(int s=-1;s<=1;s+=2) {
                    float x=(i-5.5f)*.063f;
                    var peak=new Vector3(x,.071f*s,.824f);
                    Quad(new Vector3(x-.03f,.36f*s,.824f),new Vector3(x+.03f,.36f*s,.824f),
                        peak,peak,(i%2==0)==(s==1)?Edge:Cream);
                    if(i==0 || i==7 || i==11) {
                        var pos=new Vector3(x,.324f*s,.825f);
                        Beam(pos,pos+Vector3.forward*.015f,.029f,s==1?Cream:Iron,0,12);
                    }
                }
                Board(0,0,.824f,.03f,.795f,.01f,Walnut);
            }
        }

        private void Pool(bool pockets)
        {
            Board(0,0,.779f,.901f,.568f,.018f,0x216c51,Felt);
            for(int s=-1;s<=1;s+=2) {
                Board(0,.294f*s,.782f,.978f,.064f,.054f,Walnut);
                Board(.456f*s,0,.782f,.067f,.604f,.054f,Walnut);
                if(pockets) for(int i=-1;i<=1;i++) {
                    var pos=new Vector3(i*.427f,.269f*s,.832f);
                    Beam(pos,pos+Vector3.forward*.008f,.034f,Iron,0,12);
                }
            }
            int[] balls={Cream,0xe9a734,0xc42218,0x2e5595,Iron,0xb42715};
            for(int i=0;i<(pockets?6:3);i++) {
                var pos=new Vector3(i==0?-.22f:.06f+.055f*i,Mathf.Sin(i*5)*.158f,.797f);
                Beam(pos,pos+Vector3.forward*.027f,.015f,balls[i],Leather,12,.029f);
                Beam(pos+Vector3.forward*.027f,pos+Vector3.forward*.053f,.029f,balls[i],Leather,12,.009f);
            }
        }
    }
}
