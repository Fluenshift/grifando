import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Page, Spread } from "./spread";

describe("Spread", () => {
  it("opens two pages, the left one first", () => {
    render(
      <Spread
        left={
          <Page aria-label="Seu texto" side="left">
            This PR fixes the cache.
          </Page>
        }
        right={
          <Page aria-label="Correções" side="right">
            Nenhum erro.
          </Page>
        }
      />
    );

    expect(
      screen.getAllByRole("region").map((page) => page.textContent)
    ).toStrictEqual(["This PR fixes the cache.", "Nenhum erro."]);
  });
});
