// The local profile's old Setup & privacy page. One settings area, Configurações, replaces it in
// both Deploy Profiles (docs/adr/0046, decision 3.1, #407), so an old link leads there.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/setup")({
  beforeLoad: () => {
    throw redirect({ replace: true, to: "/settings" });
  },
});
