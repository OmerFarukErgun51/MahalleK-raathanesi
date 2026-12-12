using UnityEngine;

namespace Mahalle
{
    [RequireComponent(typeof(MeshRenderer))]
    public sealed class ShopWallSurface : MonoBehaviour
    {
        private static readonly int SelectedWallSection = Shader.PropertyToID("_SelectedWallSection");
        private static readonly int WallPaint = Shader.PropertyToID("_WallPaint");
        private static readonly int HasWallPaint = Shader.PropertyToID("_HasWallPaint");

        private MeshRenderer surface;
        private MaterialPropertyBlock properties;
        private Texture2D paint;

        private void Awake()
        {
            surface = GetComponent<MeshRenderer>();
        }

        public int SectionAt(Vector3 hit) => SectionAt(surface.bounds, hit);

        // Duvar bölümleri 0'dan başlar: X boyunca uzanan duvarda soldan, Y boyunca uzananda alttan.
        internal static int SectionAt(Bounds bounds, Vector3 hit)
        {
            Vector3 size = bounds.size;
            bool alongX = size.x > size.y;
            int count = SectionCount(bounds);
            float end = alongX ? bounds.max.x : bounds.max.y;
            float along = (alongX ? hit.x : hit.y) - (end - count);
            return Mathf.Clamp(Mathf.FloorToInt(along), 0, count - 1);
        }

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

        private void OnDestroy()
        {
            if (paint != null)
                Destroy(paint);
        }

        private static int SectionCount(Bounds bounds) =>
            Mathf.Max(1, Mathf.CeilToInt(Mathf.Max(bounds.size.x, bounds.size.y) - 0.0001f));
    }
}
