// Sky dome, sun/moon lighting, drifting low-poly clouds and the day/night cycle.
import * as THREE from 'three';
import { clamp, lerp, smooth, mulberry32 } from '../util.js';

const KEYS = [
  // t, top, horizon, fog, hemiSky, hemiGround, sunColor, sunI, hemiI
  { t: 0.0, top: '#070b26', hor: '#1d2660', fog: '#1b2456', hs: '#4656a8', hg: '#1c2638', sc: '#9fb4ff', si: 0.45, hi: 0.55 },
  { t: 0.2, top: '#0d1640', hor: '#3a3a7a', fog: '#2e3470', hs: '#55609f', hg: '#24304a', sc: '#a8b8ff', si: 0.45, hi: 0.6 },
  { t: 0.26, top: '#5a78d8', hor: '#ffb08a', fog: '#f0b6a0', hs: '#ffd2b8', hg: '#6f8f5a', sc: '#ffb27a', si: 1.2, hi: 0.85 },
  { t: 0.34, top: '#3d9bff', hor: '#bfe8ff', fog: '#c8ecff', hs: '#e2f4ff', hg: '#8fc46e', sc: '#fff2dc', si: 2.1, hi: 1.05 },
  { t: 0.5, top: '#2f8cff', hor: '#b5e4ff', fog: '#c4eaff', hs: '#e6f6ff', hg: '#94c870', sc: '#fff6e8', si: 2.3, hi: 1.1 },
  { t: 0.66, top: '#3d95ff', hor: '#c6e6ff', fog: '#cfe9ff', hs: '#e2f2ff', hg: '#8fc46e', sc: '#fff0d8', si: 2.0, hi: 1.0 },
  { t: 0.74, top: '#5b5fc8', hor: '#ff9d7a', fog: '#e8a090', hs: '#ffc0a8', hg: '#6a7f56', sc: '#ff9a5a', si: 1.2, hi: 0.8 },
  { t: 0.8, top: '#151a4a', hor: '#4a3a7a', fog: '#30306a', hs: '#5560a0', hg: '#22304a', sc: '#a8b8ff', si: 0.45, hi: 0.6 },
  { t: 1.0, top: '#070b26', hor: '#1d2660', fog: '#1b2456', hs: '#4656a8', hg: '#1c2638', sc: '#9fb4ff', si: 0.45, hi: 0.55 },
];
const cache = KEYS.map((k) => ({ ...k, top: new THREE.Color(k.top), hor: new THREE.Color(k.hor), fog: new THREE.Color(k.fog), hs: new THREE.Color(k.hs), hg: new THREE.Color(k.hg), sc: new THREE.Color(k.sc) }));

export function createSky(scene, quality) {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color('#fff6d0') },
    uStars: { value: 0 },
    uTime: { value: 0 },
    uMoon: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uStars; uniform float uTime; uniform float uMoon;
      varying vec3 vDir;
      float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHor, uTop, pow(clamp(h,0.0,1.0), 0.55));
        if (h < 0.0) col = mix(uHor, uHor*0.85, clamp(-h*4.0,0.0,1.0));
        float sd = dot(d, normalize(uSunDir));
        // sun disc + glow (or moon at night)
        float disc = smoothstep(0.9975, 0.9985, sd);
        float glow = pow(max(sd,0.0), 24.0) * 0.45 + pow(max(sd,0.0), 6.0)*0.15;
        col += uSunCol * (disc * mix(1.6, 1.0, uMoon) + glow * (1.0 - uMoon*0.6));
        // moon (opposite the sun)
        float md = dot(d, -normalize(uSunDir));
        float mdisc = smoothstep(0.9988, 0.9992, md);
        col += vec3(0.95,0.95,1.0) * mdisc * uMoon * 1.2 + vec3(0.4,0.45,0.8)*pow(max(md,0.0),40.0)*uMoon*0.3;
        // stars
        if (uStars > 0.01 && h > 0.0) {
          vec3 g = floor(d * 160.0);
          float s = h31(g);
          float tw = 0.6 + 0.4*sin(uTime*2.0 + s*50.0);
          col += vec3(1.0) * step(0.9965, s) * uStars * tw * smoothstep(0.0, 0.25, h);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(850, 32, 16), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight('#e6f6ff', '#94c870', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff6e8', 2.2);
  sun.castShadow = quality !== 'low';
  const sm = quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(sm, sm);
  const S = 46;
  sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
  sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);

  scene.fog = new THREE.Fog('#c4eaff', 90, 420);

  // ---- clouds
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, flatShading: true, fog: false });
  const rng = mulberry32(42);
  const cg = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(rng() * 4);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(cg, cloudMat);
      const s = 5 + rng() * 6;
      m.scale.set(s * 1.3, s * 0.8, s);
      m.position.set((j - n / 2) * 6 + rng() * 3, rng() * 3, rng() * 6 - 3);
      c.add(m);
    }
    const a = rng() * Math.PI * 2, r = 80 + rng() * 300;
    c.position.set(Math.cos(a) * r, 85 + rng() * 45, Math.sin(a) * r);
    c.rotation.y = rng() * Math.PI;
    c.userData.speed = 1.2 + rng() * 1.5;
    clouds.add(c);
  }
  scene.add(clouds);

  const tmp = { top: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), sc: new THREE.Color() };

  function sample(t) {
    let i = 0;
    while (i < cache.length - 2 && cache[i + 1].t < t) i++;
    const a = cache[i], b = cache[i + 1];
    const f = smooth(clamp((t - a.t) / (b.t - a.t), 0, 1));
    tmp.top.copy(a.top).lerp(b.top, f);
    tmp.hor.copy(a.hor).lerp(b.hor, f);
    tmp.fog.copy(a.fog).lerp(b.fog, f);
    tmp.hs.copy(a.hs).lerp(b.hs, f);
    tmp.hg.copy(a.hg).lerp(b.hg, f);
    tmp.sc.copy(a.sc).lerp(b.sc, f);
    return { si: lerp(a.si, b.si, f), hi: lerp(a.hi, b.hi, f) };
  }

  return {
    sky, sun, hemi, clouds,
    update(dayT, time, focus, dt) {
      const { si, hi } = sample(dayT);
      uniforms.uTop.value.copy(tmp.top);
      uniforms.uHor.value.copy(tmp.hor);
      scene.fog.color.copy(tmp.fog);
      hemi.color.copy(tmp.hs); hemi.groundColor.copy(tmp.hg); hemi.intensity = hi;
      // sun path
      const ang = (dayT - 0.25) * Math.PI * 2;
      const elev = Math.sin(ang);
      const night = clamp((0.08 - elev) / 0.22, 0, 1);
      const dir = new THREE.Vector3(Math.cos(ang) * 0.8, Math.max(elev, -0.3), 0.45).normalize();
      uniforms.uSunDir.value.copy(dir);
      uniforms.uSunCol.value.copy(night > 0.5 ? new THREE.Color('#dfe6ff') : tmp.sc);
      uniforms.uStars.value = night;
      uniforms.uMoon.value = night;
      uniforms.uTime.value = time;
      // light comes from sun by day, moon by night
      const ldir = night > 0.5 ? dir.clone().negate() : dir.clone();
      if (ldir.y < 0.25) ldir.y = 0.25;
      ldir.normalize();
      sun.color.copy(tmp.sc);
      sun.intensity = si;
      sun.position.set(focus.x + ldir.x * 120, focus.y + ldir.y * 120, focus.z + ldir.z * 120);
      sun.target.position.copy(focus);
      sky.position.set(focus.x, 0, focus.z);
      // clouds drift & tint
      cloudMat.color.setRGB(1, 1, 1).lerp(new THREE.Color('#5a6290'), night * 0.85);
      cloudMat.emissive.setRGB(1, 1, 1).lerp(new THREE.Color('#2a2f55'), night);
      for (const c of clouds.children) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 420) c.position.x = -420;
      }
      return night;
    },
  };
}
