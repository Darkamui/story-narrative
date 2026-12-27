/** Living tissue under a studio key light, a cool light from behind and the visitor's lamp. No picture files: colour comes from the baked shade and fold depth. */
export const vertex = (count: number) => /* glsl */`
attribute vec4 color; attribute vec2 part;
uniform vec4 uPart[ ${count} ];
varying vec3 vLocal, vWorld, vNormal; varying vec3 vShade;
void main() {
  vec4 state = uPart[ int( part.x + 0.5 ) ];
  vLocal = position; vWorld = position + state.xyz; vNormal = normal;
  vShade = vec3( mix( color.r, color.g, state.w ), 1.0 - color.b * 2.0, part.y );
  gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
}`

export const fragment = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D tNoise; uniform vec3 uEye, uKey, uFill, uBack, uLamp; uniform float uLampPower, uKeyPower;
varying vec3 vLocal, vWorld, vNormal; varying vec3 vShade;
float noise( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return texture( tNoise, ( i + f + 0.5 ) / 32.0 ).r; }
float shine( vec3 n, vec3 v, vec3 l, float rough ) {
  vec3 h = normalize( v + l ); float a = rough * rough, nh = max( dot( n, h ), 0.0 ), nl = max( dot( n, l ), 0.0 ), nv = max( dot( n, v ), 0.05 ), q = nh * nh * ( a * a - 1.0 ) + 1.0;
  float k = a * 0.5, g = 1.0 / ( ( nl * ( 1.0 - k ) + k ) * ( nv * ( 1.0 - k ) + k ) );
  return a * a / ( 3.1416 * q * q ) * g * 0.25 * ( 0.035 + 0.965 * pow( 1.0 - max( dot( v, h ), 0.0 ), 5.0 ) ) * nl;
}
/** Light spreads under the surface, red the furthest. */
vec3 soft( float d ) { vec3 w = vec3( 0.42, 0.17, 0.12 ); vec3 s = max( ( d + w ) / ( 1.0 + w ), 0.0 ); return s * s * ( 0.55 + 0.45 * s ); }
void main() {
  vec3 v = normalize( uEye - vWorld ), n = normalize( vNormal );
  float cortex = 1.0 - step( 0.5, vShade.z ), cerebellum = step( 0.5, vShade.z ) - step( 1.5, vShade.z ), white = step( 1.5, vShade.z ) - step( 2.5, vShade.z ), deep = step( 2.5, vShade.z );
  float broad = noise( vLocal * 5.0 ), fine = noise( vLocal * 21.0 + 7.0 ), grain = noise( vLocal * 74.0 );
  // Small unevenness, so that highlights break up as they do on something wet.
  float height = fine * 0.0055 + grain * 0.0011;
  // The leaves of the cerebellum are finer than the scan could show.
  float turns = ( vLocal.y + 0.16 * vLocal.z + broad * 0.035 + fine * 0.006 ) * 430.0, leaf = cerebellum * ( 1.0 - smoothstep( 0.9, 2.6, fwidth( turns ) ) ), groove = pow( 0.5 + 0.5 * sin( turns ), 4.0 );
  height -= groove * leaf * 0.0042;
  vec3 dx = dFdx( vWorld ), dy = dFdy( vWorld ), r1 = cross( dy, n ), r2 = cross( n, dx ); float det = dot( dx, r1 );
  vec3 bent = normalize( abs( det ) * n - sign( det ) * ( dFdx( height ) * r1 + dFdy( height ) * r2 ) );
  float open = clamp( vShade.x * 1.45 + 0.02, 0.0, 1.0 ), fold = vShade.y;
  float crest = smoothstep( -0.55, 0.35, fold );
  vec3 base = cortex * mix( vec3( 0.56, 0.185, 0.15 ), vec3( 0.83, 0.585, 0.485 ), crest )
    + cerebellum * mix( vec3( 0.36, 0.13, 0.085 ), vec3( 0.72, 0.45, 0.335 ), smoothstep( -0.7, 0.5, fold ) )
    + white * mix( vec3( 0.62, 0.42, 0.30 ), vec3( 0.84, 0.70, 0.55 ), crest )
    + deep * mix( vec3( 0.42, 0.17, 0.15 ), vec3( 0.70, 0.38, 0.32 ), crest );
  base *= mix( vec3( 0.90, 0.80, 0.80 ), vec3( 1.06, 1.05, 1.03 ), broad );
  base *= 1.0 - vec3( 0.34, 0.5, 0.52 ) * groove * leaf;
  // Fine vessels.
  vec3 path = vLocal * 6.5 + vec3( broad, fine, broad ) * 0.9; float ridge = 1.0 - abs( 2.0 * noise( path ) - 1.0 ), twig = 1.0 - abs( 2.0 * noise( path * 2.3 + 11.0 ) - 1.0 );
  float vessel = ( smoothstep( 0.955, 0.995, ridge ) * 0.75 + smoothstep( 0.95, 1.0, twig ) * 0.4 ) * ( cortex + 0.3 * white );
  base = mix( base, vec3( 0.42, 0.075, 0.085 ), vessel * 0.42 );

  vec3 shade = pow( vec3( open ), vec3( 0.72, 1.05, 1.12 ) ), light = vec3( 0.0 ), gloss = vec3( 0.0 );
  float rough = mix( 0.42, 0.33, cortex );
  light += soft( dot( n, uKey ) ) * vec3( 1.0, 0.955, 0.89 ) * 2.5 * uKeyPower;
  light += soft( dot( n, uFill ) ) * vec3( 0.42, 0.50, 0.78 ) * 0.42 * uKeyPower;
  light += ( 0.5 + 0.5 * n.y ) * vec3( 0.16, 0.18, 0.28 ) + vec3( 0.045, 0.028, 0.030 );
  gloss += shine( bent, v, uKey, rough ) * vec3( 1.0, 0.97, 0.93 ) * 7.0 * uKeyPower;
  float edge = pow( 1.0 - max( dot( bent, v ), 0.0 ), 2.6 );
  gloss += ( max( dot( n, uBack ) + 0.25, 0.0 ) * edge * 1.9 + shine( bent, v, uBack, 0.4 ) * 3.0 ) * vec3( 0.55, 0.68, 1.0 );
  vec3 way = uLamp - vWorld; float far = length( way ); way /= far;
  float fall = uLampPower / ( 0.35 + 2.4 * far * far );
  light += soft( dot( n, way ) ) * vec3( 1.0, 0.80, 0.56 ) * fall * 3.1;
  light += vec3( 0.85, 0.13, 0.06 ) * fall * 0.35 * ( 1.0 - open * 0.6 );
  gloss += shine( bent, v, way, rough ) * vec3( 1.0, 0.86, 0.68 ) * fall * 7.0;
  gl_FragColor = vec4( base * light * shade + gloss * smoothstep( 0.05, 0.7, open ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export const dustVertex = /* glsl */`
attribute float seed; uniform float uTime, uPixels; uniform vec3 uLamp; varying float vLight;
void main() {
  vec3 p = position + 0.16 * vec3( sin( uTime * 0.11 + seed * 40.0 ), sin( uTime * 0.07 + seed * 71.0 ), cos( uTime * 0.09 + seed * 23.0 ) );
  vec4 at = viewMatrix * vec4( p, 1.0 ); vec3 way = uLamp - p;
  vLight = ( 0.05 + 0.5 / ( 0.4 + 5.0 * dot( way, way ) ) ) * ( 0.35 + 0.65 * seed );
  gl_PointSize = uPixels * ( 0.007 + 0.012 * seed ) / - at.z; gl_Position = projectionMatrix * at;
}`
export const dustFragment = /* glsl */`
varying float vLight;
void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0, a = vLight * ( 1.0 - smoothstep( 0.1, 1.0, d ) ); gl_FragColor = vec4( vec3( 1.0, 0.87, 0.72 ) * a, a * 0.6 ); }`
