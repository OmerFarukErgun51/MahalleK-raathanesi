using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    public sealed partial class MapSurfaceSelection
    {
        private readonly Texture2D[] doorPreviews = new Texture2D[ShopDoor.Designs.Length];

        private IEnumerable<ShopDoor> Doors
        {
            get
            {
                foreach (var wall in shopWalls)
                    if (wall && wall.TryGetComponent(out ShopWallSurface surface))
                        foreach (var door in surface.Doors.Values)
                            if (door && door.Ready) yield return door;
            }
        }

        private ShopDoor Entrance
        {
            get
            {
                foreach (var door in Doors) return door;
                return null;
            }
        }

        internal bool BlocksDoor(Vector3 center)
        {
            foreach (var door in Doors)
                if (door.BlocksEntrance(center)) return true;
            return false;
        }

        internal ShopDoor NearestDoor(Vector3 position)
        {
            ShopDoor nearest = null;
            float distance = float.PositiveInfinity;
            foreach (var door in Doors)
            {
                float d = ((Vector2)(door.Threshold-position)).sqrMagnitude;
                if (d < distance) { distance = d; nearest = door; }
            }
            return nearest;
        }

        private void PlaceDoor()
        {
            if (activeFinish is not int design) { shopMessage = "Önce bir kapı modeli seç."; return; }
            if (!selectedWall || SelectedWallSection is not int section ||
                !selectedWall.TryGetSectionCenter(section,out var center,out bool alongX))
            {
                shopMessage = "Kapı için bir duvar parçasına tıkla.";
                return;
            }

            selectedWall.Doors.TryGetValue(section,out var current);
            if (design < 0)
            {
                if (!current) { shopMessage = "Kaldırmak istediğin kapıya tıkla."; return; }
                if (!current.CanRemove) { shopMessage = "Önce kapıdan uzaklaş."; return; }
                bool another = false;
                foreach (var door in Doors)
                    if (door != current) { another = true; break; }
                if (!another) { shopMessage = "Son girişi kaldırmadan önce yeni kapı ekle."; return; }
                current.Uninstall();
                shopMessage = "Kapı kaldırıldı. Duvar eski haline döndü.";
            }
            else
            {
                if(DecorAt(selectedWall,section)!=null)
                {
                    shopMessage="Önce bu bölümdeki duvar eşyasını kaldır.";
                    return;
                }
                var bounds = shopFloor.bounds;
                Vector3 normal = alongX ? Vector3.up : Vector3.right;
                Vector3 inside = center + normal * (.6f*Mathf.Sign(Vector3.Dot(bounds.center-center,normal)));
                inside.z = bounds.center.z;
                if (!IsOnFloor(inside)) { shopMessage = "İçeriye açılan bir duvar parçası seç."; return; }
                if (!current && furniture && furniture.TryGetAt(grid.WorldToCell(inside),out _))
                {
                    shopMessage = "Kapının önündeki mobilyayı taşı.";
                    return;
                }
                if (!Entrance || !Entrance.Install(selectedWall,section,design))
                {
                    shopMessage = "Bu bölüme kapı sığmıyor.";
                    return;
                }
                shopMessage = current ? "Kapının modeli değişti." : "Kapı eklendi. Yaklaş ve E ile aç.";
            }
            SaveLayout();
        }

        private static void CatalogCard(Rect r,bool selected)
        {
            bool hover = r.Contains(Event.current.mousePosition);
            Fill(r,selected ? Gold : hover ? TeaGreen : Card,8);
            if (selected || hover)
                Fill(new Rect(r.x+5,r.yMax-4,r.width-10,2),selected ? TeaGreen : Gold,1);
        }

        private void DrawDoors()
        {
            for(int i=0;i<ShopDoor.Designs.Length;i++)
            {
                Rect r=new Rect(17+133*i,96,125,176);
                bool selected=activeFinish==i;
                CatalogCard(r,selected);
                Fill(new Rect(r.x+5,r.y+5,115,137),Cream,6);
                doorPreviews[i] ??= Resources.Load<Texture2D>("Kapilar/Kapi"+i);
                if (doorPreviews[i])
                    GUI.DrawTexture(new Rect(r.x+2,r.y+4,121,137),doorPreviews[i],ScaleMode.ScaleToFit);
                DrawLabel(new Rect(r.x,r.y+144,125,28),ShopDoor.Designs[i],cardStyle,selected?Ink:Cream);
                if(GUI.Button(r,GUIContent.none,GUIStyle.none))
                {
                    activeFinish=i;
                    shopMessage=null;
                }
            }
            Fill(new Rect(17,282,523,1),Card);
            string hint = shopMessage ?? (activeFinish == -1 ? "Kaldırmak istediğin kapıya tıkla." :
                activeFinish.HasValue ? "Duvara tıkla veya modeli değiştirmek için kapıya tıkla." :
                "Bir model seç, sonra duvarda istediğin yere tıkla.");
            DrawLabel(new Rect(17,292,409,30),hint,detailStyle,Cream);
            if (DrawControl(new Rect(436,292,104,30),"Kaldır",activeFinish == -1 ? Gold : Card,activeFinish == -1 ? Ink : Cream))
            {
                activeFinish=-1;
                shopMessage=null;
            }
        }
    }
}
