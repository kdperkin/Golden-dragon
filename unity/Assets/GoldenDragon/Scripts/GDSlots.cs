using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace GoldenDragon {
    public sealed class GDSlots : MonoBehaviour {
        public const string SceneName = "GoldenDragonSlots";
        sealed class Theme {
            public readonly string Name, ShortName;
            public readonly Color Accent;
            public readonly string[] Keys, Labels;
            public Theme(string name, string shortName, Color accent, string[] keys, string[] labels) {
                Name = name; ShortName = shortName; Accent = accent; Keys = keys; Labels = labels;
            }
        }
        // A colon denotes an existing 4x4 animated atlas in GoldenDragon Resources.
        static readonly Theme[] Themes = {
            new Theme("Golden Dragon Fortune","Dragon",new Color(1,.76f,.26f),new[]{"dragon",":serpent",":golden",":koi",":phoenix",":turtle"},new[]{"Dragon","Serpent","Gold shark","Koi","Phoenix","Turtle"}),
            new Theme("Pharaoh's Riches","Pharaoh",new Color(.98f,.65f,.24f),new[]{"pharaoh","anubis",":monk",":golden","bastet",":koi"},new[]{"Pharaoh","Anubis","Monk","Gold shark","Bastet","Koi"}),
            new Theme("Mummy's Curse","Mummy",new Color(.72f,.89f,.48f),new[]{"mummyking",":mummy","silvermummy","anubis",":cat",":dark"},new[]{"Mummy king","Mummy","Silver mummy","Anubis","Cat","Dark shark"}),
            new Theme("Rise of the Phoenix","Phoenix",new Color(1,.48f,.23f),new[]{":phoenix","falcon",":golden",":rose",":koi",":puffer"},new[]{"Phoenix","Falcon","Gold shark","Rose guardian","Koi","Puffer"}),
            new Theme("Bastet's Treasure","Bastet",new Color(.91f,.57f,1),new[]{"bastet",":cat","pharaoh",":monk",":rose",":koi"},new[]{"Bastet","Cat","Pharaoh","Monk","Rose guardian","Koi"}),
            new Theme("Nile Serpent","Serpent",new Color(.26f,.91f,.71f),new[]{":serpent","dragon",":ray",":turtle",":cyan",":purple"},new[]{"Serpent","Dragon","Ray","Turtle","Cyan fish","Purple fish"}),
            new Theme("Ocean of Gold","Ocean",new Color(.35f,.77f,1),new[]{":golden",":silver",":koi",":turtle",":octopus",":ray"},new[]{"Gold shark","Silver shark","Koi","Turtle","Octopus","Ray"})
        };
        readonly System.Random random = new System.Random();
        readonly Dictionary<string,Texture2D> textures = new Dictionary<string,Texture2D>();
        int themeIndex, roundPoints;
        long points;
        int[,] grid, preview;
        bool[,] matched;
        bool spinning, revealed;
        float ends, nextPreview;
        Texture2D background;
        string message = "Choose a world and spin to explore.";

        void Awake() {
            background = Resources.Load<Texture2D>("GoldenDragon/temple");
            grid = GDSlotEngine.Roll(random);
        }
        void BeginSpin() {
            if (spinning) return;
            spinning = true; revealed = false; roundPoints = 0;
            matched = null; preview = GDSlotEngine.Roll(random);
            ends = Time.unscaledTime + 1.1f; nextPreview = 0;
            message = "Reels spinning...";
        }
        void Update() {
            if (!spinning) return;
            if (Time.unscaledTime >= ends) {
                grid = GDSlotEngine.Roll(random);
                roundPoints = GDSlotEngine.Score(grid,out matched);
                points += roundPoints; spinning = false; revealed = true;
                message = roundPoints > 0 ? "Matched symbols! +" + roundPoints + " practice points" : "No matching row this round.";
            } else if (Time.unscaledTime >= nextPreview) {
                preview = GDSlotEngine.Roll(random); nextPreview = Time.unscaledTime + .11f;
            }
        }
        static void Fill(Rect r, Color color) {
            var old = GUI.color; GUI.color = color;
            GUI.DrawTexture(r, Texture2D.whiteTexture); GUI.color = old;
        }
        static GUIStyle Label(int size, Color c, bool bold = false) {
            var s = new GUIStyle(GUI.skin.label) { fontSize = size, alignment = TextAnchor.MiddleCenter, fontStyle = bold ? FontStyle.Bold : FontStyle.Normal };
            s.normal.textColor = c; return s;
        }
        void Art(string key, Rect bounds) {
            bool atlas = key.StartsWith(":");
            if (!textures.TryGetValue(key,out var tex)) {
                tex = Resources.Load<Texture2D>(atlas ? "GoldenDragon/" + key.Substring(1) : "GoldenDragonSlots/" + key);
                textures[key] = tex;
            }
            if (tex == null) return;
            float ratio = (float)tex.width / tex.height;
            float w = Mathf.Min(bounds.width,bounds.height * ratio), h = w / ratio;
            Rect dest = new Rect(bounds.center.x-w/2,bounds.center.y-h/2,w,h);
            if (atlas) {
                int frame = Mathf.FloorToInt(Time.unscaledTime * 10) % 16;
                GUI.DrawTextureWithTexCoords(dest,tex,new Rect(frame%4*.25f,(3-frame/4)*.25f,.25f,.25f),true);
            } else GUI.DrawTexture(dest,tex,ScaleMode.ScaleToFit,true);
        }
        void OnGUI() {
            if (grid == null) return;
            Matrix4x4 oldMatrix = GUI.matrix;
            Color oldColor = GUI.color;
            bool oldEnabled = GUI.enabled;
            float scale = Mathf.Min(Screen.width/1280f,Screen.height/720f);
            GUI.matrix = Matrix4x4.TRS(new Vector3((Screen.width-1280*scale)/2,(Screen.height-720*scale)/2,0),Quaternion.identity,new Vector3(scale,scale,1));
            try {
                var theme = Themes[themeIndex];
                Rect full = new Rect(0,0,1280,720);
                Fill(full,new Color(.045f,.025f,.10f));
                if (background != null) GUI.DrawTexture(full,background,ScaleMode.ScaleAndCrop);
                Fill(full,new Color(.025f,.018f,.07f,.84f));
                GUI.Label(new Rect(0,8,1280,42),"GOLDEN DRAGON  /  SLOTS",Label(30,new Color(1,.82f,.38f),true));
                GUI.Label(new Rect(0,48,1280,25),"FREE PLAY  |  VIRTUAL POINTS ONLY  |  NO CASH VALUE",Label(16,Color.white));
                GUI.enabled = !spinning;
                for(int i=0;i<Themes.Length;i++) {
                    Rect r = new Rect(30+i*175,82,170,45);
                    if(i==themeIndex) Fill(new Rect(r.x-2,r.y-2,r.width+4,r.height+4),theme.Accent);
                    if(GUI.Button(r,Themes[i].ShortName) && i!=themeIndex) {
                        themeIndex=i; grid=GDSlotEngine.Roll(random); matched=null; revealed=false; roundPoints=0;
                        message="Ready to explore " + Themes[i].Name;
                    }
                }
                GUI.enabled = true;
                theme=Themes[themeIndex];
                GUI.Label(new Rect(0,132,1280,46),theme.Name,Label(30,theme.Accent,true));
                GUI.Label(new Rect(0,177,1280,28),"Match 3 / 4 / 5 from the left of any row: 10 / 25 / 60 points",Label(17,Color.white));
                var cells=spinning ? preview : grid;
                for(int y=0;y<3;y++) for(int x=0;x<5;x++) {
                    Rect r=new Rect(178+x*186,217+y*117,180,111);
                    bool win=matched!=null && matched[x,y];
                    Fill(r,win?theme.Accent:new Color(.35f,.22f,.43f));
                    Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),win?new Color(.22f,.16f,.08f):new Color(.075f,.045f,.15f));
                    int id=cells[x,y];
                    Art(theme.Keys[id],new Rect(r.x+7,r.y+4,r.width-14,82));
                    GUI.Label(new Rect(r.x,r.y+83,r.width,23),theme.Labels[id],Label(15,win?theme.Accent:Color.white,true));
                }
                GUI.Label(new Rect(25,574,380,35),"Practice score: "+points,Label(23,theme.Accent,true));
                GUI.Label(new Rect(405,574,850,35),message,Label(20,Color.white,true));
                GUI.enabled = !spinning;
                if(GUI.Button(new Rect(490,620,300,57),spinning?"SPINNING...":"FREE SPIN")) BeginSpin();
                if(GUI.Button(new Rect(35,628,240,42),"Reset practice score")) { points=0; roundPoints=0; revealed=false; matched=null; message="Practice score reset."; }
                if(Application.CanStreamedLevelBeLoaded("GoldenDragon") && GUI.Button(new Rect(1000,628,245,42),"Return to fish table")) SceneManager.LoadScene("GoldenDragon");
                GUI.enabled = true;
                GUI.Label(new Rect(0,686,1280,25),"All spins are free. No purchases, wagering, withdrawals or transferable rewards.",Label(14,Color.white));
            } finally { GUI.matrix=oldMatrix; GUI.color=oldColor; GUI.enabled=oldEnabled; }
        }
    }
}
