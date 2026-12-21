import { BufferGeometry, Uint16BufferAttribute } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export function createGameGltfLoader() {
  return new GLTFLoader().register(() => ({
    name: "BanditBeastsIndexFormats",
    afterRoot({ scenes }) {
      for (const scene of scenes) {
        scene.traverse(object => {
          if (!("geometry" in object) || !(object.geometry instanceof BufferGeometry)) return;
          const index = object.geometry.getIndex();
          // glTF also allows unsigned bytes. WebGPU index buffers require 16 or 32 bits.
          if (index?.array instanceof Uint8Array) {
            object.geometry.setIndex(new Uint16BufferAttribute(index.array, 1));
          }
        });
      }
      return null;
    },
  }));
}
