using UnityEngine;

namespace Mahalle
{
    [ExecuteAlways, RequireComponent(typeof(MeshRenderer))]
    public sealed partial class MapSurfaceSelection : MonoBehaviour
    {
        private enum ShopCategory { Floors, Walls, Furniture, Doors, Decor }
        private bool WallTool => shopOpen && (category==ShopCategory.Doors || category==ShopCategory.Decor);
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
        private static readonly int StoveOverlay = Shader.PropertyToID("_StoveOverlay");
        private Vector4 stoveMarker;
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
        private static readonly string[] FurnitureNames = CafeModels.Names;
        private static GameObject FurniturePrefab(int product) =>
            Resources.Load<GameObject>(CafeModels.Seat(product) ? "Mobilyalar/Sandalye" : "Mobilyalar/Masa");
        private static readonly string[] FurnitureDirections = { "−Y", "−X", "+Y", "+X" };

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
        private int directionBeforeMove;
        private Vector3Int? movePreviewCell;
        private int[] storedFurniture = new int[FurnitureNames.Length];
        private Vector3Int? contextCell;
        private Vector2 contextPosition;
        private string contextMessage;
        private string shopMessage;
        private Texture2D finishPreviews;
        private readonly Texture2D[] furnitureIcons = new Texture2D[FurnitureNames.Length];
        private int furniturePage;
        private GUIStyle titleStyle;
        private GUIStyle detailStyle;
        private GUIStyle cardStyle;

        internal bool IsOnFloor(Vector3 center) =>
            center.x >= floorRectangle.x && center.x < floorRectangle.z &&
            center.y >= floorRectangle.y && center.y < floorRectangle.w;

        public Vector3Int? SelectedParcel { get; private set; }
        public Renderer SelectedShopSurface { get; private set; }
        public Vector3Int? SelectedFloorParcel { get; private set; }
        public int? SelectedWallSection { get; private set; }

        private void OnEnable()
        {
            decorations ??= new();
            if (Application.IsPlaying(gameObject) && layoutInitialized)
                foreach (var item in decorations)
                    if (!item.visual) DrawOrnament(item);
            // A running scene can retain the old two-product inventory after a script reload.
            if (storedFurniture == null || storedFurniture.Length != FurnitureNames.Length)
                System.Array.Resize(ref storedFurniture, FurnitureNames.Length);
            if (Application.IsPlaying(gameObject))
                cash = PlayerPrefs.GetInt(CashKey, 1000);
            ground = GetComponent<MeshRenderer>();
            properties ??= new MaterialPropertyBlock();
            floorRectangle = ReadFloorRectangle();
            ApplyGround();
        }

        private void OnDisable()
        {
            foreach (var item in decorations)
                if (item.visual) Destroy(item.visual);
            ShowStoveArea(null);
            StopService();
            ReleaseTeaView();
            hovered = null;
            SelectedParcel = null;
            SelectShopSurface(null, default);
            CloseShop();
            ApplyGround();
        }

        private void Start()
        {
            if (Application.IsPlaying(gameObject))
            {
                RestoreLayout();
                FindFurniture(false);
            }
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

            if (!layoutInitialized)
                CaptureRunningLayout();

            if (TeaOpen)
            {
                UpdateTea();
                return;
            }
            if (service != null)
            {
                UpdateService();
                return;
            }

            Vector3Int? nextHover = null;
            Vector3Int? nextSelection = SelectedParcel;
            bool click = Input.GetMouseButtonDown(0);
            bool contextClick = Input.GetMouseButtonDown(1);
            Vector2 pointer = Input.mousePosition;
            Vector2 guiPointer = new Vector2(pointer.x, Screen.height - pointer.y) / ShopScale;
            bool overShop = (shopOpen ? PaintPanel : ShopButton).Contains(guiPointer) ||
                (!shopOpen && ServicePanel.Contains(guiPointer));
            bool contextWasOpen = contextCell.HasValue;
            Vector3Int? stoveHover = null;
            if (contextClick || (click && contextWasOpen && !ContextPanel.Contains(guiPointer)))
                contextCell = null;
            if (click && overShop)
                lastFurnitureClick = null;
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (contextWasOpen)
                    contextCell = null;
                else if (movingFurniture)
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
                if (surface == shopFloor && ((furnitureMode && activeFinish == 2) ||
                    (movingFurniture && selectedFurniture.HasValue &&
                     furniture.Placed.TryGetValue(selectedFurniture.Value, out var sourceItem) &&
                     ShopFurniturePlacement.ProductOf(sourceItem) == 2)))
                {
                    point.z = shopFloor.bounds.center.z;
                    stoveHover = grid.WorldToCell(point);
                }
                Vector3Int? furnitureHit = null;
                if (!movingFurniture && shopFloor != null && (contextClick || (click && (furnitureMode || !shopOpen))))
                {
                    FindFurniture(false);
                    if (furniture != null)
                        furnitureHit = furniture.HitCell(ray, distance);
                }

                if (WallTool && !contextWasOpen)
                {
                    if (surface == shopFloor) surface = null;
                    SelectShopSurface(surface, surfaceHit);
                    if (click)
                    {
                        if (category==ShopCategory.Doors) PlaceDoor();
                        else PlaceDecor();
                    }
                }
                else if (contextClick && furnitureHit is Vector3Int contextTarget)
                {
                    lastFurnitureClick = null;
                    contextCell = contextTarget;
                    contextPosition = guiPointer;
                    contextMessage = null;
                }
                else if (contextWasOpen)
                {
                    nextHover = null;
                }
                else if (movingFurniture && selectedFurniture is Vector3Int source)
                {
                    TrackFurnitureMove(source, point, surface, click);
                }
                else if (click && (furnitureMode || !shopOpen && furnitureHit.HasValue))
                {
                    nextSelection = null;
                    ApplyFurniture(furnitureHit, surface, surfaceHit);
                }
                else if (surface != null)
                {
                    if (click)
                    {
                        lastFurnitureClick = null;
                        nextSelection = null;
                        SelectShopSurface(surface, surfaceHit);
                        bool floorCategory = category == ShopCategory.Floors;
                        if (shopOpen && (floorCategory || category == ShopCategory.Walls) && activeFinish is int finish &&
                            floorCategory == (surface == shopFloor))
                        {
                            var finishes = floorCategory ? FloorFinishes : WallFinishes;
                            PaintSelection(finish >= 0 ? finishes[finish].Color : null);
                            SaveLayout();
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

            ShowStoveArea(stoveHover);
            if (!layoutChanged && nextHover == hovered && nextSelection == SelectedParcel)
                return;
            hovered = nextHover;
            SelectedParcel = nextSelection;
            ApplyGround();
        }

        private void ShowStoveArea(Vector3Int? cell)
        {
            Vector4 marker = Vector4.zero;
            if (cell.HasValue && furniture != null)
            {
                BoxCollider ignore = null;
                if (movingFurniture && selectedFurniture.HasValue)
                    furniture.Placed.TryGetValue(selectedFurniture.Value, out ignore);
                Vector3Int offset = ShopFurniturePlacement.Extension(furnitureDirection);
                Vector3 min = grid.CellToWorld(Vector3Int.Min(cell.Value, cell.Value + offset));
                bool valid = furniture.CheckSpace(cell.Value, true, furnitureDirection, ignore, false) == null;
                marker = new Vector4(min.x, min.y, offset.x == 0 ? 1 : 2, valid ? 1 : -1);
            }
            if (marker == stoveMarker || shopFloor == null)
                return;
            stoveMarker = marker;
            shopFloor.GetPropertyBlock(properties);
            properties.SetVector(StoveOverlay, marker);
            shopFloor.SetPropertyBlock(properties);
        }

        private void TrackFurnitureMove(Vector3Int source, Vector3 point, Renderer surface, bool click)
        {
            furniture.PreviewPosition(source, point);
            point.z = shopFloor.bounds.center.z;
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

            StopFurnitureMove(true);
            selectedFurniture = cell;
            SelectShopSurface(shopFloor, grid.GetCellCenterWorld(cell));
            shopMessage = source == cell ? "Mobilya eski parseline bırakıldı." : "Mobilya taşındı.";
            SaveLayout();
        }

        private bool IsFurnitureDoubleClick(Vector3Int cell)
        {
            float now = Time.unscaledTime;
            bool doubleClick = lastFurnitureClick == cell && now - lastFurnitureClickTime <= FurnitureDoubleClickSeconds;
            lastFurnitureClick = doubleClick ? null : cell;
            lastFurnitureClickTime = now;
            return doubleClick;
        }

        private void StopFurnitureMove(bool committed = false)
        {
            if (movingFurniture && selectedFurniture is Vector3Int source)
            {
                if (!committed)
                {
                    furnitureDirection = directionBeforeMove;
                    furniture?.Rotate(source, furnitureDirection, true);
                    furniture?.RestorePreview(source);
                }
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

            hit.z = shopFloor.bounds.center.z;
            Vector3Int cell = existing ?? grid.WorldToCell(hit);
            if (activeFinish == -1)
            {
                shopMessage = furniture != null ? furniture.Remove(cell) : "Bu parselde mobilya yok.";
                if (shopMessage == null)
                    SaveLayout();
            }
            else if (furniture != null && furniture.Placed.TryGetValue(cell, out BoxCollider placedItem))
            {
                if (activeFinish is int design && design != 2 && ShopFurniturePlacement.ProductOf(placedItem)!=2 &&
                    CafeModels.Seat(design)==ShopFurniturePlacement.IsChair(placedItem) &&
                    design!=ShopFurniturePlacement.DesignOf(placedItem))
                {
                    ShopFurniturePlacement.Restyle(placedItem,design);
                    shopMessage="Model değişti.";
                    SaveLayout();
                    return;
                }
                selectedFurniture = cell;
                activeFinish = null;
                furnitureDirection = ShopFurniturePlacement.DirectionOf(placedItem);
                movingFurniture = IsFurnitureDoubleClick(cell);
                directionBeforeMove = furnitureDirection;
                shopMessage = null;
            }
            else if (activeFinish is int item)
            {
                FindFurniture(true);
                shopMessage = furniture.Place(FurniturePrefab(item), cell, shopFloor.bounds.center.z, furnitureDirection, stove: item == 2, design:item);
                if (shopMessage == null)
                {
                    if (storedFurniture[item] > 0)
                        storedFurniture[item]--;
                    selectedFurniture = cell;
                    SaveLayout();
                }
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

        internal bool RotateFurnitureWithScroll(float scroll)
        {
            bool editingFurniture = shopOpen && category == ShopCategory.Furniture && activeFinish != -1 &&
                (selectedFurniture.HasValue || activeFinish.HasValue);
            if ((!movingFurniture && !editingFurniture) || contextCell.HasValue || Input.GetMouseButton(2))
                return false;

            int notches = Mathf.Max(1, Mathf.RoundToInt(Mathf.Abs(scroll)));
            int delta = scroll > 0 ? notches : -notches;
            furnitureDirection = ((furnitureDirection + delta) % 4 + 4) % 4;
            if (selectedFurniture is Vector3Int cell)
            {
                shopMessage = furniture?.Rotate(cell, furnitureDirection, movingFurniture);
                if (shopMessage != null)
                {
                    furnitureDirection = ((furnitureDirection - delta) % 4 + 4) % 4;
                    return true;
                }
                if (!movingFurniture)
                    SaveLayout();
            }
            shopMessage = null;
            return true;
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
                if (!WallTool &&
                    wall.TryGetComponent(out ShopWallSurface wallSurface) && wallSurface.IsDoorOpeningAt(ray.GetPoint(hit)))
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

        private static float ShopScale => Mathf.Min(Mathf.Max(0.75f, Screen.height / 900f),
            Mathf.Min(Screen.width / 590f, Screen.height / 370f));
        private static Rect PaintPanel => new Rect(16f, Screen.height / ShopScale - 354f, 558f, 338f);
        private static Rect ShopButton => new Rect(16f, Screen.height / ShopScale - 62f, 186f, 46f);
        private Rect ContextPanel => new Rect(
            Mathf.Clamp(contextPosition.x, 8f, Screen.width / ShopScale - 226f),
            Mathf.Clamp(contextPosition.y, 8f, Screen.height / ShopScale - 112f), 218f, 104f);

        private static readonly Color Ink = new Color(0.14f, 0.12f, 0.10f);
        private static readonly Color Cream = new Color(0.97f, 0.91f, 0.81f);
        private static readonly Color Gold = new Color(0.90f, 0.70f, 0.39f);
        private static readonly Color Card = new Color(0.24f, 0.20f, 0.16f);

        private void CloseShop()
        {
            ShowStoveArea(null);
            StopFurnitureMove();
            contextCell = null;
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
            if (TeaOpen)
            {
                DrawTea();
                return;
            }

            Matrix4x4 previousMatrix = GUI.matrix;
            GUIUtility.ScaleAroundPivot(Vector2.one * ShopScale, Vector2.zero);
            bool controlsEnabled = GUI.enabled;
            GUI.enabled = controlsEnabled && !contextCell.HasValue;
            if (!shopOpen && !movingFurniture)
                DrawServicePanel();
            if (service != null)
            {
                GUI.enabled = controlsEnabled;
                GUI.matrix = previousMatrix;
                return;
            }
            if (shopOpen)
            {
                finishPreviews ??= Resources.Load<Texture2D>("KaplamaKatalogu");
                DrawCatalog();
            }
            else if (DrawControl(ShopButton, "Dekorasyon", TeaGreen, Cream))
            {
                category = SelectedWallSection.HasValue ? ShopCategory.Walls : ShopCategory.Floors;
                shopOpen = true;
            }
            GUI.enabled = controlsEnabled;
            if (contextCell is Vector3Int target)
                DrawFurnitureContext(target);
            GUI.matrix = previousMatrix;
        }

        private void DrawFurnitureContext(Vector3Int target)
        {
            if (furniture == null || !furniture.Placed.TryGetValue(target, out BoxCollider item))
            {
                contextCell = null;
                return;
            }

            int product = ShopFurniturePlacement.DesignOf(item);
            Rect panel = ContextPanel;
            Fill(panel, Ink, 9f);
            DrawLabel(new Rect(panel.x + 12f, panel.y + 6f, 194f, 25f), FurnitureNames[product], detailStyle, Cream);
            if (DrawControl(new Rect(panel.x + 10f, panel.y + 34f, 198f, 35f), "Depoya kaldır", Gold, Ink))
            {
                contextMessage = furniture.Remove(target);
                if (contextMessage == null)
                {
                    storedFurniture[product]++;
                    if (selectedFurniture == target)
                        selectedFurniture = null;
                    contextCell = null;
                    SaveLayout();
                }
            }
            if (contextMessage != null)
                DrawLabel(new Rect(panel.x + 12f, panel.y + 72f, 194f, 24f), contextMessage, detailStyle, Cream);
        }

        private void DrawCatalog()
        {
            Rect panel = PaintPanel;
            FramedPanel(panel,Ink);
            GUI.BeginGroup(panel);
            Fill(new Rect(6,6,546,40),TeaGreen,7);
            DrawLabel(new Rect(17, 11, 380, 34), "Dekorasyon", titleStyle, Cream);
            if (DrawControl(new Rect(462, 12, 78, 28), "Kapat", Gold, Ink))
                CloseShop();

            DrawCategory(new Rect(17, 52, 90, 32), "Zemin", ShopCategory.Floors);
            DrawCategory(new Rect(114, 52, 90, 32), "Duvar", ShopCategory.Walls);
            DrawCategory(new Rect(211, 52, 97, 32), "Mobilya", ShopCategory.Furniture);
            DrawCategory(new Rect(315, 52, 90, 32), "Kapılar", ShopCategory.Doors);
            DrawCategory(new Rect(412, 52, 129, 32), "Duvar Dekoru", ShopCategory.Decor);

            if (category == ShopCategory.Decor)
            {
                DrawWallDecor();
                GUI.EndGroup();
                return;
            }

            if (category == ShopCategory.Doors)
            {
                DrawDoors();
                GUI.EndGroup();
                return;
            }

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
                SelectShopSurface(null,default);
                category = next;
                activeFinish = null;
                selectedFurniture = null;
                shopMessage = null;
            }
        }

        private static readonly int[][] FurniturePages = {
            new[]{0,3,4,2}, new[]{1,5,6,7}, new[]{8,9,10,11,12}
        };

        private void DrawFurniture()
        {
            string[] groups={"Masa ve Ocak","Sandalye ve Tabure","Oyun Masaları"};
            for(int i=0;i<groups.Length;i++)
            {
                if(DrawControl(new Rect(17+i*176,91,171,26),groups[i],i==furniturePage?TeaGreen:Card,Cream))
                {
                    StopFurnitureMove();
                    furniturePage=i;
                    activeFinish=null;
                    selectedFurniture=null;
                    shopMessage=null;
                }
            }
            int[] ids=FurniturePages[furniturePage];
            float step=530f/ids.Length;
            for(int i=0;i<ids.Length;i++)
            {
                int index=ids[i];
                Rect card=new Rect(17+i*step,125,step-7,120);
                bool selected=activeFinish==index;
                CatalogCard(card,selected);
                Rect preview=new Rect(card.x+4,card.y+4,card.width-8,88);
                Fill(preview,Cream,5);
                furnitureIcons[index] ??= Resources.Load<Texture2D>(index==2 ? "Mobilyalar/Semaver" : "Mobilyalar/Onizleme/Urun"+index);
                if(furnitureIcons[index]) GUI.DrawTexture(preview,furnitureIcons[index],ScaleMode.ScaleToFit);
                if(storedFurniture[index]>0)
                {
                    Rect badge=new Rect(card.x+5,card.y+5,67,19);
                    Fill(badge,Ink,4);
                    DrawLabel(badge,"Depo  "+storedFurniture[index],cardStyle,Gold);
                }
                DrawLabel(new Rect(card.x,card.y+93,card.width,24),FurnitureNames[index],cardStyle,selected?Ink:Cream);
                if(GUI.Button(card,GUIContent.none,GUIStyle.none))
                {
                    StopFurnitureMove();
                    activeFinish=index;
                    selectedFurniture=null;
                    shopMessage=null;
                }
            }
            string footprint = activeFinish == 2 ? (furnitureDirection % 2 == 0 ? "2×1 yatay" : "1×2 dikey") :
                "Yön  " + FurnitureDirections[furnitureDirection];
            DrawLabel(new Rect(17, 246, 500, 27), footprint + "  ·  Tekerlekle döndür", detailStyle, Cream);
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
            CatalogCard(rect,selected);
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
                CreateFloorPaint(width, depth, new Color32[width * depth]);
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
