using UnityEngine;

namespace Mahalle
{
    // Local X follows the counter. +Y is the serving side.
    public sealed class TeaStove : MonoBehaviour
    {
        internal const float Height = 1.844f;
        private static readonly Color Steel = new Color(.84f, .88f, .92f);
        private static readonly Color Brass = new Color(.99f, .74f, .34f);
        private static readonly Color Iron = new Color(.14f, .14f, .17f);
        private static readonly Color China = new Color(.96f, .88f, .71f);

        internal void Build(Transform body, Material material)
        {
            body.GetComponent<MeshRenderer>().enabled = false;
            Color walnut = new Color(.36f, .18f, .096f);
            Color oak = new Color(.62f, .345f, .18f);
            Color green = new Color(.105f, .33f, .287f);
            Color red = new Color(.76f, .15f, .09f);
            void Box(Color tint, float x, float y, float z, float w, float d, float h) =>
                Part(body, material, tint, PrimitiveType.Cube, new Vector3(x,y,z), new Vector3(w,d,h));

            Box(walnut,0,0,.39f,1.84f,.80f,.76f);
            Box(Iron,0,0,.05f,1.87f,.82f,.09f);
            Box(Brass,0,0,.735f,1.89f,.84f,.024f);
            Box(China,0,0,.804f,1.96f,.94f,.086f);
            for (int i = -1; i <= 1; i++)
            {
                float x = i * .598f;
                Box(oak,x,.41f,.405f,.565f,.04f,.58f);
                Box(walnut,x,.434f,.34f,.476f,.02f,.362f);
                Box(green,x,.447f,.34f,.43f,.015f,.312f);
                Box(Brass,x,.458f,.603f,.16f,.058f,.036f);
            }
            // Four independent kettles on the raised steel tank. Leave the front ledge for tea glasses.
            Box(Iron,0,-.125f,.89f,1.78f,.565f,.084f);
            Box(Steel,0,-.125f,.985f,1.84f,.59f,.149f);
            Box(Iron,0,-.13f,1.081f,1.72f,.495f,.052f);
            Box(Steel,0,-.133f,1.29f,1.67f,.47f,.393f);
            Box(China,0,-.133f,1.481f,1.712f,.49f,.035f);
            Box(Iron,0,-.133f,1.504f,1.69f,.48f,.018f);
            void Dial(Color tone,float x,float y,float z,float diameter,float length) =>
                Part(body,material,tone,PrimitiveType.Cylinder,new Vector3(x,y,z),new Vector3(diameter,length*.5f,diameter));
            for (int i = 0; i < 4; i++)
            {
                float x = -.615f + .41f*i;
                Dial(red,x,.189f,.986f,.117f,.055f);
                Dial(Iron,x,.224f,.986f,.078f,.032f);
                Box(China,x,.242f,1.003f,.014f,.006f,.032f);
                var pot = new GameObject("Demlik " + (i+1)).transform;
                pot.SetParent(body, false);
                pot.localPosition = new Vector3(x,-.128f,1.513f);
                Round(pot,material,Iron,.012f,.291f,.024f);
                Round(pot,material,Steel,.139f,.255f,.241f);
                Round(pot,material,Iron,.255f,.253f,.012f);
                Part(pot,material,Steel,PrimitiveType.Sphere,new Vector3(0,0,.264f),new Vector3(.268f,.268f,.066f));
                Round(pot,material,Iron,.31f,.067f,.042f);
                Part(pot,material,Steel,PrimitiveType.Cylinder,new Vector3(-.125f,.118f,.168f),
                    new Vector3(.051f,.09f,.051f),new Vector3(43,0,39));
                Box(Iron,x+.145f,-.04f,1.72f,.094f,.042f,.052f);
                Box(Iron,x+.185f,-.04f,1.654f,.043f,.054f,.175f);
            }
            Dial(Iron,-.18f,.121f,1.297f,.17f,.038f);
            Dial(China,-.18f,.145f,1.297f,.133f,.021f);
            Part(body,material,Iron,PrimitiveType.Cube,new Vector3(-.166f,.16f,1.313f),
                new Vector3(.014f,.009f,.065f),new Vector3(0,43,0));
            Box(red,-.64f,.112f,1.347f,.102f,.018f,.083f);
            Box(Iron,.605f,.122f,1.304f,.055f,.03f,.335f);
            Box(China,.605f,.142f,1.304f,.023f,.023f,.289f);
            Dial(Steel,.61f,.233f,1.214f,.048f,.256f);
            Box(Steel,.61f,.339f,1.219f,.048f,.052f,.108f);
            Box(Iron,.666f,.34f,1.30f,.169f,.05f,.057f);
            for(int i=0;i<3;i++)
            {
                var set=CafeModels.Create(body,CafeModels.Tea,new Vector3(-.735f+.26f*i,.315f,.85f));
                set.transform.localScale=Vector3.one*.78f;
            }
            for (int j = 0; j < 3; j++)
                Part(body,material,j % 2 == 0 ? China : red,PrimitiveType.Cylinder,
                    new Vector3(.09f,.316f,.866f+j*.032f),new Vector3(.24f,.016f,.24f),new Vector3(90,0,0));
        }


        private static void Round(Transform parent, Material material, Color color, float z, float diameter, float height) =>
            Part(parent, material, color, PrimitiveType.Cylinder, new Vector3(0,0,z),
                new Vector3(diameter, height * .5f, diameter), new Vector3(90,0,0));

        private static void Part(Transform parent, Material material, Color color, PrimitiveType shape,
            Vector3 position, Vector3 scale, Vector3 rotation = default)
        {
            var part = GameObject.CreatePrimitive(shape);
            var collider = part.GetComponent<Collider>();
            collider.enabled = false;
            Destroy(collider);
            part.transform.SetParent(parent, false);
            part.transform.localPosition = position;
            part.transform.localScale = scale;
            part.transform.localEulerAngles = rotation;
            var renderer = part.GetComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            var properties = new MaterialPropertyBlock();
            properties.SetColor("_Tint", color);
            if (color == Steel) properties.SetFloat("_Steel", 1f);
            renderer.SetPropertyBlock(properties);
        }
    }
}
