import { Asset } from "expo-asset";
import { Skia, type SkImage } from "@shopify/react-native-skia";

const flowerAssetModule = require("../../../assets/vacchindiamma-flower.png");

let flowerPromise: Promise<SkImage> | null = null;

export function loadVacchindiammaFlower(): Promise<SkImage> {
  if (!flowerPromise) {
    flowerPromise = Asset.loadAsync(flowerAssetModule)
      .then(async ([asset]) => {
        if (!asset.localUri) {
          throw new Error("Unable to resolve the local flower asset.");
        }
        const data = await Skia.Data.fromURI(asset.localUri);
        const image = Skia.Image.MakeImageFromEncoded(data);
        data.dispose();
        if (!image) throw new Error("Unable to decode the flower asset.");
        return image;
      })
      .catch((error) => {
        flowerPromise = null;
        throw error;
      });
  }
  return flowerPromise;
}
