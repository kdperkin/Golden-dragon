using UnityEngine;
namespace GoldenDragon {
    // Optional visual movement controller. Do not attach if a network or gameplay engine owns position.
    [RequireComponent(typeof(GoldenDragonSpriteAnimator))]
    public sealed class GoldenDragonSwimPath : MonoBehaviour {
        public float speed=1.2f, verticalAmplitude=.15f, verticalFrequency=.6f;
        public float left=-8f,right=8f;
        public bool wrap=true, frozen;
        public int direction=1;
        GoldenDragonSpriteAnimator animator; float age, baseY;
        void Awake(){animator=GetComponent<GoldenDragonSpriteAnimator>(); baseY=transform.position.y; direction=direction<0?-1:1;}
        void Update(){animator.SetFrozen(frozen);animator.SetFacing(direction);if(frozen)return;age+=Time.deltaTime;Vector3 p=transform.position;p.x+=direction*speed*Time.deltaTime;p.y=baseY+Mathf.Sin(age*verticalFrequency*Mathf.PI*2)*verticalAmplitude;if(p.x>right||p.x<left){if(wrap)p.x=direction>0?left:right;else{p.x=Mathf.Clamp(p.x,left,right);direction=-direction;}}transform.position=p;}
    }
}
