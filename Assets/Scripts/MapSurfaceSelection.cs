using UnityEngine;

namespace Mahalle
{
    [ExecuteAlways, RequireComponent(typeof(MeshRenderer))]
    public sealed class MapSurfaceSelection : MonoBehaviour
    {
        private enum ShopCategory { Floors, Walls, Furniture }
        private const float FurnitureDoubleClickSeconds = 0.35f;

        private static readonly int RoadCentersX = Shader.PropertyToID("_RoadCentersX");
        private static readonly int RoadCentersY = Shader.PropertyToID("_RoadCentersY");
        private static readonly int OuterRoadCenters = Shader.PropertyToID("_OuterRoadCenters");
        private static readonly int RoadHalfWidth = Shader.PropertyToID("_RoadHalfWidth");
        private static readonly int SidewalkWidth = Shader.PropertyToID("_SidewalkWidth");
        private static readonly int ParcelOrigin = Shader.PropertyToID("_ParcelOrigin");
        private static readonly int HoverCell = Shader.PropertyToID("_HoverCell");
        private static readonly int SelectedCell = Shader.PropertyToID("_SelectedCell");
        private static readonly int ShopFloorRect = Shader.PropertyToID("_ShopFloorRect");
        private static readonly int SelectedParcelRect = Shader.PropertyToID("_SelectedParcelRect");
        private static readonly int FloorPaint = Shader.PropertyToID("_FloorPaint");
        private static readonly int FloorPaintSize = Shader.PropertyToID("_FloorPaintSize");
        // Alpha in the paint textures stores the shader pattern. Zero clears the override.
        private static readonly (string Name, Color Color)[] FloorFinishes =
        {
            ("Desenli Karo", new Color(0.25f, 0.46f, 0.59f, 0.75f)),
            ("Altıgen", new Color(0.51f, 0.60f, 0.51f, 0.375f)),
            ("Mermer", new Color(0.85f, 0.84f, 0.78f, 0.25f)),
            ("Dama", new Color(0.36f, 0.52f, 0.45f, 0.625f)),
            ("Mozaik", new Color(0.77f, 0.73f, 0.62f, 0.5f)),
            ("Hasır Parke", new Color(0.76f, 0.54f, 0.32f, 0.875f)),
            ("Ceviz", new Color(0.54f, 0.32f, 0.17f)),
            ("Meşe", new Color(0.73f, 0.54f, 0.33f)),
            ("Kestane", new Color(0.49f, 0.25f, 0.16f)),
            ("Füme", new Color(0.39f, 0.36f, 0.35f))
        };
        private static readonly (string Name, Color Color)[] WallFinishes =
        {
            ("Taş Örgü", new Color(0.63f, 0.59f, 0.49f, 0.25f)),
            ("Kemerli Panel", new Color(0.50f, 0.61f, 0.51f, 0.375f)),
            ("Tuğla", new Color(0.67f, 0.39f, 0.29f, 0.625f)),
            ("Çıtalı Ahşap", new Color(0.62f, 0.43f, 0.27f, 0.75f)),
            ("Çizgili Kâğıt", new Color(0.71f, 0.64f, 0.50f, 0.875f)),
            ("Seramik", new Color(0.51f, 0.68f, 0.66f, 0.5f)),
            ("Krem", new Color(0.92f, 0.86f, 0.73f)),
            ("Adaçayı", new Color(0.63f, 0.72f, 0.52f)),
            ("Kiremit", new Color(0.76f, 0.49f, 0.36f)),
            ("Mavi", new Color(0.53f, 0.64f, 0.75f))
        };

        [SerializeField] private Grid grid;
        [SerializeField] private Camera view;
        [SerializeField] private Renderer shopFloor;
        [SerializeField] private Renderer[] shopWalls = System.Array.Empty<Renderer>();
        private static readonly string[] FurnitureNames = { "Masa", "Sandalye" };
        private static readonly string[] FurnitureDirections = { "Yukarı", "Sol", "Aşağı", "Sağ" };

        private MeshRenderer ground;
        private MaterialPropertyBlock properties;
        private Vector3Int? hovered;
        private Vector4 floorRectangle;
        private ShopWallSurface selectedWall;
        private ShopFurniturePlacement furniture;
        private Texture2D floorPaint;
        private bool shopOpen;
        private ShopCategory category;
        private int? activeFinish;
        private Vector3Int? selectedFurniture;
        private Vector3Int? lastFurnitureClick;
        private float lastFurnitureClickTime;
        private int furnitureDirection;
        private bool movingFurniture;
        private Vector3Int? movePreviewCell;
        private string shopMessage;
        private Texture2D finishPreviews;
        private Texture2D furniturePreviews;
        private GUIStyle titleStyle;
        private GUIStyle detailStyle;
        private GUIStyle cardStyle;
        private GUIStyle arrowStyle;
        private const float RotateButtonSize = 44f;

        public Vector3Int? SelectedParcel { get; private set; }
        public Renderer SelectedShopSurface { get; private set; }
        public Vector3Int? SelectedFloorParcel { get; private set; }
        public int? SelectedWallSection { get; private set; }

        private void OnEnable()
        {
            ground = GetComponent<MeshRenderer>();
            properties ??= new MaterialPropertyBlock();
            floorRectangle = ReadFloorRectangle();
            ApplyGround();
        }

        private void OnDisable()
        {
            hovered = null;
            SelectedParcel = null;
            SelectShopSurface(null, default);
            CloseShop();
            ApplyGround();
        }

        private void LateUpdate()
        {
            Vector4 nextRectangle = ReadFloorRectangle();
            bool layoutChanged = nextRectangle != floorRectangle;
            floorRectangle = nextRectangle;
            if (!Application.IsPlaying(gameObject))
            {
                if (layoutChanged)
                    ApplyGround();
                return;
            }

            Vector3Int? nextHover = null;
            Vector3Int? nextSelection = SelectedParcel;
            bool click = Input.GetMouseButtonDown(0);
            Vector2 pointer = Input.mousePosition;
            Vector2 guiPointer = new Vector2(pointer.x, Screen.height - pointer.y) / ShopScale;
            bool overShop = (shopOpen ? PaintPanel : ShopButton).Contains(guiPointer) ||
                            TryGetRotateButtons(out Rect rotateLeft, out Rect rotateRight) &&
                            (rotateLeft.Contains(guiPointer) || rotateRight.Contains(guiPointer));
            if (click && overShop)
                lastFurnitureClick = null;
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (movingFurniture)
                {
                    StopFurnitureMove();
                    shopMessage = "Taşıma iptal edildi.";
                }
                else
                    CloseShop();
            }

            if (Application.isFocused && !Input.GetMouseButton(2) &&
                !overShop && TryGetMapPoint(pointer, out Ray ray, out float distance))
            {
                Vector3 point = ray.GetPoint(distance);
                Renderer surface = GetShopSurface(ray, distance, point, out Vector3 surfaceHit);
                bool furnitureMode = shopOpen && category == ShopCategory.Furniture;
                Vector3Int? furnitureHit = null;
                if (!movingFurniture && click && shopFloor != null && (furnitureMode || !shopOpen))
                {
                    FindFurniture(false);
                    if (furniture != null)
                        furnitureHit = furniture.HitCell(ray, distance);
                }

                if (movingFurniture && selectedFurniture is Vector3Int source)
                {
                    TrackFurnitureMove(source, point, surface, click);
                }
                else if (click && (furnitureMode || !shopOpen && furnitureHit.HasValue))
                {
                    nextSelection = null;
                    ApplyFurniture(furnitureHit, surface, surfaceHit);
                    if (movingFurniture && !shopOpen)
                    {
                        category = ShopCategory.Furniture;
                        shopOpen = true;
                        furniturePreviews ??= Resources.Load<Texture2D>("Mobilyalar/MobilyaKatalogu");
                    }
                }
                else if (surface != null)
                {
                    if (click)
                    {
                        lastFurnitureClick = null;
                        nextSelection = null;
                        SelectShopSurface(surface, surfaceHit);
                        bool floorCategory = category == ShopCategory.Floors;
                        if (shopOpen && category != ShopCategory.Furniture && activeFinish is int finish &&
                            floorCategory == (surface == shopFloor))
                        {
                            var finishes = floorCategory ? FloorFinishes : WallFinishes;
                            PaintSelection(finish >= 0 ? finishes[finish].Color : null);
                        }
                    }
                }
                else if (TryGetGrassCell(point, out Vector3Int cell))
                {
                    nextHover = cell;
                    if (click)
                    {
                        lastFurnitureClick = null;
                        nextSelection = cell;
                        SelectShopSurface(null, default);
                    }
                }
                else if (click)
                    lastFurnitureClick = null;
            }

            if (!layoutChanged && nextHover == hovered && nextSelection == SelectedParcel)
                return;
            hovered = nextHover;
            SelectedParcel = nextSelection;
            ApplyGround();
        }

        private void TrackFurnitureMove(Vector3Int source, Vector3 point, Renderer surface, bool click)
        {
            furniture.PreviewPosition(source, point);
            Vector3Int? target = surface == shopFloor ? grid.WorldToCell(point) : null;
            if (movePreviewCell != target)
            {
                movePreviewCell = target;
                ApplyFloorHighlight(target);
            }
            if (!click)
                return;

            if (target is not Vector3Int cell)
            {
                shopMessage = "Kıraathanenin zeminine tıkla.";
                return;
            }

            shopMessage = furniture.Move(source, cell);
            if (shopMessage != null)
                return;

            StopFurnitureMove();
            selectedFurniture = cell;
            SelectShopSurface(shopFloor, grid.GetCellCenterWorld(cell));
            shopMessage = source == cell ? "Mobilya eski parseline bırakıldı." : "Mobilya taşındı.";
        }

        private bool IsFurnitureDoubleClick(Vector3Int cell)
        {
            float now = Time.unscaledTime;
            bool doubleClick = lastFurnitureClick == cell && now - lastFurnitureClickTime <= FurnitureDoubleClickSeconds;
            lastFurnitureClick = doubleClick ? null : cell;
            lastFurnitureClickTime = now;
            return doubleClick;
        }

        private void StopFurnitureMove()
        {
            if (movingFurniture && selectedFurniture is Vector3Int source)
            {
                furniture?.RestorePreview(source);
                ApplyFloorHighlight(SelectedFloorParcel);
            }
            movingFurniture = false;
            movePreviewCell = null;
            lastFurnitureClick = null;
        }

        private void ApplyFurniture(Vector3Int? existing, Renderer surface, Vector3 hit)
        {
            if (shopFloor == null || grid == null)
            {
                shopMessage = "Mobilya alanı bulunamadı.";
                return;
            }

            if (!existing.HasValue)
                lastFurnitureClick = null;
            if (!existing.HasValue && surface != shopFloor)
            {
                shopMessage = "Kıraathanenin zeminine tıkla.";
                return;
            }

            Vector3Int cell = existing ?? grid.WorldToCell(hit);
            if (activeFinish == -1)
            {
                shopMessage = furniture != null ? furniture.Remove(cell) : "Bu parselde mobilya yok.";
            }
            else if (furniture != null && furniture.Placed.TryGetValue(cell, out BoxCollider placedItem))
            {
                selectedFurniture = cell;
                activeFinish = null;
                furnitureDirection = ShopFurniturePlacement.DirectionOf(placedItem);
                movingFurniture = IsFurnitureDoubleClick(cell);
                shopMessage = null;
            }
            else if (activeFinish is int item)
            {
                FindFurniture(true);
                var prefab = Resources.Load<GameObject>("Mobilyalar/" + FurnitureNames[item]);
                shopMessage = furniture.Place(prefab, cell, shopFloor.bounds.center.z, furnitureDirection);
                if (shopMessage == null)
                    selectedFurniture = cell;
            }
            else
            {
                selectedFurniture = null;
                shopMessage = null;
            }
            SelectShopSurface(shopFloor, grid.GetCellCenterWorld(cell));
        }

        private void FindFurniture(bool create)
        {
            if (furniture != null)
                return;

            Transform shop = shopFloor.transform.parent;
            furniture = shop.GetComponentInChildren<ShopFurniturePlacement>();
            if (furniture == null && create)
            {
                var container = new GameObject("Mobilyalar");
                container.transform.SetParent(shop, false);
                furniture = container.AddComponent<ShopFurniturePlacement>();
            }
        }

        // Seçili mobilyanın tam üstündeki iki yuvarlak döndürme düğmesinin yeri (GUI koordinatında).
        // Seçili, yerleştirilmiş bir mobilya yoksa ya da taşınıyorsa false döner.
        private bool TryGetRotateButtons(out Rect left, out Rect right)
        {
            left = right = default;
            if (!shopOpen || category != ShopCategory.Furniture || movingFurniture || activeFinish == -1 ||
                view == null || furniture == null || selectedFurniture is not Vector3Int cell ||
                !furniture.Placed.TryGetValue(cell, out BoxCollider item) || item == null)
                return false;

            Vector3 top = item.transform.position;
            top.z = item.bounds.max.z;
            Vector3 screen = view.WorldToScreenPoint(top);
            if (screen.z <= 0f)
                return false;

            Vector2 anchor = new Vector2(screen.x, Screen.height - screen.y) / ShopScale;
            float y = anchor.y - RotateButtonSize - 8f;
            left = new Rect(anchor.x - RotateButtonSize - 5f, y, RotateButtonSize, RotateButtonSize);
            right = new Rect(anchor.x + 5f, y, RotateButtonSize, RotateButtonSize);
            return true;
        }

        private void DrawRotateButtons()
        {
            if (!TryGetRotateButtons(out Rect left, out Rect right))
                return;
            if (DrawRoundButton(left, "←"))
                RotateFurniture(-1);
            if (DrawRoundButton(right, "→"))
                RotateFurniture(1);
        }

        private bool DrawRoundButton(Rect rect, string arrow)
        {
            arrowStyle ??= MakeLabel(26, FontStyle.Bold, TextAnchor.MiddleCenter);
            bool hover = rect.Contains(Event.current.mousePosition);
            float radius = rect.width * 0.5f;
            Fill(new Rect(rect.x, rect.y + 2f, rect.width, rect.height), new Color(0f, 0f, 0f, 0.35f), radius);
            Fill(rect, Ink, radius);
            Rect inner = new Rect(rect.x + 3f, rect.y + 3f, rect.width - 6f, rect.height - 6f);
            Fill(inner, hover ? Color.Lerp(Gold, Color.white, 0.15f) : Gold, inner.width * 0.5f);
            DrawLabel(new Rect(rect.x, rect.y - 2f, rect.width, rect.height), arrow, arrowStyle, Ink);
            return GUI.Button(rect, GUIContent.none, GUIStyle.none);
        }

        // Seçili mobilyayı ya da katalogda seçili kartı 90° döndürür.
        // step: +1 saat yönüne, -1 saat yönünün tersine (bu kamera açısından bakınca).
        private void RotateFurniture(int step)
        {
            if (!shopOpen || category != ShopCategory.Furniture || activeFinish == -1 ||
                (!selectedFurniture.HasValue && !activeFinish.HasValue))
                return;

            furnitureDirection = ((furnitureDirection + step) % 4 + 4) % 4;
            if (selectedFurniture is Vector3Int cell)
                furniture?.Rotate(cell, furnitureDirection);
            shopMessage = null;
        }

        private bool TryGetMapPoint(Vector2 pointer, out Ray ray, out float distance)
        {
            ray = default;
            distance = 0f;
            if (grid == null || view == null || !view.pixelRect.Contains(pointer))
                return false;

            ray = view.ScreenPointToRay(pointer);
            return new Plane(Vector3.forward, ground.bounds.center).Raycast(ray, out distance);
        }

        private Renderer GetShopSurface(Ray ray, float distance, Vector3 point, out Vector3 surfaceHit)
        {
            Renderer surface = null;
            foreach (Renderer wall in shopWalls)
            {
                if (!IsVisible(wall) || !wall.bounds.IntersectRay(ray, out float hit) || hit >= distance)
                    continue;
                surface = wall;
                distance = hit;
            }
            if (surface == null && point.x >= floorRectangle.x && point.x < floorRectangle.z &&
                point.y >= floorRectangle.y && point.y < floorRectangle.w)
                surface = shopFloor;

            surfaceHit = ray.GetPoint(distance);
            return surface;
        }

        private bool TryGetGrassCell(Vector3 point, out Vector3Int cell)
        {
            cell = default;
            Material material = ground.sharedMaterial;
            Bounds bounds = ground.bounds;
            Vector3 min = bounds.min;
            Vector3 max = bounds.max;
            if (material == null || point.x < min.x || point.x >= max.x || point.y < min.y || point.y >= max.y)
                return false;

            // Aynı yol merkezleri ve genişlikler zemin shader'ında da kullanılır.
            Vector3 parcel = point - grid.transform.position;
            Vector4 outer = material.GetVector(OuterRoadCenters);
            Vector4 roadsX = material.GetVector(RoadCentersX);
            Vector4 roadsY = material.GetVector(RoadCentersY);
            float xDistance = DistanceToRoad(parcel.x, roadsX, outer.x, outer.y);
            float yDistance = DistanceToRoad(parcel.y, roadsY, outer.z, outer.w);
            float grassEdge = material.GetFloat(RoadHalfWidth) + material.GetFloat(SidewalkWidth);
            if (parcel.x >= roadsX.y && parcel.x < roadsX.z && parcel.y >= roadsY.y && parcel.y < roadsY.z)
                grassEdge = Mathf.Ceil(grassEdge);
            if (Mathf.Min(xDistance, yDistance) < grassEdge)
                return false;

            cell = grid.WorldToCell(new Vector3(point.x, point.y, bounds.center.z));
            return true;
        }

        private Vector4 ReadFloorRectangle()
        {
            if (!IsVisible(shopFloor))
                return Vector4.zero;

            Bounds bounds = shopFloor.bounds;
            return new Vector4(bounds.min.x, bounds.min.y, bounds.max.x, bounds.max.y);
        }

        private void SelectShopSurface(Renderer surface, Vector3 point)
        {
            Vector3Int? parcel = surface != null && surface == shopFloor
                ? grid.WorldToCell(new Vector3(point.x, point.y, ground.bounds.center.z))
                : null;
            ShopWallSurface wall = surface != null ? surface.GetComponent<ShopWallSurface>() : null;
            int? wallSection = wall != null ? wall.SectionAt(point) : null;
            if (SelectedShopSurface == surface && SelectedFloorParcel == parcel && SelectedWallSection == wallSection)
                return;

            if (SelectedFloorParcel.HasValue)
                ApplyFloorHighlight(null);
            if (selectedWall != null)
                selectedWall.Highlight(null);

            SelectedShopSurface = surface;
            SelectedFloorParcel = parcel;
            SelectedWallSection = wallSection;
            selectedWall = wall;
            if (parcel.HasValue)
                ApplyFloorHighlight(parcel);
            if (wall != null)
                wall.Highlight(wallSection);
        }

        private void ApplyFloorHighlight(Vector3Int? parcel)
        {
            if (shopFloor == null)
                return;

            shopFloor.GetPropertyBlock(properties);
            Vector4 marker = Vector4.zero;
            if (parcel.HasValue)
            {
                Vector3 origin = grid.CellToWorld(parcel.Value);
                marker = new Vector4(origin.x, origin.y, 0f, 1f);
            }
            properties.SetVector(SelectedParcelRect, marker);
            shopFloor.SetPropertyBlock(properties);
        }

        private static float ShopScale => Mathf.Min(Mathf.Max(0.75f, Screen.height / 900f), Screen.width / 590f);
        private static Rect PaintPanel => new Rect(16f, Screen.height / ShopScale - 354f, 558f, 338f);
        private static Rect ShopButton => new Rect(16f, Screen.height / ShopScale - 62f, 186f, 46f);

        private static readonly Color Ink = new Color(0.14f, 0.12f, 0.10f);
        private static readonly Color Cream = new Color(0.97f, 0.91f, 0.81f);
        private static readonly Color Gold = new Color(0.90f, 0.70f, 0.39f);
        private static readonly Color Card = new Color(0.24f, 0.20f, 0.16f);

        private void CloseShop()
        {
            StopFurnitureMove();
            shopOpen = false;
            activeFinish = null;
            selectedFurniture = null;
            shopMessage = null;
        }

        private void OnGUI()
        {
            if (!Application.IsPlaying(gameObject))
                return;

            titleStyle ??= MakeLabel(23, FontStyle.Bold, TextAnchor.MiddleLeft);
            detailStyle ??= MakeLabel(13, FontStyle.Normal, TextAnchor.MiddleLeft);
            cardStyle ??= MakeLabel(12, FontStyle.Bold, TextAnchor.MiddleCenter);

            Matrix4x4 previousMatrix = GUI.matrix;
            GUIUtility.ScaleAroundPivot(Vector2.one * ShopScale, Vector2.zero);
            if (shopOpen)
            {
                finishPreviews ??= Resources.Load<Texture2D>("KaplamaKatalogu");
                DrawCatalog();
                DrawRotateButtons();
            }
            else if (DrawControl(ShopButton, "Kaplama Dükkânı", Gold, Ink))
            {
                category = SelectedWallSection.HasValue ? ShopCategory.Walls : ShopCategory.Floors;
                shopOpen = true;
            }
            GUI.matrix = previousMatrix;
        }

        private void DrawCatalog()
        {
            Rect panel = PaintPanel;
            Fill(panel, Ink, 12f);
            GUI.BeginGroup(panel);
            DrawLabel(new Rect(17, 11, 380, 34), "Kaplama Dükkânı", titleStyle, Cream);
            if (DrawControl(new Rect(462, 15, 78, 28), "Kapat", Card, Cream))
                CloseShop();

            DrawCategory(new Rect(17, 52, 169, 32), "Zemin", ShopCategory.Floors);
            DrawCategory(new Rect(194, 52, 169, 32), "Duvar", ShopCategory.Walls);
            DrawCategory(new Rect(371, 52, 169, 32), "Mobilya", ShopCategory.Furniture);

            if (category == ShopCategory.Furniture)
            {
                DrawFurniture();
                GUI.EndGroup();
                return;
            }

            bool floorCategory = category == ShopCategory.Floors;
            var finishes = floorCategory ? FloorFinishes : WallFinishes;
            for (int i = 0; i < finishes.Length; i++)
                DrawFinishCard(new Rect(17 + i % 5 * 106, 96 + i / 5 * 91, 99, 83), finishes[i], i);

            Fill(new Rect(17, 282, 523, 1), Card);
            string hint = activeFinish switch
            {
                null => "Uygulamak için önce bir kaplama seç.",
                -1 => "Bir parçaya tıklayarak ilk görünümüne döndür.",
                int index => finishes[index].Name + (floorCategory ? " · Zemin parseline tıkla." : " · Duvar bölümüne tıkla.")
            };
            DrawLabel(new Rect(17, 292, 385, 30), hint, detailStyle, Cream);
            bool resetting = activeFinish == -1;
            if (DrawControl(new Rect(436, 292, 104, 30), "Varsayılan", resetting ? Gold : Card, resetting ? Ink : Cream))
                activeFinish = -1;
            GUI.EndGroup();
        }

        private void DrawCategory(Rect rect, string text, ShopCategory next)
        {
            bool selected = category == next;
            if (DrawControl(rect, text, selected ? Gold : Card, selected ? Ink : Cream) && !selected)
            {
                StopFurnitureMove();
                category = next;
                activeFinish = null;
                selectedFurniture = null;
                shopMessage = null;
                if (category == ShopCategory.Furniture)
                    furniturePreviews ??= Resources.Load<Texture2D>("Mobilyalar/MobilyaKatalogu");
            }
        }

        private void DrawFurniture()
        {
            for (int index = 0; index < FurnitureNames.Length; index++)
            {
                Rect card = new Rect(17 + index * 266, 96, 256, 142);
                bool selected = activeFinish == index;
                Fill(card, selected ? Gold : Card, 7f);
                Rect preview = new Rect(card.x + 4, card.y + 4, card.width - 8, 106);
                if (furniturePreviews != null)
                    GUI.DrawTextureWithTexCoords(preview, furniturePreviews,
                        new Rect(index * 0.5f + 0.001f, 0.002f, 0.498f, 0.996f));
                DrawLabel(new Rect(card.x, card.y + 115, card.width, 23),
                          FurnitureNames[index] + "  ·  1×1", cardStyle, selected ? Ink : Cream);
                if (GUI.Button(card, GUIContent.none, GUIStyle.none))
                {
                    StopFurnitureMove();
                    activeFinish = index;
                    selectedFurniture = null;
                    shopMessage = null;
                }
            }

            DrawLabel(new Rect(17, 246, 220, 27), "Yön  " + FurnitureDirections[furnitureDirection],
                      detailStyle, Cream);
            Fill(new Rect(17, 282, 523, 1), Card);
            string hint = shopMessage ?? (movingFurniture ? "Bırakmak için boş parsele tıkla. Esc iptal eder." : activeFinish switch
            {
                null => "Mobilyayı taşımak için çift tıkla.",
                -1 => "Kaldırmak istediğin mobilyaya tıkla.",
                _ => "Yerleştirmek için boş bir parsele tıkla."
            });
            DrawLabel(new Rect(17, 292, 385, 30), hint, detailStyle, Cream);
            bool removing = activeFinish == -1;
            if (DrawControl(new Rect(436, 292, 104, 30), "Kaldır", removing ? Gold : Card, removing ? Ink : Cream))
            {
                StopFurnitureMove();
                activeFinish = -1;
                selectedFurniture = null;
                shopMessage = null;
            }
        }

        private void DrawFinishCard(Rect rect, (string Name, Color Color) finish, int index)
        {
            bool selected = activeFinish == index;
            Fill(rect, selected ? Gold : Card, 7f);
            Rect preview = new Rect(rect.x + 4, rect.y + 4, rect.width - 8, 52);
            if (finishPreviews != null)
            {
                float column = 1f / FloorFinishes.Length;
                var uv = new Rect(index * column + 0.001f, (category == ShopCategory.Floors ? 0.5f : 0f) + 0.006f,
                                  column - 0.002f, 0.488f);
                GUI.DrawTextureWithTexCoords(preview, finishPreviews, uv);
            }
            else
            {
                Color tone = finish.Color;
                tone.a = 1f;
                Fill(preview, tone, 3f);
            }
            DrawLabel(new Rect(rect.x + 2, rect.y + 58, rect.width - 4, 21), finish.Name, cardStyle,
                      selected ? Ink : Cream);
            if (GUI.Button(rect, GUIContent.none, GUIStyle.none))
                activeFinish = index;
        }

        private bool DrawControl(Rect rect, string text, Color background, Color foreground)
        {
            if (rect.Contains(Event.current.mousePosition))
                background = Color.Lerp(background, Color.white, 0.09f);
            Fill(rect, background, 6f);
            DrawLabel(rect, text, cardStyle, foreground);
            return GUI.Button(rect, GUIContent.none, GUIStyle.none);
        }

        private static void Fill(Rect rect, Color color, float radius = 0f)
        {
            GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0f, color, 0f, radius);
        }

        private static GUIStyle MakeLabel(int size, FontStyle font, TextAnchor anchor) =>
            new GUIStyle(GUI.skin.label) { fontSize = size, fontStyle = font, alignment = anchor, padding = new RectOffset() };

        private static void DrawLabel(Rect rect, string text, GUIStyle style, Color color)
        {
            style.normal.textColor = color;
            GUI.Label(rect, text, style);
        }

        private void PaintSelection(Color? color)
        {
            if (!SelectedFloorParcel.HasValue)
            {
                selectedWall.SetSectionColor(SelectedWallSection.Value, color);
                return;
            }

            Bounds bounds = shopFloor.bounds;
            Vector3Int origin = grid.WorldToCell(bounds.min + new Vector3(0.01f, 0.01f));
            Vector3Int parcel = SelectedFloorParcel.Value - origin;
            if (floorPaint == null)
            {
                if (!color.HasValue)
                    return;

                int width = Mathf.RoundToInt(bounds.size.x);
                int depth = Mathf.RoundToInt(bounds.size.y);
                floorPaint = new Texture2D(width, depth, TextureFormat.RGBA32, false)
                {
                    filterMode = FilterMode.Point,
                    wrapMode = TextureWrapMode.Clamp
                };
                floorPaint.SetPixels32(new Color32[width * depth]);
                shopFloor.GetPropertyBlock(properties);
                properties.SetTexture(FloorPaint, floorPaint);
                properties.SetVector(FloorPaintSize, new Vector4(width, depth, 0f, 0f));
                shopFloor.SetPropertyBlock(properties);
            }

            floorPaint.SetPixel(parcel.x, parcel.y, color ?? Color.clear);
            floorPaint.Apply(false);
        }

        private void OnDestroy()
        {
            if (floorPaint != null)
                Destroy(floorPaint);
        }

        private void ApplyGround()
        {
            if (ground == null || grid == null)
                return;

            ground.GetPropertyBlock(properties);
            properties.SetVector(ParcelOrigin, grid.transform.position);
            properties.SetVector(ShopFloorRect, floorRectangle);
            properties.SetVector(HoverCell, HighlightVector(hovered));
            properties.SetVector(SelectedCell, HighlightVector(SelectedParcel));
            ground.SetPropertyBlock(properties);
        }

        private static Vector4 HighlightVector(Vector3Int? cell) =>
            cell.HasValue ? new Vector4(cell.Value.x, cell.Value.y, 0f, 1f) : Vector4.zero;

        private static bool IsVisible(Renderer renderer) =>
            renderer != null && renderer.enabled && renderer.gameObject.activeInHierarchy;

        private static float DistanceToRoad(float coordinate, Vector4 centers, float outerA, float outerB) =>
            Mathf.Min(Mathf.Min(Mathf.Abs(coordinate - outerA), Mathf.Abs(coordinate - outerB)),
                Mathf.Min(Mathf.Min(Mathf.Abs(coordinate - centers.x), Mathf.Abs(coordinate - centers.y)),
                    Mathf.Min(Mathf.Abs(coordinate - centers.z), Mathf.Abs(coordinate - centers.w))));
    }
}
