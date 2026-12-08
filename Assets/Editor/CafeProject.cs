using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.Callbacks;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Mahalle
{
    public static class CafeProject
    {
        private const string ScenePath = "Assets/Scenes/Mahalle.unity";

        public static void PrepareAndCheck()
        {
            Initialize();
            ValidateShift();
            ValidateLan();
            BuildWindows();
        }

        private static void ValidateShift()
        {
            var shift = new CafeShift();
            shift.Join(0);
            shift.Join(1);
            var table = shift.tables[1];
            At(0, CafeShift.Tables[1] + Vector3.forward * 1.2f);
            shift.Interact(0);
            Require(table.phase == Phase.Ordered, "Masadan sipariş al");
            At(1, CafeShift.Stations[(int)Station.Tea] - Vector3.forward * .4f);
            shift.Interact(1);
            shift.Advance(2);
            Require(shift.workers[1].hand == Dish.Tea, "İkinci oyuncu çayı hazırlar");
            At(1, CafeShift.Tables[1] + Vector3.forward * 1.2f);
            shift.Interact(1);
            Require(table.phase == Phase.Eating && shift.served == 1, "Aynı masaya servis et");
            shift.Advance(6);
            shift.Interact(0);
            Require(shift.workers[0].billTable == 1, "Hesabı al");
            shift.Leave(0);
            Require(table.phase == Phase.Bill, "Ayrılan oyuncunun hesabı masaya döner");
            shift.Join(0);
            At(0, CafeShift.Tables[1] + Vector3.forward * 1.2f);
            shift.Interact(0);
            At(0, CafeShift.Stations[(int)Station.Till] + Vector3.left);
            shift.Interact(0);
            Require(shift.cash == 15 && table.phase == Phase.Dirty, "Kasada ödemeyi tamamla");
            At(0, CafeShift.Tables[1] + Vector3.forward * 1.2f);
            shift.Interact(0);
            At(0, CafeShift.Stations[(int)Station.Sink] + Vector3.back * .4f);
            shift.Interact(0);
            shift.Advance(2);
            Require(table.phase == Phase.Empty, "Yıkama masayı tekrar açar");
            CafeShift snapshot = JsonUtility.FromJson<CafeShift>(JsonUtility.ToJson(shift));
            Require(snapshot.served == 1 && snapshot.cash == 15 && snapshot.workers[1].active, "Ortak durum aktarımı");
            Debug.Log("Vardiya doğrulandı: sipariş, iki oyuncuyla hazırlık ve servis, ayrılma, kasa, bulaşık, durum aktarımı.");

            void At(int player, Vector3 point)
            {
                shift.workers[player].x = point.x;
                shift.workers[player].z = point.z;
            }
        }

        private static void ValidateLan()
        {
            using var server = new CafeLan();
            server.Host();
            for (int slot = 1; slot <= 3; slot++)
            {
                using var client = new CafeLan();
                client.Join(System.Net.IPAddress.Loopback);
                using CafeLan.Link remote = WaitForLink(server);
                using CafeLan.Link local = WaitForLink(client);
                remote.Send($"oyuncu-{slot}");
                string packet = null;
                Require(System.Threading.SpinWait.SpinUntil(() => local.TryRead(out packet), 2000) &&
                    packet == $"oyuncu-{slot}", "Yerel bağlantıda paket aktarımı");
            }
            Debug.Log("Yerel TCP bağlantısı üç istemciyle doğrulandı.");

            static CafeLan.Link WaitForLink(CafeLan endpoint)
            {
                CafeLan.Link result = null;
                Require(System.Threading.SpinWait.SpinUntil(() => endpoint.TryTake(out result), 4000), "Yerel bağlantı");
                return result;
            }
        }

        private static void Require(bool condition, string name)
        {
            if (!condition) throw new InvalidOperationException(name);
        }

        public static void Initialize()
        {
            PlayerSettings.companyName = "Mahalle";
            PlayerSettings.productName = "Mahalle Kıraathanesi";
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
            PlayerSettings.allowedAutorotateToPortrait = false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = true;
            PlayerSettings.allowedAutorotateToLandscapeRight = true;
            PlayerSettings.runInBackground = true;
            PlayerSettings.colorSpace = ColorSpace.Gamma;
            PlayerSettings.Android.forceInternetPermission = true;
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.mahalle.kiraathane");
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.iOS, "com.mahalle.kiraathane");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);
            Directory.CreateDirectory("Assets/Scenes");
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            new GameObject("Mahalle Kıraathanesi").AddComponent<CafeGame>();
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
        }

        [MenuItem("Mahalle/Windows test sürümü oluştur")]
        public static void BuildWindows() => Build(BuildTarget.StandaloneWindows64, "Builds/Windows/Mahalle.exe");

        [MenuItem("Mahalle/Android test APK oluştur")]
        public static void BuildAndroid()
        {
            EditorUserBuildSettings.buildAppBundle = false;
            Build(BuildTarget.Android, "Builds/Android/Mahalle.apk");
        }

        private static void Build(BuildTarget target, string location)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(location));
            BuildReport report = BuildPipeline.BuildPlayer(new[] { ScenePath }, location, target, BuildOptions.None);
            if (report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"Derleme başarısız: {report.summary.result}");
            Debug.Log($"Build OK: {location}");
        }

        [PostProcessBuild]
        private static void AddLocalNetworkUsage(BuildTarget target, string location)
        {
            if (target != BuildTarget.iOS) return;
            string path = Path.Combine(location, "Info.plist");
            var plist = System.Xml.Linq.XDocument.Load(path);
            var values = plist.Root?.Element("dict");
            if (values == null || values.Elements("key").Any(key => key.Value == "NSLocalNetworkUsageDescription")) return;
            values.Add(new System.Xml.Linq.XElement("key", "NSLocalNetworkUsageDescription"),
                new System.Xml.Linq.XElement("string", "Aynı Wi-Fi ağındaki oyuncularla kıraathane odasına bağlanır."));
            plist.Save(path);
        }
    }
}
