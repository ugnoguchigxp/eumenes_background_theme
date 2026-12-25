/** Nearer than the sky. Positions, including those of the reflected trees, are in the room's world. */
import { looks } from "./sites";
import { air } from "./sky";

const varying = /* glsl */ `
varying vec3 vWorld, vFace, vAt, vSize, vColour;
varying vec2 vKind;
varying float vReflection;
`;

export const vertex = /* glsl */ `
${varying}
attribute vec2 aKind;
void main() {
	mat3 axes = mat3(instanceMatrix);
	vSize = vec3(length(axes[0]),length(axes[1]),length(axes[2]));
	vFace = normalize(mat3(modelMatrix)*axes*(normal/(vSize*vSize)));
	vAt = position + 0.5;
	vKind = aKind;
	vColour = instanceColor;
	vReflection = step(modelMatrix[1].y,0.0);
	vec4 world = modelMatrix*instanceMatrix*vec4(position,1.);
	vWorld = world.xyz;
	gl_Position = projectionMatrix*viewMatrix*world;
}
`;

export const fragment = (shown: string) => /* glsl */ `
${varying}
${shown}
${air}
uniform float uApron;
void main() {
	vec3 ray = vWorld-cameraPosition;
	vec3 p = vWorld-uCentre;
	// An eye looking in from beyond the set sees only the far side.
	if (dot(ray.xz,p.xz)<0.0) discard;
	vec3 view = -normalize(ray);
	vec3 n = normalize(vFace);
	bool mirrored = vReflection>0.5;
	if(mirrored) { p.y *= -1.; n.y *= -1.; }
	if(p.y < 0.0) discard;
	int kind = int(vKind.x+0.5);
	float seed = vKind.y;
	vec3 col = vColour;
	vec3 glow = vec3(0.);
	vec3 warm = vec3(1.,0.64,0.29);
	float on = max(uNight,0.55*uDusk);
	float top = smoothstep(0.3,0.89,n.y);
	float grain1 = grain(p*3.);
	if(kind>=${looks.leaf}) {
		bool broad = kind==${looks.leaf} || kind==${looks.cherry};
		float speck = grain(p*12.)*0.45+grain1*0.55;
		float edge = abs(dot(n,view));
		if(broad && (uBare>0.95 || speck+edge*0.39 < 0.49+uBare*0.57)) discard;
		if(kind==${looks.flower}) {
			if (uBare>0.5) discard;
		} else {
			col = uEvergreen;
			if(broad) {
				vec3 leaf = mix(vec3(0.69,0.27,0.13),vec3(0.88,0.64,0.21),seed);
				col = mix(uLeaf,leaf,uAutumn);
				if(kind==${looks.cherry}) col = mix(col,vec3(0.98,0.76,0.75),uBlossom);
			}
			col *= col*(0.65+0.51*seed);
			if(kind==${looks.pine} && speck+0.31*edge<0.41) discard;
		}
		col *= (0.22+1.25*speck)*(0.68+0.42*vAt.y);
		top = smoothstep(0.39,0.98,n.y+0.42*(speck-0.45));
	} else if(kind>=${looks.house} && kind<=${looks.shop} && abs(n.y)<0.3) {
		// A floor is one row. Keep the mullions when a whole pane fits into a pixel.
		bool tower = kind==${looks.tower};
		bool shop = kind==${looks.shop};
		bool house = kind==${looks.house};
		bool end = abs(vAt.x-0.5)>0.4999;
		vec2 at = vec2(end ? vAt.z : vAt.x,vAt.y);
		vec2 span = vec2(end ? vSize.z : vSize.x,vSize.y);
		vec2 cells = max(vec2(1.),floor(span/vec2(house ? 2.15 : 1.52,3.05)+0.5));
		vec2 uv = at*cells;
		vec2 inset = abs(fract(uv)-0.5);
		vec2 pane = tower ? vec2(0.449,0.41) : shop ? vec2(0.46,0.39) : house ? vec2(0.29,0.245) : vec2(0.34,0.285);
		vec2 aa = min(fwidth(uv),0.19)*0.6+0.003;
		vec2 clear = 1.-smoothstep(pane-aa,pane+aa,inset);
		float glass = clear.x*clear.y;
		// Window frames, a sill, and shade below each projecting ledge.
		float frame = max(inset.x-pane.x,inset.y-pane.y);
		col *= 0.52+0.48*smoothstep(0.016,0.057,abs(frame));
		col *= 1.0-0.29*step(0.94,fract(uv.y));
		if (house) glass *= smoothstep(0.009,0.035,inset.x);
		float pick = randomAt(vec3(floor(uv),seed*15.));
		vec3 reflection = reflect(-view,n);
		vec3 paneColour = mix(vec3(0.025,0.044,0.066),vec3(0.13,0.21,0.28),0.35*pick+0.57*at.y);
		if(tower) paneColour += sky(reflection)*(0.04+0.24*at.y);
		if(pick<0.31 && !shop) paneColour *= 0.38;
		col = mix(col*(0.85+0.15*inset.y),paneColour,glass);
		if(shop) {
			float display = step(0.31,at.y)*step(at.y,0.71);
			float items = step(0.5,fract(at.x*15.0)) * step(at.y,0.38+0.23*pick);
			col += glass*display*warm*(0.14+0.24*pick)*(1.0-0.76*items);
		}
		glow = mix(warm,vec3(0.59,0.76,0.95),step(0.88,pick)) * glass*on*step(shop ? 0.0 : 0.55,pick)*(0.36+0.55*pick);
	} else if (kind==${looks.awning}) {
		col = mix(col,vec3(0.83,0.76,0.56),step(0.56,fract(vAt.x*12.0)));
	} else if(kind==${looks.lamp}) {
		glow = warm*on;
	} else if(kind==${looks.roof}) {
		col *= 0.79+0.21*smoothstep(0.1,0.25,fract(vAt.z*vSize.z*3.));
	} else if(kind==${looks.stone}) {
		col *= 0.62+0.44*grain1;
	}
	vec3 light = uDaylight*(0.69+0.29*n.y)+uBeam*max(dot(uBeamDir,n),0.0);
	col = frosted(col,top)*light*mix(0.66,1.0,smoothstep(0.,0.65,p.y))+glow;
	col = distant(col,length(ray));
	if(mirrored) {
		vec2 water = local(cameraPosition.xz-uCentre.xz+ray.xz*((uCentre.y-cameraPosition.y)/ray.y));
		float edge = length(water);
		if(edge>40.5 || edge<uApron) discard;
		float wave = ripple(water);
		if(wave>0.145) discard;
		col = mix(col*vec3(0.66,0.82,0.86),vec3(0.068,0.18,0.17)*uDaylight,clamp(0.41+wave,0.,1.));
	}
	gl_FragColor = vec4(shown(col),1.);
}
`;
