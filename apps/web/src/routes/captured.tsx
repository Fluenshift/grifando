// Coletados, the screen of the local profile's Captured Prompts (docs/adr/0056, #450).
import { createFileRoute } from "@tanstack/react-router";

const CapturedPage = () => <main />;

export const Route = createFileRoute("/captured")({
  component: CapturedPage,
});
