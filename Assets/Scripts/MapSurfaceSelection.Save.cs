using System;
using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    public sealed partial class MapSurfaceSelection
    {
        [Serializable]
        private sealed class ShopLayout
        {
            public int floorWidth;
            public int floorDepth;
            public Color32[] floor;
            public WallLayout[] walls;
            public FurnitureLayout[] furniture;
            public int[] storage;
            public DoorLayout[] doors;
            public DecorItem[] decor;
        }

        [Serializable]
        private struct DoorLayout
        {
            public string wall;
            public int section;
            public int style;
        }

        [Serializable]
        private struct WallLayout
        {
            public string name;
            public Color32[] paint;
        }

        [Serializable]
        private struct FurnitureLayout
        {
            public int x;
            public int y;
            public int product;
            public int direction;
        }

        private bool layoutInitialized;
        private string LayoutKey => "Mahalle.Kiraathane.Yerlesim.v1:" + gameObject.scene.path;

        private void CaptureRunningLayout()
        {
            layoutInitialized = true;
            if (shopFloor == null || grid == null)
                return;

            // A script can be imported into an existing Play session after Start already ran.
            FindFurniture(false);
            if (floorPaint != null || (furniture != null && furniture.Placed.Count > 0) ||
                Array.Exists(shopWalls, wall => wall != null && wall.GetComponent<ShopWallSurface>()?.ReadPaint() != null))
                SaveLayout();
        }

        private void SaveLayout()
        {
            if (shopFloor == null || grid == null)
                return;

            var walls = new List<WallLayout>();
            foreach (Renderer wall in shopWalls)
            {
                var paint = wall != null ? wall.GetComponent<ShopWallSurface>()?.ReadPaint() : null;
                if (paint != null)
                    walls.Add(new WallLayout { name = wall.name, paint = paint });
            }

            var items = new List<FurnitureLayout>();
            if (furniture != null)
            {
                foreach (var entry in furniture.Placed)
                {
                    if (entry.Value == null)
                        continue;
                    items.Add(new FurnitureLayout
                    {
                        x = entry.Key.x,
                        y = entry.Key.y,
                        product = ShopFurniturePlacement.DesignOf(entry.Value),
                        direction = ShopFurniturePlacement.DirectionOf(entry.Value)
                    });
                }
            }

            var doors = new List<DoorLayout>();
            foreach (var door in Doors)
                doors.Add(new DoorLayout { wall = door.name, section = door.Section, style = door.Style });
            var layout = new ShopLayout
            {
                floorWidth = floorPaint != null ? floorPaint.width : 0,
                floorDepth = floorPaint != null ? floorPaint.height : 0,
                floor = floorPaint != null ? floorPaint.GetPixels32() : null,
                walls = walls.ToArray(),
                doors = doors.ToArray(),
                decor = decorations.ToArray(),
                furniture = items.ToArray(),
                storage = storedFurniture
            };
            PlayerPrefs.SetString(LayoutKey, JsonUtility.ToJson(layout));
            PlayerPrefs.Save();
        }

        private void RestoreLayout()
        {
            layoutInitialized = true;
            if (shopFloor == null || grid == null || !PlayerPrefs.HasKey(LayoutKey))
                return;

            ShopLayout layout;
            try
            {
                layout = JsonUtility.FromJson<ShopLayout>(PlayerPrefs.GetString(LayoutKey));
            }
            catch (ArgumentException)
            {
                Debug.LogWarning("Kıraathane yerleşim kaydı okunamadı.", this);
                return;
            }
            if (layout == null)
                return;
            // Older saves have no door list and retain the original scene entrance.
            if (layout.doors != null && Entrance)
            {
                var original = new List<ShopDoor>(Doors);
                var restored = new HashSet<ShopDoor>();
                foreach (var item in layout.doors)
                {
                    var target = Array.Find(shopWalls, r => r && r.name == item.wall);
                    if (!target || !target.TryGetComponent(out ShopWallSurface surface)) continue;
                    var door = original[0].Install(surface,item.section,item.style);
                    if (door) restored.Add(door);
                }
                if (restored.Count > 0)
                    foreach (var door in original)
                        if (!restored.Contains(door)) door.Uninstall();
            }

            Bounds bounds = shopFloor.bounds;
            int width = Mathf.RoundToInt(bounds.size.x);
            int depth = Mathf.RoundToInt(bounds.size.y);
            if (layout.floorWidth == width && layout.floorDepth == depth && layout.floor?.Length == width * depth)
                CreateFloorPaint(width, depth, layout.floor);

            foreach (WallLayout wall in layout.walls ?? Array.Empty<WallLayout>())
            {
                Renderer renderer = Array.Find(shopWalls, candidate => candidate != null && candidate.name == wall.name);
                if (renderer == null || !renderer.TryGetComponent(out ShopWallSurface surface) || wall.paint == null)
                    continue;
                for (int section = 0; section < wall.paint.Length; section++)
                {
                    if (wall.paint[section].a != 0)
                        surface.SetSectionColor(section, wall.paint[section]);
                }
            }

            RestoreDecor(layout.decor);
            if (layout.storage != null)
            {
                for (int index = 0; index < Mathf.Min(storedFurniture.Length, layout.storage.Length); index++)
                    storedFurniture[index] = Mathf.Max(0, layout.storage[index]);
            }

            if (layout.furniture == null)
                return;

            FindFurniture(layout.furniture.Length > 0);
            if (furniture == null)
                return;

            furniture.PrepareLayoutRestore();
            int floorLayer = grid.WorldToCell(bounds.center).z;
            // Restore single-cell items first so a legacy one-cell stove cannot replace them.
            Array.Sort(layout.furniture, (a, b) => (a.product == 2).CompareTo(b.product == 2));
            foreach (FurnitureLayout item in layout.furniture)
            {
                var cell = new Vector3Int(item.x, item.y, floorLayer);
                Vector3 center = grid.GetCellCenterWorld(cell);
                center.z = bounds.center.z;
                if (!bounds.Contains(center) || item.product < 0 || item.product >= FurnitureNames.Length)
                    continue;
                string issue = furniture.Place(FurniturePrefab(item.product), cell, bounds.center.z, Mathf.Clamp(item.direction, 0, 3),
                    restoring: true, stove: item.product == 2, design:item.product);
                if (issue != null && item.product == 2)
                {
                    storedFurniture[2]++;
                    Notify("İki parsel sığmayan çay ocağı depoya alındı.");
                }
            }
            furniture.FinishLayoutRestore();
        }

        private void CreateFloorPaint(int width, int depth, Color32[] colors)
        {
            floorPaint = new Texture2D(width, depth, TextureFormat.RGBA32, false)
            {
                filterMode = FilterMode.Point,
                wrapMode = TextureWrapMode.Clamp
            };
            floorPaint.SetPixels32(colors);
            floorPaint.Apply(false);
            shopFloor.GetPropertyBlock(properties);
            properties.SetTexture(FloorPaint, floorPaint);
            properties.SetVector(FloorPaintSize, new Vector4(width, depth, 0f, 0f));
            shopFloor.SetPropertyBlock(properties);
        }
    }
}
