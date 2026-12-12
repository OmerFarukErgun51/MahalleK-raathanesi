using UnityEngine;

namespace Mahalle
{
    [RequireComponent(typeof(ShopWallSurface), typeof(MeshFilter))]
    public sealed class ShopDoor : MonoBehaviour
    {
        private const float LeafWidth = 0.884f;
        private const float LeafThickness = 0.075f;
        private const float Reach = 1.2f;
        private const float SwingSpeed = 260f;
        private static readonly int Tint = Shader.PropertyToID("_Tint");

        [SerializeField, Min(0)] private int wallSection = 8;
        [SerializeField] private Material wood;

        private ShopWallSurface wall;
        private MainCharacterMovement actor;
        private Mesh cube;
        private Transform frame;
        private Transform hinge;
        private Transform leafArt;
        private int style;
        internal int Style => style;
        internal int Section => wallSection;
        internal bool CanRemove => !actor || !actor.OverlapsParcel(Threshold);
        internal static readonly string[] Designs = { "Klasik Meşe", "Yeşil Vitray", "Han Kapısı", "Mavi Panjur" };
        private BoxCollider wallBlocker;
        private BoxCollider leafBlocker;
        private float angle;
        private float targetAngle;
        private bool customerPassing;
        internal bool SwingBlocked { get; private set; }
        internal BoxCollider LeafBlocker => leafBlocker;
        internal Vector3 Threshold => frame.position;
        internal bool Ready => isActiveAndEnabled && frame != null;

        internal Vector3 InsideDirection(Vector3 floorCenter) =>
            Vector3.Dot(floorCenter - Threshold, frame.up) > 0f ? frame.up : -frame.up;

        internal bool BlocksEntrance(Vector3 center)
        {
            if (!Ready)
                return false;
            Vector3 local = frame.InverseTransformPoint(center);
            return Mathf.Abs(local.x) < .5f && Mathf.Abs(local.y) < 1f;
        }

        internal bool RequestPassage(Vector3 from)
        {
            customerPassing = true;
            float side = frame.InverseTransformPoint(from).y;
            targetAngle = Mathf.Abs(angle) > .1f ? Mathf.Sign(angle) * 90f : (side >= 0f ? -90f : 90f);
            return Mathf.Abs(angle) >= 89.9f;
        }

        internal void EndPassage()
        {
            if (customerPassing)
                targetAngle = 0f;
            customerPassing = false;
        }

        private void OnEnable()
        {
            if (!wood) return;
            wall = GetComponent<ShopWallSurface>();
            actor = FindAnyObjectByType<MainCharacterMovement>();
            // A script reload in Play mode can leave the previous frame in the scene.
            if (frame != null)
            {
                Destroy(frame.gameObject);
                frame = null;
            }
            if (!Build())
                return;

            hinge.localRotation = Quaternion.AngleAxis(angle, Vector3.forward);
            wallBlocker.enabled = false;
            wall.SetDoorOpening(wallSection,this);
            actor?.AddObstacle(leafBlocker);
        }

        private void OnDisable()
        {
            if (frame == null)
                return;
            actor?.RemoveObstacle(leafBlocker);
            wall.SetDoorOpening(wallSection,null);
            wallBlocker.enabled = true;
            frame.gameObject.SetActive(false);
        }

        internal ShopDoor Install(ShopWallSurface target, int section, int design)
        {
            if (target.Doors.TryGetValue(section,out var existing))
            {
                existing.ApplyDesign(design);
                return existing;
            }
            var added = target.gameObject.AddComponent<ShopDoor>();
            added.enabled = false;
            added.wood = wood;
            added.wallSection = section;
            added.style = design;
            added.enabled = true;
            if (added.Ready) return added;
            Destroy(added);
            return null;
        }

        internal void Uninstall()
        {
            enabled = false;
            Destroy(this);
        }

        private void OnDestroy()
        {
            if (frame != null)
                Destroy(frame.gameObject);
        }

        private bool Build()
        {
            if (wood == null || !wall.TryGetSectionCenter(wallSection, out Vector3 center, out bool alongX))
                return false;

            foreach (BoxCollider section in GetComponents<BoxCollider>())
            {
                Vector3 sectionCenter = section.transform.TransformPoint(section.center);
                if (Mathf.Abs(alongX ? sectionCenter.x - center.x : sectionCenter.y - center.y) < .05f)
                {
                    wallBlocker = section;
                    break;
                }
            }
            if (wallBlocker == null)
                return false;

            cube = GetComponent<MeshFilter>().sharedMesh;
            frame = new GameObject("Kıraathane Kapısı").transform;
            frame.SetParent(transform.parent, false);
            frame.SetPositionAndRotation(center, Quaternion.AngleAxis(alongX ? 0f : 90f, Vector3.forward));
            Color frameTone = new Color(.30f, .15f, .074f);
            MeshRenderer wallRenderer = GetComponent<MeshRenderer>();
            Vector3 wallSize = wallRenderer.bounds.size;
            float depth = alongX ? wallSize.y : wallSize.x;
            float jambHeight = wallSize.z * wallRenderer.sharedMaterial.GetFloat("_CrownStart");
            float headerHeight = wallSize.z - jambHeight;
            Vector3 jambSize = new Vector3(.06f, depth, jambHeight);
            Box(frame, "Sol Kasa", new Vector3(-.47f, 0f, jambHeight * .5f), jambSize, frameTone);
            Box(frame, "Sağ Kasa", new Vector3(.47f, 0f, jambHeight * .5f), jambSize, frameTone);
            Box(frame, "Üst Kasa", new Vector3(0f, 0f, jambHeight + headerHeight * .5f), new Vector3(1f, depth, headerHeight), frameTone);
            Box(frame, "Eşik", new Vector3(0f, 0f, .015f), new Vector3(.88f, depth, .03f), frameTone);

            hinge = new GameObject("Menteşe").transform;
            hinge.SetParent(frame, false);
            hinge.localPosition = new Vector3(-.442f, 0f, 0f);
            const float leafBottom = .034f;
            float leafHeight = jambHeight - leafBottom - .008f;
            Vector3 leafCenter = new Vector3(LeafWidth * .5f, 0f, leafBottom + leafHeight * .5f);
            Vector3 leafSize = new Vector3(LeafWidth, LeafThickness, leafHeight);
            leafBlocker = hinge.gameObject.AddComponent<BoxCollider>();
            leafBlocker.center = leafCenter;
            leafBlocker.size = leafSize;
            ApplyDesign(style);
            return true;
        }

        internal void ApplyDesign(int index)
        {
            style = index >= 0 && index < Designs.Length ? index : 0;
            if (!Ready) return;
            // Keep the live hinge, swing angle and collision volume, even mid-swing.
            if (leafArt)
            {
                leafArt.gameObject.SetActive(false);
                Destroy(leafArt.gameObject);
            }
            leafArt = new GameObject(Designs[style]).transform;
            leafArt.SetParent(hinge,false);
            Color faceColor = style switch {
                1 => new Color(.13f,.46f,.345f),
                2 => new Color(.42f,.19f,.09f),
                3 => new Color(.24f,.49f,.61f),
                _ => new Color(.53f,.30f,.14f)
            };
            Color trim = style == 0 ? new Color(.30f,.15f,.074f) : Color.Lerp(faceColor,Color.black,.42f);
            var block = new MaterialPropertyBlock();
            block.SetColor(Tint,trim);
            foreach(Transform part in frame)
                if(part.TryGetComponent(out MeshRenderer renderer)) renderer.SetPropertyBlock(block);
            Box(leafArt,"Kapı Kanadı",leafBlocker.center,leafBlocker.size,faceColor);
            Color brass = new Color(.94f,.66f,.27f);
            Color dark = new Color(.18f,.12f,.095f);
            Color panel = new Color(.43f,.21f,.097f);
            float height = leafBlocker.size.z;
            for (int side = -1; side <= 1; side += 2)
            {
                void Detail(string label,float x,float z,float w,float h,Color tint,float depth=.045f) =>
                    Box(leafArt,label,new Vector3(x,side*depth,.034f+height*z),new Vector3(w,.018f,height*h),tint);
                if (style == 0)
                {
                    Detail("Üst Panel",.442f,.75f,.71f,.42f,panel);
                    Detail("Alt Panel",.442f,.25f,.71f,.39f,panel);
                }
                else if (style == 2)
                {
                    for (int i=0;i<6;i++)
                        Detail("Tahta",.091f+i*.14f,.5f,.131f,.98f,i%2==0?panel:faceColor);
                    for (int i=0;i<3;i++)
                    {
                        float z=.12f+.38f*i;
                        Detail("Demir kuşak",.442f,z,.87f,.055f,dark,.058f);
                        for(int j=0;j<4;j++) Detail("Perçin",.094f+.23f*j,z,.032f,.016f,brass,.070f);
                    }
                }
                else
                {
                    Detail("Alt göbek",.442f,.227f,.72f,.37f,trim);
                    Detail("Çıta",.442f,.227f,.64f,.33f,faceColor,.056f);
                    Detail("Pencere kasası",.442f,.72f,.73f,.48f,style==1?brass:trim);
                    if (style == 1)
                    {
                        Detail("Buzlu cam",.442f,.72f,.67f,.448f,new Color(.69f,.87f,.78f),.056f);
                        Detail("Dikme",.442f,.72f,.04f,.45f,trim,.067f);
                        for(int i=0;i<2;i++) Detail("Kayıt",.442f,.65f+i*.15f,.67f,.019f,trim,.067f);
                    }
                    else
                    {
                        for(int i=0;i<9;i++)
                            Detail("Panjur",.442f,.524f+.049f*i,.65f,.032f,new Color(.86f,.83f,.69f),.058f);
                    }
                }
                Detail("Kilit",.781f,.45f,.068f,.095f,dark,.066f);
                Box(leafArt,"Kapı Kolu",new Vector3(.745f,side*.088f,.034f+height*.46f),
                    new Vector3(.138f,.046f,.041f),brass);
            }
        }

        private void Box(Transform parent, string label, Vector3 center, Vector3 size, Color color)
        {
            var part = new GameObject(label);
            part.transform.SetParent(parent, false);
            part.transform.localPosition = center;
            part.transform.localScale = size;
            part.AddComponent<MeshFilter>().sharedMesh = cube;
            MeshRenderer renderer = part.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = wood;
            var appearance = new MaterialPropertyBlock();
            appearance.SetColor(Tint, color);
            renderer.SetPropertyBlock(appearance);
        }

        internal bool TryToggle(Vector3 position)
        {
            if (!isActiveAndEnabled || frame == null || !InReach(position))
                return false;

            if (customerPassing)
                return true;
            if (targetAngle != 0f)
                targetAngle = 0f;
            else
            {
                float side = frame.InverseTransformPoint(position).y;
                float direction = Mathf.Abs(angle) > .1f ? Mathf.Sign(angle) : (side >= 0f ? -1f : 1f);
                targetAngle = direction * 90f;
            }
            return true;
        }

        private bool InReach(Vector3 position) => ((Vector2)(position - frame.position)).sqrMagnitude <= Reach * Reach;

        private void Update()
        {
            SwingBlocked = false;
            if (hinge == null || Mathf.Approximately(angle, targetAngle))
                return;

            float next = Mathf.MoveTowards(angle, targetAngle, SwingSpeed * Time.deltaTime);
            Quaternion swing = Quaternion.AngleAxis(next, Vector3.forward);
            if (actor != null)
            {
                Vector3 player = frame.InverseTransformPoint(actor.transform.position) - hinge.localPosition;
                Vector3 local = Quaternion.Inverse(swing) * player;
                float dx = local.x - Mathf.Clamp(local.x, 0f, LeafWidth);
                float dy = local.y - Mathf.Clamp(local.y, -LeafThickness * .5f, LeafThickness * .5f);
                if (dx * dx + dy * dy < actor.BodyRadius * actor.BodyRadius)
                {
                    SwingBlocked = true;
                    return;
                }
            }

            angle = next;
            hinge.localRotation = swing;
            Physics.SyncTransforms();
        }
    }
}
