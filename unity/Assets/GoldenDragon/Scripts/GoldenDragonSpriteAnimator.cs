using UnityEngine;
namespace GoldenDragon {
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class GoldenDragonSpriteAnimator : MonoBehaviour {
        public enum Creature { Koi, Striped, Purple, Silver, Golden, Rose, Ray, Turtle, Mummy, Cat, Dark, Puffer, Octopus, PinkRound }
        public Creature creature = Creature.Koi;
        public float displayWidth = 1f;
        [Range(0,1)] public float startPhase = 0f;
        public bool frozen;
        public bool faceLeft;
        SpriteRenderer target;
        Sprite[] frames;
        float cycle, rate;
        int lastFrame = -1;
        public void SetFrozen(bool value) { frozen = value; }
        public void SetFacing(float horizontal) { if (horizontal != 0) faceLeft = horizontal < 0; }
        void Awake() { target = GetComponent<SpriteRenderer>(); Load(); }
        void Load() {
            string key = creature == Creature.PinkRound ? "pink_round" : creature.ToString().ToLowerInvariant();
            Texture2D tex = Resources.Load<Texture2D>("GoldenDragon/" + key);
            if (tex == null || tex.width % 4 != 0 || tex.height % 4 != 0) { Debug.LogError("Missing or invalid GoldenDragon atlas: " + key,this); enabled = false; return; }
            tex.wrapMode = TextureWrapMode.Clamp; tex.filterMode = FilterMode.Bilinear;
            int w=tex.width/4,h=tex.height/4;
            // Sheet origin is upper-left; Unity texture rectangles start at bottom-left.
            int originalWidth; switch(creature) {
                case Creature.Koi: originalWidth=133; rate=2.7f; break;
                case Creature.Striped: originalWidth=107; rate=3.3f; break;
                case Creature.Purple: originalWidth=96; rate=3.0f; break;
                case Creature.Silver: originalWidth=296; rate=1.45f; break;
                case Creature.Golden: originalWidth=340; rate=1.12f; break;
                case Creature.Rose: originalWidth=340; rate=1.35f; break;
                case Creature.Ray: originalWidth=202; rate=1.65f; break;
                case Creature.Turtle: originalWidth=245; rate=1.05f; break;
                case Creature.Mummy: originalWidth=274; rate=1.05f; break;
                case Creature.Cat: originalWidth=300; rate=1.35f; break;
                case Creature.Dark: originalWidth=296; rate=1.3f; break;
                case Creature.Puffer: originalWidth=237; rate=2.1f; break;
                case Creature.Octopus: originalWidth=225; rate=1.4f; break;
                case Creature.PinkRound: originalWidth=228; rate=1.8f; break;
                default: originalWidth=w; rate=1f; break;
            }
            frames=new Sprite[16]; float ppu=originalWidth / Mathf.Max(.01f,displayWidth);
            for(int i=0;i<16;i++) frames[i]=Sprite.Create(tex,new Rect(i%4*w,(3-i/4)*h,w,h),new Vector2(.5f,.5f),ppu,0,SpriteMeshType.FullRect);
            cycle=startPhase; Apply();
        }
        void Update() { if(frames==null)return; if(!frozen)cycle=Mathf.Repeat(cycle+Time.deltaTime*rate,1f); Apply(); }
        void Apply() { int i=Mathf.FloorToInt(Mathf.Repeat(cycle,1f)*16); if(i!=lastFrame){target.sprite=frames[i];lastFrame=i;} target.flipX=faceLeft; }
        void OnDestroy() { if(frames!=null)foreach(Sprite sprite in frames)if(sprite!=null)Destroy(sprite); }
    }
}
