using UnityEngine;

namespace Mahalle
{
    public sealed partial class MapSurfaceSelection
    {
        private ShopService service;
        private string serviceMessage;
        private float messageUntil;
        private int cash;
        private float elapsed;
        private const float SecondsPerHour = 30f;
        private const float OpeningHour = 7f;
        private static readonly int LightCycle = Shader.PropertyToID("_MahalleLightCycle");
        private float Hour => Mathf.Min(24, OpeningHour + elapsed / SecondsPerHour);
        private string CashKey => "Mahalle.Kiraathane.Kasa.v1:" + gameObject.scene.path;
        private static Rect ServicePanel => new Rect(Screen.width / ShopScale - 328f, 16f, 312f, 83f);

        private void Notify(string text)
        {
            serviceMessage = text;
            messageUntil = Time.unscaledTime + 5f;
        }

        private void StartService()
        {
            FindFurniture(true);
            var owner = FindAnyObjectByType<MainCharacterMovement>();
            if (!Entrance || owner == null || furniture == null)
            {
                Notify("Kapı, işletmeci veya mobilya alanı eksik.");
                return;
            }

            ShopService next = null;
            string issue = "Giriş bulunamadı.";
            foreach (var door in Doors)
            {
                next = new ShopService(owner, door, furniture, grid, shopFloor.bounds);
                issue = next.Open();
                if (issue == null) break;
            }
            if (issue != null)
            {
                Notify(issue);
                return;
            }

            CloseShop();
            SelectShopSurface(null, default);
            hovered = SelectedParcel = null;
            ApplyGround();
            service = next;
            elapsed = 0;
            UpdateLighting();
        }

        private void UpdateLighting()
        {
            float sunset = Mathf.SmoothStep(0, 1, 1 - Mathf.Abs(Hour - 19f) * .5f);
            float night = Mathf.SmoothStep(0, 1, (Hour - 18f) / 3f);
            Shader.SetGlobalVector(LightCycle, new Vector4(sunset, night, 0, 0));
        }

        private void UpdateService()
        {
            elapsed += Time.deltaTime;
            UpdateLighting();
            if (Hour >= 24 && !service.Closing)
                service.Close();
            int revenue = service.Revenue;
            service.Tick(Time.deltaTime, Application.isFocused && Input.GetKeyDown(KeyCode.E));
            if (service.Revenue > revenue)
            {
                cash += service.Revenue - revenue;
                PlayerPrefs.SetInt(CashKey, cash);
                PlayerPrefs.Save();
            }
            if (service.Finished)
            {
                Notify($"{service.Sales} çay satıldı. Gelir {service.Revenue} TL.");
                StopService();
            }
        }

        private void StopService()
        {
            if (service != null)
                Shader.SetGlobalVector(LightCycle, Vector4.zero);
            tea = null;
            service?.Dispose();
            service = null;
        }

        private void StarterLayout()
        {
            FindFurniture(true);
            if (furniture == null || furniture.Placed.Count != 0)
                return;
            Bounds floor = shopFloor.bounds;
            var origin = grid.WorldToCell(floor.min + new Vector3(.01f,.01f,floor.extents.z));
            var pieces = new (int x, int y, int product, int direction)[]
            {
                (3,3,0,0), (8,3,0,0), (3,2,1,2), (3,4,1,0), (2,3,1,3), (4,3,1,1),
                (8,2,1,2), (8,4,1,0), (7,3,1,3), (9,3,1,1), (4,0,2,0)
            };
            foreach (var piece in pieces)
            {
                Vector3Int cell = origin + new Vector3Int(piece.x, piece.y, 0);
                string error = furniture.Place(FurniturePrefab(piece.product), cell, floor.center.z, piece.direction,
                    stove: piece.product == 2);
                if (error != null)
                {
                    furniture.PrepareLayoutRestore();
                    Notify(error);
                    return;
                }
            }
            foreach (var piece in pieces)
                if (storedFurniture[piece.product] > 0)
                    storedFurniture[piece.product]--;
            Physics.SyncTransforms();
            SaveLayout();
            Notify("İki masa, sekiz sandalye ve çay ocağı hazır.");
        }

        private void DrawServicePanel()
        {
            var panel = ServicePanel;
            bool empty = furniture == null || furniture.Placed.Count == 0;
            Fill(panel, Ink, 11f);
            GUI.BeginGroup(panel);
            if (service == null)
                DrawLabel(new Rect(14, 6, 155, 32), $"Kasa   {cash} TL", titleStyle, Cream);
            else
            {
                int minutes = Mathf.FloorToInt(Hour * 60f);
                DrawLabel(new Rect(14, 6, 161, 32), $"{minutes / 60:00}:{minutes % 60:00}    ·    {cash} TL", detailStyle, Gold);
            }
            bool closing = service != null && service.Closing;
            string label = service == null ? "Dükkânı aç" : closing ? "Kapanıyor…" : "Servisi bitir";
            if (DrawControl(new Rect(175, 8, 126, 32), label, closing ? Card : Gold, closing ? Cream : Ink))
            {
                if (service == null)
                    StartService();
                else
                    service.Close();
            }
            if (service == null && empty)
            {
                if (DrawControl(new Rect(11, 47, 290, 27), "Hazır düzen kur   ·   2 masa ve çay ocağı", Card, Cream))
                    StarterLayout();
            }
            else
            {
                string status = service?.Hint ?? "Kapalı   ·   Ocakta E ile çay dene";
                DrawLabel(new Rect(14, 42, 292, 32), status, detailStyle, Cream);
            }
            GUI.EndGroup();

            if (service == null)
            {
                if (Time.unscaledTime < messageUntil && !string.IsNullOrEmpty(serviceMessage))
                {
                    Rect note = new Rect(panel.xMax - 380f, panel.yMax + 6f, 380, 33);
                    Fill(note, Card, 7);
                    DrawLabel(note, serviceMessage, cardStyle, Cream);
                }
                return;
            }

            if (service.Order != null)
                DrawWorldLabel(service.Order.position, 1.48f, TeaPour.Names[service.Recipe] + " çay", Cream);
            if (service.Marker != null)
                DrawWorldLabel(service.Marker.position, service.MarkerHeight, service.MarkerText, Gold);
        }

        private void DrawWorldLabel(Vector3 point, float height, string text, Color color)
        {
            Vector3 screen = view.WorldToScreenPoint(point + view.transform.up * height);
            Vector2 anchor = new Vector2(screen.x, Screen.height - screen.y) / ShopScale;
            float width = cardStyle.CalcSize(new GUIContent(text)).x + 22;
            Rect rect = new Rect(anchor.x - width * .5f, anchor.y - 29, width, 25);
            if (screen.z <= 0 || ServicePanel.Overlaps(rect))
                return;
            Fill(rect, color, 8);
            DrawLabel(rect, text, cardStyle, Ink);
        }
    }
}
