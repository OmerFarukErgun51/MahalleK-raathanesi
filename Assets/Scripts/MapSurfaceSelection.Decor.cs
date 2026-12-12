using System;
using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    public sealed partial class MapSurfaceSelection
    {
        // Pixel bounds of the front views on the supplied 756 x 1344 sheet.
        private static readonly (string name,Rect area)[] Ornaments={
            ("Askılık",default), ("Gazetelik",new Rect(475,793,94,182)),
            ("Duvar Saati",new Rect(41,1134,57,110)), ("Takvim",new Rect(187,1135,65,112)),
            ("Kilim",new Rect(482,1142,63,99)), ("Veresiye",new Rect(190,801,98,71)),
            ("Çay Tabelası",new Rect(334,802,97,70)), ("Turnuva",new Rect(335,1155,64,86)),
            ("İznik Çinisi",new Rect(642,1122,59,59)), ("Manzara",new Rect(610,796,109,81)),
            ("Türk Bayrağı",new Rect(40,456,111,81)), ("Atatürk",new Rect(196,443,86,105)),
            ("Fatih Sultan",new Rect(339,443,87,105)), ("Çanakkale",new Rect(482,443,84,105)),
            ("Dizi Afişi",new Rect(61,790,69,92)), ("Lafza-i Celal",new Rect(48,86,95,106)),
            ("Tevhid",new Rect(180,107,118,71)), ("Hat Tablosu",new Rect(324,101,117,83)),
            ("Kâbe",new Rect(480,86,87,106)), ("Besmele",new Rect(604,105,121,78))
        };

        [Serializable]
        private class DecorItem
        {
            public string wall;
            public int section;
            public int design;
            [NonSerialized] public GameObject visual;
        }

        [SerializeField] private List<DecorItem> decorations = new();
        private static Material printMaterial;
        private static Mesh panelMesh;
        private Texture2D decorAtlas,hookIcon;
        private int decorPage;

        private static Rect PrintUV(int id)
        {
            var r=Ornaments[id].area;
            return new Rect(r.x/756f,1-r.yMax/1344f,r.width/756f,r.height/1344f);
        }

        private DecorItem DecorAt(ShopWallSurface surface,int section) =>
            decorations.Find(item=>item.wall==surface.name && item.section==section);

        private void PlaceDecor()
        {
            if(activeFinish is not int id) { shopMessage="Önce bir duvar eşyası seç."; return; }
            if(!selectedWall || SelectedWallSection is not int section)
            { shopMessage="Duvarın bir bölümüne tıkla."; return; }
            if(selectedWall.Doors.ContainsKey(section))
            { shopMessage="Kapı yerine boş bir duvar seç."; return; }
            var current=DecorAt(selectedWall,section);
            if(current!=null)
            {
                if(current.visual) Destroy(current.visual);
                decorations.Remove(current);
            }
            if(id>=0)
            {
                var item=new DecorItem { wall=selectedWall.name,section=section,design=id };
                if(!DrawOrnament(item)) return;
                decorations.Add(item);
                shopMessage=Ornaments[id].name+" duvara asıldı.";
            }
            else shopMessage=current!=null?"Duvar eşyası kaldırıldı.":"Bu bölüm boş.";
            SaveLayout();
        }

        private void RestoreDecor(DecorItem[] saved)
        {
            foreach(var item in decorations)
                if(item.visual) Destroy(item.visual);
            decorations.Clear();
            if(saved==null) return;
            foreach(var item in saved)
                if(item!=null && DrawOrnament(item)) decorations.Add(item);
        }

        private bool DrawOrnament(DecorItem item)
        {
            int id=item.design;
            var wall=Array.Find(shopWalls,r=>r && r.name==item.wall);
            if(id<0 || id>=Ornaments.Length || !wall || !wall.TryGetComponent(out ShopWallSurface surface) ||
                surface.Doors.ContainsKey(item.section) ||
                !surface.TryGetSectionCenter(item.section,out Vector3 center,out bool alongX)) return false;
            Vector3 inward=alongX?Vector3.up:Vector3.right;
            if(Vector3.Dot(shopFloor.bounds.center-center,inward)<0) inward=-inward;
            center+=inward*(Mathf.Abs(Vector3.Dot(wall.bounds.extents,inward))+.009f);
            center+=Vector3.forward*(id==1?1.03f:1.34f);
            if(id==0)
            {
                item.visual=CafeModels.Create(wall.transform.parent,CafeModels.Hooks,Vector3.zero);
                item.visual.transform.SetPositionAndRotation(center+inward*.027f,Quaternion.LookRotation(Vector3.forward,inward));
                return true;
            }
            if(!printMaterial)
            {
                printMaterial=new Material(Resources.Load<Shader>("DuvarDekoru/Pano")) {
                    mainTexture=Resources.Load<Texture2D>("DuvarDekoru/Panolar"),
                    hideFlags=HideFlags.HideAndDontSave
                };
            }
            if(!panelMesh)
            {
                panelMesh=new Mesh { name="Pano",hideFlags=HideFlags.HideAndDontSave };
                panelMesh.vertices=new[]{new Vector3(-.5f,-.5f),new Vector3(-.5f,.5f),new Vector3(.5f,.5f),new Vector3(.5f,-.5f)};
                panelMesh.uv=new[]{Vector2.zero,Vector2.up,Vector2.one,Vector2.right};
                panelMesh.triangles=new[]{0,1,2,0,2,3};
            }
            var obj=new GameObject(Ornaments[id].name,typeof(MeshFilter),typeof(MeshRenderer));
            obj.transform.SetParent(wall.transform.parent,false);
            obj.transform.SetPositionAndRotation(center,Quaternion.LookRotation(-inward,Vector3.forward));
            var area=Ornaments[id].area;
            float size=Mathf.Min(.85f/area.width,(id==1?1.38f:.92f)/area.height);
            obj.transform.localScale=new Vector3(area.width*size,area.height*size,1);
            obj.GetComponent<MeshFilter>().sharedMesh=panelMesh;
            var renderer=obj.GetComponent<MeshRenderer>();
            renderer.sharedMaterial=printMaterial;
            var props=new MaterialPropertyBlock();
            var uv=PrintUV(id);
            props.SetVector("_Rect",new Vector4(uv.x,uv.y,uv.width,uv.height));
            props.SetFloat("_Rack",id==1?1:0);
            renderer.SetPropertyBlock(props);
            item.visual=obj;
            return true;
        }

        private void DrawWallDecor()
        {
            decorAtlas ??= Resources.Load<Texture2D>("DuvarDekoru/Panolar");
            hookIcon ??= Resources.Load<Texture2D>("Mobilyalar/Onizleme/Askilik");
            for(int page=0;page<2;page++)
                if(DrawControl(new Rect(17+265*page,90,258,25),page==0?"Askılar ve Panolar":"Tablolar",
                    page==decorPage?TeaGreen:Card,Cream))
                { decorPage=page;activeFinish=null;shopMessage=null; }
            for(int i=0;i<10;i++)
            {
                int id=10*decorPage+i;
                var r=new Rect(17+i%5*106,121+i/5*81,99,76);
                CatalogCard(r,activeFinish==id);
                var viewRect=new Rect(r.x+3,r.y+3,93,50);
                Fill(viewRect,Cream,4);
                if(id==0)
                {
                    if(hookIcon) GUI.DrawTexture(viewRect,hookIcon,ScaleMode.ScaleToFit);
                }
                else if(decorAtlas)
                {
                    var area=Ornaments[id].area;
                    float scale=Mathf.Min(87/area.width,46/area.height);
                    viewRect.size=area.size*scale;
                    viewRect.center=new Vector2(r.center.x,r.y+28);
                    GUI.DrawTextureWithTexCoords(viewRect,decorAtlas,PrintUV(id));
                }
                DrawLabel(new Rect(r.x,r.y+53,r.width,22),Ornaments[id].name,cardStyle,activeFinish==id?Ink:Cream);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none)) { activeFinish=id; shopMessage=null; }
            }
            DrawLabel(new Rect(17,292,404,30),shopMessage??"Ürünü seçip asacağın duvara tıkla.",detailStyle,Cream);
            if(DrawControl(new Rect(436,292,104,30),"Kaldır",activeFinish==-1?Gold:Card,activeFinish==-1?Ink:Cream))
            { activeFinish=-1;shopMessage="Kaldırmak istediğin duvar eşyasına tıkla."; }
        }
    }
}
