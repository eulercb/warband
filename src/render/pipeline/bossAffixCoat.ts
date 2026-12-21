import { Filter, GlProgram, UniformGroup, defaultFilterVert, type Container } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

const fragment = `
precision highp float;
in vec2 vTextureCoord;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uInputClamp;
uniform vec2 uMotion;
uniform float uTime;
uniform float uWard;
uniform float uFrenzy;
uniform float uHaste;
out vec4 finalColor;

float alphaAt(vec2 offset) {
  return texture(uTexture, clamp(vTextureCoord + offset * uInputSize.zw, uInputClamp.xy, uInputClamp.zw)).a;
}

void main() {
  vec4 body = texture(uTexture, vTextureCoord);
  vec2 p = vTextureCoord * uInputSize.xy;
  float coatEdge = 0.0;
  float innerEdge = 0.0;
  if (uWard > 0.0 || uFrenzy > 0.0) {
    float low = 1.0;
    float high = 0.0;
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.785398;
      float alpha = alphaAt(vec2(cos(angle), sin(angle)) * 2.4);
      low = min(low, alpha);
      high = max(high, alpha);
    }
    coatEdge = max(0.0, high - body.a);
    innerEdge = max(0.0, body.a - low);
  }

  float streak = uHaste * (0.86 * alphaAt(uMotion * 8.0) + 0.43 * alphaAt(uMotion * 17.0));
  streak *= 0.64 + 0.36 * sin(p.y * 0.55 - uTime * 25.0);
  float afterimage = streak * (1.0 - body.a);
  vec3 base = body.rgb + vec3(1.0, 0.90, 0.48) * afterimage;

  float blaze = (0.68 + 0.32 * sin(uTime * (5.0 + 8.0 * uFrenzy) - p.y * 0.13)) * uFrenzy;
  vec3 flame = vec3(1.0, 0.52, 0.22);
  base = mix(base, flame * body.a, blaze * 0.55);
  base += vec3(1.0, 0.76, 0.44) * innerEdge * blaze * 1.10;
  float embers = coatEdge * blaze * (1.0 - uWard) * 0.72;
  base += flame * embers;

  float flow = pow(0.5 + 0.5 * sin(dot(p, vec2(0.055, -0.082)) - uTime * 5.4), 7.0);
  vec3 sapphire = mix(vec3(0.09, 0.42, 0.70), vec3(0.65, 0.94, 1.0), flow);
  base = mix(base, sapphire * body.a, uWard * (0.24 + 0.31 * flow));
  base += vec3(0.36, 0.86, 1.0) * (innerEdge * 0.77 + flow * body.a * 0.12) * uWard;
  float fringe = coatEdge * uWard * (0.68 + 0.30 * flow);
  base += vec3(0.36, 0.86, 1.0) * fringe;
  float alpha = clamp(body.a + fringe + afterimage + embers, 0.0, 1.0);
  finalColor = vec4(min(base, vec3(alpha)), alpha);
}
`;

export interface BossCoatState {
  ward: number;
  frenzy: number;
  haste: number;
  motion: Vec2;
}

function createCoat() {
  const uniforms = new UniformGroup({
    uTime: { value: 0, type: 'f32' },
    uWard: { value: 0, type: 'f32' },
    uFrenzy: { value: 0, type: 'f32' },
    uHaste: { value: 0, type: 'f32' },
    uMotion: { value: new Float32Array(2), type: 'vec2<f32>' },
  });
  const filter = new Filter({
    padding: 19,
    resources: { bossCoatUniforms: uniforms },
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'boss-affix-coat' }),
  });
  return { filter, uniforms };
}

/** Retained per visible body so simultaneous bosses keep independent affix state. */
export class BossAffixCoat {
  private readonly coats = new Map<Container, ReturnType<typeof createCoat>>();
  private readonly seen = new Set<Container>();

  begin(): void {
    this.seen.clear();
  }

  apply(target: Container, time: number, state: BossCoatState): void {
    if (state.ward <= 0 && state.frenzy <= 0 && state.haste <= 0) return;
    this.seen.add(target);
    let coat = this.coats.get(target);
    if (!coat) {
      coat = createCoat();
      this.coats.set(target, coat);
    }
    const existing = target.filters ?? [];
    if (existing.at(-1) !== coat.filter) {
      target.filters = [...existing.filter((filter) => filter !== coat.filter), coat.filter];
    }
    const { uniforms } = coat.uniforms;
    uniforms.uTime = time;
    uniforms.uWard = state.ward;
    uniforms.uFrenzy = state.frenzy;
    uniforms.uHaste = state.haste;
    uniforms.uMotion[0] = state.motion.x;
    uniforms.uMotion[1] = state.motion.y;
  }

  end(): void {
    for (const [target, coat] of this.coats) {
      if (this.seen.has(target)) continue;
      if (!target.destroyed)
        target.filters = target.filters?.filter((filter) => filter !== coat.filter) ?? [];
      coat.filter.destroy();
      this.coats.delete(target);
    }
  }

  destroy(): void {
    this.begin();
    this.end();
  }
}
