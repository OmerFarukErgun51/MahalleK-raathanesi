using System.Reflection;
using UnityEditor;
using UnityEngine;

namespace Mahalle
{
    [InitializeOnLoad]
    internal static class GamePreviewFit
    {
        private const BindingFlags InstanceMembers = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        private static readonly System.Type GameViewType = typeof(EditorWindow).Assembly.GetType("UnityEditor.GameView");
        private static readonly FieldInfo ZoomArea = GameViewType?.GetField("m_ZoomArea", InstanceMembers);
        private static readonly FieldInfo DefaultScale = GameViewType?.GetField("m_defaultScale", InstanceMembers);
        private static readonly PropertyInfo LowResolution = GameViewType?.GetProperty("lowResolutionForAspectRatios", InstanceMembers);
        private static readonly PropertyInfo Scale = ZoomArea?.FieldType.GetProperty("scale", InstanceMembers);
        private static readonly MethodInfo SetTransform = ZoomArea?.FieldType.GetMethod("SetTransform", InstanceMembers,
            null, new[] { typeof(Vector2), typeof(Vector2) }, null);
        private static double nextCheck;

        static GamePreviewFit()
        {
            // The editor's Game tab zoom is separate from the in-game orthographic camera.
            if (Application.isBatchMode || DefaultScale == null || Scale == null || SetTransform == null)
                return;

            EditorApplication.delayCall += FitOpenPreviews;
            EditorApplication.playModeStateChanged += OnPlayModeChanged;
            EditorApplication.update += KeepFocusedPreviewFitted;
        }

        private static void OnPlayModeChanged(PlayModeStateChange state)
        {
            if (state == PlayModeStateChange.EnteredPlayMode)
                EditorApplication.delayCall += FitOpenPreviews;
        }

        private static void FitOpenPreviews()
        {
            foreach (Object view in Resources.FindObjectsOfTypeAll(GameViewType))
                Fit((EditorWindow)view);
        }

        private static void KeepFocusedPreviewFitted()
        {
            double now = EditorApplication.timeSinceStartup;
            if (now < nextCheck)
                return;

            nextCheck = now + 0.2;
            EditorWindow focused = EditorWindow.focusedWindow;
            if (focused != null && GameViewType.IsInstanceOfType(focused))
                Fit(focused);
        }

        private static void Fit(EditorWindow view)
        {
            object area = ZoomArea.GetValue(view);
            if (area == null || view.position.width <= 0f || view.position.height <= 0f)
                return;

            if (LowResolution?.GetValue(view) is true)
                LowResolution.SetValue(view, false);

            float fit = Mathf.Min(1f, (float)DefaultScale.GetValue(view));
            if (fit > 0f && !Mathf.Approximately(((Vector2)Scale.GetValue(area)).y, fit))
            {
                SetTransform.Invoke(area, new object[] { Vector2.zero, Vector2.one * fit });
                view.Repaint();
            }
        }
    }
}
