import { Filter, GlProgram, UniformGroup, defaultFilterVert } from 'pixi.js';
import type { Container } from 'pixi.js';

const fragment = `
precision highp float;
in vec2 vTextureCoord;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform float uCoatTime;
out vec4 finalColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  vec4 body = texture(uTexture, vTextureCoord);
  vec2 p = vTextureCoord * uInputSize.xy;
  vec2 cell = p / 10.0;
  float nearD = 4.0;
  float farD = 4.0;
  for (int j = -1; j <= 1; ++j) for (int i = -1; i <= 1; ++i) {
    vec2 corner = floor(cell) + vec2(float(i), float(j));
    vec2 grain = vec2(hash(corner), hash(corner + 17.0));
    float distance = length(cell - corner - grain * 0.8);
    farD = min(farD, max(nearD, distance));
    nearD = min(nearD, distance);
  }
  float seam = 1.0 - smoothstep(0.02, 0.17, farD - nearD);
  float fine = hash(floor(p));
  float lum = dot(body.rgb, vec3(0.299, 0.587, 0.114));
  vec3 rime = vec3(0.22, 0.52, 0.70) * (0.63 + fine * 0.22)
    + vec3(0.43, 0.80, 0.95) * (seam * (0.22 + 0.07 * sin(uCoatTime * 3.0 + dot(p, vec2(0.027, 0.06)))));
  finalColor = vec4(mix(body.rgb, rime * body.a + lum * 0.49, 0.80), body.a);
}
`;

export class FrostCoat {
  private readonly uniforms = new UniformGroup({ uCoatTime: { value: 0, type: 'f32' } });
  private readonly filter = new Filter({
    resources: { frostUniforms: this.uniforms },
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'silhouette-frost' }),
  });
  private readonly active = new Set<Container>();

  begin(time = 0): void {
    this.uniforms.uniforms.uCoatTime = time;
    for (const target of this.active) {
      if (!target.destroyed)
        target.filters = target.filters?.filter((filter) => filter !== this.filter) ?? [];
    }
    this.active.clear();
  }

  apply(target: Container): void {
    target.filters = [...(target.filters ?? []), this.filter];
    this.active.add(target);
  }

  destroy(): void {
    this.begin();
    this.filter.destroy();
  }
}
