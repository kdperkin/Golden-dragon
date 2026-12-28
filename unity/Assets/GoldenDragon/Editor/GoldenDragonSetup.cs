#if UNITY_EDITOR
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace GoldenDragon.EditorTools {
    public static class GoldenDragonSetup {
        public const string ResourcesDir = "Assets/GoldenDragon/Resources/GoldenDragon";
        public const string ScenePath = "Assets/GoldenDragon/Scenes/GoldenDragon.unity";

        [MenuItem("Golden Dragon/1. Apply Texture Import Settings")]
        public static int ApplyTextureSettings() {
            int changed = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:Texture2D", new[] { ResourcesDir })) {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                if (!(AssetImporter.GetAtPath(path) is TextureImporter ti)) continue;
                // Settings from unity/README.md: no scaling, no compression, no mipmaps.
                ti.textureType = TextureImporterType.Default;
                ti.alphaIsTransparency = true;
                ti.npotScale = TextureImporterNPOTScale.None;
                ti.maxTextureSize = 4096;
                ti.textureCompression = TextureImporterCompression.Uncompressed;
                ti.mipmapEnabled = false;
                ti.wrapMode = TextureWrapMode.Clamp;
                ti.filterMode = FilterMode.Bilinear;
                ti.SaveAndReimport();
                changed++;
            }
            Debug.Log("Golden Dragon: import settings applied to " + changed + " textures");
            return changed;
        }

        [MenuItem("Golden Dragon/2. Build Game Scene")]
        public static void BuildScene() {
            System.IO.Directory.CreateDirectory("Assets/GoldenDragon/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var cam = new GameObject("Main Camera") { tag = "MainCamera" }.AddComponent<Camera>();
            cam.orthographic = true; cam.orthographicSize = 3.6f; cam.transform.position = new Vector3(0, 0, -10);
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(.02f, .03f, .08f);
            new GameObject("Golden Dragon").AddComponent<GDGame>();
            EditorSceneManager.SaveScene(scene, ScenePath);
            var scenes = EditorBuildSettings.scenes.Where(s => s.path != ScenePath).ToList();
            scenes.Insert(0, new EditorBuildSettingsScene(ScenePath, true));
            EditorBuildSettings.scenes = scenes.ToArray();
            Debug.Log("Golden Dragon: scene saved to " + ScenePath + " and set as the first build scene");
        }

        [MenuItem("Golden Dragon/3. Allow HTTP Test Server in Development")]
        public static void AllowDevelopmentHttp() {
            // The local V10 server runs on http://localhost:8080. Release builds still require HTTPS.
            PlayerSettings.insecureHttpOption = InsecureHttpOption.DevelopmentOnly;
            Debug.Log("Golden Dragon: HTTP allowed in the Editor and development builds only");
        }

        [MenuItem("Golden Dragon/Set Up Everything")]
        public static void SetUpEverything() { ApplyTextureSettings(); AllowDevelopmentHttp(); BuildScene(); GDSlotsSetup.BuildScene(); EditorSceneManager.OpenScene(ScenePath); }
    }
}
#endif
