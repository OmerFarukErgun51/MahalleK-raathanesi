using UnityEngine;

namespace Mahalle
{
    /// <summary>
    /// Duvarın hangi bölümlerinde kapı, hangilerinde pencere olacağını belirler.
    /// Bölümler 0'dan başlar: X boyunca uzanan duvarda soldan, Y boyunca uzananda alttan sayılır.
    /// Yan yana seçilen bölümler tek bir geniş kapı ya da pencere olarak çizilir.
    /// </summary>
    [ExecuteAlways] // Değişiklikler Play'e basmadan Scene görünümünde de görünsün.
    [RequireComponent(typeof(MeshRenderer))]
    public sealed class ShopWallOpenings : MonoBehaviour
    {
        private const int MaxSections = 24; // Shader bölümleri bir sayının bitlerinde tutar.

        private static readonly int DoorSections = Shader.PropertyToID("_DoorSections");
        private static readonly int WindowSections = Shader.PropertyToID("_WindowSections");

        [Tooltip("Kapı olacak bölümler. Karakter bu bölümlerden geçebilir.")]
        [SerializeField] private int[] doorSections = System.Array.Empty<int>();

        [Tooltip("Pencere olacak bölümler. Bir bölüm hem kapı hem pencere seçilirse kapı olur.")]
        [SerializeField] private int[] windowSections = System.Array.Empty<int>();

        private MaterialPropertyBlock properties;

        private void OnEnable() => Apply();

        // Inspector'da bir değer değişince Unity bunu çağırır.
        private void OnValidate() => Apply();

        private void Apply()
        {
            var surface = GetComponent<MeshRenderer>();
            if (surface == null)
                return;

            int doors = Mask(doorSections);
            properties ??= new MaterialPropertyBlock();
            surface.GetPropertyBlock(properties); // Diğer scriptlerin değerlerini korumak için önce oku.
            properties.SetFloat(DoorSections, doors);
            properties.SetFloat(WindowSections, Mask(windowSections) & ~doors);
            surface.SetPropertyBlock(properties);

            // Çarpışma kutularını yalnızca oyun çalışırken değiştir; sahne dosyası bozulmasın.
            if (!Application.isPlaying)
                return;

            Bounds wall = surface.bounds;
            foreach (BoxCollider block in GetComponents<BoxCollider>())
            {
                // Kapalı kutunun bounds değeri boş döner, bu yüzden merkezi transform'dan hesapla.
                Vector3 center = transform.TransformPoint(block.center);
                int section = ShopWallSurface.SectionAt(wall, center);
                block.enabled = (doors & (1 << section)) == 0;
            }
        }

        private static int Mask(int[] sections)
        {
            int mask = 0;
            if (sections == null)
                return mask;

            foreach (int section in sections)
            {
                if (section >= 0 && section < MaxSections)
                    mask |= 1 << section;
            }
            return mask;
        }
    }
}
