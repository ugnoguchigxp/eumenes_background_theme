/** Distant silhouettes vanish into the same air as the solids in front of them. */
import type { OutsidePlan } from "../../algorithms/outside";

export const air = /* glsl */ `
uniform highp sampler3D uNoise;
uniform vec3 uHorizon, uSkyTop, uLeaf, uEvergreen, uCentre;
uniform float uClock, uNight, uCover, uWet, uCloud, uBare, uAutumn, uBlossom;
uniform float uMist, uSnowLine, uDusk, uWaves, uSeed;
uniform vec2 uHeading;
uniform vec3 uDaylight, uBeam, uBeamDir;

float randomAt(vec3 p) {
	p = fract(p * vec3(0.1031, 0.11369, 0.13787));
	p += dot(p, p.yzx + 19.19);
	return fract((p.x+p.y)*p.z);
}
float grain(vec3 p) {
	return textureLod(uNoise, p/16.0, 0.0).r;
}
vec2 local(vec2 way) {
	return mat2(uHeading.x, uHeading.y, -uHeading.y, uHeading.x)*way;
}
vec3 lowSky() {
	return mix(uHorizon * vec3(0.94,1.,1.06), vec3(1.15,0.54,0.27),uDusk * 0.76) * (1.0 - 0.58 * uNight);
}
vec3 distant(vec3 colour, float metres) {
	float haze = 1.0-exp(-metres*(0.0026+0.047*uMist));
	return mix(colour,lowSky(),haze);
}
vec3 frosted(vec3 colour, float top) {
	return mix(colour* (1.0-0.32*uWet),vec3(0.83,0.86,0.91),top*uCover);
}
vec3 sky(vec3 ray) {
	float height = max(ray.y,0.0);
	vec3 blue = mix(lowSky(),uSkyTop*vec3(0.4,0.64,1.0)*(1.0-0.66*uNight),1.0-exp(-height*7.0));
	vec3 p = vec3(ray.xz*6.0, height*22.0+uSeed);
	float m = grain(p)*0.57+grain(p*2.6)*0.29+grain(p*6.0)*0.14;
	float cloud = smoothstep(0.59-uCloud*0.35,0.77-uCloud*0.27,m);
	vec3 lit = mix(lowSky()*1.32,lowSky()*0.74,uCloud);
	return mix(blue,lit,cloud*smoothstep(0.,0.14,height));
}
float ripple(vec2 p) {
	vec3 at = vec3(p*vec2(0.72,4.1),uClock*0.41);
	return (grain(at)*0.68+grain(at*2.9)*0.32-0.5)*(0.46+uWaves);
}
`;

const space = /* glsl */ `
float stars(vec3 p, float spread) {
	vec3 cell = floor(p);
	vec3 q = fract(p)-0.5;
	float size = randomAt(cell);
	q += 0.59 * (vec3(randomAt(cell+4.0),randomAt(cell+8.0),randomAt(cell+12.0))-0.5);
	return (1.0-smoothstep(0.0,spread,length(q))) * (0.09+1.4*pow(size,7.0));
}
vec3 spaceAlong(vec3 ray) {
	vec3 p = vec3(local(ray.xz),ray.y);
	vec3 q = p*5.0+uSeed;
	float dust = grain(q)*0.56 + grain(q*2.4)*0.31 + grain(q*7.0)*0.13;
	float belt = exp(-abs(p.z - p.x*0.53 + 0.16*(dust-0.5))*8.0);
	vec3 colour = vec3(0.003,0.005,0.016) + belt*dust*dust*mix(vec3(0.04,0.11,0.22),vec3(0.25,0.12,0.16),grain(q+1.0));
	colour += stars(p*54.0+uSeed,0.094)*vec3(0.84,0.91,1.0)+stars(p*113.0-uSeed,0.14)*0.42;
	vec3 centre = normalize(vec3(0.014,-1.0,0.012));
	float radius = 0.058;
	vec3 v = (p-centre)/radius;
	float r = length(v);
	colour += vec3(0.07,0.18,0.33)*exp(-abs(r-1.0)*12.0);
	if (r < 1.03) {
		vec3 n = normalize(v-centre*sqrt(max(0.0,1.0-r*r)));
		float light = dot(n,normalize(vec3(-0.84,-0.27,0.45)));
		float cloud = grain(n*6.0+uSeed)*0.42+grain(n*13.0)*0.36+grain(n*32.0)*0.22;
		vec3 globe = mix(vec3(0.038,0.135,0.24),vec3(0.23,0.34,0.3),smoothstep(0.5,0.6,grain(n*3.0+0.4*cloud)));
		globe = mix(globe,vec3(0.86,0.92,1.0),smoothstep(0.49,0.72,cloud));
		globe *= max(light,0.035);
		globe += vec3(0.22,0.53,0.98)*pow(min(r,1.0),8.0)*smoothstep(-0.2,0.5,light);
		colour = mix(colour,globe,1.0-smoothstep(0.98,1.02,r));
	}
	return colour;
}
`;

/** Continuous around both corners of the room and across the back of the sky. */
const ridges = /* glsl */ `
vec3 mountains(vec3 ray, vec3 skyColour, float extent) {
	vec2 way = local(normalize(ray.xz+1e-6));
	float up = ray.y / extent;
	vec3 col = skyColour;
	if (up > 0.23) return col;
	for(int i=0;i<3;i++) {
		float band = float(i);
		vec3 p = vec3(way*(6.5+band*2.0),7.72*band+uSeed);
		float rock = abs(grain(p*2.6)-0.5)*0.06 + grain(p*8.)*0.016 + grain(p*28.)*0.006;
		float summit = (0.063+grain(p)*0.132 - rock)*(1.0-0.27*band);
		float under = summit-up;
		vec3 slope = p + vec3(way.y,-way.x,0.)*(up*2.9);
		float folds = grain(slope*4.4)*0.58+grain(slope*12.)*0.27+grain(slope*32.)*0.15;
		float shade = smoothstep(0.32,0.73,folds);
		vec3 rockColour = mix(vec3(0.085,0.15,0.25),vec3(0.32,0.38,0.45),shade);
		vec3 woods = uEvergreen * uEvergreen*(0.64+0.56*shade);
		vec3 mountain = mix(woods,rockColour,smoothstep(0.024,0.074,up));
		float white = smoothstep(0.0,0.017, up + (folds-0.53)*0.093 - mix(uSnowLine*0.000055,0.02,uCover));
		mountain = mix(mountain,vec3(0.53,0.64,0.79)+shade*0.27,white);
		mountain *= uDaylight+uBeam*(0.15+0.4*shade);
		mountain = distant(mountain,195.0-band*67.0);
		col = mix(col,mountain,smoothstep(-0.0014,0.0014,under));
	}
	return col;
}
`;

export function skyOf(plan: OutsidePlan, paved: boolean, shown: string) {
	const { outside, far } = plan;
	const water = outside === "sea" || outside === "pond";
	const hills = outside === "mountains" || far === "mountains";
	const start = `varying vec3 vRay;\n${shown}\n${air}`;
	if (outside === "space")
		return `${start}\n${space}
void main() {
	gl_FragColor = vec4(shown(spaceAlong(normalize(vRay))),1.);
}`;
	return /* glsl */ `${start}
uniform sampler2D uContact;
${hills ? ridges : ""}
vec3 horizon(vec3 ray) {
	vec3 col = sky(ray);
	${hills ? `col = mountains(ray,col,${outside === "mountains" ? "1.0" : "0.64"});` : ""}
	return col;
}
void main() {
	vec3 ray = normalize(vRay);
	vec3 eye = cameraPosition-uCentre;
	float dist = max(0.01,eye.y)/max(-ray.y,1e-5);
	vec2 ground = local(eye.xz + ray.xz*min(dist,5000.0));
	float r = length(ground);
	vec3 col = horizon(ray);
	if(ray.y<0.) {
		float rough = grain(vec3(ground*0.86,uSeed))*0.55 + grain(vec3(ground*4.,1.7))*0.45;
		vec3 soil = mix(vec3(0.11,0.145,0.055),uLeaf*uLeaf*0.77,0.38+rough*0.5);
		${
			["city", "towers", "shops", "houses"].includes(outside)
				? `
		soil = vec3(0.19,0.19,0.18)*(0.86+0.18*rough);
		float road = smoothstep(3.2,3.4,abs(r-16.));
		soil *= 0.55+0.45*road;`
				: ""
		}
		${
			outside === "garden"
				? `
		float path = abs(r-13.4-1.05*sin(ground.x*0.46+ground.y*0.18));
		soil = mix(vec3(0.42,0.36,0.27),soil,smoothstep(0.7,0.97,path+rough*0.15));`
				: ""
		}
		float shade = textureLod(uContact,ground/128.0+0.5,0.0).r*(1.-smoothstep(58.,64.,r));
		vec3 lit = uDaylight+uBeam*max(0.,uBeamDir.y)*0.71;
		vec3 land = frosted(soil*(0.56+0.43*rough),0.93)*lit;
		land *= 1.0 - shade;
		${
			water
				? `
		float wave = ripple(ground);
		vec3 reflection = horizon(normalize(vec3(ray.x,-ray.y+wave*0.11,ray.z)));
		vec3 deep = ${outside === "sea" ? "vec3(0.026,0.19,0.34)" : "vec3(0.06,0.17,0.15)"} * uDaylight;
		vec3 water = mix(deep,reflection,clamp(0.35+ray.y*0.65+wave,0.04,0.78));
		water += smoothstep(0.155,0.26,wave)*0.64*uBeam;
		float edge = smoothstep(${paved ? "11.0,11.16" : "5.0,5.15"},r);
		${outside === "pond" ? "edge *= 1.0-smoothstep(40.0,40.5,r+rough);" : ""}
		${outside === "sea" && far === "forest" ? "edge *= 1.0-smoothstep(65.,68.,r+rough);" : ""}
		${outside === "sea" && far === "city" ? "edge *= 1.0-smoothstep(106.,110.,r+rough);" : ""}
		land = mix(land,water,edge);`
				: ""
		}
		col = mix(distant(land,dist*${outside === "sea" ? "0.19" : "1.0"}),col,${hills && !water ? "smoothstep(85.,195.,dist)" : "smoothstep(-0.003,0.,ray.y)"});
		${
			paved
				? `// The landing outside the gate stays level with the room, even above a lower street.
		vec2 apron = eye.xz + ray.xz * (cameraPosition.y / -ray.y);
		if(length(apron)<11.0) col = frosted(vec3(0.26,0.25,0.245)*(0.86+0.18*grain(vec3(apron,0.))),0.93)*lit;`
				: ""
		}
	}
	gl_FragColor = vec4(shown(col),1.);
}
`;
}
