/** Metal under four soft boxes. The boxes are rectangles, so every reflection is traced to them directly, in the same studio as the Blender model. */
type Vec3 = [number, number, number]
const boxes: { at: Vec3; size: [number, number]; light: Vec3 }[] = [
  { at: [-34, 66, 70], size: [46, 26], light: [4.5, 4.5, 4.5] },
  { at: [-85, -14, 34], size: [14, 80], light: [1.85, 1.85, 1.85] },
  { at: [80, 34, 26], size: [12, 80], light: [1.63, 1.67, 1.72] },
  { at: [24, -84, 20], size: [80, 7], light: [1.48, 1.48, 1.48] },
  // Low and behind, for the view from the side: only then do the flat faces mirror it.
  { at: [-36, 76, 25], size: [46, 18], light: [1.7, 1.7, 1.7] },
]
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
const vec = (a: Vec3) => `vec3( ${a.map(value => value.toFixed(5)).join(', ')} )`
/** Each box faces the middle of the movement. */
const studio = boxes.map(({ at, size, light }) => {
  const back = unit(minus(at, [0, 0, 3])), across = unit(cross([0, 0, 1], back)), up = cross(back, across)
  return `light += box( from, way, ${vec(at)}, ${vec(back)}, ${vec(across)}, ${vec(up)}, vec2( ${(size[0] / 2).toFixed(2)}, ${(size[1] / 2).toFixed(2)} ), blur, comb ) * ${vec(light)};`
}).join('\n  ')

export const vertex = (count: number) => /* glsl */`
attribute vec3 part;
uniform vec4 uTurn[ ${count} ], uPlace[ ${count} ];
varying vec3 vRest, vWorld, vNormal, vTilt; varying vec2 vUv, vPivot; varying float vOpen;
flat varying float vFinish, vAngle, vOver;
void main() {
  int i = int( part.x + 0.5 ); vec4 turn = uTurn[ i ], place = uPlace[ i ];
  vec2 arm = position.xy - turn.xy; float angle = turn.z;
  // The hairspring winds up from its inner end; its outer end is held.
  if ( part.z > 0.5 && part.z < 1.5 ) angle *= 1.0 - smoothstep( 0.3, 2.3, length( arm ) );
  float c = cos( angle ), s = sin( angle ); mat2 spin = mat2( c, s, - s, c );
  vRest = position; vPivot = turn.xy; vTilt = normal; vUv = uv; vOpen = place.w; vFinish = part.y; vAngle = angle; vOver = part.z;
  vWorld = vec3( turn.xy + spin * arm, position.z ) + place.xyz; vNormal = vec3( spin * normal.xy, normal.z );
  gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
}`

export const fragment = (finishes: number) => /* glsl */`
precision highp float;
uniform vec4 uFinish[ ${finishes * 4} ]; uniform sampler2D tTogether, tAlone, tRotor, tNoise;
uniform vec3 uEye, uLamp; uniform vec4 uRotor; uniform vec2 uFloor; uniform float uLampPower, uStudio;
varying vec3 vRest, vWorld, vNormal, vTilt; varying vec2 vUv, vPivot; varying float vOpen;
flat varying float vFinish, vAngle, vOver;
vec2 cover( vec2 at, vec2 size, vec2 soft ) { return smoothstep( - 1.0, 1.0, ( at + size ) / soft ) - smoothstep( - 1.0, 1.0, ( at - size ) / soft ); }
float box( vec3 from, vec3 way, vec3 at, vec3 back, vec3 across, vec3 up, vec2 size, float blur, vec4 comb ) {
  float facing = dot( way, back ), far = dot( at - from, back ) / max( facing, 0.02 );
  vec3 hit = from + way * far - at; vec2 on = vec2( dot( hit, across ), dot( hit, up ) );
  // Brushing spreads a reflection across the lines.
  vec2 wide = 0.6 + far * ( blur + comb.w * abs( vec2( dot( comb.xyz, across ), dot( comb.xyz, up ) ) ) );
  vec2 c = cover( on, size, wide ); return c.x * c.y * smoothstep( 0.0, 0.12, facing );
}
/** The room is bright overhead and dark below. */
float room( float z, float blur ) {
  float b = 0.03 + blur * 0.7;
  return 0.014 + min( blur, 0.6 ) * 0.22 + 0.13 * smoothstep( 0.04 - b, 0.06 + b, z ) - 0.05 * smoothstep( 0.1, 0.44, z ) + 0.24 * smoothstep( 0.44 - b, 0.76 + b, z ) + 0.21 * smoothstep( 0.76, 1.0, z );
}
vec3 around( vec3 from, vec3 way, float blur, vec4 comb ) {
  vec3 light = vec3( room( way.z, blur ) );
  ${studio}
  return light;
}
float noise( vec2 p ) { return texture2D( tNoise, p / 256.0 ).r; }
void main() {
  int f = int( vFinish + 0.5 ) * 4; vec4 face = uFinish[ f ], edge = uFinish[ f + 1 ], wall = uFinish[ f + 2 ], more = uFinish[ f + 3 ];
  vec3 n = normalize( vNormal ), v = normalize( uEye - vWorld ); float up = abs( normalize( vTilt ).z );
  float isFlat = smoothstep( 0.975, 0.992, up ), isWall = 1.0 - smoothstep( 0.08, 0.16, up );
  vec3 color = mix( mix( edge.rgb, face.rgb, isFlat ), wall.rgb, isWall ); float rough = mix( mix( 0.09, face.a, isFlat ), wall.a, isWall );
  vec4 comb = vec4( 0.0 );
  float brush = more.x, grain = more.z, c = cos( vAngle ), s = sin( vAngle );
  vec2 rest = vRest.xy - vPivot;
  if ( brush > 0.0 ) {
    vec2 lines = edge.a > 0.5 ? normalize( vec2( - rest.y, rest.x ) + 1e-4 ) : vec2( cos( more.y ), sin( more.y ) ), over = vec2( - lines.y, lines.x );
    vec2 p = edge.a > 0.5 ? vec2( 0.0, length( rest ) ) : vec2( dot( vRest.xy, lines ), dot( vRest.xy, over ) );
    float fine = noise( p * vec2( 1.1, 34.0 ) ) - 0.5, broad = noise( p * vec2( 0.4, 9.0 ) + 40.0 ) - 0.5, scratch = ( fine + broad * 0.7 ) * brush * isFlat;
    vec3 side = vec3( mat2( c, s, - s, c ) * over, 0.0 ); n = normalize( n + side * scratch * 0.036 );
    rough += scratch * 0.08; color *= 1.0 + scratch * 0.08; comb = vec4( side, brush * isFlat * 0.17 );
  }
  if ( grain > 0.0 ) {
    vec2 p = vRest.xy * 34.0 + vRest.z * 31.0 * ( 1.0 - isFlat ); float a = noise( p ) - 0.5, b = noise( p + 97.0 ) - 0.5, amount = grain * ( 0.25 + 0.75 * isFlat );
    n = normalize( n + vec3( a, b, 0.0 ) * amount * 0.13 );
    float bright = edge.a < 0.0 ? smoothstep( 0.5, 0.95, noise( p * 1.7 + 31.0 ) ) * ( 0.3 + 0.7 * isFlat ) : 0.0;
    color = mix( color, vec3( 0.80, 0.79, 0.80 ), bright * 0.62 ); rough -= bright * 0.16;
  }
  // Curved edges smaller than a pixel would sparkle.
  vec3 dn = fwidth( n ); float alpha = sqrt( rough * rough * rough * rough + min( dot( dn, dn ) * 0.35, 0.09 ) );
  float open = mix( texture2D( tTogether, vUv ).r, texture2D( tAlone, vUv ).r, vOpen );
  if ( vOver < 1.5 ) {
    // The shade of the rotor turns with it.
    vec2 p = mat2( uRotor.x, - uRotor.y, uRotor.y, uRotor.x ) * vWorld.xy; float gap = max( uRotor.z - vWorld.z, 0.0 );
    float shade = texture2D( tRotor, p / 28.0 + 0.5, log2( 1.0 + gap * 1.3 ) ).r; vec2 off = 1.0 - smoothstep( 13.6, 14.0, abs( p ) );
    open *= mix( 1.0, shade, off.x * off.y * step( 0.01, gap ) / ( 1.0 + gap * gap * 0.045 ) );
  }
  open = clamp( open, 0.0, 1.0 );
  float nv = clamp( dot( n, v ), 0.02, 1.0 ), rim = pow( 1.0 - nv, 5.0 ); vec3 way = reflect( - v, n );
  vec3 light = around( vWorld, way, alpha * 2.2, comb ) * uStudio;
  // Sides reflect the plate below them.
  float down = ( vWorld.z - uFloor.x ) / max( - way.z, 0.03 ); vec2 spot = vWorld.xy + way.xy * down;
  light += step( way.z, 0.0 ) * step( 0.0, down ) * ( 1.0 - smoothstep( 11.0, 13.5, length( spot ) ) ) * uFloor.y * exp( - down * 0.09 ) * uStudio;
  // The visitor's lamp.
  vec3 to = uLamp - vWorld; float far = length( to ); to /= far; float reach = uLampPower / ( 1.0 + far * far * 0.0032 ), size = 0.09 + alpha * 1.3 + comb.w * 0.8;
  float beam = exp( - ( 1.0 - dot( way, to ) ) / ( size * size * 0.5 ) ) * ( 0.02 / ( size * size ) + 0.12 ), wash = max( dot( n, to ), 0.0 );
  vec3 warm = vec3( 1.0, 0.80, 0.55 ), lamp = warm * reach * ( beam * 5.0 + wash * 0.3 );
  float clear = mix( open, smoothstep( 0.0, 0.55, open ), 0.55 ); vec3 result;
  if ( more.w > 1.5 ) {
    // A jewel: light enters, crosses the colour and comes back from the setting.
    vec3 inside = reflect( refract( - v, n, 0.568 ), vec3( 0.0, 0.0, 1.0 ) ); float deep = 0.35 + 0.65 * pow( nv, 1.5 );
    vec3 glow = ( around( vWorld, inside, 0.5, vec4( 0.0 ) ) * uStudio * 0.8 + warm * reach * ( 0.25 + wash ) ) * color * deep;
    result = glow * ( 0.35 + 0.65 * open ) * 0.42 + ( light + lamp ) * ( 0.077 + 0.923 * rim ) * ( 0.3 + 0.7 * open );
  } else if ( more.w > 0.5 ) result = color * open * ( 0.45 * uStudio + warm * reach * wash * 0.5 ) + ( light + lamp ) * ( 0.04 + 0.96 * rim ) * clear;
  else result = ( light * clear + lamp * mix( clear, 1.0, 0.15 ) + ( 0.012 + 0.065 * isWall * open ) * uStudio ) * ( color + ( 1.0 - color ) * rim );
  gl_FragColor = vec4( result, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 tone = clamp( gl_FragColor.rgb, 0.0, 1.0 ); tone = mix( tone, tone * tone * ( 3.0 - 2.0 * tone ), 0.75 );
  // The film curve washes out gold and ruby; this gives them their colour back.
  gl_FragColor.rgb = max( mix( vec3( dot( tone, vec3( 0.2126, 0.7152, 0.0722 ) ) ), tone, 1.38 ), 0.0 );
}`

export const dustVertex = /* glsl */`
attribute float seed; uniform float uTime, uPixels; uniform vec3 uLamp; varying float vLight;
void main() {
  vec3 p = position + 2.2 * vec3( sin( uTime * 0.11 + seed * 40.0 ), sin( uTime * 0.07 + seed * 71.0 ), cos( uTime * 0.09 + seed * 23.0 ) );
  vec4 at = viewMatrix * vec4( p, 1.0 ); vec3 way = uLamp - p;
  vLight = ( 0.04 + 0.4 / ( 0.4 + 0.026 * dot( way, way ) ) ) * ( 0.35 + 0.65 * seed );
  gl_PointSize = uPixels * ( 0.07 + 0.12 * seed ) / - at.z; gl_Position = projectionMatrix * at;
}`
export const dustFragment = /* glsl */`
varying float vLight;
void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0, a = vLight * ( 1.0 - smoothstep( 0.1, 1.0, d ) ); gl_FragColor = vec4( vec3( 1.0, 0.87, 0.72 ) * a, a * 0.6 ); }`
