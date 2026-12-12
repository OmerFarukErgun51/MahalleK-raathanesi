using System.Collections.Generic;
using UnityEngine;

namespace Mahalle
{
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class MainCharacterMovement : MonoBehaviour
    {
        private enum Direction { Down, Right, Up, Left }

        private static readonly int ContactShadowTop = Shader.PropertyToID("_ContactShadowTop");
        private static readonly int InteriorDepth = Shader.PropertyToID("_InteriorDepth");

        [SerializeField] private Camera view;
        [SerializeField] private Renderer walkableGround;
        [SerializeField] private Renderer shopFloor;
        [SerializeField] private Sprite[] walkDown = System.Array.Empty<Sprite>();
        [SerializeField] private Sprite[] walkRight = System.Array.Empty<Sprite>();
        [SerializeField] private Sprite[] walkUp = System.Array.Empty<Sprite>();
        [SerializeField] private Sprite sitFrontRight;
        [SerializeField] private Sprite sitFrontLeft;
        [SerializeField] private Sprite sitBackRight;
        [SerializeField, Min(0.1f)] private float moveSpeed = 3.2f;
        [SerializeField, Min(0.01f)] private float radius = 0.16f;

        private SpriteRenderer spriteRenderer;
        private Sprite frontIdle;
        private MaterialPropertyBlock properties;
        private Direction facing;
        private float stride;
        private float idleShadowTop;
        private bool wasInside;
        private List<BoxCollider> obstacles;
        private MapSurfaceSelection map;

        internal float BodyRadius => radius;

        private void Awake()
        {
            spriteRenderer = GetComponent<SpriteRenderer>();
            frontIdle = spriteRenderer.sprite;
            idleShadowTop = spriteRenderer.sharedMaterial.GetFloat(ContactShadowTop);
            ShowPose(false);
        }

        private void OnEnable()
        {
            obstacles = new List<BoxCollider>();
            foreach (ShopWallSurface surface in FindObjectsByType<ShopWallSurface>())
                obstacles.AddRange(surface.GetComponents<BoxCollider>());
            var furniture = FindAnyObjectByType<ShopFurniturePlacement>();
            if (furniture != null)
                obstacles.AddRange(furniture.GetComponentsInChildren<BoxCollider>());
            map = FindAnyObjectByType<MapSurfaceSelection>();
            foreach (var door in FindObjectsByType<ShopDoor>())
                if (door.LeafBlocker != null) AddObstacle(door.LeafBlocker);
        }

        internal void AddObstacle(BoxCollider collider)
        {
            obstacles ??= new List<BoxCollider>();
            if (!obstacles.Contains(collider))
                obstacles.Add(collider);
        }

        internal void RemoveObstacle(BoxCollider collider) => obstacles?.Remove(collider);

        internal bool OverlapsParcel(Vector3 center)
        {
            float clearance = 0.5f + radius - 0.001f;
            return Mathf.Abs(transform.position.x - center.x) < clearance &&
                   Mathf.Abs(transform.position.y - center.y) < clearance;
        }

        private void Update()
        {
            if (map != null && map.TeaOpen)
                return;
            if (Application.isFocused && Input.GetKeyDown(KeyCode.E))
            {
                if (map != null && map.TryUseTea(transform.position))
                    return;
                map?.NearestDoor(transform.position)?.TryToggle(transform.position);
            }

            Vector2 input = Application.isFocused
                ? new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"))
                : Vector2.zero;
            Step(input, Time.deltaTime);
        }

        internal Sprite CustomerPose(Vector3 travel, float distance, int? seatedDirection, out bool flip)
        {
            if (seatedDirection is int seat)
            {
                flip = seat == 1;
                return seat switch { 0 or 1 => sitBackRight, 2 => sitFrontLeft, _ => sitFrontRight };
            }

            float horizontal = Vector3.Dot(view.transform.right, travel);
            float vertical = Vector3.Dot(view.transform.up, travel);
            bool sideways = Mathf.Abs(horizontal) > Mathf.Abs(vertical) * 1.8f;
            flip = sideways && horizontal < 0;
            Sprite[] frames = sideways ? walkRight : vertical > 0 ? walkUp : walkDown;
            return frames.Length == 0 ? frontIdle : frames[Mathf.FloorToInt(distance / .9f * frames.Length) % frames.Length];
        }

        private bool CanStandAt(Vector3 position)
        {
            foreach (BoxCollider obstacle in obstacles)
            {
                if (obstacle == null || !obstacle.enabled || !obstacle.gameObject.activeInHierarchy)
                    continue;

                Bounds footprint = obstacle.bounds;
                if (Mathf.Abs(position.x - footprint.center.x) < footprint.extents.x + radius - 0.001f &&
                    Mathf.Abs(position.y - footprint.center.y) < footprint.extents.y + radius - 0.001f)
                    return false;
            }
            return true;
        }

        internal void KeepSpawnClear(Grid grid)
        {
            Vector3 spawn = transform.position;
            if (CanStandAt(spawn) || grid == null || walkableGround == null)
                return;

            Vector3Int cell = grid.WorldToCell(spawn);
            Bounds map = walkableGround.bounds;
            int searchLimit = Mathf.CeilToInt(Mathf.Max(map.size.x, map.size.y));
            for (int distance = 1; distance <= searchLimit; distance++)
            {
                for (int y = -distance; y <= distance; y++)
                for (int x = -distance; x <= distance; x++)
                {
                    if (Mathf.Max(Mathf.Abs(x), Mathf.Abs(y)) != distance)
                        continue;

                    Vector3 candidate = grid.GetCellCenterWorld(cell + new Vector3Int(x, y, 0));
                    candidate.z = spawn.z;
                    if (candidate.x < map.min.x + radius || candidate.x > map.max.x - radius ||
                        candidate.y < map.min.y + radius || candidate.y > map.max.y - radius || !CanStandAt(candidate))
                        continue;

                    transform.position = candidate;
                    return;
                }
            }
        }

        private void Step(Vector2 input, float deltaTime)
        {
            if (view == null || walkableGround == null || input.sqrMagnitude < 0.001f)
            {
                stride = 0f;
                ShowPose(false);
                return;
            }

            if (Mathf.Abs(input.x) > Mathf.Abs(input.y))
                facing = input.x > 0f ? Direction.Right : Direction.Left;
            else
                facing = input.y > 0f ? Direction.Up : Direction.Down;

            Vector3 right = Vector3.ProjectOnPlane(view.transform.right, Vector3.forward).normalized;
            Vector3 up = Vector3.ProjectOnPlane(view.transform.up, Vector3.forward).normalized;
            Vector3 offset = (right * input.x + up * input.y).normalized * (moveSpeed * deltaTime);
            Vector3 origin = transform.position;
            Vector3 position = origin;
            Bounds map = walkableGround.bounds;
            int steps = Mathf.Max(1, Mathf.CeilToInt(offset.magnitude / 0.16f));
            Vector3 increment = offset / steps;
            for (int step = 0; step < steps; step++)
            {
                MoveAxis(ref position, increment.x, 0, map);
                MoveAxis(ref position, increment.y, 1, map);
            }
            transform.position = position;

            float distance = (position - origin).magnitude;
            bool walking = distance > 0.0001f;
            stride = walking ? Mathf.Repeat(stride + distance / 0.9f, 1f) : 0f;
            ShowPose(walking);
        }

        private void MoveAxis(ref Vector3 position, float amount, int axis, Bounds map)
        {
            int across = 1 - axis;
            float start = position[axis];
            float end = Mathf.Clamp(start + amount, map.min[axis] + radius, map.max[axis] - radius);

            foreach (BoxCollider obstacle in obstacles)
            {
                if (obstacle == null || !obstacle.enabled || !obstacle.gameObject.activeInHierarchy)
                    continue;

                Bounds footprint = obstacle.bounds;
                Vector3 min = footprint.min - new Vector3(radius, radius);
                Vector3 max = footprint.max + new Vector3(radius, radius);

                if (position[across] <= min[across] || position[across] >= max[across])
                    continue;

                float near = min[axis];
                float far = max[axis];
                if (start <= near && end > near)
                    end = near;
                else if (start >= far && end < far)
                    end = far;
                else if (start > near && start < far)
                {
                    // Keep a character already in the clearance margin on its current side.
                    end = start < footprint.center[axis] ? Mathf.Min(end, start) : Mathf.Max(end, start);
                }
            }
            position[axis] = end;
        }

        private void ShowPose(bool walking)
        {
            Sprite[] frames = facing switch
            {
                Direction.Up => walkUp,
                Direction.Down => walkDown,
                _ => walkRight
            };
            Sprite next = frontIdle;
            if (frames.Length > 0 && (walking || facing != Direction.Down))
            {
                int index = walking ? Mathf.FloorToInt(stride * frames.Length) : Mathf.Min(1, frames.Length - 1);
                next = frames[index] != null ? frames[index] : frontIdle;
            }

            SetPose(next, facing == Direction.Left);
        }

        private void SetPose(Sprite next, bool flip)
        {
            spriteRenderer.flipX = flip;
            Vector3 groundPoint = transform.position;
            if (shopFloor != null)
                groundPoint.z = shopFloor.bounds.center.z;
            bool inside = shopFloor != null && shopFloor.bounds.Contains(groundPoint);
            if (spriteRenderer.sprite == next && inside == wasInside && properties != null)
                return;

            spriteRenderer.sprite = next;
            wasInside = inside;
            properties ??= new MaterialPropertyBlock();
            spriteRenderer.GetPropertyBlock(properties);
            properties.SetFloat(ContactShadowTop, next == frontIdle ? idleShadowTop : 0f);
            properties.SetFloat(InteriorDepth, inside ? 1f : 0f);
            spriteRenderer.SetPropertyBlock(properties);
        }
    }
}
