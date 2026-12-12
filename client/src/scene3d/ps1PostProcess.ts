import * as THREE from 'three';

export type Ps1Resolution = '270p' | '360p' | '480p' | '720p';

export interface Ps1PostSettings {
  resolution: Ps1Resolution;
  ditherStrength: number; // 0..1 (default 0.85)
  crtIntensity: number; // 0..1 (default 0.65)
  grainIntensity: number; // 0..1 (default 0.45)
  clarityMode: boolean; // brighter, lower grain/dither for accessibility
}

const RES_HEIGHT: Record<Ps1Resolution, number> = {
  '270p': 270,
  '360p': 360,
  '480p': 480,
  '720p': 720,
};

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uDither;
  uniform float uCrt;
  uniform float uGrain;
  uniform float uFlicker;
  uniform float uBlackout;
  uniform float uClarity;

  varying vec2 vUv;

  // Classic 4x4 Bayer ordered dithering threshold (0..1)
  float bayer4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int idx = y * 4 + x;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Subtle CRT barrel curvature
    vec2 centered = vUv * 2.0 - 1.0;
    float r2 = dot(centered, centered);
    float curveAmount = 0.045 * uCrt * (1.0 - 0.7 * uClarity);
    vec2 uv = centered * (1.0 + curveAmount * r2) * 0.5 + 0.5;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.02, 0.015, 0.012, 1.0);
      return;
    }

    // Fast 1-tap color lookup (removed expensive 7-tap bloom+CA loop for 3x higher WebGL FPS!)
    vec3 col = texture2D(tDiffuse, uv).rgb;

    // Lamp flicker & clarity lift
    col *= uFlicker;
    if (uClarity > 0.5) {
      col = pow(max(col, vec3(0.0)), vec3(0.84)) * 1.18 + vec3(0.025, 0.022, 0.018);
    } else {
      // Cozy dimly-lit medieval tavern warmth
      col = (col - 0.5) * 1.08 + 0.5;
      col *= vec3(1.04, 0.99, 0.91);
    }

    // Animated lo-fi film grain
    vec2 pixelPos = floor(uv * uResolution);
    float noise = (hash12(pixelPos + fract(uTime * 17.3) * 100.0) - 0.5) * 0.11 * uGrain * (1.0 - 0.6 * uClarity);
    col += noise;

    // Ordered Bayer 4x4 dithering + PS1 color quantization (16..28 levels per channel)
    float ditherAmt = uDither * (1.0 - 0.6 * uClarity);
    if (ditherAmt > 0.01) {
      float levels = mix(32.0, 14.0, ditherAmt);
      float threshold = (bayer4(pixelPos) - 0.5) / levels;
      vec3 quant = floor(clamp(col + threshold, 0.0, 1.0) * levels + 0.5) / levels;
      col = mix(col, quant, ditherAmt);
    }

    // Subtle CRT scanlines
    float scan = sin(uv.y * uResolution.y * 3.14159265) * 0.5 + 0.5;
    float scanDark = mix(1.0, 0.84 + 0.16 * scan, uCrt * (1.0 - 0.7 * uClarity));
    col *= scanDark;

    // Claustrophobic heavy cellar vignette
    float vig = smoothstep(1.38, 0.32, length(centered * vec2(1.0, 1.06)));
    col *= mix(1.0, mix(0.28, 1.0, vig), 1.0 - 0.55 * uClarity);

    // Boss blackout transition
    col *= (1.0 - uBlackout);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class Ps1PostProcessor {
  public target: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private material: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private internalWidth = 640;
  private internalHeight = 360;

  constructor(aspect: number, settings: Ps1PostSettings) {
    this.internalHeight = RES_HEIGHT[settings.resolution];
    this.internalWidth = Math.max(320, Math.round(this.internalHeight * Math.max(0.5, aspect)));

    this.target = new THREE.WebGLRenderTarget(this.internalWidth, this.internalHeight, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uResolution: { value: new THREE.Vector2(this.internalWidth, this.internalHeight) },
        uTime: { value: 0 },
        uDither: { value: settings.ditherStrength },
        uCrt: { value: settings.crtIntensity },
        uGrain: { value: settings.grainIntensity },
        uFlicker: { value: 1.0 },
        uBlackout: { value: 0.0 },
        uClarity: { value: settings.clarityMode ? 1.0 : 0.0 },
      },
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.postScene.add(this.quad);
  }

  public resize(aspect: number, resolution: Ps1Resolution) {
    const h = RES_HEIGHT[resolution];
    const w = Math.max(320, Math.round(h * Math.max(0.5, aspect)));
    if (w !== this.internalWidth || h !== this.internalHeight) {
      this.internalWidth = w;
      this.internalHeight = h;
      this.target.setSize(w, h);
      this.material.uniforms.uResolution.value.set(w, h);
    }
  }

  public updateSettings(settings: Ps1PostSettings) {
    this.material.uniforms.uDither.value = settings.ditherStrength;
    this.material.uniforms.uCrt.value = settings.crtIntensity;
    this.material.uniforms.uGrain.value = settings.grainIntensity;
    this.material.uniforms.uClarity.value = settings.clarityMode ? 1.0 : 0.0;
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    timeSec: number,
    flicker: number,
    blackout: number
  ) {
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);

    this.material.uniforms.uTime.value = timeSec;
    this.material.uniforms.uFlicker.value = flicker;
    this.material.uniforms.uBlackout.value = blackout;

    renderer.setRenderTarget(null);
    renderer.render(this.postScene, this.postCamera);
  }

  public dispose() {
    this.target.dispose();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
