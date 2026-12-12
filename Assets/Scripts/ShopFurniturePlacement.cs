using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    public sealed class ShopFurniturePlacement : MonoBehaviour
    {
        private const float ChairScale = .86f;
        internal const float TableScale = .99f;
        private static readonly Vector3 ChairSeatContact = new Vector3(0f, -.046f, .451f);
        private static readonly int OccupantShadow = Shader.PropertyToID("_OccupantShadow");
        private Grid grid;
        private readonly Dictionary<Vector3Int, BoxCollider> placed = new();
        private MainCharacterMovement actor;
        private MapSurfaceSelection map;
        internal bool InService { get; set; }
        internal IReadOnlyDictionary<Vector3Int, BoxCollider> Placed => placed;

        private void OnEnable()
        {
            grid = GetComponentInParent<Grid>();
            actor = FindAnyObjectByType<MainCharacterMovement>();
            map = grid != null ? grid.GetComponentInChildren<MapSurfaceSelection>() : null;
            placed.Clear();
            if (grid == null)
                return;

            foreach (BoxCollider item in GetComponentsInChildren<BoxCollider>())
            {
                if (item.transform.parent != transform) continue;
                Vector3Int cell = grid.WorldToCell(item.transform.position);
                placed[cell] = item;
                actor?.AddObstacle(item);
                if (ProductOf(item)!=2 && item.transform.Find("Görünüm") is Transform body)
                    CafeModels.Apply(body,DesignOf(item));
                ApplyOrientation(item, DirectionOf(item));
            }
        }

        public Vector3Int? HitCell(Ray ray, float floorDistance)
        {
            Vector3Int? cell = null;
            foreach (var entry in placed)
            {
                if (entry.Value.bounds.IntersectRay(ray, out float hit) && hit < floorDistance)
                {
                    cell = entry.Key;
                    floorDistance = hit;
                }
            }
            return cell;
        }

        // Store only the anchor in saves. Both cells resolve to the same collider.
        internal bool TryGetAt(Vector3Int cell, out BoxCollider item)
        {
            if (placed.TryGetValue(cell, out item))
                return true;
            foreach (var entry in placed)
            {
                if (entry.Value.size.x <= 1 && entry.Value.size.y <= 1)
                    continue;
                if (entry.Key + Vector3Int.RoundToInt(new Vector3(entry.Value.center.x, entry.Value.center.y) * 2f) != cell)
                    continue;
                item = entry.Value;
                return true;
            }
            return false;
        }

        internal static Vector3Int Extension(int direction) => direction switch
        {
            0 => Vector3Int.right, 1 => Vector3Int.up, 2 => Vector3Int.left, _ => Vector3Int.down
        };

        internal string CheckSpace(Vector3Int cell, bool stove, int direction, BoxCollider ignore, bool restoring)
        {
            for (int i = 0; i < (stove ? 2 : 1); i++)
            {
                Vector3Int part = cell + Extension(direction) * i;
                if (TryGetAt(part, out var other) && other != ignore)
                    return "Bu parsel dolu.";
                Vector3 center = grid.GetCellCenterWorld(part);
                if (map != null && !map.IsOnFloor(center))
                    return "Mobilyanın tamamı içeride olmalı.";
                if ((!restoring || stove) && map != null && map.BlocksDoor(center))
                    return "Kapının önü boş kalmalı.";
                if (!restoring && actor != null && actor.OverlapsParcel(center))
                    return "Karakter bu parsele çok yakın.";
            }
            return null;
        }

        public string Place(GameObject prefab, Vector3Int cell, float floorHeight, int direction = 0, bool restoring = false, bool stove = false, int design = -1)
        {
            if (InService)
                return "Önce servisi bitir.";
            if (placed.ContainsKey(cell))
                return "Bu parsel dolu.";
            if (prefab == null)
                return "Mobilya yüklenemedi.";
            if (grid == null)
                return "Mobilya alanının parsel ızgarası bulunamadı.";

            Vector3 center = grid.GetCellCenterWorld(cell);
            center.z = floorHeight;
            string issue = CheckSpace(cell, stove, direction, null, restoring);
            if (issue != null)
                return issue;

            GameObject item = Instantiate(prefab, center, Quaternion.identity, transform);
            item.name = prefab.name;
            BoxCollider collider = item.GetComponent<BoxCollider>();
            if (stove)
            {
                item.name = "Çay Ocağı";
                item.AddComponent<TeaStove>();
            }
            else
            {
                int id=design<0 ? ProductOf(collider) : design;
                item.AddComponent<FurnitureDesign>().index=id;
                item.name=CafeModels.Names[id];
            }
            placed.Add(cell, collider);
            actor?.AddObstacle(collider);
            ApplyOrientation(collider, direction);
            return null;
        }

        public string Move(Vector3Int from, Vector3Int to)
        {
            if (!placed.TryGetValue(from, out BoxCollider item))
                return "Taşınacak mobilya bulunamadı.";
            if (InService)
                return "Önce servisi bitir.";
            int direction = DirectionOf(item);
            string issue = CheckSpace(to, ProductOf(item) == 2, direction, item, false);
            if (issue != null)
                return issue;

            Vector3 center = grid.GetCellCenterWorld(to);
            center.z = item.transform.position.z;
            placed.Remove(from);
            placed.Add(to, item);
            item.transform.position = center;
            ApplyOrientation(item, direction);
            Physics.SyncTransforms();
            return null;
        }

        public void PreviewPosition(Vector3Int cell, Vector3 point)
        {
            if (placed.TryGetValue(cell, out BoxCollider item) &&
                item.transform.Find("Görünüm") is Transform body)
                body.position = new Vector3(point.x, point.y, item.transform.position.z) + Offset(item, DirectionOf(item));
        }

        public void RestorePreview(Vector3Int cell)
        {
            if (placed.TryGetValue(cell, out BoxCollider item) &&
                item.transform.Find("Görünüm") is Transform body)
                body.localPosition = Offset(item, DirectionOf(item));
        }

        private static Vector3 Offset(BoxCollider item, int direction) =>
            ProductOf(item) == 2 ? (Vector3)Extension(direction) * .5f : Vector3.zero;

        public string Rotate(Vector3Int cell, int direction, bool preview = false)
        {
            if (!placed.TryGetValue(cell, out BoxCollider item) || InService)
                return "Mobilya seçilemedi.";
            if (!preview && ProductOf(item) == 2)
            {
                string issue = CheckSpace(cell, true, direction, item, false);
                if (issue != null)
                    return issue;
            }
            ApplyOrientation(item, direction, preview);
            return null;
        }

        private static void ApplyOrientation(BoxCollider item, int direction, bool preview = false)
        {
            Transform body = item.transform.Find("Görünüm");
            if (body == null)
            {
                var renderer = item.GetComponent<MeshRenderer>();
                var mesh = item.GetComponent<MeshFilter>().sharedMesh;
                body = new GameObject("Görünüm").transform;
                body.SetParent(item.transform, false);
                body.gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
                body.gameObject.AddComponent<MeshRenderer>().sharedMaterials = renderer.sharedMaterials;
                renderer.enabled = false;
                if (item.TryGetComponent(out TeaStove stove))
                    stove.Build(body, renderer.sharedMaterial);
                else CafeModels.Apply(body,DesignOf(item));
            }

            // The mesh faces local +Y. Snap its rotation to the parcel grid axes.
            float angle = IsChair(item) ? 180f - direction * 90f : direction * 90f;
            body.localRotation = Quaternion.AngleAxis(angle, Vector3.forward);
            bool isStove = ProductOf(item) == 2;
            float scale = isStove ? 1f : IsChair(item) ? ChairScale : TableScale;
            body.localScale = Vector3.one * scale;
            if (preview)
                return;
            Vector3 offset = Offset(item, direction);
            body.localPosition = offset;
            float height = isStove ? TeaStove.Height : body.GetComponent<MeshFilter>().sharedMesh.bounds.max.z * scale;
            item.size = new Vector3(1f + Mathf.Abs(offset.x * 2f), 1f + Mathf.Abs(offset.y * 2f), height);
            item.center = offset + Vector3.forward * (height * .5f);
        }

        internal static int DirectionOf(BoxCollider item)
        {
            if (item.transform.Find("Görünüm") is not Transform body)
                return 0;

            float angle = body.localEulerAngles.z;
            if (!IsChair(item))
                return Mathf.RoundToInt(angle / 90f) % 4;
            float turns = (180f - angle) / 90f;
            // Recover the previous direction for chairs still using the old 45-degree offset.
            int direction = Mathf.Abs(turns - Mathf.Round(turns)) > 0.49f ? Mathf.FloorToInt(turns) : Mathf.RoundToInt(turns);
            return (direction + 4) % 4;
        }

        internal static bool IsChair(BoxCollider item) => item != null &&
            item.TryGetComponent(out MeshFilter filter) && filter.sharedMesh != null && filter.sharedMesh.name == "Sandalye";

        internal static int ProductOf(BoxCollider item) =>
            IsChair(item) ? 1 : item.TryGetComponent<TeaStove>(out _) ? 2 : 0;

        internal static int DesignOf(BoxCollider item) =>
            item.TryGetComponent(out FurnitureDesign design) ? design.index : ProductOf(item);

        internal static void Restyle(BoxCollider item,int id)
        {
            if (!item.TryGetComponent(out FurnitureDesign design))
                design=item.gameObject.AddComponent<FurnitureDesign>();
            design.index=id;
            item.name=CafeModels.Names[id];
            CafeModels.Apply(item.transform.Find("Görünüm"),id);
            ApplyOrientation(item,DirectionOf(item));
        }

        internal static Vector3Int Facing(int direction) => direction switch
        {
            0 => Vector3Int.down, 1 => Vector3Int.left, 2 => Vector3Int.up, _ => Vector3Int.right
        };

        // Every seated sprite has its pivot at the point of contact with the cushion.
        internal static Vector3 SeatedSpriteOrigin(BoxCollider chair)
        {
            return chair.transform.Find("Görünüm").TransformPoint(ChairSeatContact);
        }

        internal static void ShadeOccupiedSeat(BoxCollider chair, bool occupied)
        {
            if (chair == null || chair.transform.Find("Görünüm") is not Transform body ||
                !body.TryGetComponent(out MeshRenderer renderer))
                return;

            var properties = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(properties);
            properties.SetVector(OccupantShadow, new Vector4(ChairSeatContact.x, ChairSeatContact.y,
                ChairSeatContact.z, occupied ? 1f : 0f));
            renderer.SetPropertyBlock(properties);
        }

        internal void PrepareLayoutRestore()
        {
            foreach (BoxCollider item in placed.Values)
            {
                actor?.RemoveObstacle(item);
                item.gameObject.SetActive(false);
                Destroy(item.gameObject);
            }
            placed.Clear();
        }

        internal void FinishLayoutRestore()
        {
            Physics.SyncTransforms();
            actor?.KeepSpawnClear(grid);
        }

        public string Remove(Vector3Int cell)
        {
            if (!placed.TryGetValue(cell, out BoxCollider item))
                return "Bu parselde mobilya yok.";
            if (InService)
                return "Önce servisi bitir.";

            placed.Remove(cell);
            actor?.RemoveObstacle(item);
            Destroy(item.gameObject);
            return null;
        }
    }
}
