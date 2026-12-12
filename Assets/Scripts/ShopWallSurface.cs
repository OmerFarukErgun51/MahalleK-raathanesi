using UnityEngine;

namespace Mahalle
{
    [RequireComponent(typeof(MeshRenderer))]
    public sealed class ShopWallSurface : MonoBehaviour
    {
        private static readonly int SelectedWallSection = Shader.PropertyToID("_SelectedWallSection");
        private static readonly int WallPaint = Shader.PropertyToID("_WallPaint");
        private static readonly int HasWallPaint = Shader.PropertyToID("_HasWallPaint");
        private static readonly int DoorMask = Shader.PropertyToID("_DoorMask");

        private MeshRenderer surface;
        private MaterialPropertyBlock properties;
        private Texture2D paint;
        private Texture2D doorMask;
        internal readonly System.Collections.Generic.Dictionary<int,ShopDoor> Doors = new();

        private void Awake()
        {
            surface = GetComponent<MeshRenderer>();
        }

        public int SectionAt(Vector3 hit)
        {
            Bounds bounds = surface.bounds;
            Vector3 size = bounds.size;
            bool alongX = size.x > size.y;
            int count = SectionCount(bounds);
            float end = alongX ? bounds.max.x : bounds.max.y;
            float along = (alongX ? hit.x : hit.y) - (end - count);
            return Mathf.Clamp(Mathf.FloorToInt(along), 0, count - 1);
        }

        internal bool TryGetSectionCenter(int section, out Vector3 center, out bool alongX)
        {
            surface ??= GetComponent<MeshRenderer>();
            Bounds bounds = surface.bounds;
            alongX = bounds.size.x > bounds.size.y;
            int count = SectionCount(bounds);
            int axis = alongX ? 0 : 1;
            center = bounds.center;
            center[axis] = bounds.max[axis] - count + section + .5f;
            center.z = bounds.min.z;
            return section >= 0 && section < count;
        }

        internal void SetDoorOpening(int section, ShopDoor door)
        {
            surface ??= GetComponent<MeshRenderer>();
            if (door) Doors[section] = door;
            else Doors.Remove(section);
            if (!doorMask)
            {
                int count = SectionCount(surface.bounds);
                doorMask = new Texture2D(count,1,TextureFormat.RGBA32,false,true) {
                    filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp
                };
                doorMask.SetPixels32(new Color32[count]);
            }
            doorMask.SetPixel(section,0,door ? Color.white : Color.black);
            doorMask.Apply(false);
            properties ??= new MaterialPropertyBlock();
            surface.GetPropertyBlock(properties);
            properties.SetTexture(DoorMask,doorMask);
            surface.SetPropertyBlock(properties);
        }

        internal bool IsDoorOpeningAt(Vector3 point) => Doors.ContainsKey(SectionAt(point));

        public void Highlight(int? section)
        {
            properties ??= new MaterialPropertyBlock();
            surface.GetPropertyBlock(properties);
            Vector4 value = section.HasValue ? new Vector4(section.Value, 0f, 0f, 1f) : Vector4.zero;
            properties.SetVector(SelectedWallSection, value);
            surface.SetPropertyBlock(properties);
        }

        public void SetSectionColor(int section, Color? color)
        {
            if (section < 0 || section >= SectionCount(surface.bounds))
                return;

            if (paint == null)
            {
                if (!color.HasValue)
                    return;

                int count = SectionCount(surface.bounds);
                paint = new Texture2D(count, 1, TextureFormat.RGBA32, false)
                {
                    filterMode = FilterMode.Point,
                    wrapMode = TextureWrapMode.Clamp
                };
                paint.SetPixels32(new Color32[count]);
                properties ??= new MaterialPropertyBlock();
                surface.GetPropertyBlock(properties);
                properties.SetTexture(WallPaint, paint);
                properties.SetFloat(HasWallPaint, 1f);
                surface.SetPropertyBlock(properties);
            }

            paint.SetPixel(section, 0, color ?? Color.clear);
            paint.Apply(false);
        }

        internal Color32[] ReadPaint() => paint != null ? paint.GetPixels32() : null;

        private void OnDestroy()
        {
            if (doorMask) Destroy(doorMask);
            if (paint != null)
                Destroy(paint);
        }

        private static int SectionCount(Bounds bounds) =>
            Mathf.Max(1, Mathf.CeilToInt(Mathf.Max(bounds.size.x, bounds.size.y) - 0.0001f));
    }
}
