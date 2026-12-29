using System.Collections.Generic;
using UnityEngine;

namespace GoldenDragon {
    // Plays one 4x4 (16-frame) atlas from Resources/GoldenDragon. Frame sizes and speeds
    // match assets/animations/manifest.json. Sprites are cached per creature and size,
    // so spawning many fish does not create new sprites each time.
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class GoldenDragonSpriteAnimator : MonoBehaviour {
        public enum Creature { Koi, Striped, Purple, Silver, Golden, Rose, Ray, Turtle, Mummy, Cat, Dark, Puffer, Octopus, PinkRound, Cyan, Serpent, Phoenix, Monk, G_Golden, G_Silver, G_Rose, G_Dark, G_Ray, G_Turtle, G_Striped, G_Octopus, G_Koi, G_Purple, G_Cyan, Monk_Gold, Edragon, Clownfish }
        public Creature creature = Creature.Koi;
        public float displayWidth = 1f;
        [Range(0, 1)] public float startPhase = 0f;
        public bool frozen;
        public bool faceLeft;

        SpriteRenderer target;
        Sprite[] frames;
        float cycle, rate;
        int lastFrame = -1;

        static readonly Dictionary<string, Sprite[]> cache = new Dictionary<string, Sprite[]>();

        public void SetFrozen(bool value) { frozen = value; }
        public void SetFacing(float horizontal) { if (horizontal != 0) faceLeft = horizontal < 0; }

        public static string KeyOf(Creature c) => c == Creature.PinkRound ? "pink_round" : c.ToString().ToLowerInvariant();

        public static bool TryParse(string key, out Creature c) {
            if (key == "pink_round") { c = Creature.PinkRound; return true; }
            return System.Enum.TryParse(key, true, out c);
        }

        static void Profile(Creature c, out int baseWidth, out float cps) {
            switch (c) {
                case Creature.Koi: baseWidth = 134; cps = 2.7f; break;
                case Creature.Striped: baseWidth = 279; cps = 3.3f; break;
                case Creature.Purple: baseWidth = 220; cps = 3.0f; break;
                case Creature.Silver: baseWidth = 358; cps = 1.45f; break;
                case Creature.Golden: baseWidth = 368; cps = 1.12f; break;
                case Creature.Rose: baseWidth = 312; cps = 1.35f; break;
                case Creature.Ray: baseWidth = 324; cps = 1.65f; break;
                case Creature.Turtle: baseWidth = 286; cps = 1.05f; break;
                case Creature.Mummy: baseWidth = 266; cps = 1.0f; break;
                case Creature.Cat: baseWidth = 330; cps = 1.35f; break;
                case Creature.Dark: baseWidth = 328; cps = 1.3f; break;
                case Creature.Puffer: baseWidth = 220; cps = 2.1f; break;
                case Creature.Octopus: baseWidth = 270; cps = 1.4f; break;
                case Creature.PinkRound: baseWidth = 220; cps = 1.8f; break;
                case Creature.Cyan: baseWidth = 119; cps = 3.4f; break;
                case Creature.Serpent: baseWidth = 451; cps = 0.85f; break;
                case Creature.Phoenix: baseWidth = 282; cps = 1.1f; break;
                case Creature.Monk: baseWidth = 272; cps = 0.9f; break;
                case Creature.G_Golden: baseWidth = 461; cps = 1.12f; break;
                case Creature.G_Silver: baseWidth = 446; cps = 1.45f; break;
                case Creature.G_Rose: baseWidth = 468; cps = 1.35f; break;
                case Creature.G_Dark: baseWidth = 446; cps = 1.3f; break;
                case Creature.G_Ray: baseWidth = 301; cps = 1.65f; break;
                case Creature.G_Turtle: baseWidth = 264; cps = 1.05f; break;
                case Creature.G_Striped: baseWidth = 279; cps = 3.3f; break;
                case Creature.G_Octopus: baseWidth = 249; cps = 1.4f; break;
                case Creature.G_Koi: baseWidth = 124; cps = 2.7f; break;
                case Creature.G_Purple: baseWidth = 200; cps = 3.0f; break;
                case Creature.Monk_Gold: baseWidth = 408; cps = 0.9f; break;
                case Creature.Edragon: baseWidth = 293; cps = 0.95f; break;
                case Creature.Clownfish: baseWidth = 156; cps = 3.0f; break;
                case Creature.G_Cyan: baseWidth = 108; cps = 3.4f; break;
                default: baseWidth = 100; cps = 1f; break;
            }
        }

        void Awake() { target = GetComponent<SpriteRenderer>(); Load(); }

        void Load() {
            string key = KeyOf(creature);
            Profile(creature, out int baseWidth, out rate);
            string cacheKey = key + "@" + Mathf.RoundToInt(displayWidth * 1000);
            if (!cache.TryGetValue(cacheKey, out frames) || frames == null || frames[0] == null) {
                Texture2D tex = Resources.Load<Texture2D>("GoldenDragon/" + key);
                if (tex == null || tex.width % 4 != 0 || tex.height % 4 != 0) {
                    Debug.LogError("Missing or invalid GoldenDragon atlas: " + key, this); enabled = false; return;
                }
                tex.wrapMode = TextureWrapMode.Clamp; tex.filterMode = FilterMode.Bilinear;
                int w = tex.width / 4, h = tex.height / 4;
                float ppu = baseWidth / Mathf.Max(.01f, displayWidth);
                frames = new Sprite[16];
                // Sheet origin is upper-left; Unity texture rectangles start at bottom-left.
                for (int i = 0; i < 16; i++)
                    frames[i] = Sprite.Create(tex, new Rect(i % 4 * w, (3 - i / 4) * h, w, h), new Vector2(.5f, .5f), ppu, 0, SpriteMeshType.FullRect);
                cache[cacheKey] = frames;
            }
            cycle = startPhase; lastFrame = -1; Apply();
        }

        void Update() {
            if (frames == null) return;
            if (!frozen) cycle = Mathf.Repeat(cycle + Time.deltaTime * rate, 1f);
            Apply();
        }

        void Apply() {
            int i = Mathf.FloorToInt(Mathf.Repeat(cycle, 1f) * 16) % 16;
            if (i != lastFrame) { target.sprite = frames[i]; lastFrame = i; }
            target.flipX = faceLeft;
        }
    }
}
