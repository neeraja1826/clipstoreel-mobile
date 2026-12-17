import { useMemo, useState } from "react";
import type { SelectedMedia } from "../../types/media";
import type { TemplateDetailResponse } from "../../types/template";
import {
  buildEditorSlots,
  type TemplateCut,
} from "./slotMapper";
import { getTemplateMediaSlotIndices } from "../../engine/templateSpecV2";
import {
  assignMedia,
  removeSlotMedia,
  moveSlotMedia,
} from "./mediaAssignment";

export function useEditorState(
  template: TemplateDetailResponse
) {
  const cuts = getTemplateMediaSlotIndices(template.spec).map((slotIndex) => ({
    slotIndex,
  })) satisfies TemplateCut[];

  const initialSlots = useMemo(
    () => buildEditorSlots(cuts, template.template.maxSlots),
    [template]
  );

  const [slots, setSlots] = useState(initialSlots);

  function addMedia(media: SelectedMedia[]) {
    setSlots((current) => {
      let updated = [...current];
      const emptySlots = updated.filter((slot) => !slot.media);

      media.slice(0, emptySlots.length).forEach((item, index) => {
        updated = assignMedia(
          updated,
          emptySlots[index].slotIndex,
          item
        );
      });

      return updated;
    });
  }

  return {
    slots,
    addMedia,
    removeMedia: (index: number) =>
      setSlots((current) => removeSlotMedia(current, index)),
    moveMedia: (from: number, to: number) =>
      setSlots((current) => moveSlotMedia(current, from, to)),
    isReady: slots.length > 0 && slots.every((slot) => slot.media !== null),
  };
}
