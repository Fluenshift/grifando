// PROTOTYPE (#333), throwaway. Direction G, "Grifo": A's marks without the notebook. The
// highlighter on the error and the red pen that writes the correction stay; the beige, the ruled
// lines, the spiral and the serif go. The page is white and the type is one sans; the pen writes
// each correction between the lines, right above the words it fixes, as a teacher does on a
// printed page. One layout fills a desktop screen and stacks on a phone, as D does.
// Jhefferson asked for it in round 3 (2026-12-01) to test whether Grifando's identity is the
// marks themselves. Mastery Level and Recall stay hidden in the redesign (#333, 2026-12-01).
(function () {
  const P = window.PROTO;
  const { esc, num, int, rich, segments } = P;

  // A loop drawn by hand around the score: it overshoots where it started.
  const penLoop = `<svg class="g-loop" viewBox="0 0 120 120" aria-hidden="true"><path d="M70 9 C101 10 116 36 112 64 C108 95 80 114 52 110 C23 106 6 82 9 54 C12 27 35 9 63 11 C70 12 76 13 81 16"/></svg>`;
  // A quick pen stroke under the period's primary measure.
  const penUnder = `<svg class="g-under" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true"><path d="M3 8 C28 3 60 10 90 5 C102 3 111 5 117 7"/></svg>`;
  const penTick = (ok) =>
    ok
      ? `<svg class="g-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13 C7 15 9 18 10 20 C13 13 17 8 21 4"/></svg>`
      : `<svg class="g-tick g-tick-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 C10 10 15 15 20 20 M19 4 C14 10 10 14 4 20"/></svg>`;

  const header = (data, ctx) => `
    <header class="g-top">
      <a class="g-mark" href="${ctx.href("desk")}"><span>Grifando</span></a>
      <nav class="g-nav" aria-label="Principal">
        ${data.nav
          .map((item) => {
            const live = ["desk", "progress", "academy"].includes(item.key);
            const on =
              item.key === ctx.screen ||
              (item.key === "academy" && ctx.screen === "practice");
            const cls = item.key === "settings" ? " g-nav-end" : "";
            return live
              ? `<a class="${on ? "is-on" : ""}${cls}" href="${ctx.href(item.key)}"${on ? ' aria-current="page"' : ""}>${item.label}</a>`
              : `<span class="is-off${cls}" title="Fora deste protótipo">${item.label}</span>`;
          })
          .join("")}
      </nav>
    </header>`;

  const segmented = (label, options, chosen) =>
    `<div class="g-seg" role="radiogroup" aria-label="${esc(label)}">${options.map((o) => `<button type="button" role="radio" aria-checked="${o === chosen}" class="${o === chosen ? "is-on" : ""}">${esc(o)}</button>`).join("")}</div>`;

  const tags = (list) => `<div class="g-tags">${list.join("")}</div>`;

  // ---- Writing Desk ----

  const desk = (data, ctx) => {
    const e = data.evaluation;
    const text = segments(e, {
      code: (code) => `<code class="g-code">${esc(code)}</code>`,
      // The correction is written in pen above the highlighted words; a screen reader reaches it
      // through the note the mark points to.
      finding: (t, f) =>
        `<mark class="g-hl" data-link="f${f.n}" tabindex="0" aria-describedby="g-note-${f.n}">${esc(t)}<span class="g-fix" aria-hidden="true">${esc(f.correction)}</span><sup>${f.n}</sup></mark>`,
      suggestion: (t, s) =>
        `<span class="g-sugg" data-link="s${s.n}" tabindex="0" aria-describedby="g-sugg-${s.n}">${esc(t)}<sup>s</sup></span>`,
    });
    const notes =
      e.findings
        .map(
          (f) => `
          <li class="g-note" id="g-note-${f.n}" data-link="f${f.n}">
            <div class="g-note-head"><span class="g-num" aria-label="Erro ${f.n}">${f.n}</span><s lang="en">${esc(f.original)}</s><span class="g-pen" lang="en">${esc(f.correction)}</span></div>
            <p>${rich(f.explanation)}</p>
            ${tags([`<span>${esc(f.category)}</span>`, `<span class="g-sev g-sev-${f.severity.toLowerCase()}">${f.severity}</span>`, f.l1 ? `<span class="g-l1">Vem do português</span>` : ""])}
          </li>`
        )
        .join("") +
      e.suggestions
        .map(
          (s) => `
          <li class="g-note g-note-sugg" id="g-sugg-${s.n}" data-link="s${s.n}">
            <div class="g-note-head"><span class="g-num g-num-s" aria-label="Sugestão">s</span><span class="g-blue" lang="en">${esc(s.alternative)}</span></div>
            <p>${rich(s.why)}</p>
            ${tags([`<span>Sugestão, não é erro</span>`])}
          </li>`
        )
        .join("");
    const span = (b) => b.to - b.from + 1;
    const bands = data.bands
      .map(
        (b) =>
          `<li class="${b.name === e.band ? "is-on" : ""}" style="flex:${span(b)}"><span>${b.name}</span><em>${b.from}–${b.to}</em></li>`
      )
      .join("");
    return `
    ${header(data, ctx)}
    <main class="g-page g-desk">
      <section class="g-compose" aria-labelledby="g-new">
        <h2 id="g-new" class="g-eyebrow">Novo texto</h2>
        ${segmented("Tipo de texto", data.textKinds, e.textKind)}
        <label class="sr-only" for="g-input">Texto em inglês</label>
        <textarea id="g-input" class="g-input" rows="1" placeholder="Cole aqui um prompt, uma issue ou a descrição de um pull request…"></textarea>
        <label class="g-check"><input type="checkbox" /> <span>É treino</span> <em>não entra no Progresso</em></label>
        <button type="button" class="g-btn">Avaliar</button>
      </section>
      <div class="g-split g-split-desk">
        <article class="g-doc" aria-labelledby="g-title">
          <p class="g-eyebrow">${esc(e.textKind)} · ${esc(e.when)}</p>
          <h1 id="g-title" lang="en">${esc(e.title)}</h1>
          <p class="g-meta">${e.words} palavras em inglês · ${num(e.findingRate)} erros por 100 palavras · ${e.codeSpans} trecho de código fora da avaliação · Rubrica ${e.rubric}</p>
          <div class="g-scorebar">
            <div class="g-score" role="img" aria-label="Nota ${e.score} de 100, faixa ${e.band}">${penLoop}<b>${e.score}</b></div>
            <div class="g-score-side">
              <p class="g-band-name"><span class="g-pen">${e.band}</span> <span class="g-hint">nota de 0 a 100</span></p>
              <div class="g-bandbar">
                <ol class="g-bands" aria-label="Faixas da nota">${bands}</ol>
                <span class="g-pin" style="left:${e.score}%" aria-hidden="true"></span>
              </div>
            </div>
          </div>
          <p class="g-text" lang="en">${text}</p>
          <section class="g-corrected" aria-labelledby="g-corr">
            <h2 id="g-corr" class="g-eyebrow">Versão corrigida <button type="button" class="g-link">Copiar</button></h2>
            <p lang="en">${P.corrected(e.corrected, (c) => `<code class="g-code">${esc(c)}</code>`)}</p>
          </section>
        </article>
        <aside class="g-side" aria-labelledby="g-notes-title">
          <h2 id="g-notes-title" class="g-side-h">${e.findings.length} erros <span>·</span> ${e.suggestions.length} sugestão</h2>
          <ol class="g-notes">${notes}</ol>
        </aside>
      </div>
    </main>`;
  };

  // ---- Progress ----

  // The trend, with today's point circled in pen.
  const trend = (p) => {
    const width = 760;
    const height = 260;
    const pad = { top: 16, right: 16, bottom: 24, left: 32 };
    const svg = P.lineChart(p.series, {
      width,
      height,
      pad,
      labels: [p.seriesStart, p.seriesEnd],
      days: p.days,
      className: "g-lc",
      dot: 3.6,
      lastLabel: `hoje, ${num(p.series.at(-1))}`,
      label: `Taxa de erros por dia. ${P.rateSummary(p)}`,
    });
    const x = width - pad.right;
    const y = pad.top + (height - pad.top - pad.bottom) * (1 - p.series.at(-1) / 8);
    const loop = `<path class="g-lc-loop" d="M${x + 3},${y - 14} C${x + 17},${y - 12} ${x + 18},${y + 11} ${x + 2},${y + 14} C${x - 14},${y + 16} ${x - 18},${y - 4} ${x - 9},${y - 12} C${x - 4},${y - 16} ${x + 2},${y - 16} ${x + 8},${y - 13}"/>`;
    return svg.replace("</svg>", `${loop}</svg>`);
  };

  // D's category-by-day table: one cell per day, the highlighter's strength by count, the days
  // without an Evaluation hatched.
  const heat = (p) => {
    const cmax = Math.max(...p.categories.flatMap((c) => c.series));
    const last = p.days.length - 1;
    const head = p.days
      .map((d, i) => {
        const cls = [p.series[i] === null ? "is-gap" : "", i === last ? "is-today" : ""]
          .join(" ")
          .trim();
        return `<th scope="col"${cls ? ` class="${cls}"` : ""} title="${esc(d)}">${d.split(" ")[0]}</th>`;
      })
      .join("");
    const rows = p.categories
      .map(
        (c) =>
          `<tr><th scope="row">${esc(c.name)}</th>${c.series
            .map((v, i) =>
              v === null
                ? `<td class="is-gap"><span class="sr-only">${esc(p.days[i])}: sem avaliação</span></td>`
                : `<td style="--a:${(v / cmax).toFixed(2)}"${v === 0 ? ' class="is-zero"' : ""} title="${esc(p.days[i])}: ${v} ${v === 1 ? "erro" : "erros"}">${v}</td>`
            )
            .join("")}<td class="g-heat-total">${c.count}</td><td class="g-heat-total g-heat-share">${Math.round((c.count / p.findings) * 100)}%</td></tr>`
      )
      .join("");
    return `<div class="g-heat-wrap"><table class="g-heat">
      <caption class="sr-only">Erros por categoria em cada dia, de ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}. Os dias sem avaliação ficam vazios.</caption>
      <thead><tr><th scope="col">Categoria</th>${head}<th scope="col" class="g-heat-total">Total</th><th scope="col" class="g-heat-total g-heat-share">%</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  };

  const progress = (data, ctx) => {
    const p = data.progress;
    const kmax = Math.max(...p.byKind.map((k) => k.rate));
    return `
    ${header(data, ctx)}
    <main class="g-page g-report">
      <div class="g-head">
        <div>
          <p class="g-eyebrow">${esc(p.period)} · ${esc(p.seriesStart)} a ${esc(p.seriesEnd)}</p>
          <h1>Progresso</h1>
          <p class="g-hint">Só textos de trabalho entram aqui. O treino fica de fora.</p>
        </div>
        <div class="g-tools">
          ${segmented("Período", ["7 dias", "30 dias", "Tudo"], "30 dias")}
          <label class="g-filter"><span>Tipo de texto</span><select><option>Todos</option>${data.textKinds.map((k) => `<option>${k}</option>`).join("")}</select></label>
        </div>
      </div>
      <section class="g-kpis" aria-label="Resumo do período">
        <div class="g-kpi g-kpi-main"><b>${num(p.findingRate)}${penUnder}</b><span>erros por 100 palavras em inglês</span><em>Medida principal · ${p.findings} erros em ${int(p.words)} palavras</em></div>
        <div class="g-kpi"><b>${p.evaluations}</b><span>avaliações</span></div>
        <div class="g-kpi"><b>${int(p.words)}</b><span>palavras em inglês</span></div>
        <div class="g-kpi"><b>${p.averageScore}</b><span>nota média</span><em>Secundária</em></div>
      </section>
      <div class="g-split g-split-report">
        <section class="g-panel" aria-labelledby="g-c1">
          <h2 id="g-c1">Taxa de erros, dia a dia</h2>
          <p class="g-hint">Erros por 100 palavras em cada dia com avaliações. Dias sem texto ficam em branco, sem ponto.</p>
          <div class="g-graph">${trend(p)}</div>
          <p class="g-summary">${P.rateSummary(p)}</p>
          <details class="g-data"><summary>Ver os dados em tabela</summary>${P.rateTable(p)}</details>
        </section>
        <section class="g-panel" aria-labelledby="g-c3">
          <h2 id="g-c3">Por tipo de texto</h2>
          <p class="g-hint">Erros por 100 palavras no período.</p>
          <ul class="g-kindbars">
            ${p.byKind.map((k) => `<li><span class="g-kind-name">${k.kind}</span><b>${num(k.rate)}</b><span class="g-bar" aria-hidden="true"><i style="width:${((k.rate / kmax) * 100).toFixed(1)}%"></i></span><em>${k.evaluations} avaliações${k.few ? " · poucos dados" : ""}</em></li>`).join("")}
          </ul>
          <details class="g-data"><summary>Ver os dados em tabela</summary>${P.kindTable(p)}</details>
        </section>
      </div>
      <section class="g-panel" aria-labelledby="g-c2">
        <h2 id="g-c2">Categorias de erro por dia</h2>
        <p class="g-hint">Cada célula é um dia: quanto mais forte o marca-texto, mais erros. Os dias sem avaliação ficam hachurados.</p>
        ${heat(p)}
        <p class="g-summary">${esc(P.categorySummary(p))}</p>
      </section>
      <section class="g-panel" aria-labelledby="g-c4">
        <h2 id="g-c4">Observações</h2>
        <ol class="g-insights">${p.insights.map((i) => `<li><span>${rich(i.text)}</span><a href="#" class="g-ev">Ver os erros →</a></li>`).join("")}</ol>
      </section>
    </main>`;
  };

  // ---- Academy home ----

  const academy = (data, ctx) => {
    const a = data.academy;
    // Recall still picks what to review first; the screen does not say so (#333, 2026-12-01).
    const review = [...a.patterns].sort((x, y) => x.recall - y.recall).slice(0, 3);
    return `
    ${header(data, ctx)}
    <main class="g-page g-academy">
      <div class="g-head">
        <div>
          <p class="g-eyebrow">Treino · sexta, 27 de novembro</p>
          <h1>Treino</h1>
          <p class="g-hint">Prática feita dos erros dos seus próprios textos.</p>
        </div>
      </div>
      <div class="g-split g-split-academy">
        <section class="g-panel g-challenge" aria-labelledby="g-today">
          <p class="g-eyebrow">Desafio de hoje</p>
          <h2 id="g-today" lang="en">${esc(a.challenge.title)}</h2>
          <p class="g-prompt" lang="en">${esc(a.challenge.prompt)}</p>
          <label class="sr-only" for="g-answer">Sua resposta em inglês</label>
          <textarea id="g-answer" class="g-input g-answer" rows="6" placeholder="Escreva aqui, em inglês. Os padrões ao lado são os que mais aparecem nos seus textos."></textarea>
          <div class="g-row"><span class="g-hint">Foco: ${esc(a.challenge.focus.toLowerCase())} · ${esc(a.challenge.source)}</span><button type="button" class="g-btn">Avaliar</button></div>
        </section>
        <div class="g-stack">
          <section class="g-cta" aria-labelledby="g-ex">
            <div><h2 id="g-ex">Exercícios</h2><p>${a.exercises.ready} prontos, feitos dos seus erros. Você já fez ${a.exercises.done}.</p></div>
            <a class="g-btn" href="${ctx.href("practice")}">Continuar</a>
          </section>
          <section class="g-panel" aria-labelledby="g-book">
            <h2 id="g-book">Para revisar</h2>
            <p class="g-hint">Escolhidos dos seus erros para revisar hoje.</p>
            <ul class="g-patterns">
              ${review
                .map(
                  (p) => `
              <li>
                <p class="g-pattern-ex" lang="en"><s>${esc(p.example[0])}</s><span class="g-pen">${esc(p.example[1])}</span></p>
                <p class="g-pattern-meta">${esc(p.category)}${p.l1 ? " · vem do português" : ""} · última vez ${esc(p.last)}</p>
                <span class="g-count">${p.occurrences}<span aria-hidden="true">×</span><span class="sr-only"> vezes nos seus textos</span></span>
              </li>`
                )
                .join("")}
            </ul>
            <a class="g-more" href="#">Abrir o caderno de erros, com os ${a.patterns.length} padrões →</a>
          </section>
          <section class="g-panel" aria-labelledby="g-modes">
            <h2 id="g-modes">Outros treinos</h2>
            <ul class="g-modes">
              ${a.modes
                .filter((m) => m.key !== "exercises")
                .map((m) => `<li><a href="#"><b>${esc(m.name)}</b><span>${esc(m.detail)}</span></a></li>`)
                .join("")}
            </ul>
          </section>
        </div>
      </div>
    </main>`;
  };

  // ---- Exercise, after a wrong Attempt ----

  const practice = (data, ctx) => {
    const x = data.exercise;
    const steps = x.queue
      .map((q, i) => {
        const state = i < x.position - 1 ? "is-done" : i === x.position - 1 ? "is-wrong" : "";
        const label = i < x.position - 1 ? "certo" : i === x.position - 1 ? "errado" : "a fazer";
        const mark = i < x.position - 1 ? penTick(true) : i === x.position - 1 ? penTick(false) : "";
        return `<li class="${state}" title="${esc(q)}"><span class="sr-only">Exercício ${i + 1}, ${esc(q.toLowerCase())}: ${label}</span>${mark}</li>`;
      })
      .join("");
    return `
    ${header(data, ctx)}
    <main class="g-page g-lesson">
      <div class="g-split g-split-lesson">
        <article class="g-exercise" aria-labelledby="g-ws-title">
          <div class="g-ws-top">
            <p class="g-eyebrow">Treino · exercício ${x.position} de ${x.total} · ${esc(x.type)}</p>
            <ol class="g-steps" aria-label="Exercícios desta rodada">${steps}</ol>
          </div>
          <h1 id="g-ws-title">${esc(x.instruction)}</h1>
          <p class="g-sentence" lang="en">${esc(x.before)} <span class="g-blank"><span class="sr-only" lang="pt-BR">Sua resposta, errada:</span><s>${esc(x.answer)}</s><span class="g-fix" aria-hidden="true">${esc(x.expected)}</span></span> ${esc(x.after)}</p>
          <section class="g-feedback" role="status" aria-labelledby="g-fb-title">
            <div class="g-fb-head">${penTick(false)}<div><h2 id="g-fb-title">Quase! A resposta certa é <span class="g-pen" lang="en">${esc(x.expected)}</span>.</h2><p class="g-full" lang="en">${esc(x.before)} <mark class="g-hl">${esc(x.expected)}</mark> ${esc(x.after)}</p></div></div>
            <div class="g-fb-body">
              <p>${rich(x.rule)}</p>
              <p>${rich(x.tip)}</p>
              ${tags([`<span class="g-l1">Vem do português</span>`, `<span>${esc(x.pattern.category)}</span>`])}
            </div>
          </section>
          <div class="g-row g-ws-foot"><span class="g-hint">Próximo: ${esc(x.next.toLowerCase())}</span><button type="button" class="g-btn">Continuar</button></div>
        </article>
        <aside class="g-side g-lesson-side" aria-label="O padrão nos seus textos">
          <section aria-labelledby="g-origin-title">
            <h2 id="g-origin-title" class="g-eyebrow">${esc(x.origin.where)}</h2>
            <p class="g-quote" lang="en">${esc(x.origin.before)}<mark class="g-hl">${esc(x.origin.wrong)}<span class="g-fix" aria-hidden="true">${esc(x.origin.right)}</span></mark>${esc(x.origin.after)}</p>
            <p class="sr-only">Correção: <span lang="en">${esc(x.origin.right)}</span></p>
          </section>
          <section aria-labelledby="g-pattern-title">
            <h2 id="g-pattern-title" class="g-eyebrow">O padrão</h2>
            <p class="g-pattern-ex" lang="en"><s>${esc(x.pattern.from)}</s><span class="g-pen">${esc(x.pattern.to)}</span></p>
            <p class="g-hint">${esc(x.pattern.category)}${x.pattern.l1 ? " · vem do português" : ""} · ${x.pattern.occurrences} vezes nos seus textos</p>
          </section>
          <section aria-labelledby="g-where-title">
            <h2 id="g-where-title" class="g-eyebrow">Onde ele apareceu</h2>
            <ul class="g-occ">${x.history.map((h) => `<li><span lang="en">${esc(h.text)}</span><em>${esc(h.where)} · ${esc(h.when)}</em></li>`).join("")}</ul>
          </section>
        </aside>
      </div>
    </main>`;
  };

  window.VARIANTS.G = {
    name: "Grifo",
    tagline:
      "As marcas de A numa página limpa: marca-texto no erro e a correção escrita à caneta logo acima, sem caderno, sem bege, sem serifa.",
    render: (screen, data, ctx) => ({ desk, progress, academy, practice })[screen](data, ctx),
  };
})();
