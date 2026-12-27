import * as THREE from 'three'

/** Where a visitor holds the lamp: x and y from -1 to 1 across the picture, `power` from 0 (off) to 1. */
export type LampAt = { x: number; y: number; power: number }

/** A lamp in the visitor's hand. It hangs between the camera and the model, and the camera leans a little towards it. */
export class Lamp {
  readonly light = new THREE.PointLight('#ffe8cc', 0, 0, 2)
  at: LampAt = { x: 0, y: 0, power: 0 }
  constructor(scene: THREE.Scene) { scene.add(this.light) }
  /** The direction the camera looks from once the visitor has leaned over, in radians. */
  lean<T extends { az: number; el: number }>(orbit: T): T { return { ...orbit, az: orbit.az + this.at.x * .1, el: orbit.el - this.at.y * .05 } }
  place(camera: THREE.PerspectiveCamera, bounds: THREE.Box3) {
    const centre = bounds.getCenter(new THREE.Vector3()), radius = Math.max(.5, bounds.getSize(new THREE.Vector3()).length() / 2)
    const away = centre.clone().applyMatrix4(camera.matrixWorldInverse).z, near = radius * .8
    // From a point on screen into the room, at the depth where the lamp hangs.
    const spot = new THREE.Vector3(this.at.x, this.at.y, .5).applyMatrix4(camera.projectionMatrixInverse)
    this.light.position.copy(spot.multiplyScalar(Math.min(away + near, away * .3) / spot.z).applyMatrix4(camera.matrixWorld))
    this.light.intensity = this.at.power * 5.5 * near * near
  }
}
