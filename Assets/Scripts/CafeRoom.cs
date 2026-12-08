using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Mahalle
{
    internal sealed class CafeRoom
    {
        private readonly Dictionary<string, Material> materials = new();
        private readonly Transform root;
        private readonly Transform scenery;
        private readonly Transform[] staff = new Transform[4];
        private readonly GameObject[] trays = new GameObject[4];
        private readonly GameObject[,] carriedItems = new GameObject[4, 7];
        private readonly Transform[] guests = new Transform[CafeShift.Tables.Length];
        private readonly int[] guestStyles = new int[CafeShift.Tables.Length];
        private readonly GameObject[] plates = new GameObject[CafeShift.Tables.Length];
        private static readonly string[] Aprons = { "21938A", "C24737", "DCA62F", "793C68" };
        private static readonly string[] GuestClothes = {
            "81624A", "843D76", "405785", "883A48", "DC9B37", "368476", "5C6C44", "526F80"
        };
        private readonly Mesh rounded;

        public CafeRoom(Transform root)
        {
            this.root = root;
            scenery = Group(root, "Kıraathane");
            rounded = FacetedSphere();
            BuildRoom();
            CombineScenery();
            for (int i = 0; i < staff.Length; i++)
            {
                staff[i] = Person(root, Aprons[i], i, true);
                trays[i] = Group(staff[i], "Tepsi").gameObject;
                trays[i].transform.localPosition = new Vector3(0.32f, 0.66f, 0.27f);
                Piece(trays[i].transform, Vector3.zero, new Vector3(.38f, .035f, .29f), "C1BAA3");
                for (int item = 1; item < 7; item++)
                {
                    Transform prop = Group(trays[i].transform, "Tepsi içeriği");
                    carriedItems[i, item] = prop.gameObject;
                    AddCarryProp(prop, (Dish)item);
                    prop.gameObject.SetActive(false);
                }
            }
            for (int i = 0; i < CafeShift.Tables.Length; i++)
            {
                Vector3 position = CafeShift.Tables[i];
                guestStyles[i] = -1;
                plates[i] = Piece(root, position + new Vector3(0, .86f, .14f),
                    new Vector3(.3f, .04f, .3f), "F4E2BD", true).gameObject;
            }
        }

        public void Present(CafeShift state, bool smooth)
        {
            for (int i = 0; i < staff.Length; i++)
            {
                Worker worker = state.workers[i];
                Transform character = staff[i];
                bool wasActive = character.gameObject.activeSelf;
                character.gameObject.SetActive(worker.active);
                if (!worker.active) continue;
                float distance = Vector3.Distance(character.position, worker.Position);
                float blend = smooth && wasActive && distance < 2
                    ? 1 - Mathf.Exp(-Time.deltaTime * 23) : 1;
                Vector3 position = Vector3.Lerp(character.position, worker.Position, blend);
                position.y = distance > .065f && distance < 2 ? Mathf.Abs(Mathf.Sin(Time.time * 14)) * .055f : 0;
                character.position = position;
                character.rotation = Quaternion.Slerp(character.rotation, Quaternion.Euler(0, worker.angle, 0), blend);
                int item = worker.billTable >= 0 ? 6 : (int)worker.hand;
                trays[i].SetActive(item != 0);
                if (item == 0) continue;
                for (int prop = 1; prop < 7; prop++)
                    carriedItems[i, prop].SetActive(item == prop);
            }
            for (int i = 0; i < state.tables.Length; i++)
            {
                Table table = state.tables[i];
                bool seated = table.phase >= Phase.Waiting && table.phase <= Phase.Bill;
                if (seated && guestStyles[i] != table.guest)
                {
                    if (guests[i] != null)
                    {
                        Object.Destroy(guests[i].GetComponentInChildren<MeshFilter>().sharedMesh);
                        Object.Destroy(guests[i].gameObject);
                    }
                    Transform visitor = Person(root, GuestClothes[table.guest], table.guest, false);
                    visitor.position = CafeShift.Tables[i] + new Vector3(0, .13f, .74f);
                    visitor.rotation = Quaternion.Euler(0, 180, 0);
                    visitor.localScale = new Vector3(.87f, .66f, .87f);
                    guests[i] = visitor;
                    guestStyles[i] = table.guest;
                }
                if (guests[i] != null) guests[i].gameObject.SetActive(seated);
                plates[i].SetActive(table.phase is Phase.Eating or Phase.Bill or Phase.Dirty);
            }
        }

        private void AddCarryProp(Transform parent, Dish dish)
        {
            Vector3 center = new(0, .062f, 0);
            if (dish is Dish.Tea or Dish.Coffee)
            {
                Piece(parent, center - Vector3.up * .025f, new Vector3(.19f, .034f, .16f), "F4E2BD", true);
                Piece(parent, center + Vector3.up * .056f, new Vector3(.104f, .155f, .103f),
                    dish == Dish.Tea ? "AB4F25" : "F4E2BD", true);
                Piece(parent, center + Vector3.up * .117f, new Vector3(.073f, .025f, .074f), "67402C", true);
            }
            else if (dish is Dish.Toast or Dish.Dessert)
            {
                Piece(parent, center - Vector3.up * .025f, new Vector3(.25f, .034f, .19f), "F4E2BD", true);
                Piece(parent, center + Vector3.up * .027f, new Vector3(.17f, .067f, .12f),
                    dish == Dish.Toast ? "E2A34A" : "CCA447").localRotation = Quaternion.Euler(0, 22, 0);
            }
            else if (dish == Dish.Dirty)
            {
                Piece(parent, center, new Vector3(.25f, .065f, .21f), "E8D4AE", true);
                Piece(parent, center + Vector3.up * .034f, new Vector3(.07f, .025f, .05f), "9F7550", true);
            }
            else
                Piece(parent, center, new Vector3(.16f, .024f, .19f), "FFECBE");
        }

        private void BuildRoom()
        {
            Piece(scenery, new Vector3(0, -.3f, .45f), new Vector3(14.25f, .44f, 16.4f), "AE9A80");
            for (int x = -7; x < 7; x++)
            for (int z = -3; z < 7; z++)
                Piece(scenery, new Vector3(x + .5f, -.055f, z + .5f), new Vector3(.994f, .1f, .994f),
                    (x + z) % 2 == 0 ? "9BB578" : "DBC795");
            for (int x = -7; x < 7; x++)
            for (int z = -7; z < -3; z++)
                Piece(scenery, new Vector3(x + .5f, -.055f, z + .5f), new Vector3(.994f, .1f, .994f),
                    (x + z) % 2 == 0 ? "AC9CA1" : "C4ACA2");

            Piece(scenery, new Vector3(0, 1.27f, 7.18f), new Vector3(14.2f, 2.55f, .25f), "E8C997");
            Piece(scenery, new Vector3(0, .44f, 7.02f), new Vector3(14.15f, .88f, .08f), "528360");
            foreach (int side in new[] { -1, 1 })
            {
                Piece(scenery, new Vector3(7.05f * side, .25f, 2.02f), new Vector3(.22f, .5f, 10.25f), "39644B");
                Piece(scenery, new Vector3(4.26f * side, .28f, -3.1f), new Vector3(5.6f, .58f, .26f), "356756");
                for (int i = 0; i < 10; i++)
                    Piece(scenery, new Vector3((1.7f + i * .54f) * side, 1.06f, -3.59f),
                        new Vector3(.54f, .13f, 1.14f), i % 2 == 0 ? "559161" : "E8D6AC")
                        .localRotation = Quaternion.Euler(-12, 0, 0);
                for (int i = 0; i < 2; i++) Planter(new Vector3((6.48f - i * 5f) * side, 0, -4.25f));
            }

            foreach (Vector3 center in CafeShift.Tables) DiningTable(center);
            for (int i = 0; i < CafeShift.Stations.Length; i++)
                Workstation((Station)i, CafeShift.Stations[i]);
            for (int i = 0; i < 3; i++)
            {
                float x = -4.25f + i * 4.25f;
                Piece(scenery, new Vector3(x, 2.47f, 6.84f), new Vector3(.65f, .25f, .41f), "674D3C");
                Piece(scenery, new Vector3(x, 2.32f, 6.79f), new Vector3(.6f, .11f, .46f), "EBC36D");
            }
        }

        private void DiningTable(Vector3 center)
        {
            foreach (float x in new[] { -.48f, .48f })
            foreach (float z in new[] { -.46f, .46f })
                Piece(scenery, center + new Vector3(x, .37f, z), new Vector3(.12f, .74f, .12f), "624834");
            Piece(scenery, center + new Vector3(0, .73f, 0), new Vector3(1.28f, .13f, 1.15f), "B7403C");
            for (int x = 0; x < 6; x++)
            for (int z = 0; z < 6; z++)
                Piece(scenery, center + new Vector3((x - 2.5f) * .208f, .802f, (z - 2.5f) * .187f),
                    new Vector3(.208f, .014f, .187f),
                    (x % 2 + z % 2) switch { 0 => "FFE0BE", 1 => "EB9278", _ => "B7403C" });
            foreach (float sign in new[] { -1f, 1f })
            {
                Piece(scenery, center + new Vector3(0, .24f, .78f * sign),
                    new Vector3(.47f, .12f, .4f), "8D3A4E");
                Piece(scenery, center + new Vector3(0, .44f, .95f * sign),
                    new Vector3(.47f, .47f, .10f), "8D3A4E");
            }
        }

        private void Workstation(Station station, Vector3 point)
        {
            Vector3 p = point + (station == Station.Till ? Vector3.zero : new Vector3(0, 0, .52f));
            float width = station == Station.Sink ? 2.5f : 1.95f;
            Piece(scenery, p + Vector3.up * .43f, new Vector3(width, .86f, .85f), "A26D43");
            Piece(scenery, p + Vector3.up * .9f, new Vector3(width + .08f, .11f, .92f), "E2BA85");
            switch (station)
            {
                case Station.Tea:
                    Piece(scenery, p + Vector3.up * 1.28f, new Vector3(.8f, .66f, .54f), "BF773D");
                    Piece(scenery, p + new Vector3(0, 1.31f, -.33f), new Vector3(.16f, .14f, .15f), "D5D3C3");
                    Piece(scenery, p + Vector3.up * 1.65f, new Vector3(.48f, .25f, .43f), "D6D3C1", true);
                    break;
                case Station.Coffee:
                    for (int i = 0; i < 3; i++)
                        Piece(scenery, p + new Vector3((i - 1) * .4f, 1.07f, 0),
                            new Vector3(.28f, .22f, .28f), "BC7A4D", true);
                    break;
                case Station.Kitchen:
                    Piece(scenery, p + Vector3.up * .99f, new Vector3(1.04f, .15f, .59f), "414443");
                    Piece(scenery, p + new Vector3(0, 1.2f, .19f), new Vector3(1.02f, .1f, .54f), "625F55")
                        .localRotation = Quaternion.Euler(-40, 0, 0);
                    Piece(scenery, p + new Vector3(.18f, 1.1f, -.09f), new Vector3(.3f, .08f, .22f), "F1B53F");
                    break;
                case Station.Dessert:
                    Piece(scenery, p + new Vector3(0, 1.16f, .23f), new Vector3(1.2f, .46f, .11f), "92ACA5");
                    Piece(scenery, p + new Vector3(0, 1.41f, .01f), new Vector3(1.22f, .08f, .53f), "B6C8B9");
                    for (int i = 0; i < 4; i++)
                        Piece(scenery, p + new Vector3((i - 1.5f) * .26f, 1.02f, -.08f),
                            new Vector3(.22f, .16f, .22f), "DB9F3D");
                    break;
                case Station.Till:
                    Piece(scenery, p + Vector3.up * 1.03f, new Vector3(.58f, .2f, .43f), "534D44");
                    Piece(scenery, p + new Vector3(0, 1.22f, .09f), new Vector3(.42f, .22f, .12f), "73765E");
                    break;
                case Station.Sink:
                    Piece(scenery, p + Vector3.up * .98f, new Vector3(1.85f, .13f, .61f), "BDC5BB");
                    for (int i = 0; i < 2; i++)
                    {
                        float x = (i - .5f) * .81f;
                        Piece(scenery, p + new Vector3(x, 1.06f, -.04f), new Vector3(.62f, .05f, .38f), "6F8D88");
                        Piece(scenery, p + new Vector3(x, 1.2f, .24f), new Vector3(.085f, .35f, .085f), "D6D6C5");
                    }
                    break;
            }
        }

        private void Planter(Vector3 p)
        {
            Piece(scenery, p + Vector3.up * .24f, new Vector3(.48f, .48f, .48f), "9B6449");
            Piece(scenery, p + Vector3.up * .57f, new Vector3(.66f, .61f, .59f), "6C9746", true);
            Piece(scenery, p + new Vector3(.12f, .84f, -.02f), new Vector3(.36f, .42f, .45f), "83A84B", true);
        }

        private Transform Person(Transform parent, string clothing, int variant, bool apron)
        {
            Transform person = Group(parent, apron ? "Çalışan" : "Müşteri");
            string skin = variant % 3 == 0 ? "E5A16C" : "F1B583";
            string hair = !apron && variant % 3 == 0 ? "B9A692" : variant % 2 == 0 ? "51372B" : "412F2B";
            for (int side = -1; side <= 1; side += 2)
            {
                Piece(person, new Vector3(side * .13f, .13f, .04f), new Vector3(.21f, .22f, .35f), "42342D", true);
                Piece(person, new Vector3(side * .133f, .34f, 0), new Vector3(.2f, .34f, .25f), "554139");
                Piece(person, new Vector3(side * .29f, .64f, .04f), new Vector3(.19f, .28f, .22f), skin, true);
            }
            Piece(person, new Vector3(0, .63f, 0), new Vector3(.49f, .46f, .37f), clothing, true);
            if (apron)
            {
                Piece(person, new Vector3(0, .77f, .045f), new Vector3(.46f, .17f, .33f), "F1DCB2", true);
                Piece(person, new Vector3(0, .53f, .205f), new Vector3(.45f, .23f, .055f), clothing);
            }
            Piece(person, new Vector3(0, 1.06f, .005f), new Vector3(.63f, .59f, .57f), skin, true);
            Piece(person, new Vector3(0, 1.27f, -.065f), new Vector3(.65f, .34f, .58f), hair, true);
            Piece(person, new Vector3(.14f, 1.34f, .07f), new Vector3(.43f, .28f + variant % 3 * .04f, .41f), hair, true);
            if (variant % 2 == 1)
                Piece(person, new Vector3(.1f, 1.25f, -.29f), new Vector3(.32f, .37f, .31f), hair, true);
            for (int side = -1; side <= 1; side += 2)
            {
                Piece(person, new Vector3(side * .122f, 1.095f, .247f), new Vector3(.133f, .157f, .07f), "FFF1D7", true);
                Piece(person, new Vector3(side * .116f, 1.091f, .282f), new Vector3(.062f, .1f, .035f), "392A25", true);
            }
            Piece(person, new Vector3(0, 1.024f, .275f), new Vector3(.13f, .108f, .105f), skin, true);
            Piece(person, new Vector3(0, .952f, .248f), new Vector3(.16f, .065f, .045f),
                !apron && variant % 3 == 0 ? hair : "61302A", true);
            Combine(person);
            return person;
        }

        private Transform Piece(Transform parent, Vector3 point, Vector3 size, string color, bool round = false)
        {
            GameObject part = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Object.Destroy(part.GetComponent<Collider>());
            part.transform.SetParent(parent, false);
            part.transform.localPosition = point;
            part.transform.localScale = size;
            if (round) part.GetComponent<MeshFilter>().sharedMesh = rounded;
            MeshRenderer renderer = part.GetComponent<MeshRenderer>();
            if (!materials.TryGetValue(color, out Material material))
            {
                ColorUtility.TryParseHtmlString("#" + color, out Color parsed);
                material = new Material(Shader.Find("Mahalle/FlatLit")) { color = parsed };
                materials.Add(color, material);
            }
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            return part.transform;
        }

        private static Transform Group(Transform parent, string name)
        {
            Transform group = new GameObject(name).transform;
            group.SetParent(parent, false);
            return group;
        }

        private void CombineScenery() => Combine(scenery);

        private static void Combine(Transform parent)
        {
            var groups = new Dictionary<Material, List<CombineInstance>>();
            foreach (MeshFilter filter in parent.GetComponentsInChildren<MeshFilter>())
            {
                MeshRenderer renderer = filter.GetComponent<MeshRenderer>();
                Material material = renderer.sharedMaterial;
                if (!groups.TryGetValue(material, out List<CombineInstance> instances))
                {
                    instances = new List<CombineInstance>();
                    groups.Add(material, instances);
                }
                instances.Add(new CombineInstance { mesh = filter.sharedMesh,
                    transform = parent.worldToLocalMatrix * filter.transform.localToWorldMatrix });
                renderer.enabled = false;
                Object.Destroy(filter.gameObject);
            }
            var submeshes = new List<CombineInstance>();
            var combinedMaterials = new List<Material>();
            foreach (var entry in groups)
            {
                var mesh = new Mesh();
                mesh.CombineMeshes(entry.Value.ToArray(), true);
                submeshes.Add(new CombineInstance { mesh = mesh });
                combinedMaterials.Add(entry.Key);
            }
            var merged = new Mesh();
            merged.CombineMeshes(submeshes.ToArray(), false, false);
            foreach (CombineInstance entry in submeshes) Object.Destroy(entry.mesh);
            var rendererGroup = Group(parent, "Mesh").gameObject;
            rendererGroup.AddComponent<MeshFilter>().sharedMesh = merged;
            var rendererOut = rendererGroup.AddComponent<MeshRenderer>();
            rendererOut.sharedMaterials = combinedMaterials.ToArray();
            rendererOut.shadowCastingMode = ShadowCastingMode.Off;
        }

        private static Mesh FacetedSphere()
        {
            const int sides = 10, bands = 6;
            var vertices = new List<Vector3>();
            var indices = new List<int>();
            for (int y = 0; y < bands; y++)
            for (int x = 0; x < sides; x++)
            {
                Vector3 a = SpherePoint(x, y), b = SpherePoint(x + 1, y);
                Vector3 c = SpherePoint(x, y + 1), d = SpherePoint(x + 1, y + 1);
                if (y > 0) Add(a, b, c);
                if (y < bands - 1) Add(b, d, c);
            }
            var mesh = new Mesh();
            mesh.SetVertices(vertices);
            mesh.SetTriangles(indices, 0);
            mesh.RecalculateNormals();
            return mesh;

            Vector3 SpherePoint(int x, int y)
            {
                float theta = x * Mathf.PI * 2 / sides;
                float phi = y * Mathf.PI / bands;
                return new Vector3(Mathf.Sin(phi) * Mathf.Cos(theta), Mathf.Cos(phi),
                    Mathf.Sin(phi) * Mathf.Sin(theta)) * .5f;
            }

            void Add(Vector3 a, Vector3 b, Vector3 c)
            {
                if (Vector3.Dot(Vector3.Cross(b - a, c - a), a + b + c) < 0) (b, c) = (c, b);
                indices.Add(vertices.Count);
                indices.Add(vertices.Count + 1);
                indices.Add(vertices.Count + 2);
                vertices.Add(a);
                vertices.Add(b);
                vertices.Add(c);
            }
        }
    }
}
