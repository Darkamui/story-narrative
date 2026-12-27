import * as THREE from 'three'

/** Uniforms shared by every material of the scene. */
export function createShared() {
  return {
    uCut: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 1e3)) },
    uVis: { value: null as THREE.Data3DTexture | null },
    uVisLo: { value: new THREE.Vector3(-9, -.7, -4.2) },
    uVisSize: { value: new THREE.Vector3(18, 6.2, 8.4) },
    uClosed: { value: 0 },
    uGlow: { value: 0 },
    uGlowLo: { value: new THREE.Vector2(-7.8, -2.03) },
    uGlowHi: { value: new THREE.Vector2(7.8, 2.03) },
    uTime: { value: 0 },
    uFlow: { value: 0 },
    uDark: { value: 0 },
    uFlowScale: { value: 1.5 },
    uTint: { value: new THREE.Color('#ffc23d') },
  }
}
export type Shared = ReturnType<typeof createShared>

export const instanceVertexPars = /* glsl */`
attribute vec4 iRest; attribute vec4 iFx; attribute float iCut;
varying vec3 vWorld; varying vec3 vRest; varying vec3 vLocal; varying vec4 vFx; varying float vCut;`
export const instanceVertex = /* glsl */`
vLocal = position; vFx = iFx; vCut = iCut;
vWorld = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
vRest = iRest.xyz + vec3( position.x * iRest.w, position.y, position.z * iRest.w );`
export const clipPars = /* glsl */`
uniform vec4 uCut[4]; varying vec3 vWorld; varying vec3 vRest; varying vec3 vLocal; varying vec4 vFx; varying float vCut;
bool cutAway( float mask, vec3 p ) {
  int bits = int( mask + 0.5 );
  for ( int i = 0; i < 4; i ++ ) if ( ( bits >> i & 1 ) == 1 && dot( uCut[i], vec4( p, 1.0 ) ) < 0.0 ) return true;
  return false;
}
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`
export const clipBody = /* glsl */`
if ( vFx.x < 0.004 || cutAway( vCut, vWorld ) ) discard;
if ( vFx.x < 0.996 && ign( gl_FragCoord.xy ) > vFx.x ) discard;`

/** Light reaching a surface from the rectangle of hot bath, without shadows. */
const glowPars = /* glsl */`
uniform highp sampler3D uVis; uniform vec3 uVisLo, uVisSize; uniform float uClosed, uGlow, uFlow, uDark, uFlowScale; uniform vec2 uGlowLo, uGlowHi;
uniform vec3 uDir, uTint; uniform float uMolten;
const vec3 HOT = vec3( 1.0, 0.27, 0.045 );
float hash3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float noise3( vec3 x ) {
  vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
float edgeForm( vec3 a, vec3 b, vec3 n ) { float c = clamp( dot( a, b ), -0.9999, 0.9999 ); return dot( cross( a, b ), n ) * acos( c ) / sqrt( 1.0 - c * c ); }
float bathLight( vec3 p, vec3 n ) {
  if ( p.y < 1.135 || uGlowHi.x <= uGlowLo.x || uGlowHi.y <= uGlowLo.y ) return 0.0;
  vec3 a = normalize( vec3( uGlowLo.x, 1.13, uGlowLo.y ) - p ), b = normalize( vec3( uGlowHi.x, 1.13, uGlowLo.y ) - p );
  vec3 c = normalize( vec3( uGlowHi.x, 1.13, uGlowHi.y ) - p ), d = normalize( vec3( uGlowLo.x, 1.13, uGlowHi.y ) - p );
  return max( 0.0, ( edgeForm( a, b, n ) + edgeForm( b, c, n ) + edgeForm( c, d, n ) + edgeForm( d, a, n ) ) * 0.159155 );
}
vec3 flowLight( vec3 p ) {
  float s = dot( p, uDir ) * uFlowScale - uFlow;
  float band = pow( 0.5 + 0.5 * cos( 6.28318 * s ), 14.0 );
  return vec3( 1.0, 0.46, 0.05 ) * ( 0.012 + 0.62 * band );
}`

export type Extra = { flow: { value: THREE.Vector3 }; flowOn: { value: number }; molten: { value: number } }
export const createExtra = (): Extra => ({ flow: { value: new THREE.Vector3() }, flowOn: { value: 0 }, molten: { value: 0 } })

/** Adds instancing data, cuts, fading, bath light, hot carbon and moving current to a standard material. */
export function dress(material: THREE.MeshStandardMaterial, shared: Shared, extra: Extra) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { uDir: extra.flow, uFlowOn: extra.flowOn, uMolten: extra.molten })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${instanceVertexPars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${instanceVertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${clipPars}\n${glowPars}\nuniform float uFlowOn; uniform float uTime;`)
      .replace('#include <clipping_planes_fragment>', clipBody)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        #ifdef RIPPLE
          vec2 rp = vWorld.xz; float r0 = noise3( vec3( rp * 2.6, uTime * 0.12 ) );
          vec3 bend = vec3( noise3( vec3( rp * 2.6 + vec2( 0.05, 0.0 ), uTime * 0.12 ) ) - r0, 0.0, noise3( vec3( rp * 2.6 + vec2( 0.0, 0.05 ), uTime * 0.12 ) ) - r0 );
          normal = normalize( normal - ( viewMatrix * vec4( bend, 0.0 ) ).xyz * 0.55 );
        #endif`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection( normal, viewMatrix );
        #ifdef MOLTEN
          float swirl = noise3( vWorld * vec3( 2.1, 5.0, 2.1 ) + vec3( uTime * 0.05, 0.0, uTime * 0.03 ) ) * 0.6 + noise3( vWorld * vec3( 6.0, 11.0, 6.0 ) - vec3( uTime * 0.07 ) ) * 0.4;
          float mid = uMolten;
          totalEmissiveRadiance += mix( mix( vec3( 1.0, 0.22, 0.0 ), vec3( 1.0, 0.42, 0.01 ), swirl ) * 0.8, mix( vec3( 1.0, 0.10, 0.004 ), vec3( 1.0, 0.27, 0.018 ), swirl ), uDark ) * ( 0.40 + 0.95 * swirl ) * mid;
        #endif
        if ( vFx.z > 0.0 ) {
          float low = 1.0 - smoothstep( -1.38, -1.0, vLocal.y + ( noise3( vLocal * 5.0 ) - 0.5 ) * 0.10 + ( noise3( vLocal * 23.0 ) - 0.5 ) * 0.05 );
          float crackle = 0.55 + 0.6 * noise3( vLocal * 21.0 );
          totalEmissiveRadiance += mix( vec3( 1.0, 0.04, 0.002 ), vec3( 1.0, 0.16, 0.01 ), low ) * low * low * low * crackle * vFx.z * 1.15;
        }
        if ( uFlowOn > 0.0 ) totalEmissiveRadiance += flowLight( vWorld ) * uFlowOn;
        totalEmissiveRadiance += uTint * vFx.y * ( 0.05 + 0.22 * pow( 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ), 2.0 ) ) * mix( 1.0, 0.55, uDark );`)
      .replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
        float seen = 1.0;
        if ( vFx.w * uClosed > 0.0 ) {
          vec3 q = vRest + wn * 0.09; vec3 uvw = ( vec3( q.x, q.y, - q.z ) - vec3( uVisLo.x, uVisLo.y, uVisLo.z ) ) / uVisSize;
          seen = mix( 1.0, smoothstep( 0.0, 0.75, texture( uVis, uvw.xzy ).r ), vFx.w * uClosed * step( 0.0, min( uvw.x, min( uvw.y, uvw.z ) ) ) * step( max( uvw.x, max( uvw.y, uvw.z ) ), 1.0 ) );
        }
        reflectedLight.indirectDiffuse *= mix( 0.12, 1.0, seen ); reflectedLight.indirectSpecular *= mix( 0.05, 1.0, seen );
        if ( uGlow > 0.0 ) reflectedLight.indirectDiffuse += diffuseColor.rgb * HOT * bathLight( vWorld, wn ) * uGlow * 2.6;`)
  }
  material.customProgramCacheKey = () => `cell-${material.transparent ? 't' : 'o'}`
  return material
}

const plainVertex = /* glsl */`
${instanceVertexPars}
varying vec3 vN; varying float vDepth;
void main() {
  ${instanceVertex}
  vN = normalize( mat3( viewMatrix ) * mat3( modelMatrix ) * mat3( instanceMatrix ) * normal );
  vec4 mv = viewMatrix * vec4( vWorld, 1.0 ); vDepth = - mv.z;
  gl_Position = projectionMatrix * mv;
}`
export function createDepthMaterial(shared: Shared) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${instanceVertexPars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${instanceVertex}`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${clipPars}`).replace('#include <clipping_planes_fragment>', 'if ( vFx.x < 0.5 || cutAway( vCut, vWorld ) ) discard;')
  }
  material.customProgramCacheKey = () => 'cell-depth'
  return material
}
/** Writes part, component, selection, normal and depth. Used for picking, outlines and the blueprint drawing. */
export function createIdMaterial(shared: Shared, kind: number, side: THREE.Side) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side, uniforms: { ...shared, uKind: { value: kind } },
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
}
/** Counts surfaces behind one cut plane, so that a cut solid can be closed with a flat face. */
export function createCountMaterial(shared: Shared, plane: number, back: boolean) {
  const op = back ? THREE.IncrementWrapStencilOp : THREE.DecrementWrapStencilOp
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uPlane: { value: plane } }, side: back ? THREE.BackSide : THREE.FrontSide,
    colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
    vertexShader: plainVertex.replace('#include', '#include'),
    fragmentShader: /* glsl */`
      ${clipPars} uniform int uPlane;
      void main() {
        if ( vFx.x < 0.5 || ( int( vCut + 0.5 ) >> uPlane & 1 ) == 0 || dot( uCut[uPlane], vec4( vWorld, 1.0 ) ) < 0.0 ) discard;
        gl_FragColor = vec4( 1.0 );
      }`,
  })
}

/** How the inside of a component looks where it is cut. */
export type Inside = { color: string; rough: number; metal?: number; grain: number; amount: number; molten?: number; pattern?: 'speckle' | 'layers' }
export function createCapMaterial(shared: Shared, extra: Extra, plane: number, look: Inside, transparent: boolean) {
  const material = new THREE.MeshStandardMaterial({ color: look.color, roughness: look.rough, metalness: look.metal ?? 0, side: THREE.DoubleSide, transparent })
  Object.assign(material, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp })
  const own = { uSelf: { value: plane }, uMask: { value: 15 }, uGrain: { value: new THREE.Vector2(look.grain, look.amount) }, uMark: { value: 0 }, uFade: { value: 1 }, uShift: { value: new THREE.Vector3() } }
  material.userData = own
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own, { uDir: extra.flow, uFlowOn: extra.flowOn, uMolten: extra.molten })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${clipPars.replace(/varying vec3 vRest;.*varying float vCut;/, '')}\n${glowPars}\nuniform float uFlowOn, uTime, uSelf, uMask, uMark, uFade; uniform vec2 uGrain; uniform vec3 uShift;`)
      .replace('#include <clipping_planes_fragment>', 'if ( cutAway( uMask - exp2( uSelf ), vWorld ) ) discard;\nif ( uFade < 0.996 && ign( gl_FragCoord.xy ) > uFade ) discard;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 g = ( vWorld - uShift ) * uGrain.x; float fine = noise3( g ), broad = noise3( g * 0.17 + 3.0 ), speck = smoothstep( 0.72, 0.9, noise3( g * 2.3 + 9.0 ) );
        diffuseColor.rgb *= 1.0 + uGrain.y * ( ( fine - 0.5 ) * 0.9 + ( broad - 0.5 ) * 0.8 + speck * 0.55 );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + ( fine - 0.5 ) * uGrain.y * 0.4, 0.05, 1.0 );')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection( normal, viewMatrix );
        if ( uMolten > 0.0 ) {
          float swirl = noise3( vWorld * vec3( 3.1, 9.0, 3.1 ) + vec3( uTime * 0.05, 0.0, uTime * 0.03 ) ) * 0.6 + noise3( vWorld * vec3( 9.0, 19.0, 9.0 ) - vec3( uTime * 0.06 ) ) * 0.4;
          totalEmissiveRadiance += mix( vec3( 1.0, 0.10, 0.004 ), vec3( 1.0, 0.27, 0.018 ), swirl ) * ( 0.42 + 0.9 * swirl ) * uMolten;
        }
        if ( uFlowOn > 0.0 ) totalEmissiveRadiance += flowLight( vWorld ) * uFlowOn;
        if ( vWorld.y < 0.931 ) totalEmissiveRadiance += HOT * diffuseColor.rgb * exp( ( vWorld.y - 0.931 ) * 11.0 ) * uGlow * 0.55;
        totalEmissiveRadiance += uTint * uMark * 0.10;`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif ( uGlow > 0.0 ) reflectedLight.indirectDiffuse += diffuseColor.rgb * HOT * bathLight( vWorld + wn * 0.02, wn ) * uGlow * 1.6;')
  }
  material.customProgramCacheKey = () => `cell-cap-${transparent ? 't' : 'o'}`
  return material
}
export function createCapIdMaterial(shared: Shared, own: Record<string, THREE.IUniform>, kind: number) {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...own, uKind: { value: kind } },
    vertexShader: 'varying vec3 vWorld; varying vec3 vN; varying float vDepth; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vWorld = w.xyz; vN = normalize( normalMatrix * normal ); vec4 mv = viewMatrix * w; vDepth = - mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */`
      ${clipPars.replace(/varying vec3 vRest;.*varying float vCut;/, '')} varying vec3 vN; varying float vDepth; uniform float uKind, uSelf, uMask, uMark;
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

const carbon: Inside = { color: '#2b2c30', rough: .82, grain: 60, amount: .55 }
const steel: Inside = { color: '#8d8b88', rough: .42, metal: .85, grain: 26, amount: .16 }
const paint: Inside = { color: '#9a9a98', rough: .45, metal: .8, grain: 26, amount: .14 }
const aluminium: Inside = { color: '#c9cbcf', rough: .34, metal: .9, grain: 20, amount: .12 }
/** Keyed by component id, then by assembly. */
export const insides: Record<string, Inside> = {
  anodes: carbon, stem: aluminium, clamp: steel, yoke: { color: '#6f655d', rough: .5, metal: .7, grain: 34, amount: .2 },
  cathode: { color: '#3b3d42', rough: .6, grain: 80, amount: .4 }, ramming: { color: '#2b2928', rough: .9, grain: 46, amount: .6 }, bar: steel,
  crust: { color: '#b9b0a2', rough: .95, grain: 34, amount: .5 }, bath: { color: '#4a1405', rough: .4, grain: 5, amount: .1, molten: 1 }, metal: { color: '#c3cad6', rough: .24, metal: .72, grain: 5, amount: .06 },
  lining: { color: '#b08a66', rough: .92, grain: 40, amount: .28 }, 'brick-high': { color: '#c39463', rough: .92, grain: 42, amount: .3 }, 'brick-low': { color: '#b27a4f', rough: .92, grain: 42, amount: .3 },
  insulation: { color: '#ded5c1', rough: .97, grain: 70, amount: .2 }, bedding: { color: '#ece8df', rough: .97, grain: 90, amount: .22 }, sidewall: { color: '#4e545c', rough: .7, grain: 60, amount: .35 },
  backing: { color: '#a98f74', rough: .92, grain: 44, amount: .3 }, ledge: { color: '#d9d3cb', rough: .72, grain: 24, amount: .34 },
  shell: steel, hood: paint, gas: paint, feeders: steel, frame: steel, busbars: aluminium, beam: aluminium, hardware: steel,
}
