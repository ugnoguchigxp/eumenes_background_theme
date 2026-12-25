import {
	BackSide,
	BoxGeometry,
	Color,
	Group,
	InstancedMesh,
	IcosahedronGeometry,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	ShaderMaterial,
	SphereGeometry,
} from "three";
import { randomOf } from "../../src/algorithms/random";
import { loop } from "../../film/animation";

/** Distant sea and layered headlands, then actual roadside trees at different depths. */
export function coast(seed: number) {
	const sky = new Mesh(
		new SphereGeometry(95, 48, 24),
		new ShaderMaterial({
			side: BackSide,
			depthWrite: false,
			uniforms: { seconds: { value: 0 } },
			vertexShader: `varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
			fragmentShader: `varying vec3 ray;
   uniform float seconds;
   float hash(vec2 p){return fract(sin(dot(p,vec2(24.26,71.7)))*3237.2);}
   float noise(vec2 p){
    vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),f.y);
   }
   void main(){
    vec3 d=normalize(ray);
    vec2 p=vec2(atan(d.z,d.x),d.y);
    float x=p.x+.423;
    float r=length(vec2(x,p.y-.067));
    vec3 amber=vec3(1.,.53,.224);
    vec3 sky=mix(amber,vec3(.66,.32,.34),smoothstep(.01,.18,p.y));
    sky=mix(sky,vec3(.155,.194,.345),smoothstep(.13,.41,p.y));
    vec2 uv=vec2(p.x*8.+.03*seconds,p.y*79.);
    float wisps=noise(uv)*.72+noise(uv*2.)*.2+noise(uv*5.)*.08;
    sky=mix(sky,vec3(.95,.49,.31),smoothstep(.47,.81,wisps)*smoothstep(.048,.12,p.y));
    sky+=vec3(.48,.34,.14)*exp(-6.*r)+vec3(.56,.43,.27)*exp(-28.*r);
    if(r<.027)sky=vec3(1.,.965,.733);
    for(int i=0;i<3;i++){
     float n=float(i);
     float q=p.x*8.+n*22.+seconds*.016*(1.+n);
     float profile=.069*noise(vec2(q,1.))+.018*noise(vec2(q*4.,4.))+.009*noise(vec2(q*11.,2.));
     float bottom=-.038;
     float top=bottom+profile-.018+(.018-.016*n)+.02*n*(1.-smoothstep(.0,.39,abs(x+.5)));
     top=mix(bottom,top,smoothstep(.07+n*.10,.27+n*.10,abs(x)));
     if(p.y>=bottom && p.y<top)sky=mix(vec3(.50,.25,.25),vec3(.13,.105,.169),n*.43)+.15*exp(-7.*r);
    }
    if(p.y<-.038){
     float z=-1./p.y;
     float ripple=noise(vec2(115.*p.x+.2*seconds,10.*z+1.7*seconds));
     float shine=exp(-abs(x)*17.)*(.35+.96*smoothstep(.36,.64,ripple));
     sky=mix(vec3(.40,.20,.22),vec3(.074,.137,.20),smoothstep(.0,.2,-p.y))+ripple*.051;
     sky+=shine*vec3(1.25,.73,.24);
    }
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`,
		}),
	);
	const outside = new Group();
	outside.add(sky);
	const trees = new Group();
	outside.add(trees);
	const foliage = new InstancedMesh(
		new IcosahedronGeometry(1, 0),
		new MeshStandardMaterial({ flatShading: true }),
		7680,
	);
	const trunks = new InstancedMesh(
		new BoxGeometry(0.16, 4, 0.16),
		new MeshStandardMaterial({ color: 0x583c39 }),
		30,
	);
	const matrix = new Matrix4();
	const colors = [0x9c482d, 0x9f692d, 0x732f22, 0xc9742f, 0x684526];
	for (let i = 0; i < 30; i++) {
		const rnd = randomOf(seed, i);
		const x = 4.7 + rnd() * 4,
			z = -102 + 4 * i + rnd(),
			y = -2.45 + 1.25 * rnd();
		trunks.setMatrixAt(i, matrix.makeTranslation(x, y - 1.8, z));
		for (let j = 0; j < 256; j++) {
			const n = i * 256 + j;
			const dx = 2 * rnd() - 1,
				dz = 2 * rnd() - 1;
			const crown = 1.38 - 0.51 * (dx * dx + dz * dz);
			matrix
				.makeScale(
					0.09 + rnd() * 0.26,
					0.067 + rnd() * 0.18,
					0.11 + rnd() * 0.33,
				)
				.setPosition(x + dx, y + (0.2 + 0.8 * rnd()) * crown, z + 1.5 * dz);
			foliage.setMatrixAt(n, matrix);
			foliage.setColorAt(
				n,
				new Color(colors[Math.floor(colors.length * rnd())]!),
			);
		}
	}
	const posts = new InstancedMesh(
		new BoxGeometry(0.11, 6, 0.11),
		new MeshStandardMaterial({ color: 0x665247 }),
		6,
	);
	for (let i = 0; i < 6; i++)
		posts.setMatrixAt(i, matrix.makeTranslation(2, 1, -7 - i * 18));
	trees.add(foliage, trunks, posts);
	return {
		outside,
		draw(t: number) {
			sky.material.uniforms.seconds!.value = t;
			trees.position.z = loop(5.1 * t, 120);
		},
		dispose() {
			for (const m of [sky, foliage, trunks, posts]) {
				m.geometry.dispose();
				m.material.dispose();
			}
			foliage.dispose();
			trunks.dispose();
			posts.dispose();
		},
	};
}
