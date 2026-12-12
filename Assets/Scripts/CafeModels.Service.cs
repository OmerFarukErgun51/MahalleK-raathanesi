using UnityEngine;

namespace Mahalle
{
    internal sealed partial class CafeModels
    {
        private const int Silver=0xc8d1da, Copper=0xc77b42, White=0xfff9ec;

        private void Ring(float z,float r,float top,float outer,int tint,int type=0,bool petals=false)
        {
            Vector3 At(int i,float radius,float height)
            {
                float a=i*Mathf.PI/32;
                return new Vector3(radius*Mathf.Cos(a),radius*Mathf.Sin(a),height);
            }
            for(int k=0;k<64;k++)
                Quad(At(k,r,z),At(k+1,r,z),At(k+1,outer,top),At(k,outer,top),
                    petals && (k+2)%8<4 ? 0xc94434 : tint,type);
        }

        private void Accessory(int id)
        {
            if(id==Hooks)
            {
                Board(0,0,-.079f,.883f,.056f,.158f,Walnut);
                Board(0,.028f,-.063f,.83f,.014f,.126f,Oak);
                for(int i=-1;i<=1;i++) {
                    Vector3 p=new Vector3(.29f*i,.04f,-.024f);
                    Beam(p,p+Vector3.up*.12f,.019f,Brass,Metal);
                    Beam(p+Vector3.up*.12f,p+new Vector3(0,.14f,.084f),.019f,Brass,Metal,8,.025f);
                }
                return;
            }
            if(id==Tray)
            {
                Ring(0,.244f,.041f,.273f,0x67737b,Metal);
                Ring(.041f,.273f,.046f,.258f,Silver,Metal);
                Ring(.046f,.258f,.012f,.238f,0x8d979c,Metal);
                Ring(.012f,.238f,.012f,0,Silver,Metal);
                for(int m=0;m<3;m++) {
                    var axis=Quaternion.AngleAxis(m*120+30,Vector3.forward)*Vector3.right;
                    Vector3 Point(float t) => axis*(.259f*(1-t*t*t))+Vector3.forward*(.032f+.31f*t);
                    for(int k=0;k<12;k++) Beam(Point(k/12f),Point((k+1)/12f),.012f,Copper,Metal);
                }
                Beam(Vector3.forward*.318f,Vector3.forward*.373f,.038f,Brass,Metal,12,.023f);
                Vector3 Loop(float a) => new Vector3(.047f*Mathf.Cos(a),0,.411f+.047f*Mathf.Sin(a));
                for(int i=0;i<18;i++) Beam(Loop(i*Mathf.PI/9),Loop((i+1)*Mathf.PI/9),.009f,Copper,Metal);
                return;
            }
            // Red petal saucer, sugar and teaspoon.
            Ring(0,.074f,.031f,.159f,White,0,true);
            Ring(.031f,.159f,.038f,.156f,White);
            Ring(.038f,.156f,.036f,.149f,Brass);
            Ring(.036f,.149f,.014f,.094f,White,0,true);
            Ring(.014f,.094f,.014f,0,White);
            Board(-.089f,-.047f,.026f,.041f,.041f,.039f,White,0,.004f);
            Board(-.062f,-.091f,.026f,.04f,.04f,.039f,White,0,.004f);
            Beam(new Vector3(.077f,-.088f,.036f),new Vector3(.154f,.065f,.046f),.007f,Silver,Metal,8,.01f);
            Board(.077f,-.086f,.03f,.038f,.052f,.014f,Silver,Metal,.018f);
            Ring(.015f,.047f,.032f,.05f,Silver,Metal);
            Ring(.032f,.05f,.064f,.058f,White,Glass);
            Ring(.064f,.058f,.092f,.05f,White,Glass);
            Ring(.092f,.05f,.128f,.038f,White,Glass);
            Ring(.128f,.038f,.154f,.041f,White,Glass);
            Ring(.154f,.041f,.202f,.064f,White,Glass);
            Ring(.202f,.064f,.209f,.064f,White);
            Ring(.209f,.064f,.209f,.057f,Silver);
            Ring(.209f,.057f,.188f,.05f,0xdbe7ed);
            Ring(.188f,.05f,.188f,0,White,Glass);
        }

        internal static void DrinkLevel(GameObject cup, float ratio,float fill)
        {
            var renderer=cup.GetComponent<MeshRenderer>();
            var state=new MaterialPropertyBlock();
            state.SetFloat("_Drink",fill);
            state.SetColor("_TeaColor",TeaPour.Tone(ratio));
            renderer.SetPropertyBlock(state);
        }
    }
}
