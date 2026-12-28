#if UNITY_EDITOR
using System;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace GoldenDragon.EditorTools {
    public static class GDSlotsSetup {
        public const string ScenePath = "Assets/GoldenDragon/Scenes/GoldenDragonSlots.unity";
        [MenuItem("Golden Dragon/4. Build Slots Collection Scene")]
        public static void BuildScene() {
            foreach (var guid in AssetDatabase.FindAssets("t:Texture2D",new[]{"Assets/GoldenDragon/Resources/GoldenDragonSlots"})) {
                var path=AssetDatabase.GUIDToAssetPath(guid);
                if (!(AssetImporter.GetAtPath(path) is TextureImporter ti)) continue;
                ti.textureType=TextureImporterType.Default; ti.alphaIsTransparency=true;
                ti.npotScale=TextureImporterNPOTScale.None; ti.mipmapEnabled=false;
                ti.maxTextureSize=4096; ti.textureCompression=TextureImporterCompression.Uncompressed;
                ti.wrapMode=TextureWrapMode.Clamp; ti.SaveAndReimport();
            }
            System.IO.Directory.CreateDirectory("Assets/GoldenDragon/Scenes");
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var cam=new GameObject("Main Camera"){tag="MainCamera"}.AddComponent<Camera>();
            cam.clearFlags=CameraClearFlags.SolidColor; cam.backgroundColor=new Color(.03f,.02f,.07f);
            new GameObject("Golden Dragon Slots").AddComponent<GDSlots>();
            EditorSceneManager.SaveScene(scene,ScenePath);
            var scenes=EditorBuildSettings.scenes.Where(s=>s.path!=ScenePath).ToList();
            scenes.Add(new EditorBuildSettingsScene(ScenePath,true)); EditorBuildSettings.scenes=scenes.ToArray();
            Debug.Log("Golden Dragon Slots scene created: "+ScenePath);
        }
        [MenuItem("Golden Dragon/Test Slots Practice Engine")]
        public static void TestEngine() {
            bool[,] mask;
            var g=new int[5,3];
            for(int x=0;x<5;x++) for(int y=0;y<3;y++) g[x,y]=x;
            if(GDSlotEngine.Score(g,out mask)!=0) throw new Exception("Nonmatching row");
            for(int x=0;x<5;x++) g[x,0]=2;
            for(int x=0;x<4;x++) g[x,1]=3;
            g[4,1]=4;
            for(int x=0;x<3;x++) g[x,2]=1;
            g[3,2]=2;
            if(GDSlotEngine.Score(g,out mask)!=95 || !mask[4,0] || mask[4,1] || mask[3,2]) throw new Exception("Score/mask");
            var rng=new System.Random(17);
            for(int i=0;i<1000;i++) {
                int p=GDSlotEngine.Score(GDSlotEngine.Roll(rng),out mask);
                if(p<0 || p>180) throw new Exception("Score range");
            }
            Debug.Log("Golden Dragon slots practice engine checks passed.");
        }
    }
}
#endif
