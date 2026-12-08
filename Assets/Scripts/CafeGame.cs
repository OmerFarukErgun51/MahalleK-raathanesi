using System;
using System.Net;
using System.Net.Sockets;
using UnityEngine;

namespace Mahalle
{
    public sealed class CafeGame : MonoBehaviour
    {
        [Serializable] private sealed class InputPacket { public float x, y; public bool action; }
        [Serializable] private sealed class StatePacket { public int player; public CafeShift shift; }

        private readonly CafeLan.Link[] links = new CafeLan.Link[4];
        private readonly Vector2[] directions = new Vector2[4];
        private readonly float[] lastInput = new float[4];
        private readonly bool[] actions = new bool[4];
        private CafeLan network;
        private CafeShift shift;
        private CafeRoom room;
        private Camera view;
        private int player, joystick = -1;
        private Vector2 joystickStart, stick;
        private bool host, connecting, actionQueued;
        private float nextPacket;
        private string address = "", status = "", hostAddress = "";
        private GUIStyle title, heading, small, button, actionButton, tag, field;
        private Texture2D dark, mint, dim, amber;
        private float scale = 1;
        private Rect area;

        private void Awake()
        {
            Application.targetFrameRate = 60;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Input.multiTouchEnabled = true;
            var cameraObject = new GameObject("Servis kamerası");
            view = cameraObject.AddComponent<Camera>();
            view.orthographic = true;
            view.clearFlags = CameraClearFlags.SolidColor;
            view.backgroundColor = new Color32(186, 163, 138, 255);
            view.transform.position = new Vector3(0, 18, -15);
            view.transform.LookAt(new Vector3(0, 0, .15f));
            room = new CafeRoom(transform);
            room.Present(new CafeShift(), false);
        }

        private void Update()
        {
            view.orthographicSize = Mathf.Max(7.05f, 10.4f / view.aspect);
            UpdateScreen();
            Receive();
            if (shift == null) return;
            Vector2 direction = ReadControls();
            if (network == null || host)
            {
                float delta = Mathf.Min(Time.deltaTime, .06f);
                directions[player] = direction;
                actions[player] |= actionQueued;
                actionQueued = false;
                shift.Advance(delta);
                for (int i = 0; i < links.Length; i++)
                {
                    if (i != player && Time.unscaledTime - lastInput[i] > .35f) directions[i] = Vector2.zero;
                    shift.Move(i, directions[i], delta);
                    if (actions[i] && shift.workers[i].active) shift.Interact(i);
                    actions[i] = false;
                }
            }
            if (network != null && Time.unscaledTime >= nextPacket)
            {
                nextPacket = Time.unscaledTime + .066f;
                if (host)
                {
                    for (int i = 1; i < links.Length; i++)
                        links[i]?.Send(JsonUtility.ToJson(new StatePacket { player = i, shift = shift }));
                }
                else
                {
                    links[0]?.Send(JsonUtility.ToJson(new InputPacket { x = direction.x, y = direction.y, action = actionQueued }));
                    actionQueued = false;
                }
            }
            room.Present(shift, network != null && !host);
        }

        private void Receive()
        {
            if (network == null) return;
            if (network.Error != null)
            {
                ResetSession(host ? "Yerel oda kapandı." : network.Error);
                return;
            }
            while (network.TryTake(out CafeLan.Link link))
            {
                if (!host)
                {
                    links[0] = link;
                    continue;
                }
                int slot = Array.FindIndex(links, 1, candidate => candidate == null);
                if (slot < 0)
                {
                    link.Send("FULL");
                    link.Dispose();
                    continue;
                }
                links[slot] = link;
                shift.Join(slot);
            }
            for (int i = 0; i < links.Length; i++)
            {
                CafeLan.Link link = links[i];
                if (link == null) continue;
                while (link.TryRead(out string packet))
                {
                    try
                    {
                        if (!host)
                        {
                            if (packet == "FULL") { ResetSession("Oda dolu."); return; }
                            StatePacket next = JsonUtility.FromJson<StatePacket>(packet);
                            if (next?.shift?.workers?.Length != 4 ||
                                next.shift.tables?.Length != CafeShift.Tables.Length ||
                                next.player < 1 || next.player >= 4)
                            {
                                link.Dispose();
                                break;
                            }
                            shift = next.shift;
                            player = next.player;
                            connecting = false;
                        }
                        else
                        {
                            InputPacket input = JsonUtility.FromJson<InputPacket>(packet);
                            if (input == null || !float.IsFinite(input.x) || !float.IsFinite(input.y)) continue;
                            directions[i] = Vector2.ClampMagnitude(new Vector2(input.x, input.y), 1);
                            actions[i] |= input.action;
                            lastInput[i] = Time.unscaledTime;
                        }
                    }
                    catch (ArgumentException)
                    {
                        link.Dispose();
                        break;
                    }
                }
                if (!link.Closed) continue;
                links[i] = null;
                if (!host) { ResetSession("Bağlantı kapandı."); return; }
                shift.Leave(i);
                directions[i] = Vector2.zero;
                actions[i] = false;
            }
        }

        private void UpdateScreen()
        {
            Rect safe = Screen.safeArea;
            scale = Mathf.Max(.5f, safe.height / 640);
            area = new Rect(safe.x / scale, (Screen.height - safe.yMax) / scale,
                safe.width / scale, safe.height / scale);
        }

        private Vector2 ReadControls()
        {
            if (shift.Finished) return Vector2.zero;
            Vector2 direction = new(
                (Held(KeyCode.D, KeyCode.RightArrow) ? 1 : 0) - (Held(KeyCode.A, KeyCode.LeftArrow) ? 1 : 0),
                (Held(KeyCode.W, KeyCode.UpArrow) ? 1 : 0) - (Held(KeyCode.S, KeyCode.DownArrow) ? 1 : 0));
            if (Input.GetKeyDown(KeyCode.E)) actionQueued = true;
            if (Input.GetMouseButtonDown(0) && Input.touchCount == 0 && ActionRect().Contains(GuiPoint(Input.mousePosition)))
                actionQueued = true;
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                Vector2 point = GuiPoint(touch.position);
                if (touch.phase == TouchPhase.Began)
                {
                    if (ActionRect().Contains(point)) actionQueued = true;
                    else if (joystick < 0 && point.x < area.x + area.width * .42f && point.y > area.y + area.height * .56f)
                    {
                        joystick = touch.fingerId;
                        joystickStart = point;
                    }
                }
                if (joystick != touch.fingerId) continue;
                if (touch.phase is TouchPhase.Ended or TouchPhase.Canceled)
                {
                    joystick = -1;
                    stick = Vector2.zero;
                }
                else
                {
                    Vector2 offset = (point - joystickStart) / 55;
                    stick = Vector2.ClampMagnitude(new Vector2(offset.x, -offset.y), 1);
                }
            }
            return joystick >= 0 ? stick : direction;
        }

        private static bool Held(KeyCode first, KeyCode second) => Input.GetKey(first) || Input.GetKey(second);

        private Vector2 GuiPoint(Vector2 point) => new(point.x / scale, (Screen.height - point.y) / scale);
        private Rect ActionRect() => new(area.xMax - 329, area.yMax - 112, 307, 73);

        private void StartSession(bool lan)
        {
            if (lan)
            {
                network = new CafeLan();
                try
                {
                    network.Host();
                    hostAddress = CafeLan.Address();
                }
                catch (SocketException) { ResetSession("Yerel oda açılamadı. Bağlantı noktasını kontrol et."); return; }
            }
            host = lan;
            shift = new CafeShift();
            shift.Join(0);
        }

        private void JoinSession()
        {
            if (!IPAddress.TryParse(address.Trim(), out IPAddress ip) ||
                ip.AddressFamily != AddressFamily.InterNetwork)
            {
                status = "Oda sahibinin IPv4 adresini gir.";
                return;
            }
            network = new CafeLan();
            network.Join(ip);
            connecting = true;
            status = "Odaya bağlanılıyor…";
        }

        private void ResetSession(string message = "")
        {
            network?.Dispose();
            network = null;
            for (int i = 0; i < links.Length; i++)
            {
                links[i]?.Dispose();
                links[i] = null;
            }
            Array.Clear(directions, 0, directions.Length);
            Array.Clear(actions, 0, actions.Length);
            Array.Clear(lastInput, 0, lastInput.Length);
            player = 0;
            joystick = -1;
            actionQueued = false;
            stick = Vector2.zero;
            shift = null;
            host = connecting = false;
            status = message;
            room?.Present(new CafeShift(), false);
        }

        private void OnApplicationPause(bool paused)
        {
            if (!paused) return;
            joystick = -1;
            stick = Vector2.zero;
            actionQueued = false;
            if (network != null && !host) links[0]?.Send("{}");
        }

        private void OnDestroy() => ResetSession();

        private void OnGUI()
        {
            CreateStyles();
            GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1));
            if (shift == null) DrawMenu();
            else DrawGame();
        }

        private void DrawMenu()
        {
            float x = area.center.x - 220, y = area.center.y - 192;
            GUI.DrawTexture(new Rect(x, y, 440, 385), dark);
            GUI.Label(new Rect(x + 27, y + 20, 390, 50), "Mahalle Kıraathanesi", title);
            GUI.Label(new Rect(x + 28, y + 80, 386, 27), "Masadan sipariş al, hazırla ve servis et.", small);
            if (connecting)
            {
                GUI.Label(new Rect(x + 28, y + 138, 380, 35), status, heading);
                if (GUI.Button(new Rect(x + 28, y + 196, 382, 56), "Vazgeç", button)) ResetSession();
                return;
            }
            if (GUI.Button(new Rect(x + 28, y + 126, 382, 53), "Tek oyuncu", actionButton)) StartSession(false);
            if (GUI.Button(new Rect(x + 28, y + 191, 382, 50), "Wi-Fi odası aç", button)) StartSession(true);
            GUI.Label(new Rect(x + 28, y + 250, 380, 24), "Aynı Wi-Fi · Oda sahibinin IP adresi", small);
            address = GUI.TextField(new Rect(x + 28, y + 280, 230, 46), address, 15, field);
            if (GUI.Button(new Rect(x + 269, y + 280, 141, 46), "Katıl", button)) JoinSession();
            GUI.Label(new Rect(x + 28, y + 337, 380, 25), status, small);
        }

        private void DrawGame()
        {
            for (int i = 0; i < shift.tables.Length; i++)
            {
                Table table = shift.tables[i];
                string label = table.phase switch
                {
                    Phase.Waiting => $"M{i + 1} · Sipariş",
                    Phase.Ordered => $"M{i + 1} · {CafeShift.Name(table.order)}",
                    Phase.Bill => $"M{i + 1} · Hesap",
                    Phase.Dirty => $"M{i + 1} · Kirli",
                    _ => ""
                };
                if (label != "") WorldLabel(CafeShift.Tables[i] + Vector3.up * 1.52f, label);
            }
            string[] labels = { "ÇAY", "KAHVE", "TOST", "TATLI", "KASA", "BULAŞIK" };
            for (int i = 0; i < labels.Length; i++)
                WorldLabel(CafeShift.Stations[i] + new Vector3(0, 1.89f, .21f), labels[i]);
            int seconds = Mathf.CeilToInt(shift.remaining);
            GUI.DrawTexture(new Rect(area.x + 17, area.y + 15, 441, network != null ? 72 : 47), dark);
            GUI.Label(new Rect(area.x + 31, area.y + 19, 422, 38),
                $"{seconds / 60:00}:{seconds % 60:00}    ·    {shift.cash} TL    ·    {shift.served} servis", heading);
            if (network != null)
            {
                int count = Array.FindAll(shift.workers, worker => worker.active).Length;
                string connection = host ? $"{hostAddress}:{CafeLan.Port}    ·    {count}/4 oyuncu" : $"Wi-Fi odası    ·    {count}/4 oyuncu";
                GUI.Label(new Rect(area.x + 31, area.y + 54, 412, 26), connection, small);
            }
            if (GUI.Button(new Rect(area.xMax - 93, area.y + 15, 75, 41), "Çık", button))
            {
                ResetSession();
                return;
            }
            if (shift.Finished)
            {
                float x = area.center.x - 167, y = area.center.y - 81;
                GUI.DrawTexture(new Rect(x, y, 334, 170), dark);
                GUI.Label(new Rect(x + 24, y + 20, 295, 43), "Vardiya bitti", title);
                GUI.Label(new Rect(x + 25, y + 66, 285, 28), $"{shift.served} servis · {shift.cash} TL", heading);
                if (GUI.Button(new Rect(x + 24, y + 109, 286, 45), "Ana menü", button)) ResetSession();
                return;
            }
            Vector2 center = joystick >= 0 ? joystickStart : new Vector2(area.x + 84, area.yMax - 81);
            GUI.DrawTexture(new Rect(center.x - 58, center.y - 58, 116, 116), dim);
            Vector2 knob = center + new Vector2(stick.x, -stick.y) * 34;
            GUI.DrawTexture(new Rect(knob.x - 21, knob.y - 21, 42, 42), mint);
            Rect action = ActionRect();
            string prompt = shift.Prompt(player, out int target);
            GUI.DrawTexture(action, target >= 0 ? amber : dark);
            GUI.Label(action, prompt == "" ? "Etkileşim" : prompt, target >= 0 ? actionButton : button);
            string carrying = shift.Carrying(player);
            if (carrying != "")
                GUI.Label(new Rect(action.x, action.y - 34, action.width, 30), $"Elinde · {carrying}", tag);
        }

        private void WorldLabel(Vector3 position, string value)
        {
            Vector3 projected = view.WorldToScreenPoint(position);
            Vector2 point = GuiPoint(projected);
            GUIContent text = new(value);
            float width = tag.CalcSize(text).x + 12;
            GUI.Label(new Rect(point.x - width / 2, point.y - 13, width, 25), text, tag);
        }

        private void CreateStyles()
        {
            if (title != null) return;
            dark = Swatch(new Color32(28, 47, 36, 249));
            dim = Swatch(new Color32(32, 55, 42, 147));
            mint = Swatch(new Color32(192, 218, 154, 228));
            amber = Swatch(new Color32(247, 189, 99, 255));
            title = Style(GUI.skin.label, 33, FontStyle.Bold, TextAnchor.MiddleLeft, Color.white);
            heading = Style(GUI.skin.label, 23, FontStyle.Bold, TextAnchor.MiddleLeft, Color.white);
            small = Style(GUI.skin.label, 17, FontStyle.Normal, TextAnchor.MiddleLeft, new Color32(236, 223, 190, 255));
            button = Style(GUI.skin.button, 21, FontStyle.Bold, TextAnchor.MiddleCenter, Color.white, dim);
            actionButton = Style(GUI.skin.button, 21, FontStyle.Bold, TextAnchor.MiddleCenter, new Color32(60, 40, 23, 255), amber);
            tag = Style(GUI.skin.label, 16, FontStyle.Bold, TextAnchor.MiddleCenter, Color.white, dark);
            field = Style(GUI.skin.textField, 20, FontStyle.Normal, TextAnchor.MiddleLeft, Color.white, dim);
        }

        private static Texture2D Swatch(Color color)
        {
            var texture = new Texture2D(1, 1);
            texture.SetPixel(0, 0, color);
            texture.Apply();
            return texture;
        }

        private static GUIStyle Style(GUIStyle source, int size, FontStyle weight, TextAnchor align, Color color, Texture2D fill = null)
        {
            var style = new GUIStyle(source) { fontSize = size, alignment = align, fontStyle = weight };
            foreach (GUIStyleState state in new[] { style.normal, style.hover, style.active, style.focused })
            {
                state.textColor = color;
                if (fill != null) state.background = fill;
            }
            return style;
        }
    }
}
