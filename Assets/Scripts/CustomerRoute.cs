using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    internal sealed class CustomerRoute
    {
        internal readonly List<Vector3> Points = new();
        internal BoxCollider Seat;
        internal BoxCollider Table;
        internal readonly List<BoxCollider> Stoves = new();
        internal const int Outside = 1;
        internal const int Entrance = 2;

        // A shift locks the layout, so each visit can reuse its route on the way out.
        internal string Find(Grid grid, Bounds floor, ShopDoor door, ShopFurniturePlacement furniture, int visit)
        {
            Vector3 inward = door.InsideDirection(floor.center);
            Vector3Int entrance = grid.WorldToCell(door.Threshold + inward * .6f);
            var placed = furniture.Placed;
            if (furniture.TryGetAt(entrance, out _))
                return "Kapının önündeki mobilyayı taşı.";

            Vector3 Center(Vector3Int cell)
            {
                Vector3 center = grid.GetCellCenterWorld(cell);
                center.z = floor.center.z;
                return center;
            }

            var queue = new Queue<Vector3Int>();
            var previous = new Dictionary<Vector3Int, Vector3Int> { [entrance] = entrance };
            var seats = new List<Vector3Int>();
            queue.Enqueue(entrance);
            while (queue.Count > 0)
            {
                Vector3Int cell = queue.Dequeue();
                for (int d = 0; d < 4; d++)
                {
                    Vector3Int next = cell + ShopFurniturePlacement.Facing(d);
                    if (previous.ContainsKey(next) || !floor.Contains(Center(next)))
                        continue;
                    if (!furniture.TryGetAt(next, out var item))
                    {
                        previous.Add(next, cell);
                        queue.Enqueue(next);
                        continue;
                    }

                    switch (ShopFurniturePlacement.ProductOf(item))
                    {
                        case 1:
                            seats.Add(next);
                            previous.Add(next, cell);
                            break;
                        case 2:
                            if (!Stoves.Contains(item))
                                Stoves.Add(item);
                            break;
                    }
                }
            }

            if (Stoves.Count == 0)
                return "Geçişi açık bir yere çay ocağı koy.";
            Vector3Int TableCell(Vector3Int seat) =>
                seat + ShopFurniturePlacement.Facing(ShopFurniturePlacement.DirectionOf(placed[seat]));
            seats.RemoveAll(cell => !placed.TryGetValue(TableCell(cell), out var table) ||
                ShopFurniturePlacement.ProductOf(table) != 0);
            if (seats.Count == 0)
                return "Sandalyeyi bitişik masaya çevir. Geçiş için yer bırak.";

            Vector3Int chosen = seats[visit % seats.Count];
            Seat = placed[chosen];
            Table = placed[TableCell(chosen)];
            Vector3 outside = door.Threshold - inward * 1.06f;
            Points.Add(outside - Vector3.Cross(inward, Vector3.forward) * 2.6f);
            Points.Add(outside);
            for (Vector3Int cell = previous[chosen]; cell != entrance; cell = previous[cell])
                Points.Add(Center(cell));
            Vector3 entryPoint = door.Threshold + inward * Vector3.Dot(Center(entrance) - door.Threshold, inward);
            entryPoint.z = floor.center.z;
            Points.Add(entryPoint);
            Points.Reverse(Entrance, Points.Count - Entrance);
            Points.Add(Center(chosen));
            return null;
        }
    }
}
