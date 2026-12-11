using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    public sealed class ShopFurniturePlacement : MonoBehaviour
    {
        private const float FurnitureScale = 0.75f;
        private Grid grid;
        private readonly Dictionary<Vector3Int, BoxCollider> placed = new();
        private MainCharacterMovement actor;
        internal IReadOnlyDictionary<Vector3Int, BoxCollider> Placed => placed;

        private void OnEnable()
        {
            grid = GetComponentInParent<Grid>();
            actor = FindAnyObjectByType<MainCharacterMovement>();
            placed.Clear();
            if (grid == null)
                return;

            foreach (BoxCollider item in GetComponentsInChildren<BoxCollider>())
            {
                Vector3Int cell = grid.WorldToCell(item.transform.position);
                placed[cell] = item;
                actor?.AddObstacle(item);
                Rotate(cell, DirectionOf(item));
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

        public string Place(GameObject prefab, Vector3Int cell, float floorHeight, int direction = 0)
        {
            if (placed.ContainsKey(cell))
                return "Bu parsel dolu.";
            if (prefab == null)
                return "Mobilya yüklenemedi.";
            if (grid == null)
                return "Mobilya alanının parsel ızgarası bulunamadı.";

            Vector3 center = grid.GetCellCenterWorld(cell);
            center.z = floorHeight;
            if (actor != null && actor.OverlapsParcel(center))
                return "Karakter bu parsele çok yakın.";

            GameObject item = Instantiate(prefab, center, Quaternion.identity, transform);
            item.name = prefab.name;
            BoxCollider collider = item.GetComponent<BoxCollider>();
            placed.Add(cell, collider);
            actor?.AddObstacle(collider);
            Rotate(cell, direction);
            return null;
        }

        public string Move(Vector3Int from, Vector3Int to)
        {
            if (!placed.TryGetValue(from, out BoxCollider item))
                return "Taşınacak mobilya bulunamadı.";
            if (from == to)
            {
                RestorePreview(from);
                return null;
            }
            if (placed.ContainsKey(to))
                return "Bu parsel dolu.";

            Vector3 center = grid.GetCellCenterWorld(to);
            center.z = item.transform.position.z;
            if (actor != null && actor.OverlapsParcel(center))
                return "Karakter bu parsele çok yakın.";

            RestorePreview(from);
            placed.Remove(from);
            placed.Add(to, item);
            item.transform.position = center;
            Physics.SyncTransforms();
            return null;
        }

        public void PreviewPosition(Vector3Int cell, Vector3 point)
        {
            if (placed.TryGetValue(cell, out BoxCollider item) &&
                item.transform.Find("Görünüm") is Transform body)
                body.position = new Vector3(point.x, point.y, item.transform.position.z);
        }

        public void RestorePreview(Vector3Int cell)
        {
            if (placed.TryGetValue(cell, out BoxCollider item) &&
                item.transform.Find("Görünüm") is Transform body)
                body.localPosition = Vector3.zero;
        }

        public void Rotate(Vector3Int cell, int direction)
        {
            if (!placed.TryGetValue(cell, out BoxCollider item))
                return;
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
            }

            body.localRotation = Quaternion.AngleAxis(direction * 90f, Vector3.forward);
            body.localScale = Vector3.one * FurnitureScale;
            float height = body.GetComponent<MeshFilter>().sharedMesh.bounds.max.z * FurnitureScale;
            item.size = new Vector3(1, 1, height);
            item.center = new Vector3(0, 0, height * 0.5f);
        }

        internal static int DirectionOf(BoxCollider item) =>
            item.transform.Find("Görünüm") is Transform body ? Mathf.RoundToInt(body.localEulerAngles.z / 90f) % 4 : 0;

        public string Remove(Vector3Int cell)
        {
            if (!placed.Remove(cell, out BoxCollider item))
                return "Bu parselde mobilya yok.";

            actor?.RemoveObstacle(item);
            Destroy(item.gameObject);
            return null;
        }
    }
}
