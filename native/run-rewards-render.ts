import {
  CylinderGeometry, DodecahedronGeometry, IcosahedronGeometry, Mesh, MeshBasicMaterial, OctahedronGeometry, TorusGeometry,
  type BufferGeometry,
} from "starhermit:scene";
import type { FacetGeometry } from "./run-rewards.ts";

const models = new Map<FacetGeometry, BufferGeometry>();

/** Keep all visuals at the stock hit point. The collision width is in rules. */
export function strikerGeometry(kind: FacetGeometry): BufferGeometry {
  const cached = models.get(kind);
  if (cached) return cached;
  let geometry: BufferGeometry;
  switch (kind) {
    case "octahedron": {
      geometry = new OctahedronGeometry(0.65, 0);
      geometry.scale(0.86, 1.2, 0.86);
      break;
    }
    case "prism":
      geometry = new CylinderGeometry(0.65, 0.65, 0.94, 3);
      break;
    case "dodecahedron":
      geometry = new DodecahedronGeometry(0.66, 0);
      break;
    case "comet":
      geometry = new IcosahedronGeometry(0.61, 0);
      geometry.scale(0.86, 1.35, 0.86);
      geometry.rotateZ(Math.PI / 7);
      break;
    default:
      geometry = new IcosahedronGeometry(0.62, 1);
  }
  models.set(kind, geometry);
  return geometry;
}

/** A fixed shaft-space ring. Parent it under the same group as the plates. */
export function createDepthMarker(radius: number, layerHeight: number) {
  const material = new MeshBasicMaterial({ color: 0xc1faef, toneMapped: false });
  const mesh = new Mesh(new TorusGeometry(radius + 0.78, 0.07, 6, 48), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.visible = false;
  return {
    mesh,
    sync(mark: number, lo: number, hi: number, highContrast: boolean): void {
      mesh.visible = mark > 0 && mark >= lo && mark <= hi;
      if (!mesh.visible) return;
      mesh.position.y = -mark * layerHeight;
      material.color.setHex(highContrast ? 0xffffff : 0xc1faef);
    },
  };
}
