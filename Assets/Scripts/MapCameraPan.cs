using UnityEngine;

namespace Mahalle
{
    [RequireComponent(typeof(Camera))]
    public sealed class MapCameraPan : MonoBehaviour
    {
        private const int MiddleMouseButton = 2;
        private const float ZoomPerNotch = 0.87f;
        private const float ClosestSize = 4.5f;
        private const float FarthestSize = 35f;
        [SerializeField] private Renderer mapGround;

        private Camera view;
        private MapSurfaceSelection selection;
        private bool dragging;
        private Vector2 previousPointer;

        private void OnEnable()
        {
            view = GetComponent<Camera>();
            selection = mapGround != null ? mapGround.GetComponent<MapSurfaceSelection>() : null;
            dragging = false;
        }

        private void OnApplicationFocus(bool hasFocus)
        {
            if (!hasFocus)
                dragging = false;
        }

        private void LateUpdate()
        {
            if (mapGround == null || (selection != null && selection.TeaOpen))
                return;

            Vector2 pointer = Input.mousePosition;
            bool pointerInside = view.pixelRect.Contains(pointer);
            float scroll = Input.mouseScrollDelta.y;
            if (pointerInside && view.orthographic && scroll != 0f &&
                (selection == null || !selection.RotateFurnitureWithScroll(scroll)))
                Zoom(pointer, scroll);

            if (Input.GetMouseButtonDown(MiddleMouseButton))
            {
                dragging = pointerInside;
                previousPointer = pointer;
                return;
            }

            if (!Input.GetMouseButton(MiddleMouseButton))
                dragging = false;

            if (!dragging || previousPointer == pointer)
                return;

            Pan(previousPointer, pointer);
            previousPointer = pointer;
        }

        private void Pan(Vector2 from, Vector2 to)
        {
            Bounds map = mapGround.bounds;
            var ground = new Plane(Vector3.forward, map.center);
            if (TryProject(ground, view.ScreenPointToRay(from), out Vector3 fromPoint) &&
                TryProject(ground, view.ScreenPointToRay(to), out Vector3 toPoint))
                MoveOnMap(map, ground, fromPoint - toPoint);
        }

        private void Zoom(Vector2 pointer, float scroll)
        {
            float size = view.orthographicSize;
            float nextSize = Mathf.Clamp(size * Mathf.Pow(ZoomPerNotch, scroll), ClosestSize, FarthestSize);
            if (Mathf.Approximately(size, nextSize))
                return;

            Bounds map = mapGround.bounds;
            var ground = new Plane(Vector3.forward, map.center);
            if (!TryProject(ground, view.ScreenPointToRay(pointer), out Vector3 before))
                return;

            view.orthographicSize = nextSize;
            if (TryProject(ground, view.ScreenPointToRay(pointer), out Vector3 after))
                MoveOnMap(map, ground, before - after);
        }

        private void MoveOnMap(Bounds map, Plane ground, Vector3 offset)
        {
            Ray centerRay = view.ViewportPointToRay(new Vector3(0.5f, 0.5f, 0f));
            if (!TryProject(ground, centerRay, out Vector3 centerOnMap))
                return;

            Vector3 target = map.ClosestPoint(centerOnMap + offset);
            transform.position += target - centerOnMap;
        }

        private static bool TryProject(Plane plane, Ray ray, out Vector3 point)
        {
            bool hit = plane.Raycast(ray, out float distance);
            point = hit ? ray.GetPoint(distance) : default;
            return hit;
        }
    }
}
