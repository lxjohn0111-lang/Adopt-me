// Stylized animated water with turquoise shallows and a foamy shoreline.
import * as THREE from 'three';
import { WATER_Y, shoreMaskTexture } from '../world/terrain.js';

export function buildWater() {
  const { tex, span } = shoreMaskTexture();
  const geo = new THREE.PlaneGeometry(1400, 1400, 140, 140);
  geo.rotateX(-Math.PI / 2);
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uMask: { value: tex },
      uSpan: { value: span },
      uDeep: { value: new THREE.Color('#2b8ee8') },
      uShallow: { value: new THREE.Color('#5fe6e0') },
      uFoam: { value: new THREE.Color('#ffffff') },
      uNight: { value: 0 },
      uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    },
  ]);
  uniforms.uMask.value = tex;
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec2 vWorld;
      varying float vWave;
      void main(){
        vec3 p = position;
        float w = sin(p.x*0.18 + uTime*1.3)*0.12 + sin(p.z*0.23 + uTime*1.1)*0.1 + sin((p.x+p.z)*0.4 + uTime*2.0)*0.04;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p,1.0);
        vWorld = wp.xz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; uniform sampler2D uMask; uniform float uSpan;
      uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform float uNight;
      varying vec2 vWorld; varying float vWave;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 uv = vWorld / uSpan + 0.5;
        float shallow = 0.0;
        if (uv.x>0.0 && uv.x<1.0 && uv.y>0.0 && uv.y<1.0) shallow = texture2D(uMask, uv).r;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.0, 0.95, shallow));
        // caustic-ish sparkles
        float n = vn(vWorld*0.35 + vec2(uTime*0.4, uTime*0.3)) * vn(vWorld*0.6 - vec2(uTime*0.3, -uTime*0.2));
        col += vec3(0.25) * smoothstep(0.42, 0.62, n) * (0.4 + 0.6*shallow);
        // foam band near the shore, animated
        float foamLine = smoothstep(0.82, 0.97, shallow + sin(uTime*1.6 + vWorld.x*0.05 + vWorld.y*0.05)*0.04);
        float foamN = vn(vWorld*0.8 + uTime*0.5);
        col = mix(col, uFoam, foamLine * (0.55 + 0.45*foamN));
        col += vWave * 0.35;
        col *= mix(1.0, 0.38, uNight);
        col += vec3(0.02,0.04,0.12) * uNight;
        float alpha = mix(0.9, 0.72, shallow);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.renderOrder = 1;
  mesh.name = 'water';
  return {
    mesh,
    update(t, night) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uNight.value = night;
    },
    // follow the camera horizontally so the plane never ends
    follow(x, z) {
      mesh.position.x = Math.round(x / 20) * 20 * 0; // the island is centered; plane is large enough
      mesh.position.z = Math.round(z / 20) * 20 * 0;
    },
  };
}
