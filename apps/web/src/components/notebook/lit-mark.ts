// Which mark of a marked text is lit, shared by the text's marks and its notes (docs/adr/0054,
// decision 3): hovering or focusing either lights the pair, and leaving a note puts out only its
// own light (#446).
import { useState } from "react";

export const useLitMark = () => {
  const [activeMarkId, setActiveMarkId] = useState<string | null>(null);

  // A note lights its mark while hovered or focused; leaving it puts out only its own light.
  const lightWhile = (markId: string) => (active: boolean) => {
    setActiveMarkId((current) => {
      if (active) {
        return markId;
      }
      return current === markId ? null : current;
    });
  };

  return { activeMarkId, lightWhile, setActiveMarkId };
};
