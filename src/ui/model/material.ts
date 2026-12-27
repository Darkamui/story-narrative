import * as THREE from 'three'
import type { Glass, Inside } from './types'

/** Uniforms shared by every material of the scene. */
export const createShared = () => ({
  uCut: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 1e4)) },
  uFlow: { value: 0 }, uDark: { value: 0 }, uFlowScale: { value: .35 }, uTint: { value: new THREE.Color('#ffc23d') },
})
export type Shared = ReturnType<typeof createShared>
export type Extra = { flow: { value: THREE.Vector3 }; flowOn: { value: number }; light: { value: THREE.Vector3 } }
export const createExtra = (): Extra => ({ flow: { value: new THREE.Vector3() }, flowOn: { value: 0 }, light: { value: new THREE.Vector3() } })

// iFx: opacity, highlight, winding of a coiled spring at its centre and the radius where that has faded out. iCut: which cut planes apply, one bit each.
const vertexPars = /* glsl */`
attribute vec4 iFx; attribute float iCut;
varying vec3 vWorld; varying vec2 vFx; varying float vCut;
vec3 coiled( vec3 p, vec3 v ) {
  if ( iFx.w <= 0.0 ) return v;
  float a = - iFx.z * ( 1.0 - clamp( dot( p.xz, p.xz ) / ( iFx.w * iFx.w ), 0.0, 1.0 ) ), c = cos( a ), s = sin( a );
  return vec3( c * v.x + s * v.z, v.y, c * v.z - s * v.x );
}`
const vertexBody = /* glsl */`
vFx = iFx.xy; vCut = iCut;
vWorld = ( modelMatrix * instanceMatrix * vec4( coiled( position, position ), 1.0 ) ).xyz;`
const cutPars = /* glsl */`
uniform vec4 uCut[4]; varying vec3 vWorld;
bool cutAway( float mask, vec3 p ) {
  int bits = int( mask + 0.5 );
  for ( int i = 0; i < 4; i ++ ) if ( ( bits >> i & 1 ) == 1 && dot( uCut[i], vec4( p, 1.0 ) ) < 0.0 ) return true;
  return false;
}
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`
const clipPars = `${cutPars}\nvarying vec2 vFx; varying float vCut;`
const clipBody = /* glsl */`
if ( vFx.x < 0.004 || cutAway( vCut, vWorld ) ) discard;
if ( vFx.x < 0.996 && ign( gl_FragCoord.xy ) > vFx.x ) discard;`
const flowPars = /* glsl */`
uniform float uFlow, uDark, uFlowScale, uFlowOn; uniform vec3 uDir, uTint, uLight;
vec3 flowLight( vec3 p ) {
  float band = pow( 0.5 + 0.5 * cos( 6.28318 * ( dot( p, uDir ) * uFlowScale - uFlow ) ), 14.0 );
  return vec3( 1.0, 0.46, 0.05 ) * ( 0.012 + 0.62 * band );
}`
const plainVertex = /* glsl */`
${vertexPars}
varying vec3 vN; varying float vDepth;
void main() {
  ${vertexBody}
  vN = normalize( mat3( viewMatrix ) * mat3( modelMatrix ) * mat3( instanceMatrix ) * coiled( position, normal ) );
  vec4 mv = viewMatrix * vec4( vWorld, 1.0 ); vDepth = - mv.z;
  gl_Position = projectionMatrix * mv;
}`

/**
 * The delivered shapes carry two kinds of finish: a baked picture for faces worth one, and values at the corners for the rest.
 * COLOR_0 holds the square root of the linear colour, and ambient shade; the second texture coordinates hold roughness, glow and metal.
 */
export function dress(material: THREE.MeshStandardMaterial, shared: Shared, extra: Extra, glass?: Glass) {
  const own = { uBody: { value: glass?.body ?? 1 }, uGlassColor: { value: new THREE.Color(glass?.color ?? '#fff') }, uShine: { value: glass?.shine ?? 1 } }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own, { uDir: extra.flow, uFlowOn: extra.flowOn, uLight: extra.light })
    // Sampling inside each triangle keeps thin sheets from picking up stray colours at their edges.
    for (const stage of ['vertex', 'fragment'] as const) for (const chunk of ['uv', 'color'] as const) {
      const name = `${chunk}_pars_${stage}` as const, key = `${stage}Shader` as const
      shader[key] = shader[key].replace(`#include <${name}>`, THREE.ShaderChunk[name].replace(/\bvarying\b/g, 'centroid varying'))
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}\nattribute vec2 aFinish; centroid varying vec2 vFinish;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = coiled( position, objectNormal );')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = coiled( position, transformed );\n${vertexBody}\nvFinish = aFinish;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${clipPars}\n${flowPars}\ncentroid varying vec2 vFinish; uniform float uBody, uShine; uniform vec3 uGlassColor;`)
      .replace('#include <clipping_planes_fragment>', clipBody)
      .replace('#include <color_fragment>', /* glsl */`
        vec3 painted = clamp( vColor.rgb, 0.0, 1.0 ); diffuseColor.rgb *= painted * painted;
        float glowing = step( 0.505, vFinish.x );
        #ifdef SEE_THROUGH
          diffuseColor = vec4( uGlassColor * uBody, uBody );
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifndef SEE_THROUGH\nroughnessFactor = clamp( roughnessFactor * mix( vFinish.x * 2.0, 1.0, glowing ), 0.04, 1.0 );\n#endif')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifndef SEE_THROUGH\nmetalnessFactor = clamp( metalnessFactor * vFinish.y, 0.0, 1.0 );\n#endif')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        float facing = abs( dot( normal, normalize( vViewPosition ) ) );
        #ifndef SEE_THROUGH
          totalEmissiveRadiance += diffuseColor.rgb * glowing * 1.4;
        #endif
        totalEmissiveRadiance += uLight * ( 0.35 + 0.65 * facing );
        if ( uFlowOn > 0.0 ) totalEmissiveRadiance += flowLight( vWorld ) * uFlowOn;
        totalEmissiveRadiance += uTint * vFx.y * ( 0.05 + 0.22 * ( 1.0 - facing ) * ( 1.0 - facing ) ) * mix( 1.0, 0.55, uDark );`)
      .replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
        #ifdef SEE_THROUGH
          reflectedLight.directSpecular *= uShine; reflectedLight.indirectSpecular *= uShine;
        #else
          reflectedLight.indirectDiffuse *= vColor.a; reflectedLight.indirectSpecular *= mix( 0.35, 1.0, vColor.a );
        #endif`)
      .replace('#include <opaque_fragment>', 'outgoingLight = min( outgoingLight, vec3( 6.0 ) );\n#include <opaque_fragment>')
  }
  if (glass) material.defines = { ...material.defines, SEE_THROUGH: '' }
  material.customProgramCacheKey = () => `model-${glass ? 'glass' : 'solid'}`
  return material
}
/** Colours what lies behind a see-through part, as a filter does. */
export const createTintMaterial = (shared: Shared, glass: Glass) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uFilter: { value: new THREE.Color(glass.tint) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: plainVertex,
  fragmentShader: /* glsl */`
    ${clipPars} uniform vec3 uFilter; varying vec3 vN; varying float vDepth;
    void main() {
      if ( vFx.x < 0.004 || cutAway( vCut, vWorld ) ) discard;
      gl_FragColor = vec4( mix( vec3( 1.0 ), pow( uFilter, vec3( 1.0 / max( 0.55, abs( normalize( vN ).z ) ) ) ), vFx.x ), 1.0 );
    }`,
})

export function createDepthMaterial(shared: Shared) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vertexPars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = coiled( position, transformed );\n${vertexBody}`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${clipPars}`).replace('#include <clipping_planes_fragment>', 'if ( vFx.x < 0.5 || cutAway( vCut, vWorld ) ) discard;')
  }
  material.customProgramCacheKey = () => 'model-depth'
  return material
}
/** Writes part, component, selection, normal and depth. Used for picking, outlines and the blueprint drawing. */
export const createIdMaterial = (shared: Shared, kind: number) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, uKind: { value: kind } },
  vertexShader: plainVertex.replace('varying float vDepth;', 'varying float vDepth; attribute float iPart; varying float vPart;').replace('vDepth = - mv.z;', 'vDepth = - mv.z; vPart = iPart;'),
  fragmentShader: /* glsl */`
    ${clipPars} varying vec3 vN; varying float vDepth; varying float vPart; uniform float uKind;
    layout(location = 0) out vec4 oId; layout(location = 1) out vec4 oNormal;
    void main() {
      if ( vFx.x < 0.5 || cutAway( vCut, vWorld ) ) discard;
      float part = floor( vPart + 0.5 );
      oId = vec4( mod( part, 256.0 ), floor( part / 256.0 ), uKind, 100.0 + 155.0 * clamp( vFx.y, 0.0, 1.0 ) ) / 255.0;
      oNormal = vec4( normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), vDepth );
    }`,
})
/** Counts surfaces behind one cut plane, so that a cut solid can be closed with a flat face. */
export function createCountMaterial(shared: Shared, plane: number, back: boolean) {
  const op = back ? THREE.IncrementWrapStencilOp : THREE.DecrementWrapStencilOp
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uPlane: { value: plane } }, side: back ? THREE.BackSide : THREE.FrontSide,
    colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
    vertexShader: plainVertex,
    fragmentShader: /* glsl */`
      ${clipPars} uniform int uPlane;
      void main() {
        if ( vFx.x < 0.5 || ( int( vCut + 0.5 ) >> uPlane & 1 ) == 0 || dot( uCut[uPlane], vec4( vWorld, 1.0 ) ) < 0.0 ) discard;
        gl_FragColor = vec4( 1.0 );
      }`,
  })
}
const noise = /* glsl */`
float hash3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float noise3( vec3 x ) {
  vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`
export function createCapMaterial(shared: Shared, extra: Extra, plane: number, look: Inside) {
  const material = new THREE.MeshStandardMaterial({ color: look.color, roughness: look.rough, metalness: look.metal ?? 0, side: THREE.DoubleSide })
  Object.assign(material, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp })
  const own = { uSelf: { value: plane }, uMask: { value: 15 }, uGrain: { value: new THREE.Vector2(look.grain, look.amount) }, uMark: { value: 0 }, uFade: { value: 1 }, uShift: { value: new THREE.Vector3() } }
  material.userData = own
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own, { uDir: extra.flow, uFlowOn: extra.flowOn, uLight: extra.light })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${cutPars}\n${flowPars}\n${noise}\nuniform float uSelf, uMask, uMark, uFade; uniform vec2 uGrain; uniform vec3 uShift;`)
      .replace('#include <clipping_planes_fragment>', 'if ( cutAway( uMask - exp2( uSelf ), vWorld ) ) discard;\nif ( uFade < 0.996 && ign( gl_FragCoord.xy ) > uFade ) discard;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 g = ( vWorld - uShift ) * uGrain.x; float fine = noise3( g ), broad = noise3( g * 0.17 + 3.0 );
        diffuseColor.rgb *= 1.0 + uGrain.y * ( ( fine - 0.5 ) * 0.9 + ( broad - 0.5 ) * 0.8 );`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ( uFlowOn > 0.0 ) totalEmissiveRadiance += flowLight( vWorld ) * uFlowOn;\ntotalEmissiveRadiance += uLight * 0.6 + uTint * uMark * 0.10;')
  }
  material.customProgramCacheKey = () => 'model-cap'
  return material
}
export function createCapIdMaterial(shared: Shared, own: Record<string, THREE.IUniform>, kind: number) {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...own, uKind: { value: kind } },
    vertexShader: 'varying vec3 vWorld; varying vec3 vN; varying float vDepth; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vWorld = w.xyz; vN = normalize( normalMatrix * normal ); vec4 mv = viewMatrix * w; vDepth = - mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */`
      ${cutPars} varying vec3 vN; varying float vDepth; uniform float uKind, uSelf, uMask, uMark;
      layout(location = 0) out vec4 oId; layout(location = 1) out vec4 oNormal;
      void main() {
        if ( cutAway( uMask - exp2( uSelf ), vWorld ) ) discard;
        oId = vec4( 255.0, 255.0, uKind, 100.0 + 155.0 * clamp( uMark, 0.0, 1.0 ) ) / 255.0;
        oNormal = vec4( normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), vDepth );
      }`,
  })
  Object.assign(material, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc })
  return material
}
